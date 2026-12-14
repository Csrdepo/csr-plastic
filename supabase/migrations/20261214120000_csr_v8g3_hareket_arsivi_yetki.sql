-- V8G3: Dijital Arşiv > Forklift > Taşıma hareketleri ekranı için
-- mevcut public.csr_15_hareket_arsivi fonksiyonunu giriş yapmış kullanıcıya açar.
-- Fonksiyon DEĞİŞMEZ. İçinde zaten rol kontrolü var (vardiya_amiri + 2 yetkili şef, değilse 'Yetkisiz işlem').
-- Salt okunur (STABLE), SECURITY DEFINER, search_path=''. anon'a AÇILMAZ.
DO $$
DECLARE f regprocedure := 'public.csr_15_hareket_arsivi(date,date,integer,bigint)'::regprocedure; d text;
BEGIN
  SELECT pg_get_functiondef(f) INTO d;
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid=f) THEN RAISE EXCEPTION 'V8G3 DURDU: fonksiyon SECURITY DEFINER degil'; END IF;
  IF (SELECT provolatile FROM pg_proc WHERE oid=f)<>'s' THEN RAISE EXCEPTION 'V8G3 DURDU: fonksiyon STABLE degil'; END IF;
  IF position('Yetkisiz işlem' IN d)=0 OR position('vardiya_amiri' IN d)=0 OR position('auth.uid()' IN d)=0 THEN
    RAISE EXCEPTION 'V8G3 DURDU: fonksiyon icinde beklenen rol kontrolu yok'; END IF;
  IF position('INSERT' IN upper(d))>0 OR position('UPDATE ' IN upper(d))>0 OR position('DELETE' IN upper(d))>0 THEN
    RAISE EXCEPTION 'V8G3 DURDU: fonksiyon yazma iceriyor'; END IF;
END $$;

GRANT EXECUTE ON FUNCTION public.csr_15_hareket_arsivi(date,date,integer,bigint) TO authenticated;

DO $$
BEGIN
  IF NOT has_function_privilege('authenticated','public.csr_15_hareket_arsivi(date,date,integer,bigint)','EXECUTE') THEN
    RAISE EXCEPTION 'V8G3: yetki verilemedi'; END IF;
  IF has_function_privilege('anon','public.csr_15_hareket_arsivi(date,date,integer,bigint)','EXECUTE') THEN
    RAISE EXCEPTION 'V8G3: anon erisebiliyor, beklenmiyor'; END IF;
END $$;

SELECT 'CSR_V8G3_HAREKET_ARSIVI_YETKI_OK' AS sonuc;
