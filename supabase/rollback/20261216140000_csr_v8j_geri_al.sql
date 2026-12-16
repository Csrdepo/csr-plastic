-- V8J GERI ALMA - Sevkiyat formu Kalite onayini kaldirir, "Sevkiyati tamamla"yi geri acar.
--
-- Ne YAPMAZ (veri kaybi olmasin diye):
--  * Onay akisina girmis (onay_durumu dolu) sevkiyat formu VARSA durur, hicbir sey degistirmez.
--  * BigBag veya sevkiyat kaydi silmez.
BEGIN;

DO $on$
DECLARE v boolean;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
               AND table_name = 'sevkiyat_formlari' AND column_name = 'onay_durumu') THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.sevkiyat_formlari WHERE onay_durumu IS NOT NULL)' INTO v;
    IF v THEN RAISE EXCEPTION 'V8J geri alma DURDU: onay akisina girmis sevkiyat formu var'; END IF;
  END IF;
END $on$;

CREATE FUNCTION pg_temp.v8j_geri(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8J geri alma';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8J geri alma: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) = 0 THEN RETURN; END IF;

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
  IF strpos(pg_get_functiondef(f), p_isaret) > 0 THEN RAISE EXCEPTION 'V8J geri alma: % dogrulamasi basarisiz', p_fn; END IF;
END $$;

-- 1. Eski "Sevkiyati tamamla" yetkisi geri
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.csr_sevkiyat_tamamla(bigint) TO authenticated;
  END IF;
END $r$;

-- 2. Onay API ve form korumasi
DROP FUNCTION IF EXISTS public.csr_sevkiyat_onay_api(text,jsonb);
DROP TRIGGER IF EXISTS csr_v8j_sevk_form_guard ON public.sevkiyat_formlari;
DROP FUNCTION IF EXISTS csr_hammadde.v8j_sevk_form_guard();

-- 3. Vardiya korumasi yamasi
SELECT pg_temp.v8j_geri('csr_hammadde.planli_operasyon_guard()', '/*V8J:plan*/', ARRAY[
 $o$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME IN ('bigbag_kayitlari','sevkiyat_formlari','sevkiyat_listeleri') AND TG_OP = 'UPDATE' THEN /*V8J:plan*/ IF coalesce(csr_hammadde.v8j_onay_izinli(), false) THEN RETURN NEW; END IF; END IF; IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/$o$,
 $n$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/$n$]);

-- 4. Yardimcilar, izin tablosu ve kolonlar
DROP FUNCTION IF EXISTS csr_hammadde.v8j_sevk_uygunluk(jsonb,bigint);
DROP FUNCTION IF EXISTS csr_hammadde.v8j_onay_izinli();
DROP TABLE IF EXISTS csr_hammadde.v8j_onay_izni;
DROP INDEX IF EXISTS public.sevkiyat_formlari_onay_bekleyen_ix;
ALTER TABLE public.sevkiyat_formlari DROP CONSTRAINT IF EXISTS sevkiyat_formlari_onay_check;
ALTER TABLE public.sevkiyat_formlari
  DROP COLUMN IF EXISTS seri_nolar, DROP COLUMN IF EXISTS liste_id, DROP COLUMN IF EXISTS toplam_kg,
  DROP COLUMN IF EXISTS onay_durumu, DROP COLUMN IF EXISTS gonderen_uid, DROP COLUMN IF EXISTS gonderen_isim,
  DROP COLUMN IF EXISTS onaylayan_uid, DROP COLUMN IF EXISTS onaylayan_isim, DROP COLUMN IF EXISTS onay_zamani,
  DROP COLUMN IF EXISTS red_gerekcesi;

-- 5. Dogrulama
DO $d$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE prosrc LIKE '%/*V8J%') THEN
    RAISE EXCEPTION 'V8J geri alma dogrulama: V8J isareti kalmis';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.csr_sevkiyat_tamamla(bigint)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8J geri alma dogrulama: sevkiyat tamamla yetkisi';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8J_GERI_ALINDI' AS sonuc;
