-- V8E.6 GERI ALMA. Once rapor Edge Function'inin eski surumu yayinlanmali (yoksa rapor QR bolumunde uyari gosterir, mail yine gider).
BEGIN;
DROP FUNCTION IF EXISTS public.csr_rapor_qr_ara_gun(date);
COMMIT;
SELECT 'CSR_V8E6_GERI_ALMA_OK' AS sonuc;
