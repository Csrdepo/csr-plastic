-- V8G3: hareket arşivi yetkisi (YALNIZ YEREL). Önce hatayı canlıdaki gibi üret, sonra düzelt.
\set ON_ERROR_STOP 1
RESET ROLE;
\ir ../rollback/20261214120000_csr_v8g3_geri_al.sql
SELECT test_yardim.kim('b');
SELECT test_yardim.hata('V8G3 oncesi: amir permission denied aliyor (canlidaki hata)', $$SELECT public.csr_15_hareket_arsivi(current_date,current_date,200,NULL)$$, 'permission denied');
RESET ROLE;
\ir ../migrations/20261214120000_csr_v8g3_hareket_arsivi_yetki.sql
\ir ../migrations/20261214120000_csr_v8g3_hareket_arsivi_yetki.sql
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G3: amir hareket listesini alir (dizi)', jsonb_typeof(public.csr_15_hareket_arsivi(current_date-30,current_date,200,NULL))='array');
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8G3: uretim operatoru goremez', $$SELECT public.csr_15_hareket_arsivi(current_date,current_date,200,NULL)$$, 'Yetkisiz');
RESET ROLE;
SELECT test_yardim.bekle('V8G3: anon cagiramaz', NOT has_function_privilege('anon','public.csr_15_hareket_arsivi(date,date,integer,bigint)','EXECUTE'));
SELECT 'V8G3_HAREKET_ARSIVI_SENARYO_TAMAM';
