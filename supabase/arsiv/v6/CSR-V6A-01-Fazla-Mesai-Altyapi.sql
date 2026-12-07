-- CSR V6-A / 01: FM kayıt kimliği altyapısı.
-- Bu aşama operatöre FM erişimi açmaz. Mevcut RPC'ler değiştirilmez.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE csr_aritma.kayit IN ACCESS EXCLUSIVE MODE;
DO $kontrol$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif) THEN
  RAISE EXCEPTION 'Arıtma aktif değil; işlem durduruldu';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='csr_aritma.kayit'::regclass AND relrowsecurity) THEN
  RAISE EXCEPTION 'RLS kapalı; işlem durduruldu';
 END IF;
 IF EXISTS (SELECT 1 FROM csr_aritma.kayit WHERE vardiya NOT IN ('1','2','M')) THEN
  RAISE EXCEPTION 'Beklenmeyen mevcut vardiya; işlem durduruldu';
 END IF;
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='csr_aritma' AND table_name='kayit' AND column_name='fm_id') THEN
  RAISE EXCEPTION 'fm_id zaten mevcut; bu kurulum tekrar çalıştırılmamalı';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='csr_aritma.kayit'::regclass AND contype='u' AND pg_get_constraintdef(oid)='UNIQUE (uid, form, gun, vardiya)') THEN
  RAISE EXCEPTION 'Mevcut normal vardiya benzersizlik kuralı farklı; işlem durduruldu';
 END IF;
END $kontrol$;
-- Mevcut satırlara UPDATE yapılmaz. NULL normal vardiyayı ifade eder.
ALTER TABLE csr_aritma.kayit ADD COLUMN fm_id bigint;
ALTER TABLE csr_aritma.kayit ADD CONSTRAINT csr_aritma_fm_fk
 FOREIGN KEY (fm_id) REFERENCES csr_hammadde.vardiya_fazla_mesai(id) ON DELETE RESTRICT;
ALTER TABLE csr_aritma.kayit ADD CONSTRAINT csr_aritma_fm_kimlik_check
 CHECK ((vardiya='FM' AND fm_id IS NOT NULL) OR (vardiya IN ('1','2','M') AND fm_id IS NULL));
CREATE UNIQUE INDEX csr_aritma_fm_form_tekil ON csr_aritma.kayit(uid,form,fm_id) WHERE fm_id IS NOT NULL;
-- Eski vardiya CHECK ve UNIQUE kuralları bilinçli olarak korunur.
-- FM yazma RPC'si ve saatlik doğrulama hazır olduğunda ayrı atomik geçiş yapılır.
COMMENT ON COLUMN csr_aritma.kayit.fm_id IS 'V6-A: merkezi fazla mesai kaydının kimliği; normal vardiyada NULL.';
COMMIT;
SELECT 'CSR_V6A_01_OK' AS sonuc,
 (SELECT aktif FROM csr_aritma.ayar WHERE tek) AS aritma_aktif,
 (SELECT count(*) FROM csr_aritma.kayit) AS mevcut_kayit,
 (SELECT count(*) FROM csr_aritma.kayit WHERE durum='TASLAK') AS taslak,
 (SELECT count(*) FROM csr_aritma.kayit WHERE fm_id IS NOT NULL) AS fm_kayit,
 EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='csr_aritma.kayit'::regclass AND conname='csr_aritma_fm_fk' AND convalidated) AS fm_fk,
 EXISTS(SELECT 1 FROM pg_index WHERE indexrelid='csr_aritma.csr_aritma_fm_form_tekil'::regclass AND indisunique AND indisvalid) AS fm_tekil,
 has_table_privilege('authenticated','csr_aritma.kayit','INSERT') AS dogrudan_insert,
 has_function_privilege('anon','public.csr_aritma_taslak(text,date,text,text,bigint,jsonb)','EXECUTE') AS anonim_rpc;
