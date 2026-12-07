-- Konusmadaki basarili 05E aktivasyon komutunun yeniden olusturulmus kopyasi.
BEGIN;
DO $kontrol$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif) THEN RAISE EXCEPTION 'Arıtma sistemi aktif değil'; END IF;
 IF has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Anonim erişim güvenlik hatası'; END IF;
END $kontrol$;
REVOKE ALL ON FUNCTION public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb) TO authenticated;
DO $kontrol$
BEGIN
 IF has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') OR NOT has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Aktivasyon güvenlik kontrolü başarısız'; END IF;
END $kontrol$;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'CSR_V6A_05E_OK' AS sonuc,(SELECT count(*) FROM csr_aritma.kayit) AS mevcut_kayit,has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS anonim_fm,has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS personel_fm;
