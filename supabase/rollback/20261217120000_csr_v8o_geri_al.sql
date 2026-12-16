-- V8O geri alma: canli akis okuma fonksiyonlari kaldirilir. Hicbir kayit silinmez (V8O veri tutmaz).
BEGIN;
DROP FUNCTION IF EXISTS public.csr_canli_akis(jsonb);
DROP FUNCTION IF EXISTS csr_hammadde.v8o_kg(numeric);
DROP FUNCTION IF EXISTS csr_hammadde.v8o_form(text);
DROP FUNCTION IF EXISTS csr_hammadde.v8o_hareket(text);
DROP FUNCTION IF EXISTS csr_hammadde.v8o_ad(uuid);
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'CSR_V8O_GERI_ALINDI' AS sonuc;
