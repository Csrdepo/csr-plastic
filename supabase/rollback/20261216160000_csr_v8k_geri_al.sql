-- V8K geri alma: is emri bildirimini kapatir. Gonderilmis bildirim satirlari (olay='is_emri') kalir; zararsizdir.
BEGIN;
DROP TRIGGER IF EXISTS csr_v8k_is_emri_bildirim ON public.is_emirleri;
DROP FUNCTION IF EXISTS csr_hammadde.v8k_is_emri_bildir();
COMMIT;
SELECT 'CSR_V8K_GERI_ALINDI' AS sonuc;
