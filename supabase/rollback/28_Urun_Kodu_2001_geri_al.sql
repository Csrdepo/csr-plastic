-- 28_Urun_Kodu_2001_geri_al.sql — SQL 28'i geri alır.
-- r-LDPE 2001 ile kayıt (BigBag, D giriş/çıkış, QR çuval) varsa DURUR: önce o kayıtlar ele alınmalı.
BEGIN;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.bigbag_kayitlari WHERE urun_kodu='r-LDPE 2001')
     OR EXISTS (SELECT 1 FROM csr_hammadde.d_girisler WHERE kod='r-LDPE 2001')
     OR EXISTS (SELECT 1 FROM csr_hammadde.d_cikislar WHERE kod='r-LDPE 2001') THEN
    RAISE EXCEPTION 'r-LDPE 2001 ile kayıt var; geri alma durduruldu';
  END IF;
END $$;

CREATE FUNCTION pg_temp.geri(p_fn regprocedure)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef(p_fn);
  IF strpos(d, '''r-LDPE 2000'', ''r-LDPE 2001'',') = 0 THEN RETURN; END IF;   -- zaten geri alınmış
  EXECUTE replace(d, '''r-LDPE 2000'', ''r-LDPE 2001'',', '''r-LDPE 2000'',');
END $$;

SELECT pg_temp.geri('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)'::regprocedure);
SELECT pg_temp.geri('csr_hammadde.form_uretim_aktar_test(bigint,text)'::regprocedure);
DELETE FROM csr_hammadde.d_urun_kodlari WHERE kod='r-LDPE 2001';

SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari WHERE kod='r-LDPE 2001')
  AND strpos(pg_get_functiondef('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)'::regprocedure), 'r-LDPE 2001') = 0
  AND strpos(pg_get_functiondef('csr_hammadde.form_uretim_aktar_test(bigint,text)'::regprocedure), 'r-LDPE 2001') = 0
  THEN 'CSR_28_GERI_ALINDI' ELSE 'CSR_28_GERI_HATA' END AS sonuc;

COMMIT;
