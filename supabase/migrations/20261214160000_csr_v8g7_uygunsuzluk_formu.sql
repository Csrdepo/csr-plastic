-- V8G7: Uygunsuzluk Formu (KYS.FR.010) — İstek/Öneri sayfasından.
-- Kararlar (14.12.2026): tüm personel doldurur; vardiya amiri ONAYLAR (kaliteye gider) veya DÜZELTME İSTER (gerekçeli,
-- personel düzeltip yeniden gönderir); amir REDDEDEMEZ. Değerlendirme + sonuç (Kabul/Red/Şartlı Kabul, DÖF Gerekli/Gereksiz,
-- DÖF No) 'kalite' rolünde (Kalite sorumlusu). Kimse kendi formuna karar veremez.
-- Yalnız YENİ şema/tablo/fonksiyon; mevcut hiçbir nesne değişmez.

CREATE SCHEMA IF NOT EXISTS csr_kys;
REVOKE ALL ON SCHEMA csr_kys FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON SCHEMA csr_kys FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON SCHEMA csr_kys FROM authenticated'; END IF;
END $$;

CREATE TABLE IF NOT EXISTS csr_kys.uygunsuzluklar (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rapor_no text NOT NULL UNIQUE,
  tespit_eden_uid uuid NOT NULL,
  tespit_eden text NOT NULL,
  uygunsuzluk_tarihi date NOT NULL,
  surecler text[] NOT NULL,
  tanim text NOT NULL CHECK (length(btrim(tanim)) BETWEEN 3 AND 4000),
  duzeltici_faaliyet text CHECK (length(coalesce(duzeltici_faaliyet,'')) <= 4000),
  durum text NOT NULL DEFAULT 'AMIR_ONAYI' CHECK (durum IN ('AMIR_ONAYI','DUZELTME','KALITE','KAPANDI')),
  amir_onaylayan_uid uuid, amir_onay_zamani timestamptz,
  duzeltme_isteyen_uid uuid, duzeltme_gerekcesi text CHECK (length(coalesce(duzeltme_gerekcesi,'')) <= 2000),
  degerlendirme text CHECK (length(coalesce(degerlendirme,'')) <= 6000),
  sonuc text CHECK (sonuc IN ('KABUL','RED','SARTLI_KABUL')),
  dof text CHECK (dof IN ('GEREKLI','GEREKSIZ')),
  dof_no text CHECK (length(coalesce(dof_no,'')) <= 100),
  degerlendiren_uid uuid, degerlendirme_zamani timestamptz,
  surum integer NOT NULL DEFAULT 1,
  olusturma_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  guncelleme_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT uyg_surec_gecerli CHECK (cardinality(surecler) BETWEEN 1 AND 10 AND surecler <@ ARRAY['KALITE','URETIM','SATIN_ALMA','BAKIM_YRD','CEVRE_ATIK','SATIS','IK','DEPO_LOJISTIK','IDARI','ISG']::text[]),
  CONSTRAINT uyg_kapanis CHECK (durum <> 'KAPANDI' OR (sonuc IS NOT NULL AND dof IS NOT NULL AND length(btrim(coalesce(degerlendirme,''))) > 0
    AND (dof <> 'GEREKLI' OR length(btrim(coalesce(dof_no,''))) > 0) AND degerlendiren_uid IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS uygunsuzluklar_kisi ON csr_kys.uygunsuzluklar(tespit_eden_uid, id DESC);
CREATE INDEX IF NOT EXISTS uygunsuzluklar_durum ON csr_kys.uygunsuzluklar(durum, id DESC);

CREATE TABLE IF NOT EXISTS csr_kys.uygunsuzluk_gecmisi (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uygunsuzluk_id bigint NOT NULL REFERENCES csr_kys.uygunsuzluklar(id),
  islem text NOT NULL CHECK (islem IN ('GONDERILDI','YENIDEN_GONDERILDI','AMIR_ONAYLADI','DUZELTME_ISTENDI','DEGERLENDIRILDI')),
  yapan_uid uuid NOT NULL,
  gerekce text,
  zaman timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- Rapor no: kağıttaki gibi AAYYYY-sıra (ör. 022025-3), ay içinde sıra.
CREATE TABLE IF NOT EXISTS csr_kys.rapor_sayac (donem text PRIMARY KEY, son integer NOT NULL);

ALTER TABLE csr_kys.uygunsuzluklar ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_kys.uygunsuzluk_gecmisi ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_kys.rapor_sayac ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_kys.uygunsuzluklar, csr_kys.uygunsuzluk_gecmisi, csr_kys.rapor_sayac FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_kys.uygunsuzluklar, csr_kys.uygunsuzluk_gecmisi, csr_kys.rapor_sayac FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_kys.uygunsuzluklar, csr_kys.uygunsuzluk_gecmisi, csr_kys.rapor_sayac FROM authenticated'; END IF;
END $$;

CREATE OR REPLACE FUNCTION csr_kys.d_ben() RETURNS TABLE(uid uuid, rol text, ad text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT a.kullanici_uid, a.rol, a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid=auth.uid() AND auth.uid() IS NOT NULL LIMIT 1
$$;

-- Tüm kayıtları görebilenler: kalite, vardiya amirleri, üst yönetim, sistem sahibi.
CREATE OR REPLACE FUNCTION csr_kys.d_tumunu_gorur(p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_rol IN ('kalite','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi')
$$;

CREATE OR REPLACE FUNCTION csr_kys.d_json(u csr_kys.uygunsuzluklar) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT to_jsonb(u) || jsonb_build_object(
    'amir_onaylayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.amir_onaylayan_uid),
    'duzeltme_isteyen', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.duzeltme_isteyen_uid),
    'degerlendiren', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.degerlendiren_uid),
    'kalite_adlari', (SELECT coalesce(jsonb_agg(DISTINCT gorunen_isim),'[]') FROM csr_yetki.atamalar WHERE rol='kalite'),
    'gecmis', (SELECT coalesce(jsonb_agg(jsonb_build_object('islem',g.islem,'yapan',a.gorunen_isim,'gerekce',g.gerekce,'zaman',g.zaman) ORDER BY g.id),'[]')
                 FROM csr_kys.uygunsuzluk_gecmisi g LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=g.yapan_uid WHERE g.uygunsuzluk_id=u.id))
$$;

CREATE OR REPLACE FUNCTION public.csr_uyg_profilim() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('ad',b.ad,'rol',b.rol,'amir',b.rol='vardiya_amiri','kalite',b.rol='kalite','tumu',csr_kys.d_tumunu_gorur(b.rol));
END $$;

-- Yeni bildirim (p_id NULL) veya DÜZELTME istenen bildirimi düzeltip yeniden gönderme (sahibi, güncel sürüm).
CREATE OR REPLACE FUNCTION public.csr_uyg_kaydet(p_veri jsonb, p_id bigint DEFAULT NULL, p_surum integer DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar; v jsonb := coalesce(p_veri,'{}'); s text[]; t date; d text; n integer;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(v)<>'object' THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  BEGIN t := (v->>'uygunsuzluk_tarihi')::date; EXCEPTION WHEN others THEN t := NULL; END;
  IF t IS NULL THEN RAISE EXCEPTION 'Uygunsuzluk tarihini girin'; END IF;
  IF t > (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date THEN RAISE EXCEPTION 'Uygunsuzluk tarihi ileri bir tarih olamaz'; END IF;
  SELECT coalesce(array_agg(DISTINCT x),'{}') INTO s FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(v->'surecler')='array' THEN v->'surecler' ELSE '[]' END) x;
  IF cardinality(s)=0 THEN RAISE EXCEPTION 'Tespit edilen süreci seçin'; END IF;
  IF NOT s <@ ARRAY['KALITE','URETIM','SATIN_ALMA','BAKIM_YRD','CEVRE_ATIK','SATIS','IK','DEPO_LOJISTIK','IDARI','ISG']::text[] THEN RAISE EXCEPTION 'Geçersiz süreç seçimi'; END IF;
  IF length(btrim(coalesce(v->>'tanim','')))<3 THEN RAISE EXCEPTION 'Uygunsuzluk tanımını yazın'; END IF;
  IF p_id IS NULL THEN
    d := to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','MMYYYY');
    INSERT INTO csr_kys.rapor_sayac(donem,son) VALUES (d,1) ON CONFLICT (donem) DO UPDATE SET son=csr_kys.rapor_sayac.son+1 RETURNING son INTO n;
    INSERT INTO csr_kys.uygunsuzluklar(rapor_no,tespit_eden_uid,tespit_eden,uygunsuzluk_tarihi,surecler,tanim,duzeltici_faaliyet)
    VALUES (d||'-'||n,b.uid,b.ad,t,s,btrim(v->>'tanim'),nullif(btrim(v->>'duzeltici_faaliyet'),'')) RETURNING * INTO u;
    INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid) VALUES (u.id,'GONDERILDI',b.uid);
  ELSE
    SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
    IF NOT FOUND OR u.tespit_eden_uid<>b.uid THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    IF u.durum<>'DUZELTME' THEN RAISE EXCEPTION 'Yalnız düzeltme istenen form değiştirilebilir'; END IF;
    IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
    UPDATE csr_kys.uygunsuzluklar SET uygunsuzluk_tarihi=t,surecler=s,tanim=btrim(v->>'tanim'),duzeltici_faaliyet=nullif(btrim(v->>'duzeltici_faaliyet'),''),
      durum='AMIR_ONAYI',surum=surum+1,guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
    INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid) VALUES (u.id,'YENIDEN_GONDERILDI',b.uid);
  END IF;
  RETURN csr_kys.d_json(u);
END $$;

-- Amir kararı: ONAYLA (kaliteye) veya DUZELTME (gerekçeli). Ret yok.
CREATE OR REPLACE FUNCTION public.csr_uyg_amir_karar(p_id bigint, p_surum integer, p_karar text, p_gerekce text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar; g text := nullif(btrim(p_gerekce),'');
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL OR b.rol<>'vardiya_amiri' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_karar NOT IN ('ONAYLA','DUZELTME') THEN RAISE EXCEPTION 'Geçersiz karar'; END IF;
  IF p_karar='DUZELTME' AND g IS NULL THEN RAISE EXCEPTION 'Düzeltme istemek için gerekçe yazın'; END IF;
  SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF u.tespit_eden_uid=b.uid THEN RAISE EXCEPTION 'Kendi formunuza karar veremezsiniz'; END IF;
  IF u.durum<>'AMIR_ONAYI' THEN RAISE EXCEPTION 'Bu form amir onayı beklemiyor'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  IF p_karar='ONAYLA' THEN
    UPDATE csr_kys.uygunsuzluklar SET durum='KALITE',amir_onaylayan_uid=b.uid,amir_onay_zamani=clock_timestamp(),surum=surum+1,guncelleme_zamani=clock_timestamp()
     WHERE id=u.id RETURNING * INTO u;
    INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid,gerekce) VALUES (u.id,'AMIR_ONAYLADI',b.uid,g);
  ELSE
    UPDATE csr_kys.uygunsuzluklar SET durum='DUZELTME',duzeltme_isteyen_uid=b.uid,duzeltme_gerekcesi=g,surum=surum+1,guncelleme_zamani=clock_timestamp()
     WHERE id=u.id RETURNING * INTO u;
    INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid,gerekce) VALUES (u.id,'DUZELTME_ISTENDI',b.uid,g);
  END IF;
  RETURN csr_kys.d_json(u);
END $$;

-- Kalite değerlendirmesi: değerlendirme + sonuç + DÖF; form kapanır.
CREATE OR REPLACE FUNCTION public.csr_uyg_degerlendir(p_id bigint, p_surum integer, p_degerlendirme text, p_sonuc text, p_dof text, p_dof_no text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL OR b.rol<>'kalite' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_degerlendirme,'')))=0 THEN RAISE EXCEPTION 'Değerlendirmeyi yazın'; END IF;
  IF p_sonuc IS NULL OR p_sonuc NOT IN ('KABUL','RED','SARTLI_KABUL') THEN RAISE EXCEPTION 'Sonucu seçin (Kabul / Red / Şartlı Kabul)'; END IF;
  IF p_dof IS NULL OR p_dof NOT IN ('GEREKLI','GEREKSIZ') THEN RAISE EXCEPTION 'DÖF gerekli mi seçin'; END IF;
  IF p_dof='GEREKLI' AND length(btrim(coalesce(p_dof_no,'')))=0 THEN RAISE EXCEPTION 'DÖF No yazın'; END IF;
  SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF u.tespit_eden_uid=b.uid THEN RAISE EXCEPTION 'Kendi formunuzu değerlendiremezsiniz'; END IF;
  IF u.durum<>'KALITE' THEN RAISE EXCEPTION 'Bu form değerlendirme beklemiyor'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  UPDATE csr_kys.uygunsuzluklar SET durum='KAPANDI',degerlendirme=btrim(p_degerlendirme),sonuc=p_sonuc,dof=p_dof,
    dof_no=CASE WHEN p_dof='GEREKLI' THEN btrim(p_dof_no) END,degerlendiren_uid=b.uid,degerlendirme_zamani=clock_timestamp(),
    surum=surum+1,guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
  INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid) VALUES (u.id,'DEGERLENDIRILDI',b.uid);
  RETURN csr_kys.d_json(u);
