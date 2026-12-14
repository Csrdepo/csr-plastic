-- V8G7 geri alma: csr_kys şemasını ve 5 public uygunsuzluk fonksiyonunu kaldırır. Başka hiçbir şeye dokunmaz.
-- Uygunsuzluk kaydı varsa DURUR.
DO $$
BEGIN
  IF to_regclass('csr_kys.uygunsuzluklar') IS NOT NULL AND EXISTS (SELECT 1 FROM csr_kys.uygunsuzluklar) THEN
    RAISE EXCEPTION 'GERI ALMA DURDU: uygunsuzluk kaydi var'; END IF;
  DROP FUNCTION IF EXISTS public.csr_uyg_listesi(text,date,date);
  DROP FUNCTION IF EXISTS public.csr_uyg_degerlendir(bigint,integer,text,text,text,text);
  DROP FUNCTION IF EXISTS public.csr_uyg_amir_karar(bigint,integer,text,text);
  DROP FUNCTION IF EXISTS public.csr_uyg_kaydet(jsonb,bigint,integer);
  DROP FUNCTION IF EXISTS public.csr_uyg_profilim();
  DROP SCHEMA IF EXISTS csr_kys CASCADE;
END $$;
SELECT CASE WHEN to_regnamespace('csr_kys') IS NULL THEN 'CSR_V8G7_GERI_ALINDI' ELSE 'GERI_ALMA_YAPILMADI' END AS sonuc;
