-- V8E.2 - QR etiketi tek tek (1-1000 adet) olusturulabilsin.
-- Yalniz d_qr_cuval_olustur icindeki adet kontrolu degisir. Tekrar calistirmak guvenlidir.
BEGIN;
DO $y$
DECLARE
  f regprocedure := 'csr_hammadde.d_qr_cuval_olustur(integer)'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  eski text := $e$IF p_adet IS NULL OR p_adet NOT IN (100, 500, 1000) THEN
        RAISE EXCEPTION 'Adet yalnızca 100, 500 veya 1000 olabilir.';$e$;
  yeni text := $n$IF p_adet IS NULL OR p_adet < 1 OR p_adet > 1000 THEN /*V8E2*/
        RAISE EXCEPTION 'Adet 1 ile 1000 arasında olmalı.';$n$;
BEGIN
  IF strpos(d, '/*V8E2*/') > 0 THEN RETURN; END IF;
  IF (length(d) - length(replace(d, eski, ''))) / length(eski) <> 1 THEN
    RAISE EXCEPTION 'V8E.2: beklenen adet kontrolu bulunamadi; degisiklik yapilmadi';
  END IF;
  EXECUTE replace(d, eski, yeni);
END $y$;
COMMIT;
SELECT 'CSR_V8E2_QR_TEK_ETIKET_OK' AS sonuc;
