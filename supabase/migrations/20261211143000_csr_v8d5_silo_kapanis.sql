BEGIN;
DO $patch$
DECLARE
  fn regprocedure := 'public.csr_d_silo_kapat(uuid,text,numeric,text,text,boolean)'::regprocedure;
  current_body text;
  expected_body text := $oldbody$
DECLARE k csr_hammadde.d_silo_kapanislar%ROWTYPE; b numeric; g numeric; c numeric; son timestamptz; neden text:=nullif(btrim(p_gerekce),'');
BEGIN
 IF NOT coalesce(csr_hammadde.d_depo_yetki(),false) THEN RAISE EXCEPTION 'Silo kapatma yetkiniz yok' USING ERRCODE='42501'; END IF;
 IF p_istek_id IS NULL OR p_bos_onayi IS DISTINCT FROM true OR p_beklenen_kg IS NULL OR p_beklenen_kg<=0 OR p_beklenen_kg>=1000000000 OR p_beklenen_kg::text IN ('NaN','Infinity','-Infinity') OR p_imza IS NULL OR neden IS NULL OR length(neden)>1000 OR NOT EXISTS(SELECT 1 FROM csr_hammadde.d_urun_kodlari WHERE kod=p_kod) THEN RAISE EXCEPTION 'Gecersiz silo kapanis bilgileri'; END IF;
 PERFORM csr_hammadde.d_kilit();
 SELECT * INTO k FROM csr_hammadde.d_silo_kapanislar WHERE istek_id=p_istek_id;
 IF FOUND THEN
  IF k.yapan_uid IS DISTINCT FROM auth.uid() OR k.kod IS DISTINCT FROM p_kod OR k.kalan_kg IS DISTINCT FROM p_beklenen_kg OR k.hareket_imza IS DISTINCT FROM p_imza OR k.gerekce IS DISTINCT FROM neden THEN RAISE EXCEPTION 'Islem kimligi kullanilmis'; END IF;
  RETURN jsonb_build_object('basarili',true,'tekrar',true,'kapanis_id',k.id,'kantar_farki_kg',-k.kalan_kg,'kapanis_bakiyesi_kg',0);
 END IF;
 IF csr_hammadde.d_silo_imza() IS DISTINCT FROM p_imza THEN RAISE EXCEPTION 'Silo hareketleri degisti. Listeyi yenileyin'; END IF;
 -- All submitted but unapproved silo forms must be resolved before physical closing.
 IF EXISTS(SELECT 1 FROM csr_hammadde.form_onay_kayitlari f WHERE f.form_kodu='uretim_kayit' AND f.durum='ONAY_BEKLIYOR' AND csr_hammadde.d_kg(f.veri->'f'->>'silo_kg')>0) THEN RAISE EXCEPTION 'Onay bekleyen silo uretim formu var. Once formlari tamamlayin'; END IF;
 b:=csr_hammadde.d_bakiye('SILO',p_kod);
 IF b IS DISTINCT FROM p_beklenen_kg OR EXISTS(SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.kod<>p_kod AND csr_hammadde.d_bakiye('SILO',u.kod)<>0) THEN RAISE EXCEPTION 'Silo bakiyesi degisti veya birden fazla kod var'; END IF;
 -- Since last recorded closure; first closure covers D ledger since opening.
 SELECT max(zaman) INTO son FROM csr_hammadde.d_silo_kapanislar;
 SELECT coalesce(sum(kg),0) INTO g FROM csr_hammadde.d_girisler WHERE tur='SILO' AND kod=p_kod AND (son IS NULL OR zaman>son);
 SELECT coalesce(sum(dusulen_kg),0) INTO c FROM csr_hammadde.d_cikislar WHERE tur='SILO' AND kod=p_kod AND (son IS NULL OR zaman>son);
 IF g-c IS DISTINCT FROM b THEN RAISE EXCEPTION 'Silo hareket mutabakati gerekli'; END IF;
 INSERT INTO csr_hammadde.d_silo_kapanislar(istek_id,kod,kalan_kg,giris_kg,cikis_kg,hareket_imza,gerekce,yapan_uid) VALUES(p_istek_id,p_kod,b,g,c,p_imza,neden,auth.uid()) RETURNING * INTO k;
 IF csr_hammadde.d_bakiye('SILO',p_kod)<>0 THEN RAISE EXCEPTION 'Silo kapanis mutabakati basarisiz'; END IF;
 RETURN jsonb_build_object('basarili',true,'tekrar',false,'kapanis_id',k.id,'kantar_farki_kg',-b,'kapanis_bakiyesi_kg',0);
