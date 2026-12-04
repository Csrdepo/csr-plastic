-- V4: read-only metadata; no role switching, no user data, no writes.
SELECT n.nspname AS sema,p.proname AS rpc,pg_get_function_identity_arguments(p.oid) AS parametreler,
 p.prosecdef AS security_definer,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig,ARRAY[]::text[])) AS cfg WHERE cfg LIKE 'search_path=%') AS search_path_ayarlanmis
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND (p.proname IN ('csr_onayli_profilim','csr_yetkilerim','csr_gunluk_is_emri','csr_rol_ata','csr_rol_paneli','csr_bildirim_okundu','csr_sevkiyat_tamamla') OR p.proname LIKE 'csr_b5_%')
ORDER BY p.proname,parametreler;
-- EXECUTE grant is not proof of row/action access. Function body checks and real role tests remain necessary.
