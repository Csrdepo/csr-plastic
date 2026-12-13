-- V8F1 geri alma: forklift kontrol formunu eski kapalı haline döndürür.
-- Form kaydı varsa DURUR (kayıt silinmez); önce kayıtları konuşmak gerekir.
BEGIN;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM csr_hammadde.forklift_form_kayitlari) THEN
  RAISE EXCEPTION 'Forklift form kaydı var; geri alma durduruldu (veri silinmez).';
 END IF;
END$$;
DROP FUNCTION IF EXISTS public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text);
REVOKE EXECUTE ON FUNCTION public.csr_15_forklift_sablonlari_oku() FROM authenticated;
DELETE FROM csr_hammadde.forklift_form_sablonlari WHERE tur='VARDIYA_KONTROL';
ALTER TABLE csr_hammadde.forklift_form_kayitlari DROP CONSTRAINT IF EXISTS forklift_form_kayitlari_v8f1_check;
ALTER TABLE csr_hammadde.forklift_form_kayitlari DROP COLUMN IF EXISTS atasman, DROP COLUMN IF EXISTS notlar, DROP COLUMN IF EXISTS sonuc, DROP COLUMN IF EXISTS ariza_id;
SELECT 'CSR_V8F1_GERI_ALINDI' AS sonuc;
COMMIT;
