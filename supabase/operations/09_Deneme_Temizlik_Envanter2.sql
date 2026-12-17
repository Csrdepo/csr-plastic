-- 09: Deneme verisi temizliği — ADIM 1b: uygulamadaki TÜM tablolar ve satır sayıları (SADECE OKUR)
-- Amaç: hangi tablonun silineceğine (işlem verisi) / kalacağına (kullanıcı, yetki, tanım) birlikte karar vermek.
-- Supabase'in kendi şemaları (auth, storage, realtime, vault, cron, extensions...) listelenmez.
SELECT n.nspname AS sema,
       c.relname AS tablo,
       (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint AS satir
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p')
  AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'auth', 'storage', 'realtime', 'vault', 'cron',
                        'extensions', 'graphql', 'graphql_public', 'net', 'pgsodium', 'pgsodium_masks',
                        'supabase_functions', 'supabase_migrations', 'pgbouncer', 'pg_toast', '_realtime', '_analytics')
  AND n.nspname NOT LIKE 'pg_temp%' AND n.nspname NOT LIKE 'pg_toast%'
ORDER BY 1, 2;
