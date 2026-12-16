-- V8L - BigBag detayina laboratuvar "analiz gorseli" (numune fotografindan ayri, ikinci gorsel) + KOKU / GAZ (YOK / HAFIF / VAR)
-- Ebrar (laboratuvar) MFI / kul / aciklama girerken BigBag'e ek bir fotograf ekler. Depo'nun numune fotografi degismez.
--  * Yeni kolon public.bigbag_kayitlari.analiz_gorsel (numune ile ayni dosya deposu ve 'csr-file:' bicimi).
--  * Yeni kolonlar koku, gaz: NULL (girilmedi) veya YOK / HAFIF / VAR.
--  * Analiz gorseli, koku, gaz ekleme / degistirme / kaldirma: yalniz laboratuvar verisi girebilen kisiler (csr_03c_lab_guard ile ayni liste).
--  * Dosya kontrolu numune ile ayni: oturum sahibinin dosyasi, JPEG/WebP, en fazla 2,5 MB, depoda var.
--  * Okuma: numune fotografini gorebilen herkes analiz gorselini de gorur (csr_v8d_numune_okuma_izinli yamasi).
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261216180000_csr_v8l_geri_al.sql
BEGIN;

DO $on$ BEGIN
  IF to_regprocedure('public.csr_v8d_numune_okuma_izinli(text)') IS NULL OR to_regprocedure('public.csr_v8d_numune_yukleme_izinli(text)') IS NULL
     OR to_regprocedure('public.csr_03c_lab_guard()') IS NULL THEN
    RAISE EXCEPTION 'V8L: numune (V8D) veya laboratuvar korumasi bulunamadi; durduruldu';
  END IF;
END $on$;

ALTER TABLE public.bigbag_kayitlari ADD COLUMN IF NOT EXISTS analiz_gorsel text;
ALTER TABLE public.bigbag_kayitlari ADD COLUMN IF NOT EXISTS koku text;
ALTER TABLE public.bigbag_kayitlari ADD COLUMN IF NOT EXISTS gaz text;
DO $k$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bigbag_kayitlari_v8l_koku_gaz_check' AND conrelid = 'public.bigbag_kayitlari'::regclass) THEN
    ALTER TABLE public.bigbag_kayitlari ADD CONSTRAINT bigbag_kayitlari_v8l_koku_gaz_check
      CHECK ((koku IS NULL OR koku IN ('YOK','HAFIF','VAR')) AND (gaz IS NULL OR gaz IN ('YOK','HAFIF','VAR')));
  END IF;
END $k$;
CREATE UNIQUE INDEX IF NOT EXISTS csr_v8l_analiz_dosya_tek ON public.bigbag_kayitlari (analiz_gorsel) WHERE analiz_gorsel LIKE 'csr-file:%';

CREATE OR REPLACE FUNCTION csr_hammadde.v8l_analiz_gorsel_guard() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE u uuid := auth.uid(); p text; m jsonb; sz text; mime text; v_gorsel boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.analiz_gorsel IS NOT DISTINCT FROM OLD.analiz_gorsel AND NEW.koku IS NOT DISTINCT FROM OLD.koku
       AND NEW.gaz IS NOT DISTINCT FROM OLD.gaz THEN RETURN NEW; END IF;
    v_gorsel := NEW.analiz_gorsel IS DISTINCT FROM OLD.analiz_gorsel;
  ELSE
    IF NEW.analiz_gorsel IS NULL AND NEW.koku IS NULL AND NEW.gaz IS NULL THEN RETURN NEW; END IF;
    v_gorsel := NEW.analiz_gorsel IS NOT NULL;
  END IF;
  IF u IS NULL THEN RETURN NEW; END IF;  -- yonetici / sistem islemi (SQL editor, service)
  IF u <> ALL (ARRAY['6b295e4d-585c-441f-acfb-d9f6b4484375'::uuid, '3d563e47-49f5-4738-871f-e27dcf6f3716'::uuid])
     OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Analiz gorseli / koku / gaz girme yetkiniz yok (yalniz laboratuvar).' USING ERRCODE = '42501';
  END IF;
  IF NOT v_gorsel OR NEW.analiz_gorsel IS NULL THEN RETURN NEW; END IF;
  IF left(NEW.analiz_gorsel, 9) <> 'csr-file:' THEN
    RAISE EXCEPTION 'Analiz gorseli kamera ile cekilip yuklenmelidir' USING ERRCODE = '22023';
  END IF;
  IF NEW.analiz_gorsel IS NOT DISTINCT FROM NEW.numune_gorsel THEN
    RAISE EXCEPTION 'Analiz gorseli numune fotografiyla ayni dosya olamaz' USING ERRCODE = '22023';
  END IF;
  p := substring(NEW.analiz_gorsel FROM 10);
  IF NOT coalesce(public.csr_v8d_numune_yukleme_izinli(p), false) THEN
    RAISE EXCEPTION 'Analiz gorseli bu oturuma ait degil' USING ERRCODE = '42501';
  END IF;
  SELECT o.metadata INTO m FROM storage.objects o WHERE o.bucket_id = 'csr-bigbag-numune-v8d' AND o.name = p FOR SHARE;
  IF NOT FOUND OR m IS NULL THEN RAISE EXCEPTION 'Analiz gorseli depoda bulunamadi'; END IF;
  sz := m->>'size'; mime := m->>'mimetype';
  IF sz IS NULL OR sz !~ '^[0-9]{1,9}$' THEN RAISE EXCEPTION 'Analiz gorseli boyutu dogrulanamadi'; END IF;
  IF sz::bigint < 1 OR sz::bigint > 2500000 OR mime IS DISTINCT FROM (CASE WHEN right(p, 5) = '.webp' THEN 'image/webp' ELSE 'image/jpeg' END) THEN
    RAISE EXCEPTION 'Analiz gorseli tipi veya boyutu gecersiz';
  END IF;
  RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION csr_hammadde.v8l_analiz_gorsel_guard() FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8l_analiz_gorsel_guard() FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8l_analiz_gorsel_guard() FROM authenticated; END IF;
