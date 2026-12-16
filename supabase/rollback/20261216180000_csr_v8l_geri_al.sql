-- V8L geri alma: analiz gorseli kolonunu, korumasini ve okuma yamasini kaldirir.
-- Analiz gorseli / koku / gaz girilmis BigBag varsa DURUR (veri kaybolmasin).
BEGIN;
DO $c$ DECLARE v integer; BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'bigbag_kayitlari' AND column_name = 'analiz_gorsel') THEN
    EXECUTE 'SELECT 1 FROM public.bigbag_kayitlari WHERE analiz_gorsel IS NOT NULL OR koku IS NOT NULL OR gaz IS NOT NULL LIMIT 1' INTO v;
    IF v IS NOT NULL THEN RAISE EXCEPTION 'V8L geri alma DURDU: analiz gorseli / koku / gaz girilmis BigBag var'; END IF;
  END IF;
END $c$;
CREATE FUNCTION pg_temp.v8l_geri(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8L geri alma';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8L geri alma: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) = 0 THEN RETURN; END IF;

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
  IF strpos(pg_get_functiondef(f), p_isaret) > 0 THEN RAISE EXCEPTION 'V8L geri alma: % dogrulamasi basarisiz', p_fn; END IF;
END $$;

SELECT pg_temp.v8l_geri('public.csr_v8d_numune_okuma_izinli(text)', '/*V8L:okuma*/', ARRAY[$o$RETURN EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.numune_gorsel LIKE 'csr-file:%' AND b.numune_gorsel='csr-file:'||p_yol) OR EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.analiz_gorsel LIKE 'csr-file:%' AND b.analiz_gorsel='csr-file:'||p_yol) /*V8L:okuma*/;$o$, $n$RETURN EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.numune_gorsel LIKE 'csr-file:%' AND b.numune_gorsel='csr-file:'||p_yol);$n$]);
DROP TRIGGER IF EXISTS csr_v8l_analiz_gorsel_guard ON public.bigbag_kayitlari;
DROP FUNCTION IF EXISTS csr_hammadde.v8l_analiz_gorsel_guard();
DROP INDEX IF EXISTS public.csr_v8l_analiz_dosya_tek;
ALTER TABLE public.bigbag_kayitlari DROP CONSTRAINT IF EXISTS bigbag_kayitlari_v8l_koku_gaz_check;
ALTER TABLE public.bigbag_kayitlari DROP COLUMN IF EXISTS gaz;
ALTER TABLE public.bigbag_kayitlari DROP COLUMN IF EXISTS koku;
ALTER TABLE public.bigbag_kayitlari DROP COLUMN IF EXISTS analiz_gorsel;
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT 'CSR_V8L_GERI_ALINDI' AS sonuc;