END $oldbody$;
  replacement_body text := $newbody$
DECLARE k csr_hammadde.d_silo_kapanislar%ROWTYPE; b numeric; g numeric; c numeric; son timestamptz; neden text:=nullif(btrim(p_gerekce),'');
BEGIN
 IF NOT coalesce(csr_hammadde.d_depo_yetki(),false) THEN RAISE EXCEPTION 'Silo kapatma yetkiniz yok' USING ERRCODE='42501'; END IF;
 IF p_istek_id IS NULL OR p_bos_onayi IS DISTINCT FROM true OR p_beklenen_kg IS NULL OR p_beklenen_kg<=0 OR p_beklenen_kg>=1000000000 OR p_beklenen_kg::text IN ('NaN','Infinity','-Infinity') OR p_imza IS NULL OR neden IS NULL OR length(neden)>1000 OR NOT EXISTS(SELECT 1 FROM csr_hammadde.d_urun_kodlari WHERE kod=p_kod) THEN RAISE EXCEPTION 'Gecersiz silo kapanis bilgileri'; END IF;
 PERFORM csr_hammadde.d_kilit();
 SELECT * INTO k FROM csr_hammadde.d_silo_kapanislar WHERE istek_id=p_istek_id;
 IF FOUND THEN
  IF k.yapan_uid IS DISTINCT FROM auth.uid() OR k.kod IS DISTINCT FROM p_kod OR k.kalan_kg IS DISTINCT FROM p_beklenen_kg OR k.hareket_imza IS DISTINCT FROM p_imza OR k.gerekce IS DISTINCT FROM neden THEN RAISE EXCEPTION 'Islem kimligi kullanilmis'; END IF;
  RETURN jsonb_build_object('basarili',true,'tekrar',true,'kapanis_id',k.id,'kantar_farki_kg',-k.kalan_kg,'kapanis_bakiyesi_kg',0);
 END IF;
 IF csr_hammadde.d_silo_imza() IS DISTINCT FROM p_imza THEN RAISE EXCEPTION 'Silo hareketleri degisti. Listeyi yenileyin'; END IF;
 -- All submitted but unapproved silo forms must be resolved before physical closing.
 IF EXISTS(SELECT 1 FROM csr_hammadde.form_onay_kayitlari f WHERE f.form_kodu='uretim_kayit' AND f.durum='ONAY_BEKLIYOR' AND csr_hammadde.d_kg(f.veri->'f'->>'silo_kg')>0 AND (f.veri->'f'->>'uretilen_urun'=p_kod OR NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.kod=f.veri->'f'->>'uretilen_urun'))) THEN RAISE EXCEPTION 'Mevcut silo urunune ait veya urun kodu belirsiz onay bekleyen uretim formu var. Once ilgili formlari tamamlayin'; END IF;
 b:=csr_hammadde.d_bakiye('SILO',p_kod);
 IF b IS DISTINCT FROM p_beklenen_kg OR EXISTS(SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.kod<>p_kod AND csr_hammadde.d_bakiye('SILO',u.kod)<>0) THEN RAISE EXCEPTION 'Silo bakiyesi degisti veya birden fazla kod var'; END IF;
 -- Since last recorded closure; first closure covers D ledger since opening.
 SELECT max(zaman) INTO son FROM csr_hammadde.d_silo_kapanislar;
 SELECT coalesce(sum(kg),0) INTO g FROM csr_hammadde.d_girisler WHERE tur='SILO' AND kod=p_kod AND (son IS NULL OR zaman>son);
 SELECT coalesce(sum(dusulen_kg),0) INTO c FROM csr_hammadde.d_cikislar WHERE tur='SILO' AND kod=p_kod AND (son IS NULL OR zaman>son);
 IF g-c IS DISTINCT FROM b THEN RAISE EXCEPTION 'Silo hareket mutabakati gerekli'; END IF;
 INSERT INTO csr_hammadde.d_silo_kapanislar(istek_id,kod,kalan_kg,giris_kg,cikis_kg,hareket_imza,gerekce,yapan_uid) VALUES(p_istek_id,p_kod,b,g,c,p_imza,neden,auth.uid()) RETURNING * INTO k;
 IF csr_hammadde.d_bakiye('SILO',p_kod)<>0 THEN RAISE EXCEPTION 'Silo kapanis mutabakati basarisiz'; END IF;
 RETURN jsonb_build_object('basarili',true,'tekrar',false,'kapanis_id',k.id,'kantar_farki_kg',-b,'kapanis_bakiyesi_kg',0);
