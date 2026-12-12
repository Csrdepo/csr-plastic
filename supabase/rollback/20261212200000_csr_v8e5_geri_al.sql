-- V8E.5 GERI ALMA - depo ekranindaki eski ara urun kapatmayi yeniden acar. Tekrar calistirmak guvenlidir.
BEGIN;
DO $y$
DECLARE
  f regprocedure := 'public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
BEGIN
  IF strpos(d, '/*V8E5*/') = 0 THEN RETURN; END IF;
  EXECUTE regexp_replace(d, 'RAISE EXCEPTION ''Ara ürün çuvalları Üretim > QR Çuval ekranından kapatılır\.'' USING ERRCODE=''42501''; /\*V8E5\*/\n ', '');
  IF strpos(replace(pg_get_functiondef(f), E'\r', ''), '/*V8E5*/') > 0 THEN
    RAISE EXCEPTION 'V8E.5 geri alma: dogrulama basarisiz';
  END IF;
END $y$;
COMMIT;
SELECT 'CSR_V8E5_GERI_ALMA_OK' AS sonuc;
