-- V8E.3 - QR oncesi (QR'siz) acik ara urun cuvallarini URETIM personeli kapatir.
--
-- QR DOLDU ile ayni yol: kapatilan kg ile BigBag otomatik olusur (kaynak ARA URUN,
-- TESLIM_BEKLIYOR, bolgesiz); depo yalniz "Fiziksel Teslim" ekraninda bolge verir.
-- Yetki: QR cuvali DOLDU isaretleyebilen kullanicilar (uretim operatoru, vardiya amiri, sistem sahibi).
-- Depo kullanicisinin eski kapatma fonksiyonu (csr_d_ara_kapat) degismez.
-- Mevcut fonksiyonda yalniz isaretli parca eklenir (/*V8E3*/). Tekrar calistirmak guvenlidir.
BEGIN;

DO $on$
BEGIN
  IF to_regprocedure('csr_hammadde.d_qr_bigbag_aktar(bigint)') IS NULL THEN
    RAISE EXCEPTION 'V8E.3: once V8E.1 (QR cuval akisi) uygulanmali';
  END IF;
END $on$;

-- Islem ici gecici izin: BigBag trigger'i yalniz bu izinle bu yola girer.
CREATE TABLE IF NOT EXISTS csr_hammadde.d_eski_kapat_izni (
  tx bigint NOT NULL,
  seri_no text NOT NULL,
  kod text NOT NULL,
  beklenen_kg numeric NOT NULL,
  tartim_kg numeric NOT NULL,
  istek_id uuid NOT NULL,
  gerekce text NOT NULL,
  yapan_uid uuid NOT NULL,
  PRIMARY KEY (tx, seri_no)
);
ALTER TABLE csr_hammadde.d_eski_kapat_izni ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_hammadde.d_eski_kapat_izni FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE csr_hammadde.d_eski_kapat_izni FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON TABLE csr_hammadde.d_eski_kapat_izni FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON TABLE csr_hammadde.d_eski_kapat_izni FROM authenticated; END IF;
END $r$;

-- BigBag trigger'inin eski cuval yolu. Yalniz d_bigbag_aktar icinden, gecerli izinle.
CREATE OR REPLACE FUNCTION csr_hammadde.d_eski_ara_bigbag_aktar(p_bigbag_id bigint) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  b public.bigbag_kayitlari%ROWTYPE;
  z csr_hammadde.d_eski_kapat_izni%ROWTYPE;
  acik numeric;
  v_vardiya smallint;
BEGIN
  SELECT * INTO STRICT b FROM public.bigbag_kayitlari WHERE id=p_bigbag_id;
  SELECT * INTO z FROM csr_hammadde.d_eski_kapat_izni
   WHERE tx=txid_current() AND seri_no=b.seri_no AND yapan_uid IS NOT DISTINCT FROM auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Eski ara urun cuvali yalniz kontrollu kapatma ile BigBag olur' USING ERRCODE='42501';
  END IF;
  acik := csr_hammadde.d_ara_eski_acik(b.urun_kodu);
  IF z.kod IS DISTINCT FROM b.urun_kodu OR z.tartim_kg IS DISTINCT FROM b.miktar OR z.beklenen_kg IS DISTINCT FROM acik
     OR acik <= 0 OR b.durum IS DISTINCT FROM 'DEPO SEVK' OR b.bigbag_bolgesi IS NOT NULL THEN
    RAISE EXCEPTION 'Eski cuval ve BigBag bilgileri eslesmedi';
  END IF;
  IF (SELECT coalesce(sum(kg),0) FROM csr_hammadde.d_girisler
       WHERE tur='ARA' AND kod=b.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL) IS DISTINCT FROM acik THEN
    RAISE EXCEPTION 'Acik cuval mutabakati bozuk';
  END IF;
  INSERT INTO csr_hammadde.d_cikislar(tur,kod,dusulen_kg,tartim_kg,bigbag_id,istek_id,gerekce,yapan_uid)
  VALUES ('ARA',b.urun_kodu,acik,b.miktar,b.id,z.istek_id,z.gerekce,auth.uid());
  UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=b.id
   WHERE tur='ARA' AND kod=b.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL;
  SELECT s.vardiya::smallint INTO STRICT v_vardiya FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
  -- Fiziksel teslim depoda yapilir: TESLIM_BEKLIYOR, bolge teslimde verilir.
  INSERT INTO csr_hammadde.bigbag_uretim_teslimleri(bigbag_id,kayit_istek_id,form_satir_uid,operator_uid,uretim_gunu,vardiya,teslim_durumu,is_emri_no)
  VALUES (b.id,z.istek_id,gen_random_uuid(),auth.uid(),b.uretim_tarihi,v_vardiya,'TESLIM_BEKLIYOR',b.is_emri);
  INSERT INTO csr_hammadde.bigbag_uretim_gecmisi(bigbag_id,islem,onceki_veri,yeni_veri,gerekce,yapan_uid)
  VALUES (b.id,'STOGA_EKLENDI',NULL,
          jsonb_build_object('kaynak',b.kaynak,'kg',b.miktar,'dusulen_kg',acik,'seri_no',b.seri_no,'eski_cuval',true),
          z.gerekce,auth.uid());
END $$;

CREATE OR REPLACE FUNCTION csr_hammadde.d_eski_cuval_kapat(p_istek_id uuid, p_kod text, p_beklenen_kg numeric, p_tartim_kg numeric, p_gerekce text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  b public.bigbag_kayitlari%ROWTYPE; c csr_hammadde.d_cikislar%ROWTYPE;
  acik numeric; seri text; g text; emir text;
  gun date := ((clock_timestamp() AT TIME ZONE 'Europe/Istanbul') - interval '8 hours')::date;
BEGIN
  IF NOT (csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz')
       OR csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt')) THEN
    RAISE EXCEPTION 'Eski çuvalı kapatma yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  IF p_istek_id IS NULL OR p_beklenen_kg IS NULL OR p_beklenen_kg <= 0 OR p_beklenen_kg::text IN ('NaN','Infinity','-Infinity')
     OR p_tartim_kg IS NULL OR p_tartim_kg <= 0 OR p_tartim_kg >= 1000000000 OR p_tartim_kg::text IN ('NaN','Infinity','-Infinity')
     OR NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari WHERE kod=p_kod AND ara) THEN
    RAISE EXCEPTION 'Geçersiz çuval kapatma bilgileri.';
  END IF;
  g := nullif(btrim(p_gerekce),'');
  IF p_tartim_kg <> p_beklenen_kg AND g IS NULL THEN RAISE EXCEPTION 'Tartım farkı için gerekçe yazın.'; END IF;
  g := coalesce(g,'ESKI ARA URUN CUVALI URETIMDE KAPATILDI');
  IF length(g) > 1000 THEN RAISE EXCEPTION 'Gerekçe çok uzun.'; END IF;
  PERFORM csr_hammadde.d_kilit();
  SELECT * INTO c FROM csr_hammadde.d_cikislar WHERE istek_id=p_istek_id;
  IF FOUND THEN
    SELECT * INTO STRICT b FROM public.bigbag_kayitlari WHERE id=c.bigbag_id;
    IF c.tur<>'ARA' OR c.yapan_uid IS DISTINCT FROM auth.uid() OR c.kod IS DISTINCT FROM p_kod OR c.tartim_kg IS DISTINCT FROM p_tartim_kg THEN
      RAISE EXCEPTION 'İşlem kimliği kullanılmış.';
    END IF;
    RETURN jsonb_build_object('basarili',true,'tekrar',true,'bigbag_id',b.id,'seri_no',b.seri_no,'kg',b.miktar);
  END IF;
  acik := csr_hammadde.d_ara_eski_acik(p_kod);
  IF acik IS DISTINCT FROM p_beklenen_kg THEN RAISE EXCEPTION 'Çuval miktarı değişti. Listeyi yenileyin.'; END IF;
  SELECT string_agg(DISTINCT is_emri,'; ' ORDER BY is_emri) INTO emir FROM csr_hammadde.d_girisler
   WHERE tur='ARA' AND kod=p_kod AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL;
  seri := public.sonraki_csr_no();
  INSERT INTO csr_hammadde.d_eski_kapat_izni(tx,seri_no,kod,beklenen_kg,tartim_kg,istek_id,gerekce,yapan_uid)
  VALUES (txid_current(),seri,p_kod,p_beklenen_kg,p_tartim_kg,p_istek_id,g,auth.uid());
  INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,uretim_tarihi,is_emri,kaynak,durum,sayim_durumu)
  VALUES (seri,p_tartim_kg,p_kod,gun,emir,'ARA ÜRÜN','DEPO SEVK','Sayılmadı')
  RETURNING * INTO b;
  DELETE FROM csr_hammadde.d_eski_kapat_izni WHERE tx=txid_current() AND seri_no=seri;
  RETURN jsonb_build_object('basarili',true,'tekrar',false,'bigbag_id',b.id,'seri_no',b.seri_no,'kg',b.miktar,'uretim_tarihi',b.uretim_tarihi);
END $$;

CREATE OR REPLACE FUNCTION public.csr_qr_eski_cuval_kapat(p_istek_id uuid, p_kod text, p_beklenen_kg numeric, p_tartim_kg numeric, p_gerekce text DEFAULT NULL) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_eski_cuval_kapat(p_istek_id,p_kod,p_beklenen_kg,p_tartim_kg,p_gerekce) $$;

-- Uretim ekrani icin eski acik cuval listesi (depo yetkisi gerektirmez).
CREATE OR REPLACE FUNCTION public.csr_qr_eski_cuvallar() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT (csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz')
       OR csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt')) THEN
    RAISE EXCEPTION 'Yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('kod',u.kod,'kg',k.kg) ORDER BY u.kod)
    FROM csr_hammadde.d_urun_kodlari u CROSS JOIN LATERAL (SELECT csr_hammadde.d_ara_eski_acik(u.kod) AS kg) k
    WHERE u.ara AND k.kg > 0), '[]'::jsonb);
