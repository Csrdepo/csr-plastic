-- V8J - Sevkiyat formu (DPL.FR.004) Kalite onayi ile stoktan dusme
--
-- Akis:
--  1. Depo sevkiyat formunu kaydeder: form "ONAY_BEKLIYOR" olur, stok DEGISMEZ.
--     Formdaki her BigBag satirinda CSR numarasi (satirlar[].seriNo) olmali; BigBag'ler stokta (DEPO SEVK),
--     sevkiyata hazir ve baska bekleyen formda olmamali. Firma (musteri) zorunlu.
--  2. Kalite (Yildiz Hanim) veya ust yonetim (vardiya_izleme / vardiya_sevkiyat) onaylar:
--     BigBag'ler SATILDI (musteri = firma, satis tarihi = onay gunu), form ONAYLANDI, bagli sevkiyat listesi Tamamlandi.
--     Reddederse gerekce yazilir, stok degismez; depo duzeltip yeni form gonderir.
--  3. Eski "Sevkiyati tamamla" (csr_sevkiyat_tamamla) istemciye kapatilir; fonksiyon silinmez.
--  Onay vardiya disinda da verilebilir (yalniz bu onay isleminde, islem ici izinle).
--  Eski formlar (onay_durumu bos) oldugu gibi kalir. d_bakiye / d_ara_dogrula'ya dokunulmaz.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261216140000_csr_v8j_geri_al.sql
BEGIN;

DO $on$
BEGIN
  IF to_regclass('csr_hammadde.bigbag_iadeleri') IS NULL THEN
    RAISE EXCEPTION 'V8J: once V8I uygulanmis olmali';
  END IF;
END $on$;

-- ---------------------------------------------------------------------------
-- 1. Sevkiyat formu onay kolonlari
-- ---------------------------------------------------------------------------
ALTER TABLE public.sevkiyat_formlari
  ADD COLUMN IF NOT EXISTS seri_nolar jsonb,
  ADD COLUMN IF NOT EXISTS liste_id bigint,
  ADD COLUMN IF NOT EXISTS toplam_kg numeric,
  ADD COLUMN IF NOT EXISTS onay_durumu text,
  ADD COLUMN IF NOT EXISTS gonderen_uid uuid,
  ADD COLUMN IF NOT EXISTS gonderen_isim text,
  ADD COLUMN IF NOT EXISTS onaylayan_uid uuid,
  ADD COLUMN IF NOT EXISTS onaylayan_isim text,
  ADD COLUMN IF NOT EXISTS onay_zamani timestamptz,
  ADD COLUMN IF NOT EXISTS red_gerekcesi text;
DO $c$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sevkiyat_formlari_onay_check'
                   AND conrelid = 'public.sevkiyat_formlari'::regclass) THEN
    ALTER TABLE public.sevkiyat_formlari ADD CONSTRAINT sevkiyat_formlari_onay_check CHECK (
      onay_durumu IS NULL OR (onay_durumu IN ('ONAY_BEKLIYOR','ONAYLANDI','REDDEDILDI')
        AND jsonb_typeof(seri_nolar) = 'array' AND jsonb_array_length(seri_nolar) > 0
        AND nullif(btrim(firma), '') IS NOT NULL AND gonderen_uid IS NOT NULL));
  END IF;
END $c$;
CREATE INDEX IF NOT EXISTS sevkiyat_formlari_onay_bekleyen_ix ON public.sevkiyat_formlari (id) WHERE onay_durumu = 'ONAY_BEKLIYOR';

-- ---------------------------------------------------------------------------
-- 2. Islem ici onay izni (vardiya plani korumasini yalniz onay isleminde gecer)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS csr_hammadde.v8j_onay_izni (
  tx bigint NOT NULL,
  yapan_uid uuid NOT NULL,
  PRIMARY KEY (tx, yapan_uid)
);
ALTER TABLE csr_hammadde.v8j_onay_izni ENABLE ROW LEVEL SECURITY;
DO $r$ BEGIN
  REVOKE ALL ON TABLE csr_hammadde.v8j_onay_izni FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON csr_hammadde.v8j_onay_izni FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON csr_hammadde.v8j_onay_izni FROM authenticated;
  END IF;