END $$;

-- Liste: BENIM; BEKLEYEN (amir: AMIR_ONAYI, kalite: KALITE; kendi formu hariç); TUMU (tarih aralığı, görme yetkisi olanlar).
CREATE OR REPLACE FUNCTION public.csr_uyg_listesi(p_mod text, p_baslangic date DEFAULT NULL, p_bitis date DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_mod='BENIM' THEN
    SELECT coalesce(jsonb_agg(csr_kys.d_json(u) ORDER BY u.id DESC),'[]') INTO r
      FROM (SELECT * FROM csr_kys.uygunsuzluklar WHERE tespit_eden_uid=b.uid ORDER BY id DESC LIMIT 100) u;
  ELSIF p_mod='BEKLEYEN' THEN
    IF b.rol NOT IN ('vardiya_amiri','kalite') THEN RETURN '[]'; END IF;
    SELECT coalesce(jsonb_agg(csr_kys.d_json(u) ORDER BY u.id),'[]') INTO r FROM csr_kys.uygunsuzluklar u
     WHERE u.tespit_eden_uid<>b.uid AND u.durum = CASE WHEN b.rol='kalite' THEN 'KALITE' ELSE 'AMIR_ONAYI' END;
  ELSIF p_mod='TUMU' THEN
    IF NOT csr_kys.d_tumunu_gorur(b.rol) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis<p_baslangic OR p_bitis-p_baslangic>370 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı'; END IF;
    SELECT coalesce(jsonb_agg(csr_kys.d_json(u) ORDER BY u.id DESC),'[]') INTO r FROM csr_kys.uygunsuzluklar u
     WHERE u.uygunsuzluk_tarihi BETWEEN p_baslangic AND p_bitis;
  ELSE RAISE EXCEPTION 'Geçersiz liste'; END IF;
  RETURN r;
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_kys.d_ben()','csr_kys.d_tumunu_gorur(text)','csr_kys.d_json(csr_kys.uygunsuzluklar)',
      'public.csr_uyg_profilim()','public.csr_uyg_kaydet(jsonb,bigint,integer)','public.csr_uyg_amir_karar(bigint,integer,text,text)',
      'public.csr_uyg_degerlendir(bigint,integer,text,text,text,text)','public.csr_uyg_listesi(text,date,date)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
      IF f LIKE 'public.%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
      ELSE EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f); END IF;
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT has_function_privilege('authenticated','public.csr_uyg_degerlendir(bigint,integer,text,text,text,text)','EXECUTE')
     OR has_function_privilege('anon','public.csr_uyg_kaydet(jsonb,bigint,integer)','EXECUTE')
     OR has_schema_privilege('authenticated','csr_kys','USAGE')
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='csr_kys.uygunsuzluklar'::regclass) THEN
    RAISE EXCEPTION 'V8G7 yetki dogrulamasi basarisiz'; END IF;
END $$;

SELECT 'CSR_V8G7_UYGUNSUZLUK_OK' AS sonuc;