END $$;

-- BigBag trigger'i: eski cuval yolu (QR yolunun hemen ardindan).
DO $y$
DECLARE
  f regprocedure := 'csr_hammadde.d_bigbag_aktar()'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  eski text := 'PERFORM csr_hammadde.d_qr_bigbag_aktar(NEW.id); RETURN NEW; END IF;';
BEGIN
  IF strpos(d, '/*V8E3*/') > 0 THEN RETURN; END IF;
  IF (length(d) - length(replace(d, eski, ''))) / length(eski) <> 1 THEN
    RAISE EXCEPTION 'V8E.3: d_bigbag_aktar icinde QR yolu bulunamadi; degisiklik yapilmadi';
  END IF;
  EXECUTE replace(d, eski, eski || E'\n /*V8E3*/ IF NEW.kaynak=''ARA ÜRÜN'' AND EXISTS(SELECT 1 FROM csr_hammadde.d_eski_kapat_izni z WHERE z.tx=txid_current() AND z.seri_no=NEW.seri_no) THEN PERFORM csr_hammadde.d_eski_ara_bigbag_aktar(NEW.id); RETURN NEW; END IF;');
END $y$;

-- Yetkiler
DO $g$
DECLARE f text; r text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.d_eski_ara_bigbag_aktar(bigint)','csr_hammadde.d_eski_cuval_kapat(uuid,text,numeric,numeric,text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, r); END IF;
    END LOOP;
  END LOOP;
  FOREACH f IN ARRAY ARRAY['public.csr_qr_eski_cuval_kapat(uuid,text,numeric,numeric,text)','public.csr_qr_eski_cuvallar()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f); END IF;
  END LOOP;
END $g$;

COMMIT;
SELECT 'CSR_V8E3_ESKI_CUVAL_OK' AS sonuc;
