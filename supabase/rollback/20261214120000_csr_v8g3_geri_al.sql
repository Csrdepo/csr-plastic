-- V8G3 geri alma: yalnız verilen yetkiyi geri çeker. Fonksiyona dokunmaz.
REVOKE EXECUTE ON FUNCTION public.csr_15_hareket_arsivi(date,date,integer,bigint) FROM authenticated;
SELECT CASE WHEN has_function_privilege('authenticated','public.csr_15_hareket_arsivi(date,date,integer,bigint)','EXECUTE')
  THEN 'GERI_ALMA_YAPILMADI' ELSE 'CSR_V8G3_GERI_ALINDI' END AS sonuc;
