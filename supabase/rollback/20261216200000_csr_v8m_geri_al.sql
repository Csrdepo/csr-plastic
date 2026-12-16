-- V8M geri alma: otomatik siparis numarasini kapatir. Verilmis numaralar kayitlarda kalir (siparis_no metni).
-- Otomatik numara almis kayit varsa siparis_no_otomatik kolonu silinmeden once DURUR (iz kaybolmasin).
BEGIN;
DO $c$ DECLARE v integer; BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'csr_hammadde' AND table_name = 'mal_kabulleri' AND column_name = 'siparis_no_otomatik') THEN
    EXECUTE 'SELECT 1 FROM csr_hammadde.mal_kabulleri WHERE siparis_no_otomatik LIMIT 1' INTO v;
    IF v IS NOT NULL THEN RAISE EXCEPTION 'V8M geri alma DURDU: otomatik siparis numarasi almis mal kabul var'; END IF;
  END IF;
END $c$;
DROP TRIGGER IF EXISTS csr_v8m_siparis_no ON csr_hammadde.mal_kabulleri;
DROP FUNCTION IF EXISTS csr_hammadde.v8m_siparis_no();
ALTER TABLE csr_hammadde.mal_kabulleri DROP COLUMN IF EXISTS siparis_no_otomatik;
DROP SEQUENCE IF EXISTS csr_hammadde.mal_kabul_siparis_seq;
COMMIT;
SELECT 'CSR_V8M_GERI_ALINDI' AS sonuc;
