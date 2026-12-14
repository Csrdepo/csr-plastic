-- V8G5: İnsan Kaynakları — İzin Talep Formu (İK.FR.004) ve onay zinciri.
-- Kararlar (DEGISIKLIK-GECMISI-QR.md, 13.12.2026): personel kendisi doldurur; ilk onay role göre, son onay İK.
--   mekanik_bakim / elektrik_bakim            -> bakim_sefi                      -> insan_kaynaklari
--   aritma_operatoru                          -> aritma_sefi                     -> insan_kaynaklari
--   bakim_sefi / aritma_sefi / vardiya_amiri  -> vardiya_izleme|vardiya_sevkiyat -> insan_kaynaklari
--   vardiya_izleme / vardiya_sevkiyat         -> diğer üst yönetim (kendisi değil)-> insan_kaynaklari
--   insan_kaynaklari                          -> vardiya_izleme (TEK ADIM)
--   diğer herkes                              -> vardiya_amiri                   -> insan_kaynaklari
-- Kimse kendi talebini onaylayamaz. Ret ve revize gerekçelidir. Kalan izin günü takibi yok.
-- Yalnız YENİ şema/tablo/fonksiyon; mevcut hiçbir nesne değişmez. İstek/Öneri tablosuna dokunulmaz.

CREATE SCHEMA IF NOT EXISTS csr_ik;
REVOKE ALL ON SCHEMA csr_ik FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON SCHEMA csr_ik FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON SCHEMA csr_ik FROM authenticated'; END IF;
END $$;

CREATE TABLE IF NOT EXISTS csr_ik.izin_talepleri (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  talep_eden_uid uuid NOT NULL,
  talep_eden_rol text NOT NULL,
  ad_soyad text NOT NULL CHECK (length(btrim(ad_soyad)) BETWEEN 1 AND 200),
  sicil_no text, birim text, gorev text, ise_giris date, telefon text, eposta text, lokasyon text,
  vekil text, vekil_iletisim text,
  izin_turu text NOT NULL CHECK (izin_turu IN ('YILLIK','UCRETSIZ','RAPORLU','MAZERET','DOGUM','BABALIK','EVLILIK','OLUM','DIGER')),
  izin_turu_diger text,
  baslangic timestamp NOT NULL,
  bitis timestamp NOT NULL,
  sure_gun integer NOT NULL DEFAULT 0 CHECK (sure_gun BETWEEN 0 AND 366),
  sure_saat numeric NOT NULL DEFAULT 0 CHECK (sure_saat >= 0 AND sure_saat < 24),
  donus_tarihi date,
  gerekce text, izin_iletisim text,
  ekler text[] NOT NULL DEFAULT '{}',
  ek_diger text,
  durum text NOT NULL DEFAULT 'ILK_ONAY' CHECK (durum IN ('ILK_ONAY','SON_ONAY','ONAYLANDI','REDDEDILDI','REVIZE')),
  ilk_onay_rolleri text[] NOT NULL,
  son_onay_rolleri text[] NOT NULL,
  ilk_onaylayan_uid uuid, ilk_onay_zamani timestamptz,
  son_onaylayan_uid uuid, son_onay_zamani timestamptz,
  karar_veren_uid uuid, karar_gerekcesi text,
  surum integer NOT NULL DEFAULT 1,
  olusturma_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  guncelleme_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT izin_tarih_sirasi CHECK (bitis > baslangic),
  CONSTRAINT izin_sure_var CHECK (sure_gun > 0 OR sure_saat > 0),
  CONSTRAINT izin_diger_aciklama CHECK (izin_turu <> 'DIGER' OR length(btrim(coalesce(izin_turu_diger,''))) > 0),
  CONSTRAINT izin_ekler CHECK (ekler <@ ARRAY['SAGLIK_RAPORU','RESMI_EVRAK','DIGER']::text[]),
  CONSTRAINT izin_metin_uzunluk CHECK (length(coalesce(gerekce,'')) <= 2000 AND length(coalesce(karar_gerekcesi,'')) <= 2000
    AND length(coalesce(izin_iletisim,'')) <= 500 AND length(coalesce(sicil_no,'')||coalesce(birim,'')||coalesce(gorev,'')||coalesce(telefon,'')
    ||coalesce(eposta,'')||coalesce(lokasyon,'')||coalesce(vekil,'')||coalesce(vekil_iletisim,'')||coalesce(izin_turu_diger,'')||coalesce(ek_diger,'')) <= 2000)
);
CREATE INDEX IF NOT EXISTS izin_talepleri_kisi ON csr_ik.izin_talepleri(talep_eden_uid, id DESC);
CREATE INDEX IF NOT EXISTS izin_talepleri_durum ON csr_ik.izin_talepleri(durum, id DESC);

