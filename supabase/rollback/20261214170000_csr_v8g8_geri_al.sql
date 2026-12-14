-- V8G8 geri alma: mal kabul kalite onayı tablolarını ve fonksiyonlarını kaldırır. Mevcut mal kabul akışına dokunmaz.
-- Kalite onayı kaydı varsa DURUR.
DO $$
BEGIN
  IF to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NOT NULL AND EXISTS (SELECT 1 FROM csr_hammadde.mal_kabul_kalite_onaylari) THEN
    RAISE EXCEPTION 'GERI ALMA DURDU: kalite onayi kaydi var'; END IF;
  DROP FUNCTION IF EXISTS public.csr_mkk_onayla(bigint,text);
  DROP FUNCTION IF EXISTS public.csr_mkk_liste(text,date,date);
  DROP FUNCTION IF EXISTS csr_hammadde.d_mkk_json(csr_hammadde.mal_kabulleri);
  DROP FUNCTION IF EXISTS csr_hammadde.d_mkk_bekliyor(csr_hammadde.mal_kabulleri);
  DROP TABLE IF EXISTS csr_hammadde.mal_kabul_kalite_onaylari;
  DROP TABLE IF EXISTS csr_hammadde.mal_kabul_kalite_ayar;
END $$;
SELECT CASE WHEN to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NULL THEN 'CSR_V8G8_GERI_ALINDI' ELSE 'GERI_ALMA_YAPILMADI' END AS sonuc;
