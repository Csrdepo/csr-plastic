-- V8M - Mal kabul (HMD.FR.001) siparis numarasi: yurt ici girislerde sistem verir (1, 2, 3 ...), yurt disinda elle girilir.
--  * Yurt ici (yurtdisi = false): istemcinin gonderdigi deger yok sayilir; siradaki numara (1'den baslar, +1) yazilir,
--    siparis_no_otomatik = true. Otomatik numara sonradan degistirilemez.
--  * Yurt disi (yurtdisi = true): siparis numarasi zorunlu, elle girilir.
--  * Baslangic (acilis stok) kayitlari ve mevcut kayitlar degismez.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261216200000_csr_v8m_geri_al.sql
BEGIN;
DO $on$ BEGIN
  IF to_regclass('csr_hammadde.mal_kabulleri') IS NULL THEN RAISE EXCEPTION 'V8M: mal_kabulleri bulunamadi'; END IF;
END $on$;

CREATE SEQUENCE IF NOT EXISTS csr_hammadde.mal_kabul_siparis_seq START 1 MINVALUE 1;
REVOKE ALL ON SEQUENCE csr_hammadde.mal_kabul_siparis_seq FROM PUBLIC;
ALTER TABLE csr_hammadde.mal_kabulleri ADD COLUMN IF NOT EXISTS siparis_no_otomatik boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION csr_hammadde.v8m_siparis_no() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.baslangic_kaydi THEN RETURN NEW; END IF;
    IF coalesce(NEW.yurtdisi, false) THEN
      NEW.siparis_no := nullif(btrim(coalesce(NEW.siparis_no, '')), '');
      IF NEW.siparis_no IS NULL THEN
        RAISE EXCEPTION 'Yurt disi giriste siparis numarasi zorunludur' USING ERRCODE = '22023';
      END IF;
      NEW.siparis_no_otomatik := false;
    ELSE
      NEW.siparis_no := nextval('csr_hammadde.mal_kabul_siparis_seq')::text;
      NEW.siparis_no_otomatik := true;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.siparis_no_otomatik IS DISTINCT FROM OLD.siparis_no_otomatik
     OR (OLD.siparis_no_otomatik AND NEW.siparis_no IS DISTINCT FROM OLD.siparis_no) THEN
    RAISE EXCEPTION 'Otomatik siparis numarasi degistirilemez' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION csr_hammadde.v8m_siparis_no() FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8m_siparis_no() FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON FUNCTION csr_hammadde.v8m_siparis_no() FROM authenticated; END IF;
END $r$;
DROP TRIGGER IF EXISTS csr_v8m_siparis_no ON csr_hammadde.mal_kabulleri;
CREATE TRIGGER csr_v8m_siparis_no BEFORE INSERT OR UPDATE OF siparis_no, siparis_no_otomatik ON csr_hammadde.mal_kabulleri
  FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8m_siparis_no();

DO $d$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'csr_v8m_siparis_no' AND tgrelid = 'csr_hammadde.mal_kabulleri'::regclass) THEN
    RAISE EXCEPTION 'V8M dogrulama: trigger yok'; END IF;
END $d$;
COMMIT;
SELECT 'CSR_V8M_SIPARIS_NO_OK' AS sonuc,
  (SELECT last_value FROM csr_hammadde.mal_kabul_siparis_seq) AS seq_son,
  (SELECT is_called FROM csr_hammadde.mal_kabul_siparis_seq) AS seq_kullanildi,
  (SELECT count(*) FROM csr_hammadde.mal_kabulleri WHERE NOT baslangic_kaydi) AS mevcut_mal_kabul;
