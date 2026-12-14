-- V8G4 geri alma: yeni fonksiyonları ve onay tablosunu kaldırır. Mevcut hiçbir şeye dokunmaz.
-- Onay kaydı varsa DURUR (onaylar kaybolmasın).
DO $$
BEGIN
  IF to_regclass('csr_hammadde.bigbag_dolum_onaylari') IS NOT NULL
     AND EXISTS (SELECT 1 FROM csr_hammadde.bigbag_dolum_onaylari) THEN
    RAISE EXCEPTION 'GERI ALMA DURDU: bigbag_dolum_onaylari tablosunda onay kaydi var'; END IF;
  DROP FUNCTION IF EXISTS public.csr_bbf_onayla(text,date,smallint,text);
  DROP FUNCTION IF EXISTS public.csr_bbf_detay(text,date,smallint);
  DROP FUNCTION IF EXISTS public.csr_bbf_liste(date,date);
  DROP FUNCTION IF EXISTS csr_hammadde.d_bbf_ozet(text,date,smallint);
  DROP FUNCTION IF EXISTS csr_hammadde.d_bbf_imza(jsonb);
  DROP FUNCTION IF EXISTS csr_hammadde.d_bbf_satirlar(text,date,smallint);
  DROP FUNCTION IF EXISTS csr_hammadde.d_bbf_onayci();
  DROP TABLE IF EXISTS csr_hammadde.bigbag_dolum_onaylari;
END $$;
SELECT CASE WHEN to_regclass('csr_hammadde.bigbag_dolum_onaylari') IS NULL THEN 'CSR_V8G4_GERI_ALINDI' ELSE 'GERI_ALMA_YAPILMADI' END AS sonuc;