END $r$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8j_onay_izinli() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM csr_hammadde.v8j_onay_izni z WHERE z.tx = txid_current() AND z.yapan_uid = auth.uid())
$$;
DO $r$ BEGIN
  REVOKE ALL ON FUNCTION csr_hammadde.v8j_onay_izinli() FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8j_onay_izinli() FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION csr_hammadde.v8j_onay_izinli() TO authenticated;
  END IF;
END $r$;

-- Formdaki BigBag'lerin sevkiyata uygunlugu (hata metni; uygunsa NULL). Kilit kullanmaz.
CREATE OR REPLACE FUNCTION csr_hammadde.v8j_sevk_uygunluk(p_seriler jsonb, p_haric_form bigint) RETURNS text
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH s AS (SELECT DISTINCT x AS seri FROM jsonb_array_elements_text(p_seriler) x)
  SELECT coalesce(
    (SELECT 'BigBag bulunamadi: ' || string_agg(s.seri, ', ') FROM s
      WHERE NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari b WHERE b.seri_no = s.seri) HAVING count(*) > 0),
    (SELECT 'Stokta (DEPO SEVK) olmayan BigBag: ' || string_agg(b.seri_no || ' (' || coalesce(b.durum, '-') || ')', ', ')
       FROM s JOIN public.bigbag_kayitlari b ON b.seri_no = s.seri
      WHERE b.durum IS DISTINCT FROM 'DEPO SEVK' HAVING count(*) > 0),
    (SELECT 'Sevkiyata hazir olmayan BigBag (iptal veya teslim bekliyor): ' || string_agg(b.seri_no, ', ')
       FROM s JOIN public.bigbag_kayitlari b ON b.seri_no = s.seri
      WHERE EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id = b.id)
         OR EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_teslimleri t WHERE t.bigbag_id = b.id AND t.teslim_durumu <> 'TESLIM_ALINDI')
      HAVING count(*) > 0),
    (SELECT 'Baska bir sevkiyat formunda onay bekleyen BigBag: ' || string_agg(DISTINCT s.seri, ', ')
       FROM s JOIN public.sevkiyat_formlari f ON f.onay_durumu = 'ONAY_BEKLIYOR' AND f.id IS DISTINCT FROM p_haric_form
        AND f.seri_nolar @> jsonb_build_array(s.seri) HAVING count(*) > 0))
