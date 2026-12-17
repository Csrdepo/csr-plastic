-- CSR 13: Kalite formları
--   KYS.FR.014 Numune Gönderim Formu   : depo/sevkiyat doldurur → Kalite onaylar (veya düzeltme ister).
--   KYS.FR.036 Durum Bildirim ve Değerlendirme Talep Formu : vardiya/birim sorumlusu bildirir →
--              ilgili birim (Kalite / İK / sistem sahibi) değerlendirir, Açık/Tamamlandı takip edilir.
-- Yeni şema nesneleri yalnız csr_kys içinde; mevcut tablolara dokunmaz. Erişim yalnız SECURITY DEFINER RPC'lerle.
-- Tekrar çalıştırılabilir (IF NOT EXISTS / CREATE OR REPLACE).
BEGIN;

CREATE SCHEMA IF NOT EXISTS csr_kys;

CREATE TABLE IF NOT EXISTS csr_kys.kys_formlar (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  form_no text NOT NULL CHECK (form_no IN ('KYS.FR.014','KYS.FR.036')),
  belge_no text NOT NULL UNIQUE,
  durum text NOT NULL CHECK (durum IN ('ONAY_BEKLIYOR','ONAYLANDI','DUZELTME','ACIK','TAMAMLANDI')),
  veri jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(veri)='object'),
  degerlendirme jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(degerlendirme)='object'),
  olusturan_uid uuid NOT NULL,
  olusturan text,
  karar_veren_uid uuid,
  karar_zamani timestamptz,
  surum integer NOT NULL DEFAULT 1,
  olusturma_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  guncelleme_zamani timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS kys_formlar_form_durum ON csr_kys.kys_formlar(form_no, durum, id DESC);
CREATE INDEX IF NOT EXISTS kys_formlar_kisi ON csr_kys.kys_formlar(olusturan_uid, id DESC);

CREATE TABLE IF NOT EXISTS csr_kys.kys_form_gecmisi (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  form_id bigint NOT NULL REFERENCES csr_kys.kys_formlar(id),
  islem text NOT NULL,
  yapan_uid uuid,
  gerekce text,
  zaman timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS csr_kys.kys_form_sayac (anahtar text PRIMARY KEY, son integer NOT NULL);

REVOKE ALL ON csr_kys.kys_formlar, csr_kys.kys_form_gecmisi, csr_kys.kys_form_sayac FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_kys.kys_formlar, csr_kys.kys_form_gecmisi, csr_kys.kys_form_sayac FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_kys.kys_formlar, csr_kys.kys_form_gecmisi, csr_kys.kys_form_sayac FROM authenticated'; END IF;
END $$;
ALTER TABLE csr_kys.kys_formlar ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_kys.kys_form_gecmisi ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_kys.kys_form_sayac ENABLE ROW LEVEL SECURITY;

-- Yetki (rol kodları csr_yetki.atamalar.rol)
CREATE OR REPLACE FUNCTION csr_kys.kf_yetki(p_rol text) RETURNS jsonb
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT jsonb_build_object(
    'fr014_olustur', p_rol IN ('depo_operatoru','depo_sefi','depo_lojistik','vardiya_sevkiyat','vardiya_amiri','kalite','sistem_sahibi'),
    'fr014_onay',    p_rol IN ('kalite','sistem_sahibi'),
    'fr036_olustur', p_rol IN ('vardiya_amiri','vardiya_sevkiyat','vardiya_izleme','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','kalite','insan_kaynaklari','sistem_sahibi'),
    'fr036_degerlendir', p_rol IN ('kalite','insan_kaynaklari','sistem_sahibi'),
    'tumu', p_rol IN ('kalite','insan_kaynaklari','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'))
$$;

CREATE OR REPLACE FUNCTION csr_kys.kf_json(f csr_kys.kys_formlar, p_tam boolean) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT (to_jsonb(f) - CASE WHEN p_tam THEN '' ELSE 'veri' END)
    || CASE WHEN p_tam THEN '{}'::jsonb ELSE jsonb_build_object('veri', f.veri - 'fotograflar') END
    || jsonb_build_object(
      'karar_veren', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=f.karar_veren_uid LIMIT 1),
      'gecmis', CASE WHEN p_tam THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('islem',g.islem,'yapan',a.gorunen_isim,'gerekce',g.gerekce,'zaman',g.zaman) ORDER BY g.id),'[]')
                 FROM csr_kys.kys_form_gecmisi g LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=g.yapan_uid WHERE g.form_id=f.id) ELSE NULL END)
