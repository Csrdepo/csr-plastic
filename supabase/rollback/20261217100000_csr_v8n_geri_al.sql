-- V8N geri alma: vardiya belgeleri (amir onayi -> arsiv) kaldirilir.
-- Onaylanmis belge varsa DURUR (arsiv kaybolmasin). Canli is tablolarina dokunmaz. Tekrar calistirmak guvenlidir.
BEGIN;
DO $g$
DECLARE n bigint;
BEGIN
  IF to_regclass('csr_hammadde.vardiya_belgeleri') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM csr_hammadde.vardiya_belgeleri' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'DURDU: % onayli vardiya belgesi var; geri alma arsivi silerdi', n;
    END IF;
  END IF;
END $g$;

DROP FUNCTION IF EXISTS public.csr_vardiya_belge_api(text,jsonb);
DROP FUNCTION IF EXISTS csr_hammadde.v8n_vardiyalar(text,date);
DROP FUNCTION IF EXISTS csr_hammadde.v8n_icerik(text,date,smallint);
DROP TABLE IF EXISTS csr_hammadde.vardiya_belgeleri;
DROP TABLE IF EXISTS csr_hammadde.vardiya_belge_ayar;
DROP FUNCTION IF EXISTS csr_hammadde.v8n_belge_kilit();
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'CSR_V8N_GERI_ALINDI' AS sonuc;
