-- V8G5 geri alma: csr_ik şemasını ve 4 public izin fonksiyonunu kaldırır. Başka hiçbir şeye dokunmaz.
-- İzin talebi kaydı varsa DURUR (kayıt kaybolmasın).
DO $$
BEGIN
  IF to_regclass('csr_ik.izin_talepleri') IS NOT NULL AND EXISTS (SELECT 1 FROM csr_ik.izin_talepleri) THEN
    RAISE EXCEPTION 'GERI ALMA DURDU: izin talebi kaydi var'; END IF;
  DROP FUNCTION IF EXISTS public.csr_izin_listesi(text,date,date);
  DROP FUNCTION IF EXISTS public.csr_izin_karar(bigint,integer,text,text);
  DROP FUNCTION IF EXISTS public.csr_izin_kaydet(jsonb,bigint,integer);
  DROP FUNCTION IF EXISTS public.csr_izin_profilim();
  DROP SCHEMA IF EXISTS csr_ik CASCADE;
END $$;
SELECT CASE WHEN to_regnamespace('csr_ik') IS NULL THEN 'CSR_V8G5_GERI_ALINDI' ELSE 'GERI_ALMA_YAPILMADI' END AS sonuc;
