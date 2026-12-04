-- Optional cutover: first configure the SAME newly rotated random secret in
-- Vercel CSR_PUSH_WEBHOOK_SECRET and Vault csr_push_webhook_secret, deploy Vercel,
-- and verify push credentials. No secret literal belongs in this file.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='csr_push_webhook_secret' AND length(decrypted_secret)>=32) THEN RAISE EXCEPTION 'Push Vault secret eksik'; END IF;
END $$;
CREATE OR REPLACE FUNCTION csr_hammadde.csr_push_webhook_vault() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s text;
BEGIN
 SELECT decrypted_secret INTO s FROM vault.decrypted_secrets WHERE name='csr_push_webhook_secret' LIMIT 1;
 IF s IS NULL OR length(s)<32 THEN RAISE WARNING 'CSR push configuration missing'; RETURN NEW; END IF;
 PERFORM net.http_post(url:='https://csr-plastic-nine.vercel.app/api/csr-push',headers:=jsonb_build_object('Content-Type','application/json','x-csr-push-secret',s),body:=jsonb_build_object('type','INSERT','schema','public','table','csr_bildirimler','record',jsonb_build_object('id',NEW.id)),timeout_milliseconds:=30000);
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'CSR push enqueue failed (SQLSTATE %) ', SQLSTATE; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION csr_hammadde.csr_push_webhook_vault() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS "CSR_Telefon_Bildirim" ON public.csr_bildirimler;
CREATE TRIGGER "CSR_Telefon_Bildirim" AFTER INSERT ON public.csr_bildirimler FOR EACH ROW EXECUTE FUNCTION csr_hammadde.csr_push_webhook_vault();
COMMIT;
SELECT 'CSR_PUSH_VAULT_OK' AS sonuc;