END $r$;
DROP TRIGGER IF EXISTS csr_v8l_analiz_gorsel_guard ON public.bigbag_kayitlari;
CREATE TRIGGER csr_v8l_analiz_gorsel_guard BEFORE INSERT OR UPDATE OF analiz_gorsel, koku, gaz ON public.bigbag_kayitlari
  FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8l_analiz_gorsel_guard();

CREATE FUNCTION pg_temp.v8l_yama(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8L';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8L: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) > 0 THEN RETURN; END IF;

  FOR i IN 1 .. array_length(p_degisim, 1) / 2 LOOP
    o := replace(p_degisim[2*i-1], chr(13), ''); y := replace(p_degisim[2*i], chr(13), '');
    n := (length(d) - length(replace(d, o, ''))) / length(o);
    IF n <> 1 THEN RAISE EXCEPTION '%: % icinde %. beklenen metin % kez bulundu; degisiklik yapilmadi', etiket, p_fn, i, n; END IF;
    d := replace(d, o, y);
  END LOOP;
  SELECT coalesce(proacl::text, 'NULL') INTO acl FROM pg_proc WHERE oid = f;
  EXECUTE d;
  IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
    RAISE EXCEPTION '%: % yetkileri degisti', etiket, p_fn;
  END IF;
  IF strpos(pg_get_functiondef(f), p_isaret) = 0 THEN RAISE EXCEPTION 'V8L: % dogrulamasi basarisiz', p_fn; END IF;
END $$;

SELECT pg_temp.v8l_yama('public.csr_v8d_numune_okuma_izinli(text)', '/*V8L:okuma*/', ARRAY[$o$RETURN EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.numune_gorsel LIKE 'csr-file:%' AND b.numune_gorsel='csr-file:'||p_yol);$o$, $n$RETURN EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.numune_gorsel LIKE 'csr-file:%' AND b.numune_gorsel='csr-file:'||p_yol) OR EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.analiz_gorsel LIKE 'csr-file:%' AND b.analiz_gorsel='csr-file:'||p_yol) /*V8L:okuma*/;$n$]);

DO $d$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'csr_v8l_analiz_gorsel_guard' AND tgrelid = 'public.bigbag_kayitlari'::regclass) THEN
    RAISE EXCEPTION 'V8L dogrulama: trigger yok'; END IF;
  IF strpos(pg_get_functiondef('public.csr_v8d_numune_okuma_izinli(text)'::regprocedure), '/*V8L:okuma*/') = 0 THEN RAISE EXCEPTION 'V8L dogrulama: okuma yamasi yok'; END IF;
END $d$;
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT 'CSR_V8L_ANALIZ_GORSELI_OK' AS sonuc,
  (SELECT string_agg(a.gorunen_isim || ' (' || a.rol || ')', ', ') FROM csr_yetki.atamalar a
    WHERE a.kullanici_uid IN ('6b295e4d-585c-441f-acfb-d9f6b4484375', '3d563e47-49f5-4738-871f-e27dcf6f3716')) AS ekleyebilenler;
