-- No writes to production tables. ROLLBACK also removes the temporary result table.
BEGIN;
CREATE TEMP TABLE csr_anon_probe(tablo text,sonuc text) ON COMMIT DROP;
DO $$
DECLARE t text; n boolean; r text;
BEGIN
 FOREACH t IN ARRAY ARRAY['is_emirleri','sevkiyat_formlari','sevkiyat_listeleri','bigbag_kayitlari','uretim_kayit_formlari','bakim_ariza_kayitlari','bakim_gunluk_isler','csr_push_cihazlar','ayristirma_cizelgeleri'] LOOP
  BEGIN
   PERFORM set_config('request.jwt.claim.sub','',true);
   PERFORM set_config('request.jwt.claims','{}',true);
   EXECUTE 'SET LOCAL ROLE anon';
   EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I LIMIT 1)',t) INTO n;
   EXECUTE 'RESET ROLE';
   r:=CASE WHEN n THEN 'RISK: ANON ROW READ' ELSE 'NO ROWS' END;
  EXCEPTION WHEN insufficient_privilege THEN EXECUTE 'RESET ROLE'; r:='DENIED';
  WHEN OTHERS THEN EXECUTE 'RESET ROLE'; r:='CHECK SQLSTATE '||SQLSTATE;
  END;
  INSERT INTO csr_anon_probe VALUES(t,r);
 END LOOP;
END $$;
SELECT * FROM csr_anon_probe ORDER BY tablo;
ROLLBACK;
