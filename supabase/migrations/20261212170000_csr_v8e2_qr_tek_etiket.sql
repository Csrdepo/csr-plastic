-- V8E.2 - QR etiketi tek tek (1-1000 adet) olusturulabilsin.
-- Yalniz d_qr_cuval_olustur icindeki adet kontrolu degisir. Tekrar calistirmak guvenlidir.
-- Bosluk / satir farklarina takilmaz; bulamazsa hicbir sey degistirmez ve bulduğunu gosterir.
BEGIN;
DO $y$
DECLARE
  f regprocedure := 'csr_hammadde.d_qr_cuval_olustur(integer)'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  kosul text := 'p_adet\s+NOT\s+IN\s*\(\s*100\s*,\s*500\s*,\s*1000\s*\)';
  n integer;
BEGIN
  IF strpos(d, '/*V8E2*/') > 0 THEN RETURN; END IF;
  SELECT count(*) INTO n FROM regexp_matches(d, kosul, 'gi');
  IF n <> 1 THEN
    RAISE EXCEPTION 'V8E.2: adet kontrolu % kez bulundu; degisiklik yapilmadi. Fonksiyondaki ilgili kisim: %',
      n, coalesce(substring(d from greatest(strpos(d, 'p_adet') - 60, 1) for 400), '(p_adet yok)');
  END IF;
  d := regexp_replace(d, kosul, '(p_adet < 1 OR p_adet > 1000) /*V8E2*/', 'i');
  d := regexp_replace(d, '''Adet yaln[^'']*''', '''Adet 1 ile 1000 arasında olmalı.''', 'i');
  EXECUTE d;
END $y$;
COMMIT;
SELECT 'CSR_V8E2_QR_TEK_ETIKET_OK' AS sonuc;
