-- V8O - Canli akis: fabrikada olan her kayit tek ekranda, saat sirasiyla (yonetim + amirler).
-- Yalniz OKUR: mevcut kayit tablolarindan olaylari toplar. Tablo/kolon/tetikleyici EKLEMEZ, hicbir kaydi degistirmez.
-- Kaynaklar: is emri, forklift hareketleri, ayristirma hattina gonderim/teslim, ayristirma ve uretim form onaylari,
-- QR cuval kg, BigBag doldu/teslim/dolum formu onayi, BigBag islem gecmisi (depo/laboratuvar/sayim/satis),
-- mal kabul + kalite onayi, sevkiyat formu + onayi, BigBag iadesi, ariza/mudahale/kapanis, gunluk bakim,
-- forklift kontrol formu, aritma kayitlari, uygunsuzluk, vardiya belgesi onayi.
-- Kisisel basvurular (istek/oneri, izin) akisa girmez.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261217120000_csr_v8o_geri_al.sql
BEGIN;

DO $on$
BEGIN
  IF to_regclass('csr_hammadde.vardiya_belgeleri') IS NULL OR to_regclass('csr_hammadde.bigbag_iadeleri') IS NULL
     OR to_regclass('csr_kys.uygunsuzluklar') IS NULL OR to_regclass('csr_hammadde.bigbag_dolum_onaylari') IS NULL
     OR to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NULL THEN
    RAISE EXCEPTION 'V8O: once V8G4, V8G7, V8G8, V8I ve V8N uygulanmis olmali';
  END IF;
END $on$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_ad(p_uid uuid) RETURNS text
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = p_uid LIMIT 1
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_hareket(p_tur text) RETURNS text
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE p_tur WHEN 'TIR_INDIRME' THEN 'Tır indirdi' WHEN 'HAM_CEKIM' THEN 'Hammadde çekti' WHEN 'PRES_GIRIS' THEN 'Presten sahaya taşıdı'
    WHEN 'URETIM_CEKIM' THEN 'Üretime ara mamul taşıdı' WHEN 'TRANSFER' THEN 'Bölge transferi yaptı' WHEN 'SAYIM_GIRIS' THEN 'Sayım girişi yaptı'
    WHEN 'SAYIM_CIKIS' THEN 'Sayım çıkışı yaptı' WHEN 'TERS_HAREKET' THEN 'Hareketi iptal etti' ELSE p_tur END
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_form(p_kod text) RETURNS text
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE p_kod WHEN 'uretim_kayit' THEN 'Üretim kayıt formu' WHEN 'uretim_makina' THEN 'Makina kullanım formu'
    WHEN 'uretim_hat_kontrol' THEN 'Hat kontrol formu' WHEN 'ayristirma_cizelge' THEN 'Ayrıştırma çizelgesi'
    WHEN 'ayristirma_makina' THEN 'Ayrıştırma makina formu' ELSE coalesce(p_kod, 'Form') END
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_kg(p numeric) RETURNS text
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN p IS NULL THEN '' ELSE ' · ' || replace(to_char(p, 'FM999G999G990D###'), ',', '.') || ' kg' END
$$;