CREATE TABLE IF NOT EXISTS csr_ik.izin_gecmisi (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  talep_id bigint NOT NULL REFERENCES csr_ik.izin_talepleri(id),
  islem text NOT NULL CHECK (islem IN ('GONDERILDI','YENIDEN_GONDERILDI','ILK_ONAY','SON_ONAY','REDDEDILDI','REVIZE')),
  yapan_uid uuid NOT NULL,
  gerekce text,
  zaman timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS izin_gecmisi_talep ON csr_ik.izin_gecmisi(talep_id, id);

ALTER TABLE csr_ik.izin_talepleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_ik.izin_gecmisi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_ik.izin_talepleri, csr_ik.izin_gecmisi FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_ik.izin_talepleri, csr_ik.izin_gecmisi FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_ik.izin_talepleri, csr_ik.izin_gecmisi FROM authenticated'; END IF;
END $$;

-- Oturumdaki kişinin rolü (tek rol) ve adı.
CREATE OR REPLACE FUNCTION csr_ik.d_ben() RETURNS TABLE(uid uuid, rol text, ad text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT a.kullanici_uid, a.rol, a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid=auth.uid() AND auth.uid() IS NOT NULL LIMIT 1
$$;

-- Onay yolu: talep edenin rolüne göre ilk ve son onay rolleri ('{}' = tek adım).
CREATE OR REPLACE FUNCTION csr_ik.d_onay_yolu(p_rol text, OUT ilk text[], OUT son text[])
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE
           WHEN p_rol IN ('mekanik_bakim','elektrik_bakim') THEN ARRAY['bakim_sefi']
           WHEN p_rol = 'aritma_operatoru' THEN ARRAY['aritma_sefi']
           WHEN p_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat') THEN ARRAY['vardiya_izleme','vardiya_sevkiyat']
           WHEN p_rol = 'insan_kaynaklari' THEN ARRAY['vardiya_izleme']
           ELSE ARRAY['vardiya_amiri'] END,
         CASE WHEN p_rol = 'insan_kaynaklari' THEN ARRAY[]::text[] ELSE ARRAY['insan_kaynaklari'] END
$$;

-- Arşivi (tüm talepler) görebilenler: İK, üst yönetim, sistem sahibi.
CREATE OR REPLACE FUNCTION csr_ik.d_arsiv_rolu(p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_rol IN ('insan_kaynaklari','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi')
$$;

-- Bu kişi bu talebin şu anki adımını onaylayabilir mi?
CREATE OR REPLACE FUNCTION csr_ik.d_onaylayabilir(t csr_ik.izin_talepleri, p_uid uuid, p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_uid IS NOT NULL AND p_uid <> t.talep_eden_uid AND (
    (t.durum='ILK_ONAY' AND p_rol = ANY(t.ilk_onay_rolleri)) OR
    (t.durum='SON_ONAY' AND p_rol = ANY(t.son_onay_rolleri)))
$$;

-- Görebilir mi: sahibi, bu talebin onay rollerinden biri, arşiv rolü.
CREATE OR REPLACE FUNCTION csr_ik.d_gorebilir(t csr_ik.izin_talepleri, p_uid uuid, p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_uid IS NOT NULL AND (p_uid = t.talep_eden_uid OR csr_ik.d_arsiv_rolu(p_rol)
    OR p_rol = ANY(t.ilk_onay_rolleri) OR p_rol = ANY(t.son_onay_rolleri))
$$;

CREATE OR REPLACE FUNCTION csr_ik.d_json(t csr_ik.izin_talepleri) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT to_jsonb(t) || jsonb_build_object(
    'ilk_onaylayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=t.ilk_onaylayan_uid),
    'son_onaylayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=t.son_onaylayan_uid),
    'karar_veren', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=t.karar_veren_uid),
    'talep_eden_rol_adi', (SELECT ad FROM csr_yetki.roller WHERE kod=t.talep_eden_rol),
    'ilk_onay_adlari', (SELECT coalesce(jsonb_agg(DISTINCT a.gorunen_isim),'[]') FROM csr_yetki.atamalar a WHERE a.rol=ANY(t.ilk_onay_rolleri) AND a.kullanici_uid<>t.talep_eden_uid),
    'son_onay_adlari', (SELECT coalesce(jsonb_agg(DISTINCT a.gorunen_isim),'[]') FROM csr_yetki.atamalar a WHERE a.rol=ANY(t.son_onay_rolleri) AND a.kullanici_uid<>t.talep_eden_uid),
    'gecmis', (SELECT coalesce(jsonb_agg(jsonb_build_object('islem',g.islem,'yapan',a.gorunen_isim,'gerekce',g.gerekce,'zaman',g.zaman) ORDER BY g.id),'[]')
                 FROM csr_ik.izin_gecmisi g LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=g.yapan_uid WHERE g.talep_id=t.id))
$$;

-- Ekran için: kim olduğum, onay yolum, onaycı/arşiv yetkim.
CREATE OR REPLACE FUNCTION public.csr_izin_profilim() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y record;
BEGIN
  SELECT * INTO b FROM csr_ik.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_ik.d_onay_yolu(b.rol);
  RETURN jsonb_build_object('ad',b.ad,'rol',b.rol,'rol_adi',(SELECT ad FROM csr_yetki.roller WHERE kod=b.rol),
    'eposta',(SELECT email FROM auth.users WHERE id=b.uid),
    'ilk_onay_adlari',(SELECT coalesce(jsonb_agg(DISTINCT a.gorunen_isim),'[]') FROM csr_yetki.atamalar a WHERE a.rol=ANY(y.ilk) AND a.kullanici_uid<>b.uid),
    'son_onay_adlari',(SELECT coalesce(jsonb_agg(DISTINCT a.gorunen_isim),'[]') FROM csr_yetki.atamalar a WHERE a.rol=ANY(y.son) AND a.kullanici_uid<>b.uid),
    'onayci', b.rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat','insan_kaynaklari'),
    'arsiv', csr_ik.d_arsiv_rolu(b.rol));
END $$;

-- Yeni talep (p_id NULL) veya REVIZE edilen talebi düzeltip yeniden gönderme (sahibi, p_surum güncel olmalı).
CREATE OR REPLACE FUNCTION public.csr_izin_kaydet(p_veri jsonb, p_id bigint DEFAULT NULL, p_surum integer DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y record; t csr_ik.izin_talepleri; v jsonb := coalesce(p_veri,'{}'); e text[];
  f_bas timestamp; f_bit timestamp;
BEGIN
  SELECT * INTO b FROM csr_ik.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(v)<>'object' THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  BEGIN
    f_bas := (v->>'baslangic')::timestamp; f_bit := (v->>'bitis')::timestamp;
  EXCEPTION WHEN others THEN RAISE EXCEPTION 'Başlangıç ve bitiş tarihini/saatini girin'; END;
  IF f_bas IS NULL OR f_bit IS NULL THEN RAISE EXCEPTION 'Başlangıç ve bitiş tarihini/saatini girin'; END IF;
  IF f_bit <= f_bas THEN RAISE EXCEPTION 'Bitiş, başlangıçtan sonra olmalı'; END IF;
  SELECT coalesce(array_agg(x),'{}') INTO e FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(v->'ekler')='array' THEN v->'ekler' ELSE '[]' END) x;
  y := csr_ik.d_onay_yolu(b.rol);
  IF p_id IS NULL THEN
    INSERT INTO csr_ik.izin_talepleri(talep_eden_uid,talep_eden_rol,ad_soyad,sicil_no,birim,gorev,ise_giris,telefon,eposta,lokasyon,vekil,vekil_iletisim,
      izin_turu,izin_turu_diger,baslangic,bitis,sure_gun,sure_saat,donus_tarihi,gerekce,izin_iletisim,ekler,ek_diger,durum,ilk_onay_rolleri,son_onay_rolleri)
    VALUES (b.uid,b.rol,b.ad,nullif(btrim(v->>'sicil_no'),''),nullif(btrim(v->>'birim'),''),nullif(btrim(v->>'gorev'),''),nullif(v->>'ise_giris','')::date,
      nullif(btrim(v->>'telefon'),''),nullif(btrim(v->>'eposta'),''),nullif(btrim(v->>'lokasyon'),''),nullif(btrim(v->>'vekil'),''),nullif(btrim(v->>'vekil_iletisim'),''),
      v->>'izin_turu',nullif(btrim(v->>'izin_turu_diger'),''),f_bas,f_bit,coalesce(nullif(v->>'sure_gun','')::integer,0),coalesce(nullif(v->>'sure_saat','')::numeric,0),
      nullif(v->>'donus_tarihi','')::date,nullif(btrim(v->>'gerekce'),''),nullif(btrim(v->>'izin_iletisim'),''),e,nullif(btrim(v->>'ek_diger'),''),
      'ILK_ONAY',y.ilk,y.son)
    RETURNING * INTO t;
    INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid) VALUES (t.id,'GONDERILDI',b.uid);
  ELSE
    SELECT * INTO t FROM csr_ik.izin_talepleri WHERE id=p_id FOR UPDATE;
    IF NOT FOUND OR t.talep_eden_uid<>b.uid THEN RAISE EXCEPTION 'Talep bulunamadı'; END IF;
    IF t.durum<>'REVIZE' THEN RAISE EXCEPTION 'Yalnız revize istenen talep düzeltilebilir'; END IF;
    IF p_surum IS DISTINCT FROM t.surum THEN RAISE EXCEPTION 'Talep başka bir yerde değişti; sayfayı yenileyin'; END IF;
    UPDATE csr_ik.izin_talepleri SET sicil_no=nullif(btrim(v->>'sicil_no'),''),birim=nullif(btrim(v->>'birim'),''),gorev=nullif(btrim(v->>'gorev'),''),
      ise_giris=nullif(v->>'ise_giris','')::date,telefon=nullif(btrim(v->>'telefon'),''),eposta=nullif(btrim(v->>'eposta'),''),lokasyon=nullif(btrim(v->>'lokasyon'),''),
      vekil=nullif(btrim(v->>'vekil'),''),vekil_iletisim=nullif(btrim(v->>'vekil_iletisim'),''),izin_turu=v->>'izin_turu',izin_turu_diger=nullif(btrim(v->>'izin_turu_diger'),''),
      baslangic=f_bas,bitis=f_bit,sure_gun=coalesce(nullif(v->>'sure_gun','')::integer,0),sure_saat=coalesce(nullif(v->>'sure_saat','')::numeric,0),
      donus_tarihi=nullif(v->>'donus_tarihi','')::date,gerekce=nullif(btrim(v->>'gerekce'),''),izin_iletisim=nullif(btrim(v->>'izin_iletisim'),''),ekler=e,
      ek_diger=nullif(btrim(v->>'ek_diger'),''),durum='ILK_ONAY',ilk_onay_rolleri=y.ilk,son_onay_rolleri=y.son,
      ilk_onaylayan_uid=NULL,ilk_onay_zamani=NULL,son_onaylayan_uid=NULL,son_onay_zamani=NULL,karar_veren_uid=NULL,karar_gerekcesi=NULL,
      surum=surum+1,guncelleme_zamani=clock_timestamp()
     WHERE id=t.id RETURNING * INTO t;
    INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid) VALUES (t.id,'YENIDEN_GONDERILDI',b.uid);
  END IF;
  RETURN csr_ik.d_json(t);
END $$;

-- Karar: ONAYLA / REDDET / REVIZE (ret ve revize gerekçeli). Kendi talebine karar verilemez.
CREATE OR REPLACE FUNCTION public.csr_izin_karar(p_id bigint, p_surum integer, p_karar text, p_gerekce text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; t csr_ik.izin_talepleri; g text := nullif(btrim(p_gerekce),'');
BEGIN
  SELECT * INTO b FROM csr_ik.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_karar NOT IN ('ONAYLA','REDDET','REVIZE') THEN RAISE EXCEPTION 'Geçersiz karar'; END IF;
  IF p_karar<>'ONAYLA' AND g IS NULL THEN RAISE EXCEPTION 'Reddetmek veya revize istemek için gerekçe yazın'; END IF;
  IF length(coalesce(g,''))>2000 THEN RAISE EXCEPTION 'Gerekçe çok uzun'; END IF;
  SELECT * INTO t FROM csr_ik.izin_talepleri WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Talep bulunamadı'; END IF;
  IF t.talep_eden_uid=b.uid THEN RAISE EXCEPTION 'Kendi izin talebinize karar veremezsiniz'; END IF;
  IF NOT csr_ik.d_onaylayabilir(t,b.uid,b.rol) THEN RAISE EXCEPTION 'Bu talep sizin onayınızı beklemiyor' USING ERRCODE='42501'; END IF;
  IF p_surum IS DISTINCT FROM t.surum THEN RAISE EXCEPTION 'Talep başka bir yerde değişti; sayfayı yenileyin'; END IF;
  IF p_karar='ONAYLA' THEN
    IF t.durum='ILK_ONAY' THEN
      UPDATE csr_ik.izin_talepleri SET ilk_onaylayan_uid=b.uid,ilk_onay_zamani=clock_timestamp(),
        durum=CASE WHEN cardinality(son_onay_rolleri)=0 THEN 'ONAYLANDI' ELSE 'SON_ONAY' END,surum=surum+1,guncelleme_zamani=clock_timestamp()
       WHERE id=t.id RETURNING * INTO t;
      INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid,gerekce) VALUES (t.id,'ILK_ONAY',b.uid,g);
    ELSE
      UPDATE csr_ik.izin_talepleri SET son_onaylayan_uid=b.uid,son_onay_zamani=clock_timestamp(),durum='ONAYLANDI',surum=surum+1,guncelleme_zamani=clock_timestamp()
       WHERE id=t.id RETURNING * INTO t;
      INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid,gerekce) VALUES (t.id,'SON_ONAY',b.uid,g);
    END IF;
  ELSE
    UPDATE csr_ik.izin_talepleri SET durum=CASE WHEN p_karar='REDDET' THEN 'REDDEDILDI' ELSE 'REVIZE' END,karar_veren_uid=b.uid,karar_gerekcesi=g,
      surum=surum+1,guncelleme_zamani=clock_timestamp() WHERE id=t.id RETURNING * INTO t;
    INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid,gerekce) VALUES (t.id,CASE WHEN p_karar='REDDET' THEN 'REDDEDILDI' ELSE 'REVIZE' END,b.uid,g);
  END IF;
  RETURN csr_ik.d_json(t);