END $newbody$;
  definition text;
BEGIN
  SELECT prosrc INTO STRICT current_body FROM pg_proc WHERE oid=fn;
  IF btrim(current_body) = btrim(replacement_body) THEN RETURN; END IF;
  IF regexp_replace(btrim(current_body), E'\\r', '', 'g') IS DISTINCT FROM regexp_replace(btrim(expected_body), E'\\r', '', 'g') THEN
    RAISE EXCEPTION 'V8D5: Canli silo fonksiyonu kaynakla eslesmiyor; degisiklik yapilmadi';
  END IF;
  definition := pg_get_functiondef(fn);
  IF strpos(definition, $needle$IF EXISTS(SELECT 1 FROM csr_hammadde.form_onay_kayitlari f WHERE f.form_kodu='uretim_kayit' AND f.durum='ONAY_BEKLIYOR' AND csr_hammadde.d_kg(f.veri->'f'->>'silo_kg')>0) THEN RAISE EXCEPTION 'Onay bekleyen silo uretim formu var. Once formlari tamamlayin'; END IF;$needle$)=0 THEN RAISE EXCEPTION 'V8D5: Beklenen kontrol bulunamadi'; END IF;
  EXECUTE replace(definition, $needle$IF EXISTS(SELECT 1 FROM csr_hammadde.form_onay_kayitlari f WHERE f.form_kodu='uretim_kayit' AND f.durum='ONAY_BEKLIYOR' AND csr_hammadde.d_kg(f.veri->'f'->>'silo_kg')>0) THEN RAISE EXCEPTION 'Onay bekleyen silo uretim formu var. Once formlari tamamlayin'; END IF;$needle$, $replacement$IF EXISTS(SELECT 1 FROM csr_hammadde.form_onay_kayitlari f WHERE f.form_kodu='uretim_kayit' AND f.durum='ONAY_BEKLIYOR' AND csr_hammadde.d_kg(f.veri->'f'->>'silo_kg')>0 AND (f.veri->'f'->>'uretilen_urun'=p_kod OR NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.kod=f.veri->'f'->>'uretilen_urun'))) THEN RAISE EXCEPTION 'Mevcut silo urunune ait veya urun kodu belirsiz onay bekleyen uretim formu var. Once ilgili formlari tamamlayin'; END IF;$replacement$);
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=fn AND prosrc LIKE '%Mevcut silo urunune ait veya urun kodu belirsiz%') THEN RAISE EXCEPTION 'V8D5: Dogrulama basarisiz'; END IF;
END;
$patch$;
COMMIT;
SELECT 'CSR_V8D5_SILO_SQL_OK' AS sonuc;