$$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_profil() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('ad',b.ad,'rol',b.rol) || csr_kys.kf_yetki(b.rol)
    || jsonb_build_object('fr014_bekleyen', CASE WHEN (csr_kys.kf_yetki(b.rol)->>'fr014_onay')::boolean
                            THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.014' AND durum='ONAY_BEKLIYOR') ELSE 0 END,
                          'fr036_acik', CASE WHEN (csr_kys.kf_yetki(b.rol)->>'fr036_degerlendir')::boolean
                            THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.036' AND durum='ACIK') ELSE 0 END);
END $$;

-- Form verisi doğrulama (form sahibinin doldurduğu kısım). Fotoğraflar küçültülmüş data URL (en fazla 5 × 600 KB).
CREATE OR REPLACE FUNCTION csr_kys.kf_veri_dogrula(p_form text, v jsonb) RETURNS jsonb
  LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
DECLARE x jsonb; n int;
BEGIN
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  IF length(v::text) > 3500000 THEN RAISE EXCEPTION 'Form çok büyük (fotoğrafları azaltın)'; END IF;
  IF p_form='KYS.FR.014' THEN
    IF length(btrim(coalesce(v->>'firma','')))<2 THEN RAISE EXCEPTION 'Firma bilgisini yazın'; END IF;
    IF jsonb_typeof(v->'kalemler') IS DISTINCT FROM 'array' OR jsonb_array_length(v->'kalemler') NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'En az 1, en fazla 5 ürün/numune satırı girin'; END IF;
    FOR x IN SELECT * FROM jsonb_array_elements(v->'kalemler') LOOP
      IF jsonb_typeof(x)<>'object' OR length(btrim(coalesce(x->>'urun','')))<1 THEN RAISE EXCEPTION 'Her satırda ürün bilgisi gerekli'; END IF;
    END LOOP;
    IF v ? 'fotograflar' THEN
      IF jsonb_typeof(v->'fotograflar')<>'array' OR jsonb_array_length(v->'fotograflar')>5 THEN RAISE EXCEPTION 'En fazla 5 fotoğraf'; END IF;
      FOR x IN SELECT * FROM jsonb_array_elements(v->'fotograflar') LOOP
        IF jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' OR length(x#>>'{}')>800000 THEN RAISE EXCEPTION 'Geçersiz veya çok büyük fotoğraf'; END IF;
      END LOOP;
    END IF;
  ELSE
    IF length(btrim(coalesce(v->>'ilgili_personel','')))<2 THEN RAISE EXCEPTION 'İlgili personeli yazın'; END IF;
    IF jsonb_typeof(v->'konular') IS DISTINCT FROM 'array' OR jsonb_array_length(v->'konular')=0 THEN RAISE EXCEPTION 'Bildirim konusunu seçin'; END IF;
    IF jsonb_typeof(v->'birimler') IS DISTINCT FROM 'array' OR jsonb_array_length(v->'birimler')=0 THEN RAISE EXCEPTION 'İlgili birimi seçin'; END IF;
    IF coalesce(v->>'oncelik','') NOT IN ('RUTIN','ONCELIKLI','ACIL') THEN RAISE EXCEPTION 'Önceliği seçin'; END IF;
    IF length(btrim(coalesce(v->>'gozlem','')))<3 THEN RAISE EXCEPTION 'Gözlemlenen durumu yazın'; END IF;
  END IF;
  RETURN v;
END $$;

-- Yeni form (p_id NULL) veya düzeltme istenen FR.014'ü sahibinin düzeltip yeniden göndermesi.
CREATE OR REPLACE FUNCTION public.csr_kys_form_kaydet(p_form text, p_veri jsonb, p_id bigint DEFAULT NULL, p_surum integer DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; f csr_kys.kys_formlar; v jsonb; d text; n int; on_ek text;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  IF p_form NOT IN ('KYS.FR.014','KYS.FR.036') THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  IF NOT (y->>CASE p_form WHEN 'KYS.FR.014' THEN 'fr014_olustur' ELSE 'fr036_olustur' END)::boolean THEN
    RAISE EXCEPTION 'Bu formu doldurma yetkiniz yok' USING ERRCODE='42501'; END IF;
  v := csr_kys.kf_veri_dogrula(p_form, coalesce(p_veri,'{}'));
  IF p_id IS NULL THEN
    on_ek := CASE p_form WHEN 'KYS.FR.014' THEN 'NG' ELSE 'DB' END;
    d := to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYYMM');
    INSERT INTO csr_kys.kys_form_sayac(anahtar,son) VALUES (on_ek||d,1)
      ON CONFLICT (anahtar) DO UPDATE SET son=csr_kys.kys_form_sayac.son+1 RETURNING son INTO n;
    INSERT INTO csr_kys.kys_formlar(form_no,belge_no,durum,veri,olusturan_uid,olusturan)
      VALUES (p_form, on_ek||'-'||d||'-'||lpad(n::text,3,'0'), CASE p_form WHEN 'KYS.FR.014' THEN 'ONAY_BEKLIYOR' ELSE 'ACIK' END, v, b.uid, b.ad)
      RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid) VALUES (f.id,'GONDERILDI',b.uid);
  ELSE
    SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id FOR UPDATE;
    IF NOT FOUND OR f.olusturan_uid<>b.uid OR f.form_no<>p_form THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    IF f.durum<>'DUZELTME' THEN RAISE EXCEPTION 'Yalnız düzeltme istenen form değiştirilebilir'; END IF;
    IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
    UPDATE csr_kys.kys_formlar SET veri=v, durum='ONAY_BEKLIYOR', surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid) VALUES (f.id,'YENIDEN_GONDERILDI',b.uid);
  END IF;
  RETURN csr_kys.kf_json(f, true);
