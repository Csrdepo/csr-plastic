-- V8I GERI ALMA - BigBag iade akisi ve KARANTINA durumunu kaldirir.
--
-- Ne YAPMAZ (veri kaybi olmasin diye):
--  * Iade kaydi VARSA veya KARANTINA durumunda BigBag VARSA durur, hicbir sey degistirmez.
--    (Once karantinadaki BigBag'ler icin Kalite karari verilmeli ve iade kayitlarinin durumuna karar verilmeli.)
--  * BigBag kaydi silmez.
BEGIN;

DO $on$
DECLARE v boolean;
BEGIN
  IF to_regclass('csr_hammadde.bigbag_iadeleri') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM csr_hammadde.bigbag_iadeleri)' INTO v;
    IF v THEN RAISE EXCEPTION 'V8I geri alma DURDU: iade kaydi var'; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.bigbag_kayitlari WHERE durum = 'KARANTINA') THEN
    RAISE EXCEPTION 'V8I geri alma DURDU: KARANTINA durumunda BigBag var';
  END IF;
END $on$;

CREATE FUNCTION pg_temp.v8i_geri(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8I geri alma';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8I geri alma: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) = 0 THEN RETURN; END IF;  -- zaten geri alinmis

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
  IF strpos(pg_get_functiondef(f), p_isaret) > 0 THEN
    RAISE EXCEPTION 'V8I geri alma: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;

-- 1. API'yi kaldir (yeni islem gelmesin)
DROP FUNCTION IF EXISTS public.csr_iade_api(text,jsonb);

-- 2. Yamalari ters sirayla geri al
SELECT pg_temp.v8i_geri('csr_hammadde.planli_operasyon_guard()', '/*V8I:plan*/', ARRAY[
 $o$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/ IF coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, 'KARAR'), false) THEN RETURN NEW; END IF; END IF; IF auth.uid() IS NULL THEN$o$,
 $n$ IF auth.uid() IS NULL THEN$n$]);
SELECT pg_temp.v8i_geri('public.csr_14b6b_bigbag_guard()', '/*V8I:bolge*/', ARRAY[
 $o$IF NOT (genel OR sinirli OR coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, NULL), false) /*V8I:bolge*/)$o$,
 $n$IF NOT (genel OR sinirli)$n$]);
SELECT pg_temp.v8i_geri('public.csr_03c3a_agro_guard()', '/*V8I:agro*/', ARRAY[
 $o$ELSIF NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, 'KARAR'), false) /*V8I:agro*/ AND auth.uid() NOT IN ($o$,
 $n$ELSIF auth.uid() NOT IN ($n$]);
SELECT pg_temp.v8i_geri('public.csr_03c3b_satis_guard()', '/*V8I:durum*/', ARRAY[
 $o$IF OLD.durum IS DISTINCT FROM NEW.durum THEN /*V8I:izin*/ IF (NEW.durum = 'KARANTINA' OR OLD.durum = 'KARANTINA') AND NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, NULL), false) THEN RAISE EXCEPTION 'Karantina durumu yalniz iade islemiyle degisir.' USING ERRCODE = '42501'; END IF;$o$,
 $n$IF OLD.durum IS DISTINCT FROM NEW.durum THEN$n$,
 $o$'IPTAL EDILDI', 'KARANTINA' /*V8I:durum*/$o$,
 $n$'IPTAL EDILDI'$n$]);

-- 3. Tablolar ve yardimci fonksiyon
DROP FUNCTION IF EXISTS csr_hammadde.v8i_iade_izinli(bigint,text);
DROP TABLE IF EXISTS csr_hammadde.v8i_iade_izni;
DROP TABLE IF EXISTS csr_hammadde.bigbag_iadeleri;

-- 4. Dogrulama
DO $d$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE prosrc LIKE '%/*V8I%') THEN
    RAISE EXCEPTION 'V8I geri alma dogrulama: V8I isareti kalmis';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8I_GERI_ALINDI' AS sonuc;