END $$;

-- Liste: BENIM (kendi talepleri), ONAY (onayımı bekleyenler), ARSIV (İK/üst yönetim: tarih aralığı, başlangıç tarihine göre).
CREATE OR REPLACE FUNCTION public.csr_izin_listesi(p_mod text, p_baslangic date DEFAULT NULL, p_bitis date DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_ik.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_mod='BENIM' THEN
    SELECT coalesce(jsonb_agg(csr_ik.d_json(t) ORDER BY t.id DESC),'[]') INTO r
      FROM (SELECT * FROM csr_ik.izin_talepleri WHERE talep_eden_uid=b.uid ORDER BY id DESC LIMIT 100) t;
  ELSIF p_mod='ONAY' THEN
    SELECT coalesce(jsonb_agg(csr_ik.d_json(t) ORDER BY t.id),'[]') INTO r
      FROM csr_ik.izin_talepleri t WHERE t.durum IN ('ILK_ONAY','SON_ONAY') AND csr_ik.d_onaylayabilir(t,b.uid,b.rol);
  ELSIF p_mod='ARSIV' THEN
    IF NOT csr_ik.d_arsiv_rolu(b.rol) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis<p_baslangic OR p_bitis-p_baslangic>370 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı'; END IF;
    SELECT coalesce(jsonb_agg(csr_ik.d_json(t) ORDER BY t.baslangic DESC, t.id DESC),'[]') INTO r
      FROM csr_ik.izin_talepleri t WHERE t.baslangic::date <= p_bitis AND t.bitis::date >= p_baslangic;
  ELSE RAISE EXCEPTION 'Geçersiz liste'; END IF;
  RETURN r;
END $$;

-- Yetkiler: csr_ik yardımcıları kapalı; yalnız 4 public RPC oturumlu kullanıcıya (içeride kontrol var).
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_ik.d_ben()','csr_ik.d_onay_yolu(text)','csr_ik.d_arsiv_rolu(text)',
      'csr_ik.d_onaylayabilir(csr_ik.izin_talepleri,uuid,text)','csr_ik.d_gorebilir(csr_ik.izin_talepleri,uuid,text)','csr_ik.d_json(csr_ik.izin_talepleri)',
      'public.csr_izin_profilim()','public.csr_izin_kaydet(jsonb,bigint,integer)','public.csr_izin_karar(bigint,integer,text,text)','public.csr_izin_listesi(text,date,date)'] LOOP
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
  IF NOT has_function_privilege('authenticated','public.csr_izin_karar(bigint,integer,text,text)','EXECUTE')
     OR has_function_privilege('anon','public.csr_izin_kaydet(jsonb,bigint,integer)','EXECUTE')
     OR has_schema_privilege('authenticated','csr_ik','USAGE')
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='csr_ik.izin_talepleri'::regclass) THEN
    RAISE EXCEPTION 'V8G5 yetki dogrulamasi basarisiz'; END IF;
END $$;

SELECT 'CSR_V8G5_IK_IZIN_OK' AS sonuc;