END $$;

-- FR.014: ONAYLA / DUZELTME (gerekçe zorunlu).  FR.036: DEGERLENDIR (sonuç, sorumlu, hedef tarih, durum ACIK/TAMAMLANDI).
CREATE OR REPLACE FUNCTION public.csr_kys_form_karar(p_id bigint, p_surum integer, p_islem text, p_veri jsonb DEFAULT '{}') RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; f csr_kys.kys_formlar; v jsonb := coalesce(p_veri,'{}'); g text := nullif(btrim(coalesce(p_veri->>'gerekce','')),''); yeni text; ht date;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  IF f.form_no='KYS.FR.014' THEN
    IF NOT (y->>'fr014_onay')::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
    IF f.durum<>'ONAY_BEKLIYOR' THEN RAISE EXCEPTION 'Bu form onay beklemiyor'; END IF;
    IF p_islem='ONAYLA' THEN yeni:='ONAYLANDI';
    ELSIF p_islem='DUZELTME' THEN IF g IS NULL THEN RAISE EXCEPTION 'Düzeltme gerekçesini yazın'; END IF; yeni:='DUZELTME';
    ELSE RAISE EXCEPTION 'Geçersiz işlem'; END IF;
    UPDATE csr_kys.kys_formlar SET durum=yeni, degerlendirme=jsonb_build_object('not',g), karar_veren_uid=b.uid, karar_zamani=clock_timestamp(),
      surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
  ELSE
    IF NOT (y->>'fr036_degerlendir')::boolean THEN RAISE EXCEPTION 'Değerlendirme yetkiniz yok' USING ERRCODE='42501'; END IF;
    IF f.durum<>'ACIK' THEN RAISE EXCEPTION 'Bu bildirim kapatılmış'; END IF;
    IF p_islem<>'DEGERLENDIR' THEN RAISE EXCEPTION 'Geçersiz işlem'; END IF;
    IF length(btrim(coalesce(v->>'sonuc','')))<3 THEN RAISE EXCEPTION 'Değerlendirme sonucunu yazın'; END IF;
    IF coalesce(v->>'durum','') NOT IN ('ACIK','TAMAMLANDI') THEN RAISE EXCEPTION 'Durumu seçin'; END IF;
    BEGIN ht := nullif(v->>'hedef_tarih','')::date; EXCEPTION WHEN others THEN RAISE EXCEPTION 'Hedef tarih geçersiz'; END;
    yeni := v->>'durum'; g := NULL;
    UPDATE csr_kys.kys_formlar SET durum=yeni,
      degerlendirme=jsonb_build_object('sonuc',btrim(v->>'sonuc'),'sorumlu',nullif(btrim(coalesce(v->>'sorumlu','')),''),'hedef_tarih',ht,
        'kapanis_tarihi', CASE WHEN yeni='TAMAMLANDI' THEN to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD') END,
        'teslim_alan', b.ad),
      karar_veren_uid=b.uid, karar_zamani=clock_timestamp(), surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
  END IF;
  INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid,gerekce) VALUES (f.id, p_islem||'→'||yeni, b.uid, g);
  RETURN csr_kys.kf_json(f, true);