$$;
DO $r$ BEGIN
  REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_uygunluk(jsonb,bigint) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_uygunluk(jsonb,bigint) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_uygunluk(jsonb,bigint) FROM authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 3. Form korumasi: yeni form onaya gider; onaydaki/onayli form degismez
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION csr_hammadde.v8j_sevk_form_guard() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_seriler jsonb; v_hata text; v_eksik integer; v_isim text;
BEGIN
  -- Sunucu bakimi (oturumsuz) ve onay fonksiyonunun kendi islemi (islem ici izin) bu korumanin disinda.
  IF auth.uid() IS NULL OR coalesce(csr_hammadde.v8j_onay_izinli(), false) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.onay_durumu = 'ONAYLANDI' THEN
      RAISE EXCEPTION 'Onaylanmis sevkiyat formu silinemez' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.onay_durumu IS NOT NULL THEN
      RAISE EXCEPTION 'Onaya gonderilmis sevkiyat formu degistirilemez; gerekirse yeni form gonderin' USING ERRCODE = '42501';
    END IF;
    IF ROW(NEW.onay_durumu, NEW.seri_nolar, NEW.liste_id, NEW.toplam_kg, NEW.gonderen_uid, NEW.gonderen_isim,
           NEW.onaylayan_uid, NEW.onaylayan_isim, NEW.onay_zamani, NEW.red_gerekcesi) IS DISTINCT FROM
       ROW(OLD.onay_durumu, OLD.seri_nolar, OLD.liste_id, OLD.toplam_kg, OLD.gonderen_uid, OLD.gonderen_isim,
           OLD.onaylayan_uid, OLD.onaylayan_isim, OLD.onay_zamani, OLD.red_gerekcesi) THEN
      RAISE EXCEPTION 'Sevkiyat onay bilgileri dogrudan degistirilemez' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  -- INSERT: yeni form her zaman Kalite onayina gider.
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Personel oturumu gerekli' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(NEW.firma), '') IS NULL THEN
    RAISE EXCEPTION 'Firma (musteri) zorunludur' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(NEW.satirlar) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Sevkiyat kalemleri gecersiz' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO v_eksik FROM jsonb_array_elements(NEW.satirlar) s
   WHERE jsonb_typeof(s) = 'object'
     AND nullif(btrim(coalesce(s->>'seriNo', '')), '') IS NULL
     AND (nullif(btrim(coalesce(s->>'urun', '')), '') IS NOT NULL OR nullif(btrim(coalesce(s->>'miktar', '')), '') IS NOT NULL
       OR nullif(btrim(coalesce(s->>'bigBagNo', '')), '') IS NOT NULL);
  IF v_eksik > 0 THEN
    RAISE EXCEPTION 'CSR numarasi olmayan % satir var; satirlari listeden veya CSR numarasiyla ekleyin', v_eksik USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY x), '[]'::jsonb) INTO v_seriler FROM (
    SELECT DISTINCT upper(btrim(s->>'seriNo')) AS x FROM jsonb_array_elements(NEW.satirlar) s
     WHERE jsonb_typeof(s) = 'object' AND nullif(btrim(coalesce(s->>'seriNo', '')), '') IS NOT NULL) q;
  IF jsonb_array_length(v_seriler) = 0 THEN
    RAISE EXCEPTION 'Sevkiyat formunda BigBag yok' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(v_seriler) <> (SELECT count(*) FROM jsonb_array_elements(NEW.satirlar) s
      WHERE jsonb_typeof(s) = 'object' AND nullif(btrim(coalesce(s->>'seriNo', '')), '') IS NOT NULL) THEN
    RAISE EXCEPTION 'Ayni BigBag formda birden fazla satirda' USING ERRCODE = '22023';
  END IF;
  v_hata := csr_hammadde.v8j_sevk_uygunluk(v_seriler, NULL);
  IF v_hata IS NOT NULL THEN RAISE EXCEPTION '%', v_hata USING ERRCODE = '22023'; END IF;
  IF NEW.liste_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.sevkiyat_listeleri l WHERE l.id = NEW.liste_id) THEN
    NEW.liste_id := NULL;
  END IF;
  SELECT a.gorunen_isim INTO v_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = auth.uid();
  NEW.seri_nolar := v_seriler;
  NEW.toplam_kg := (SELECT sum(b.miktar) FROM public.bigbag_kayitlari b WHERE b.seri_no IN (SELECT jsonb_array_elements_text(v_seriler)));
  NEW.onay_durumu := 'ONAY_BEKLIYOR';
  NEW.gonderen_uid := auth.uid();
  NEW.gonderen_isim := coalesce(nullif(btrim(v_isim), ''), NEW.olusturan_email, 'Personel');
  NEW.onaylayan_uid := NULL; NEW.onaylayan_isim := NULL; NEW.onay_zamani := NULL; NEW.red_gerekcesi := NULL;
  RETURN NEW;
END $$;
DO $r$ BEGIN
  REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_form_guard() FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_form_guard() FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION csr_hammadde.v8j_sevk_form_guard() FROM authenticated;
  END IF;
END $r$;

DROP TRIGGER IF EXISTS csr_v8j_sevk_form_guard ON public.sevkiyat_formlari;
CREATE TRIGGER csr_v8j_sevk_form_guard BEFORE INSERT OR UPDATE OR DELETE ON public.sevkiyat_formlari
  FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8j_sevk_form_guard();