CREATE OR REPLACE FUNCTION public.csr_canli_akis(p_veri jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
  u uuid := auth.uid(); v_rol text;
  v jsonb := coalesce(p_veri, '{}'::jsonb);
  v_ust timestamptz; v_alt timestamptz; v_limit integer; v_sonuc jsonb;
BEGIN
  IF u IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501';
  END IF;
  SELECT a.rol INTO v_rol FROM csr_yetki.atamalar a WHERE a.kullanici_uid = u LIMIT 1;
  IF NOT coalesce(v_rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'), false) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501';
  END IF;
  v_ust := least(coalesce(nullif(v->>'ust', '')::timestamptz, clock_timestamp()), clock_timestamp() + interval '1 minute');
  v_alt := greatest(coalesce(nullif(v->>'alt', '')::timestamptz, v_ust - interval '2 days'), v_ust - interval '7 days');
  v_limit := least(greatest(coalesce(nullif(v->>'limit', '')::integer, 150), 1), 300);

  WITH o(zaman, kategori, baslik, detay, kisi) AS (
    -- Uretim zinciri
    SELECT e.created_at, 'URETIM', 'İş emri açıldı: ' || coalesce(e.is_emri_no, '#' || e.id),
      concat_ws(' · ', e.urun_kodu, nullif(e.ayristirma_hatti, ''), nullif(e.extruder_hatti, '')), e.olusturan_kullanici
      FROM public.is_emirleri e WHERE e.created_at >= v_alt AND e.created_at < v_ust
    UNION ALL
    SELECT h.zaman, 'FORKLIFT', csr_hammadde.v8o_hareket(h.tur),
      concat_ws(' · ', CASE WHEN h.balya_adedi > 0 THEN h.balya_adedi || ' balya' END,
        CASE h.malzeme_turu WHEN 'HAM' THEN 'hammadde' WHEN 'ARAŞEFFAF' THEN 'ara şeffaf' WHEN 'BALKÖPÜĞÜ' THEN 'bal köpüğü' WHEN 'RENKLİ' THEN 'renkli' END
          || csr_hammadde.v8o_kg(h.kg),
        CASE WHEN kb.bolge_adi IS NOT NULL OR hb.bolge_adi IS NOT NULL THEN coalesce(kb.bolge_adi, '…') || ' → ' || coalesce(hb.bolge_adi, '…') END,
        ie.is_emri_no, f.arac_adi),
      csr_hammadde.v8o_ad(h.yapan_uid)
      FROM csr_hammadde.stok_hareketleri h
      LEFT JOIN csr_hammadde.forkliftler f ON f.id = h.forklift_id
      LEFT JOIN csr_hammadde.bolge_kullanimlari k ON k.id = h.kaynak_kullanim_id
      LEFT JOIN csr_hammadde.bolge_kullanimlari t ON t.id = h.hedef_kullanim_id
      LEFT JOIN csr_hammadde.bolgeler kb ON kb.id = k.bolge_id
      LEFT JOIN csr_hammadde.bolgeler hb ON hb.id = t.bolge_id
      LEFT JOIN public.is_emirleri ie ON ie.id = h.is_emri_id
     WHERE h.zaman >= v_alt AND h.zaman < v_ust AND h.tur <> 'BASLANGIC'
       AND NOT EXISTS (SELECT 1 FROM csr_hammadde.ayristirma_teslimleri a WHERE a.stok_hareket_id = h.id)
    UNION ALL
    SELECT a.gonderme_zamani, 'FORKLIFT', 'Ayrıştırma hattına malzeme götürdü',
      concat_ws(' · ', a.balya_adedi || ' balya', 'yaklaşık ' || ltrim(csr_hammadde.v8o_kg(a.tahmini_kg), ' ·'), ie.is_emri_no),
      csr_hammadde.v8o_ad(a.gonderen_uid)
      FROM csr_hammadde.ayristirma_teslimleri a LEFT JOIN public.is_emirleri ie ON ie.id = a.is_emri_id
     WHERE a.gonderme_zamani >= v_alt AND a.gonderme_zamani < v_ust
    UNION ALL
    SELECT a.teslim_zamani, 'AYRISTIRMA', 'Ayrıştırma hattı malzemeyi teslim aldı',
      concat_ws(' · ', a.balya_adedi || ' balya', ie.is_emri_no, a.durum), csr_hammadde.v8o_ad(a.teslim_alan_uid)
      FROM csr_hammadde.ayristirma_teslimleri a LEFT JOIN public.is_emirleri ie ON ie.id = a.is_emri_id
     WHERE a.teslim_zamani >= v_alt AND a.teslim_zamani < v_ust
    UNION ALL
    SELECT c.created_at, 'AYRISTIRMA', 'Ayrıştırma çizelgesi kaydedildi', concat_ws(' · ', c.is_emri_no, c.vardiya, ltrim(csr_hammadde.v8o_kg(c.toplam_kg), ' ·')), c.yapan
      FROM public.ayristirma_cizelgeleri c WHERE c.created_at >= v_alt AND c.created_at < v_ust
    UNION ALL
    SELECT m.created_at, 'AYRISTIRMA', 'Ayrıştırma makina formu kaydedildi', concat_ws(' · ', m.is_emri_no, m.hat, m.vardiya), m.formu_dolduran
      FROM public.ayristirma_makina_kullanim m WHERE m.created_at >= v_alt AND m.created_at < v_ust
    UNION ALL
    SELECT r.gonderme_zamani, CASE WHEN r.form_kodu LIKE 'ayristirma%' THEN 'AYRISTIRMA' ELSE 'URETIM' END,
      csr_hammadde.v8o_form(r.form_kodu) || ' onaya gönderildi', r.vardiya || '. vardiya', csr_hammadde.v8o_ad(r.kullanici_uid)
      FROM csr_hammadde.form_onay_kayitlari r WHERE r.gonderme_zamani >= v_alt AND r.gonderme_zamani < v_ust
    UNION ALL
    SELECT r.karar_zamani, CASE WHEN r.form_kodu LIKE 'ayristirma%' THEN 'AYRISTIRMA' ELSE 'URETIM' END,
      csr_hammadde.v8o_form(r.form_kodu) || CASE r.durum WHEN 'ONAYLANDI' THEN ' onaylandı' WHEN 'DUZELTME_BEKLIYOR' THEN ' düzeltmeye gönderildi' WHEN 'IPTAL' THEN ' iptal edildi' ELSE ' güncellendi' END,
      concat_ws(' · ', r.vardiya || '. vardiya', nullif(r.amir_aciklamasi, '')), csr_hammadde.v8o_ad(r.onaylayan_uid)
      FROM csr_hammadde.form_onay_kayitlari r WHERE r.karar_zamani >= v_alt AND r.karar_zamani < v_ust
    UNION ALL
    SELECT q.zaman, 'URETIM', 'QR çuvala ara ürün eklendi', ltrim(csr_hammadde.v8o_kg(q.kg), ' ·'), csr_hammadde.v8o_ad(q.yapan_uid)
      FROM csr_hammadde.d_qr_hareketler q WHERE q.zaman >= v_alt AND q.zaman < v_ust
    UNION ALL
    SELECT t.olusturma_zamani, 'URETIM', 'BigBag doldu: ' || b.seri_no,
      concat_ws(' · ', b.urun_kodu, ltrim(csr_hammadde.v8o_kg(b.miktar), ' ·'), nullif(b.hat_secimi, ''), t.is_emri_no), csr_hammadde.v8o_ad(t.operator_uid)
      FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id = t.bigbag_id
     WHERE t.olusturma_zamani >= v_alt AND t.olusturma_zamani < v_ust
    UNION ALL
    SELECT t.teslim_zamani, 'DEPO', 'BigBag depoya teslim alındı: ' || b.seri_no,
      concat_ws(' · ', b.urun_kodu, ltrim(csr_hammadde.v8o_kg(b.miktar), ' ·')), csr_hammadde.v8o_ad(t.teslim_alan_uid)
      FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id = t.bigbag_id
     WHERE t.teslim_zamani >= v_alt AND t.teslim_zamani < v_ust
    UNION ALL
    SELECT d.onay_zamani, 'URETIM', 'BigBag dolum formu onaylandı', concat_ws(' · ', d.form, d.vardiya || '. vardiya', d.satir_sayisi || ' BigBag', ltrim(csr_hammadde.v8o_kg(d.toplam_kg), ' ·')),
      csr_hammadde.v8o_ad(d.onaylayan_uid)
      FROM csr_hammadde.bigbag_dolum_onaylari d WHERE d.onay_zamani >= v_alt AND d.onay_zamani < v_ust
    UNION ALL
    -- Depo / laboratuvar: BigBag islem gecmisi (ekrandan yapilan her degisiklik)
    SELECT g.zaman, CASE WHEN g.metin ~* '(melt|kül|kul_orani|koku|gaz|analiz|laboratuvar)' THEN 'KALITE' ELSE 'DEPO' END,
      b.seri_no || ': ' || coalesce(nullif(g.ozet, ''), 'BigBag güncellendi'), g.metin, g.kullanici
      FROM public.bigbag_kayitlari b,
           LATERAL (SELECT (x->>'zaman')::timestamptz AS zaman, x->>'ozet' AS ozet, x->>'kullanici' AS kullanici,
                           (SELECT string_agg(d, ' · ') FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(x->'detaylar') = 'array' THEN x->'detaylar' ELSE '[]'::jsonb END) d) AS metin
                      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END) x
                     WHERE jsonb_typeof(x) = 'object' AND coalesce(x->>'zaman', '') ~ '^\d{4}-\d{2}-\d{2}T') g
     -- Hizli on eleme: ISO zamanli kayitlarda son islem araliktan eskiyse atla; farkli bicimli (eski) kayitlar her zaman taranir.
     WHERE (coalesce(b.son_islem_zamani, '') !~ '^\d{4}-\d{2}-\d{2}T' OR b.son_islem_zamani >= to_char(v_alt AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI'))
       AND g.zaman >= v_alt AND g.zaman < v_ust
    UNION ALL
    -- Giris / cikis
    SELECT k.olusturma_zamani, 'GIRIS_CIKIS', 'Mal kabul: ' || coalesce(k.firma_kisaltma, 'tedarikçi'),
      concat_ws(' · ', k.hammadde_cinsi, ltrim(csr_hammadde.v8o_kg(k.net_kg), ' ·'), k.arac_plaka, 'sipariş ' || k.siparis_no, k.karar),
      csr_hammadde.v8o_ad(k.olusturan_uid)
      FROM csr_hammadde.mal_kabulleri k WHERE k.olusturma_zamani >= v_alt AND k.olusturma_zamani < v_ust AND NOT coalesce(k.baslangic_kaydi, false)
    UNION ALL
    SELECT ko.onay_zamani, 'KALITE', 'Kalite mal kabulü onayladı: ' || coalesce(k.firma_kisaltma, 'tedarikçi'),
      concat_ws(' · ', k.lot_no, nullif(ko.kalite_notu, '')), csr_hammadde.v8o_ad(ko.onaylayan_uid)
      FROM csr_hammadde.mal_kabul_kalite_onaylari ko JOIN csr_hammadde.mal_kabulleri k ON k.id = ko.mal_kabul_id
     WHERE ko.onay_zamani >= v_alt AND ko.onay_zamani < v_ust
    UNION ALL
    SELECT s.created_at, 'GIRIS_CIKIS', 'Sevkiyat formu kalite onayına gönderildi: ' || coalesce(s.firma, '—'),
      concat_ws(' · ', s.arac_plaka, ltrim(csr_hammadde.v8o_kg(s.toplam_kg), ' ·')), coalesce(s.gonderen_isim, s.sevki_yapan_personel)
      FROM public.sevkiyat_formlari s WHERE s.created_at >= v_alt AND s.created_at < v_ust
    UNION ALL
    SELECT s.onay_zamani, 'GIRIS_CIKIS', CASE s.onay_durumu WHEN 'ONAYLANDI' THEN 'Sevkiyat onaylandı, stok düştü: ' ELSE 'Sevkiyat reddedildi: ' END || coalesce(s.firma, '—'),
      concat_ws(' · ', ltrim(csr_hammadde.v8o_kg(s.toplam_kg), ' ·'), nullif(s.red_gerekcesi, '')), s.onaylayan_isim
      FROM public.sevkiyat_formlari s WHERE s.onay_zamani >= v_alt AND s.onay_zamani < v_ust
    UNION ALL
    SELECT i.kabul_zamani, 'GIRIS_CIKIS', 'BigBag iadesi alındı', concat_ws(' · ', i.musteri, ltrim(csr_hammadde.v8o_kg(i.kg), ' ·'), i.neden), i.kabul_eden_isim
      FROM csr_hammadde.bigbag_iadeleri i WHERE i.kabul_zamani >= v_alt AND i.kabul_zamani < v_ust
    UNION ALL
    SELECT i.karar_zamani, 'KALITE', 'İade kararı verildi', concat_ws(' · ', i.durum, nullif(i.karar_notu, '')), i.karar_veren_isim
      FROM csr_hammadde.bigbag_iadeleri i WHERE i.karar_zamani >= v_alt AND i.karar_zamani < v_ust
    UNION ALL
    -- Bakim / ariza
    SELECT r.created_at, 'BAKIM', 'Arıza bildirildi: ' || coalesce(r.ekipman, '—'), concat_ws(' · ', r.konum, r.oncelik, left(r.aciklama, 120)), r.bildiren
      FROM public.bakim_ariza_kayitlari r WHERE r.created_at >= v_alt AND r.created_at < v_ust
    UNION ALL
    SELECT r.mudahale_baslangic, 'BAKIM', 'Arızaya müdahale başladı: ' || coalesce(r.ekipman, '—'), r.konum, r.mudahale_eden
      FROM public.bakim_ariza_kayitlari r WHERE r.mudahale_baslangic >= v_alt AND r.mudahale_baslangic < v_ust
    UNION ALL
    SELECT r.kapandi_at, 'BAKIM', 'Arıza kapandı: ' || coalesce(r.ekipman, '—'), left(r.cozum_aciklamasi, 120), r.kapatan
      FROM public.bakim_ariza_kayitlari r WHERE r.kapandi_at >= v_alt AND r.kapandi_at < v_ust
    UNION ALL
    SELECT g.created_at, 'BAKIM', 'Günlük bakım işi: ' || coalesce(g.baslik, '—'), left(g.aciklama, 120), g.ekleyen
      FROM public.bakim_gunluk_isler g WHERE g.created_at >= v_alt AND g.created_at < v_ust
    UNION ALL
    SELECT ff.zaman, 'FORKLIFT', 'Forklift kontrol formu dolduruldu', concat_ws(' · ', f.arac_adi, ff.vardiya || '. vardiya'), csr_hammadde.v8o_ad(ff.yapan_uid)
      FROM csr_hammadde.forklift_form_kayitlari ff LEFT JOIN csr_hammadde.forkliftler f ON f.id = ff.forklift_id
     WHERE ff.zaman >= v_alt AND ff.zaman < v_ust
    UNION ALL
    SELECT ak.olusturma, 'ARITMA', 'Arıtma kaydı: ' || coalesce(ak.form, '—'), concat_ws(' · ', ak.vardiya, ak.durum), csr_hammadde.v8o_ad(ak.uid)
      FROM csr_aritma.kayit ak WHERE ak.olusturma >= v_alt AND ak.olusturma < v_ust
    UNION ALL
    -- Kalite
    SELECT y.olusturma_zamani, 'KALITE', 'Uygunsuzluk bildirildi' || coalesce(': ' || y.rapor_no, ''), left(y.tanim, 120), y.tespit_eden
      FROM csr_kys.uygunsuzluklar y WHERE y.olusturma_zamani >= v_alt AND y.olusturma_zamani < v_ust
    UNION ALL
    SELECT vb.onay_zamani, 'ONAY',
      CASE vb.tur WHEN 'FORKLIFT_TASIMA' THEN 'Forklift taşıma formu' WHEN 'BIGBAG_TESLIM' THEN 'BigBag teslim formu' ELSE 'Depo stok formu' END
        || ' onaylandı (vardiya sonu)',
      concat_ws(' · ', to_char(vb.uretim_gunu, 'DD.MM.YYYY'), vb.vardiya || '. vardiya', vb.satir_sayisi || ' kayıt', 'rev. ' || lpad(vb.revizyon::text, 2, '0')),
      vb.onaylayan_ad
      FROM csr_hammadde.vardiya_belgeleri vb WHERE vb.onay_zamani >= v_alt AND vb.onay_zamani < v_ust
  )
  SELECT jsonb_build_object('olaylar', coalesce(jsonb_agg(jsonb_build_object('zaman', x.zaman, 'kategori', x.kategori, 'baslik', x.baslik,
           'detay', nullif(x.detay, ''), 'kisi', nullif(x.kisi, '')) ORDER BY x.zaman DESC), '[]'::jsonb),
         'ust', v_ust, 'alt', v_alt)
    INTO v_sonuc
    FROM (SELECT * FROM o WHERE o.zaman IS NOT NULL ORDER BY o.zaman DESC LIMIT v_limit) x;
  RETURN v_sonuc;
END $f$;

DO $r$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.v8o_ad(uuid)','csr_hammadde.v8o_hareket(text)','csr_hammadde.v8o_form(text)','csr_hammadde.v8o_kg(numeric)'] LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM anon'; END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM authenticated'; END IF;
  END LOOP;
  REVOKE ALL ON FUNCTION public.csr_canli_akis(jsonb) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION public.csr_canli_akis(jsonb) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN GRANT EXECUTE ON FUNCTION public.csr_canli_akis(jsonb) TO authenticated; END IF;
END $r$;

DO $d$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') AND (
       NOT has_function_privilege('authenticated', 'public.csr_canli_akis(jsonb)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'csr_hammadde.v8o_ad(uuid)', 'EXECUTE')) THEN
    RAISE EXCEPTION 'V8O dogrulama: yetkiler';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND has_function_privilege('anon', 'public.csr_canli_akis(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8O dogrulama: anon';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'CSR_V8O_CANLI_AKIS_OK' AS sonuc,
  (SELECT string_agg(a.gorunen_isim || ' (' || a.rol || ')', ', ' ORDER BY a.rol, a.gorunen_isim) FROM csr_yetki.atamalar a
    WHERE a.rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi')) AS gorebilenler;
