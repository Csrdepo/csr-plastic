-- Read-only audit. No data mutations or privilege changes.
SELECT n.nspname AS sema, c.relname AS tablo, c.relrowsecurity AS rls,
 has_table_privilege('anon',c.oid,'SELECT') AS anon_select,
 has_table_privilege('authenticated',c.oid,'TRUNCATE') AS auth_truncate
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('public','csr_hammadde','csr_yetki') AND c.relkind IN ('r','p')
ORDER BY 1,2;
-- Privilege alone is not proof of exposed rows: RLS must also be checked.
-- Cron status only, without commands or credentials.
SELECT jobid,jobname,schedule,active FROM cron.job ORDER BY jobid;
