-- V8F3 geri alma: amir onayı ve arşiv okuma kaldırılır. Onaylanmış form varsa DURUR (onay bilgisi silinmez).
BEGIN;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM csr_hammadde.forklift_form_kayitlari WHERE onay_durumu='ONAYLANDI') THEN
  RAISE EXCEPTION 'Onaylanmış forklift formu var; geri alma durduruldu (veri silinmez).';
 END IF;
END$$;
DROP FUNCTION IF EXISTS public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text);
DROP FUNCTION IF EXISTS public.csr_15_forklift_kontrol_listesi(text,date,date,bigint,integer,bigint);
DROP INDEX IF EXISTS csr_hammadde.forklift_form_onay_idx;
ALTER TABLE csr_hammadde.forklift_form_kayitlari DROP CONSTRAINT IF EXISTS forklift_form_kayitlari_v8f3_check;
ALTER TABLE csr_hammadde.forklift_form_kayitlari DROP COLUMN IF EXISTS onay_durumu, DROP COLUMN IF EXISTS onaylayan_uid, DROP COLUMN IF EXISTS onay_zamani;
SELECT 'CSR_V8F3_GERI_ALINDI' AS sonuc;
COMMIT;