END $$;

-- Liste (fotoğrafsız). p_mod: BENIM / BEKLEYEN / TUMU
CREATE OR REPLACE FUNCTION public.csr_kys_form_listesi(p_form text, p_mod text) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; karar boolean; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_form NOT IN ('KYS.FR.014','KYS.FR.036') OR p_mod NOT IN ('BENIM','BEKLEYEN','TUMU') THEN RAISE EXCEPTION 'Geçersiz filtre'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  karar := (y->>CASE p_form WHEN 'KYS.FR.014' THEN 'fr014_onay' ELSE 'fr036_degerlendir' END)::boolean;
  IF p_mod='BEKLEYEN' AND NOT karar THEN RETURN '[]'::jsonb; END IF;
  IF p_mod='TUMU' AND NOT (karar OR (y->>'tumu')::boolean) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
    SELECT * FROM csr_kys.kys_formlar f WHERE f.form_no=p_form
      AND (p_mod<>'BENIM' OR f.olusturan_uid=b.uid)
      AND (p_mod<>'BEKLEYEN' OR f.durum=CASE p_form WHEN 'KYS.FR.014' THEN 'ONAY_BEKLIYOR' ELSE 'ACIK' END)
    ORDER BY f.id DESC LIMIT 200) f;
  RETURN r;
END $$;

-- Tek form (fotoğraflı + geçmiş). Sahibi, karar yetkilisi veya 'tumu' rolleri görür.
CREATE OR REPLACE FUNCTION public.csr_kys_form_getir(p_id bigint) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; f csr_kys.kys_formlar;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id;
  IF NOT FOUND OR NOT (f.olusturan_uid=b.uid OR (y->>'tumu')::boolean
     OR (f.form_no='KYS.FR.014' AND (y->>'fr014_onay')::boolean) OR (f.form_no='KYS.FR.036' AND (y->>'fr036_degerlendir')::boolean)) THEN
    RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  RETURN csr_kys.kf_json(f, true);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['csr_kys.kf_yetki(text)','csr_kys.kf_json(csr_kys.kys_formlar,boolean)','csr_kys.kf_veri_dogrula(text,jsonb)',
    'public.csr_kys_form_profil()','public.csr_kys_form_kaydet(text,jsonb,bigint,integer)','public.csr_kys_form_karar(bigint,integer,text,jsonb)',
    'public.csr_kys_form_listesi(text,text)','public.csr_kys_form_getir(bigint)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
      IF f LIKE 'public.%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
      ELSE EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f); END IF;
    END IF;
  END LOOP;
END $$;

SELECT 'CSR_13_OK' AS sonuc,
  (SELECT count(*) FROM pg_proc WHERE proname LIKE 'csr_kys_form_%' AND pronamespace='public'::regnamespace) AS rpc_sayisi,
  (SELECT relrowsecurity FROM pg_class WHERE oid='csr_kys.kys_formlar'::regclass) AS rls;

COMMIT;
