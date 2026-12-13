-- V8F4 geri alma: önce V8F3 dosyasını tekrar çalıştırın (iki fonksiyonu eski haline döndürür), sonra bunu.
BEGIN;
DO $$BEGIN
 IF position('V8F4' IN pg_get_functiondef('public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text)'::regprocedure))>0 THEN
  RAISE EXCEPTION 'Önce 20261213140000_csr_v8f3_forklift_form_onay_arsiv.sql dosyasını tekrar çalıştırın.';
 END IF;
END$$;
DROP FUNCTION IF EXISTS csr_hammadde.forklift_amir_vardiyada(uuid,date,smallint);
SELECT 'CSR_V8F4_GERI_ALINDI' AS sonuc;
COMMIT;