-- ---------------------------------------------------------------------------
-- 4. Vardiya plani korumasi yamasi
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.v8j_yama(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8J';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8J: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) > 0 THEN RETURN; END IF;

  FOR i IN 1 .. array_length(p_degisim, 1) / 2 LOOP
    o := replace(p_degisim[2*i-1], chr(13), ''); y := replace(p_degisim[2*i], chr(13), '');
    n := (length(d) - length(replace(d, o, ''))) / length(o);
    IF n <> 1 THEN
      RAISE EXCEPTION '%: % icinde %. beklenen metin % kez bulundu; degisiklik yapilmadi', etiket, p_fn, i, n;
    END IF;
    d := replace(d, o, y);
  END LOOP;
  SELECT coalesce(proacl::text, 'NULL') INTO acl FROM pg_proc WHERE oid = f;
  EXECUTE d;
  IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
    RAISE EXCEPTION '%: % yetkileri degisti', etiket, p_fn;
  END IF;
  IF strpos(pg_get_functiondef(f), p_isaret) = 0 THEN RAISE EXCEPTION 'V8J: % dogrulamasi basarisiz', p_fn; END IF;
END $$;
SELECT pg_temp.v8j_yama('csr_hammadde.planli_operasyon_guard()', '/*V8J:plan*/', ARRAY[
 $o$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/$o$,
 $n$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME IN ('bigbag_kayitlari','sevkiyat_formlari','sevkiyat_listeleri') AND TG_OP = 'UPDATE' THEN /*V8J:plan*/ IF coalesce(csr_hammadde.v8j_onay_izinli(), false) THEN RETURN NEW; END IF; END IF; IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/$n$]);

-- ---------------------------------------------------------------------------
-- 5. Onay API
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.csr_sevkiyat_onay_api(p_islem text, p_veri jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
  u uuid := auth.uid(); v_rol text; v_isim text; v_onay boolean;
  v jsonb := coalesce(p_veri, '{}'::jsonb);
  f public.sevkiyat_formlari%ROWTYPE;
  v_hata text; v_gerekce text; v_adet integer; v_an timestamptz := clock_timestamp();
  v_bugun date := (now() AT TIME ZONE 'Europe/Istanbul')::date;
BEGIN
  IF u IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Sevkiyat onayi yetkiniz yok' USING ERRCODE = '42501';
  END IF;
  SELECT a.rol, a.gorunen_isim INTO v_rol, v_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = u;
  v_onay := coalesce(v_rol IN ('kalite','vardiya_izleme','vardiya_sevkiyat'), false);
  IF NOT v_onay THEN RAISE EXCEPTION 'Sevkiyat onayi yetkiniz yok' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(v_isim), '') IS NULL THEN RAISE EXCEPTION 'Personel profili bulunamadi' USING ERRCODE = '42501'; END IF;

  IF p_islem = 'yetki' THEN
    RETURN jsonb_build_object('onay', true,
      'bekleyen', (SELECT count(*) FROM public.sevkiyat_formlari WHERE onay_durumu = 'ONAY_BEKLIYOR'));
  END IF;

  IF p_islem = 'liste' THEN
    RETURN coalesce((SELECT jsonb_agg(x ORDER BY (x->>'bekliyor')::boolean DESC, (x->>'id')::bigint DESC) FROM (
      SELECT jsonb_build_object('id', r.id, 'tarih', r.tarih, 'firma', r.firma, 'sevk_adresi', r.sevk_adresi,
        'arac_plaka', r.arac_plaka, 'urun_kodu', r.urun_kodu, 'sevki_yapan', r.sevki_yapan_personel,
        'teslim_alan', r.teslim_alan, 'aciklamalar', r.aciklamalar, 'arac_kontrol', r.arac_kontrol,
        'toplam_kg', r.toplam_kg, 'onay_durumu', r.onay_durumu, 'gonderen', r.gonderen_isim, 'gonderme_zamani', r.created_at,
        'onaylayan', r.onaylayan_isim, 'onay_zamani', r.onay_zamani, 'red_gerekcesi', r.red_gerekcesi,
        'bekliyor', r.onay_durumu = 'ONAY_BEKLIYOR',
        'uygunluk', CASE WHEN r.onay_durumu = 'ONAY_BEKLIYOR' THEN csr_hammadde.v8j_sevk_uygunluk(r.seri_nolar, r.id) END,
        'bigbagler', (SELECT coalesce(jsonb_agg(jsonb_build_object('seri_no', s.seri, 'urun_kodu', b.urun_kodu, 'kg', b.miktar,
            'durum', b.durum, 'bolge', b.bigbag_bolgesi, 'is_emri', b.is_emri) ORDER BY s.seri), '[]'::jsonb)
          FROM jsonb_array_elements_text(r.seri_nolar) s(seri) LEFT JOIN public.bigbag_kayitlari b ON b.seri_no = s.seri)) AS x
      FROM public.sevkiyat_formlari r
      WHERE r.onay_durumu = 'ONAY_BEKLIYOR'
         OR (r.onay_durumu IS NOT NULL AND r.created_at >= v_an - make_interval(days => least(greatest(coalesce((v->>'gun')::integer, 30), 1), 400)))
      ORDER BY r.id DESC LIMIT 200) q), '[]'::jsonb);
  END IF;

  IF p_islem IN ('onayla','reddet') THEN
    SELECT * INTO f FROM public.sevkiyat_formlari
     WHERE id = CASE WHEN (v->>'form_id') ~ '^[0-9]{1,18}$' THEN (v->>'form_id')::bigint END FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sevkiyat formu bulunamadi' USING ERRCODE = 'P0002'; END IF;
    IF f.onay_durumu IS DISTINCT FROM 'ONAY_BEKLIYOR' THEN
      RAISE EXCEPTION 'Bu form onay beklemiyor; listeyi yenileyin' USING ERRCODE = '22023';
    END IF;
    INSERT INTO csr_hammadde.v8j_onay_izni(tx, yapan_uid) VALUES (txid_current(), u) ON CONFLICT DO NOTHING;
  END IF;

  IF p_islem = 'reddet' THEN
    v_gerekce := nullif(btrim(coalesce(v->>'gerekce', '')), '');
    IF v_gerekce IS NULL OR length(v_gerekce) > 1000 THEN
      RAISE EXCEPTION 'Red gerekcesi zorunludur (en fazla 1000 karakter)' USING ERRCODE = '22023';
    END IF;
    UPDATE public.sevkiyat_formlari SET onay_durumu = 'REDDEDILDI', onaylayan_uid = u, onaylayan_isim = v_isim,
      onay_zamani = v_an, red_gerekcesi = v_gerekce WHERE id = f.id;
    DELETE FROM csr_hammadde.v8j_onay_izni WHERE tx = txid_current();
    RETURN jsonb_build_object('id', f.id, 'onay_durumu', 'REDDEDILDI');
  END IF;

  IF p_islem = 'onayla' THEN
    PERFORM b.id FROM public.bigbag_kayitlari b
     WHERE b.seri_no IN (SELECT jsonb_array_elements_text(f.seri_nolar)) ORDER BY b.id FOR UPDATE;
    v_hata := csr_hammadde.v8j_sevk_uygunluk(f.seri_nolar, f.id);
    IF v_hata IS NOT NULL THEN
      RAISE EXCEPTION 'Onaylanamaz: %. Formu reddedip depoya duzelttirin.', v_hata USING ERRCODE = '22023';
    END IF;
    UPDATE public.bigbag_kayitlari b SET durum = 'SATILDI', musteri = btrim(f.firma), satis_tarihi = v_bugun,
      son_islem_yapan = v_isim, son_islem_zamani = v_an::text,
      islem_gecmisi = jsonb_build_array(jsonb_build_object('id', 'sevk-form-' || f.id || '-' || b.id, 'kullanici', v_isim,
        'zaman', v_an, 'ozet', 'Sevkiyat Kalite onayi ile stoktan dustu',
        'detaylar', jsonb_build_array('Sevkiyat formu No: ' || f.id, 'Müşteri: ' || btrim(f.firma),
          'Gönderen: ' || coalesce(f.gonderen_isim, '-'), 'DEPO SEVK → SATILDI')))
        || CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
     WHERE b.seri_no IN (SELECT jsonb_array_elements_text(f.seri_nolar)) AND b.durum = 'DEPO SEVK';
    GET DIAGNOSTICS v_adet = ROW_COUNT;
    IF v_adet <> jsonb_array_length(f.seri_nolar) THEN
      RAISE EXCEPTION 'Stok cikisi tamamlanamadi; listeyi yenileyin' USING ERRCODE = '22023';
    END IF;
    UPDATE public.sevkiyat_formlari SET onay_durumu = 'ONAYLANDI', onaylayan_uid = u, onaylayan_isim = v_isim,
      onay_zamani = v_an WHERE id = f.id;
    IF f.liste_id IS NOT NULL THEN
      UPDATE public.sevkiyat_listeleri SET sevkiyat_durumu = 'Tamamlandı', tamamlayan_uid = u,
        tamamlayan_personel = v_isim, tamamlanma_zamani = v_an
       WHERE id = f.liste_id AND sevkiyat_durumu = 'Hazırlanıyor';
    END IF;
    DELETE FROM csr_hammadde.v8j_onay_izni WHERE tx = txid_current();
    RETURN jsonb_build_object('id', f.id, 'onay_durumu', 'ONAYLANDI', 'bigbag_adedi', v_adet);
  END IF;

  RAISE EXCEPTION 'Desteklenmeyen sevkiyat onay islemi' USING ERRCODE = '22023';
END $f$;
DO $r$ BEGIN
  REVOKE ALL ON FUNCTION public.csr_sevkiyat_onay_api(text,jsonb) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION public.csr_sevkiyat_onay_api(text,jsonb) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.csr_sevkiyat_onay_api(text,jsonb) TO authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 6. Eski "Sevkiyati tamamla" istemciye kapali (fonksiyon kalir)
-- ---------------------------------------------------------------------------
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE EXECUTE ON FUNCTION public.csr_sevkiyat_tamamla(bigint) FROM authenticated;
  END IF;
  REVOKE EXECUTE ON FUNCTION public.csr_sevkiyat_tamamla(bigint) FROM PUBLIC;
END $r$;

-- ---------------------------------------------------------------------------
-- 7. Dogrulama
-- ---------------------------------------------------------------------------
DO $d$
BEGIN
  IF strpos(pg_get_functiondef('csr_hammadde.planli_operasyon_guard()'::regprocedure), '/*V8J:plan*/') = 0
     OR strpos(pg_get_functiondef('csr_hammadde.planli_operasyon_guard()'::regprocedure), '/*V8I:plan*/') = 0 THEN
    RAISE EXCEPTION 'V8J dogrulama: vardiya korumasi yamasi';
  END IF;
  IF has_function_privilege('authenticated', 'public.csr_sevkiyat_tamamla(bigint)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.csr_sevkiyat_onay_api(text,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.csr_sevkiyat_onay_api(text,jsonb)', 'EXECUTE')
     OR has_table_privilege('authenticated', 'csr_hammadde.v8j_onay_izni', 'INSERT') THEN
    RAISE EXCEPTION 'V8J dogrulama: yetkiler';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'csr_v8j_sevk_form_guard'
                   AND tgrelid = 'public.sevkiyat_formlari'::regclass) THEN
    RAISE EXCEPTION 'V8J dogrulama: form korumasi';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8J_SEVKIYAT_ONAY_OK' AS sonuc,
  (SELECT count(*) FROM public.sevkiyat_formlari) AS eski_form,
  (SELECT count(*) FROM public.sevkiyat_formlari WHERE onay_durumu IS NOT NULL) AS onayli_akis_form;
