-- 28_Urun_Kodu_2001.sql
-- Amaç: r-LDPE 2001'i SON ÜRÜN olarak (r-LDPE 2000 gibi) sisteme eklemek.
--   1) csr_hammadde.d_urun_kodlari kataloğuna ('r-LDPE 2001', ara=false)
--   2) Ürün kodunu sabit listeyle denetleyen iki fonksiyona 'r-LDPE 2001':
--      public.csr_bigbag_uretim_kaydet, csr_hammadde.form_uretim_aktar_test
-- Başka hiçbir şey değişmez: d_bakiye()/d_ara_dogrula(), RLS, mevcut kayıtlar aynı kalır.
-- Yöntem: canlı fonksiyon metni yerinde yamalanır ("'r-LDPE 2000'," tam 1 kez bulunmalı,
-- yoksa tüm işlem geri alınır). Tekrar çalıştırılabilir.
-- Geri alma: supabase/rollback/28_Urun_Kodu_2001_geri_al.sql
BEGIN;

INSERT INTO csr_hammadde.d_urun_kodlari(kod, ara) VALUES ('r-LDPE 2001', false)
ON CONFLICT DO NOTHING;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari WHERE kod='r-LDPE 2001' AND ara=false) THEN
    RAISE EXCEPTION 'Katalog: r-LDPE 2001 eklenemedi (ara=false bekleniyordu)';
  END IF;
END $$;

CREATE FUNCTION pg_temp.yama(p_fn regprocedure)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE d text; n int;
BEGIN
  d := pg_get_functiondef(p_fn);
  IF strpos(d, '''r-LDPE 2001''') > 0 THEN RETURN; END IF;              -- zaten yamalı
  n := (length(d) - length(replace(d, '''r-LDPE 2000'',', ''))) / length('''r-LDPE 2000'',');
  IF n <> 1 THEN RAISE EXCEPTION 'YAMA %: % eşleşme (1 bekleniyordu)', p_fn, n; END IF;
  EXECUTE replace(d, '''r-LDPE 2000'',', '''r-LDPE 2000'', ''r-LDPE 2001'',');
END $$;

SELECT pg_temp.yama('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)'::regprocedure);
SELECT pg_temp.yama('csr_hammadde.form_uretim_aktar_test(bigint,text)'::regprocedure);

-- Doğrulama: katalog + iki fonksiyon
SELECT CASE WHEN
    (SELECT count(*) FROM csr_hammadde.d_urun_kodlari WHERE kod='r-LDPE 2001' AND ara=false) = 1
    AND strpos(pg_get_functiondef('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)'::regprocedure), '''r-LDPE 2001''') > 0
    AND strpos(pg_get_functiondef('csr_hammadde.form_uretim_aktar_test(bigint,text)'::regprocedure), '''r-LDPE 2001''') > 0
  THEN 'CSR_28_OK' ELSE 'CSR_28_HATA' END AS sonuc,
  (SELECT count(*) FROM csr_hammadde.d_urun_kodlari) AS katalog_kod_sayisi;

COMMIT;
