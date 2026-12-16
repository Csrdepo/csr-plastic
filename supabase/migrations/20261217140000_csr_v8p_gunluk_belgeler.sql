-- V8P - Gunluk belgeler: Mal kabul (HMD.FR.001) ve Sevkiyat (DPL.FR.004) gun gun yazdirilabilir form.
-- Bu kayitlari Kalite zaten tek tek onayliyor; ek onay yok. Belge, istendiginde mevcut kayitlardan okunur.
-- Yalniz OKUR: tablo/kolon/tetikleyici eklemez, hicbir kaydi degistirmez.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261217140000_csr_v8p_geri_al.sql
BEGIN;

DO $on$
BEGIN
  IF to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NULL OR to_regprocedure('csr_hammadde.v8o_ad(uuid)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sevkiyat_formlari' AND column_name = 'onay_durumu') THEN
    RAISE EXCEPTION 'V8P: once V8G8, V8J ve V8O uygulanmis olmali';
  END IF;
END $on$;

CREATE OR REPLACE FUNCTION public.csr_gunluk_belge_api(p_islem text, p_veri jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
  u uuid := auth.uid(); v_rol text;
  v jsonb := coalesce(p_veri, '{}'::jsonb);
  v_bugun date := (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date;
  v_bas date; v_bit date; v_gun date; v_tur text;
BEGIN
  IF u IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501';
  END IF;
  SELECT a.rol INTO v_rol FROM csr_yetki.atamalar a WHERE a.kullanici_uid = u LIMIT 1;
  IF NOT coalesce(v_rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'), false) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501';
  END IF;

  IF p_islem = 'liste' THEN
    v_bas := coalesce(nullif(v->>'bas','')::date, v_bugun - 14);
    v_bit := coalesce(nullif(v->>'bit','')::date, v_bugun);
    IF v_bit < v_bas OR v_bit - v_bas > 400 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı' USING ERRCODE = '22023'; END IF;
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('tur', q.tur, 'gun', q.gun, 'adet', q.adet, 'toplam_kg', q.kg, 'bekleyen', q.bekleyen)
                       ORDER BY q.gun DESC, q.tur) FROM (
      SELECT 'MAL_KABUL' AS tur, k.giris_tarihi AS gun, count(*) AS adet, sum(k.net_kg) AS kg,
             count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM csr_hammadde.mal_kabul_kalite_onaylari o WHERE o.mal_kabul_id = k.id)) AS bekleyen
        FROM csr_hammadde.mal_kabulleri k
       WHERE k.giris_tarihi BETWEEN v_bas AND v_bit AND NOT coalesce(k.baslangic_kaydi, false)
       GROUP BY k.giris_tarihi
      UNION ALL
      SELECT 'SEVKIYAT', (s.onay_zamani AT TIME ZONE 'Europe/Istanbul')::date, count(*), sum(s.toplam_kg), 0
        FROM public.sevkiyat_formlari s
       WHERE s.onay_durumu = 'ONAYLANDI'
         AND (s.onay_zamani AT TIME ZONE 'Europe/Istanbul')::date BETWEEN v_bas AND v_bit
       GROUP BY 2) q), '[]'::jsonb);
  END IF;

  IF p_islem = 'belge' THEN
    v_tur := v->>'tur';
    IF v_tur IS NULL OR v_tur NOT IN ('MAL_KABUL','SEVKIYAT') OR coalesce(v->>'gun','') !~ '^\d{4}-\d{2}-\d{2}$' THEN
      RAISE EXCEPTION 'Geçersiz belge bilgisi' USING ERRCODE = '22023';
    END IF;
    v_gun := (v->>'gun')::date;
    IF v_tur = 'MAL_KABUL' THEN
      RETURN jsonb_build_object('tur', v_tur, 'gun', v_gun, 'satirlar', coalesce((SELECT jsonb_agg(jsonb_build_object(
          'id', k.id, 'siparis_no', k.siparis_no, 'tedarikci', coalesce(t.firma_adi, k.firma_kisaltma), 'kantar_fis_no', k.kantar_fis_no,
          'arac_plaka', k.arac_plaka, 'konteyner_no', k.konteyner_no, 'yurtdisi', k.yurtdisi, 'lot_no', k.lot_no,
          'hammadde_cinsi', k.hammadde_cinsi, 'oran', k.oran, 'net_kg', k.net_kg, 'mensei', k.mensei, 'nakliye', k.nakliye_firmasi,
          'karar', k.karar, 'aciklama', k.aciklama, 'kaydeden', csr_hammadde.v8o_ad(k.olusturan_uid), 'kayit_zamani', k.olusturma_zamani,
          'kalite_onaylayan', csr_hammadde.v8o_ad(o.onaylayan_uid), 'kalite_onay_zamani', o.onay_zamani, 'kalite_notu', o.kalite_notu)
          ORDER BY k.olusturma_zamani, k.id)
        FROM csr_hammadde.mal_kabulleri k
        LEFT JOIN csr_hammadde.tedarikciler t ON t.id = k.tedarikci_id
        LEFT JOIN csr_hammadde.mal_kabul_kalite_onaylari o ON o.mal_kabul_id = k.id
       WHERE k.giris_tarihi = v_gun AND NOT coalesce(k.baslangic_kaydi, false)), '[]'::jsonb));
    END IF;
    RETURN jsonb_build_object('tur', v_tur, 'gun', v_gun, 'satirlar', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'firma', s.firma, 'sevk_adresi', s.sevk_adresi, 'arac_plaka', s.arac_plaka, 'urun_kodu', s.urun_kodu,
        'toplam_kg', s.toplam_kg, 'bigbag_adet', CASE WHEN jsonb_typeof(s.seri_nolar) = 'array' THEN jsonb_array_length(s.seri_nolar) END,
        'seri_nolar', s.seri_nolar, 'sevki_yapan', s.sevki_yapan_personel, 'teslim_alan', s.teslim_alan, 'gonderen', s.gonderen_isim,
        'onaylayan', s.onaylayan_isim, 'onay_zamani', s.onay_zamani) ORDER BY s.onay_zamani, s.id)
      FROM public.sevkiyat_formlari s
     WHERE s.onay_durumu = 'ONAYLANDI' AND (s.onay_zamani AT TIME ZONE 'Europe/Istanbul')::date = v_gun), '[]'::jsonb));
  END IF;

  RAISE EXCEPTION 'Geçersiz işlem' USING ERRCODE = '22023';
END $f$;

DO $r$ BEGIN
  REVOKE ALL ON FUNCTION public.csr_gunluk_belge_api(text,jsonb) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION public.csr_gunluk_belge_api(text,jsonb) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN GRANT EXECUTE ON FUNCTION public.csr_gunluk_belge_api(text,jsonb) TO authenticated; END IF;
END $r$;

DO $d$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND has_function_privilege('anon', 'public.csr_gunluk_belge_api(text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8P dogrulama: anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') AND NOT has_function_privilege('authenticated', 'public.csr_gunluk_belge_api(text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8P dogrulama: authenticated';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'CSR_V8P_GUNLUK_BELGELER_OK' AS sonuc,
  (SELECT count(DISTINCT giris_tarihi) FROM csr_hammadde.mal_kabulleri WHERE NOT coalesce(baslangic_kaydi, false)) AS mal_kabul_gunu,
  (SELECT count(*) FROM public.sevkiyat_formlari WHERE onay_durumu = 'ONAYLANDI') AS onayli_sevkiyat;
