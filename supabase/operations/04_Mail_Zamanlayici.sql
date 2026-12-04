-- Run ONLY after migration, Edge deployment, and secret configuration.
-- Existing production mail jobs must be explicitly disabled/reconciled first.
-- Set Vault secret named csr_uretim_mail_webhook_secret to same value as Edge secret CSR_REPORT_WEBHOOK_SECRET.
BEGIN;
DO $$
BEGIN
 IF current_setting('cron.timezone',true) IS DISTINCT FROM 'GMT' AND current_setting('cron.timezone',true) IS DISTINCT FROM 'UTC' AND current_setting('cron.timezone',true) IS DISTINCT FROM 'Etc/UTC' THEN RAISE EXCEPTION 'Cron timezone UTC/GMT degil veya dogrulanamadi; saat kontrolu gerekli'; END IF;
 IF NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='csr_uretim_mail_webhook_secret' AND length(decrypted_secret)>=32) THEN RAISE EXCEPTION 'Vault mail secret eksik'; END IF;
 IF EXISTS(SELECT 1 FROM cron.job WHERE active AND jobname IS DISTINCT FROM 'csr_uretim_mail_v1_0805' AND command ILIKE '%gunluk-uretim-raporu%') THEN RAISE EXCEPTION 'Eski aktif mail zamanlayicisi var; once denetim yapin'; END IF;
END $$;
SELECT cron.schedule('csr_uretim_mail_v1_0805','5,10,15,20 5 * * *',$cron$
 SELECT net.http_post(url := 'https://wymaxpdjzmdohjyqsqkj.supabase.co/functions/v1/gunluk-uretim-raporu',
  headers := jsonb_build_object('Content-Type','application/json','x-csr-report-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='csr_uretim_mail_webhook_secret' LIMIT 1)),
  body := '{}'::jsonb, timeout_milliseconds := 30000);
$cron$);
COMMIT;
SELECT 'CSR_MAIL_CRON_OK' AS sonuc;
