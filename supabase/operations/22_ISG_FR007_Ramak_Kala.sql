-- CSR 22: İSG.FR.007 Ramak Kala Olay Bildirim Formu (SQL 21 üzerine).
--   Doldurur: tüm personel (A kısmı) → önce vardiya amiri onayı (amir kendi doldurduysa atlanır) → B kısmı (risk, acil/düzeltici faaliyetler, araştırma gerekli mi) + onay: Gülcan / Seçil / Yıldız (isg_onay); kendi formunu onaylayamaz.
--   Görünürlük: dolduran + isg_onay. No RK-YYYYMM-nnn. Diğer formlar SQL 21 ile aynı.
BEGIN;

DO $$ BEGIN
  IF to_regclass('csr_kys.kys_formlar') IS NULL OR to_regprocedure('csr_kys.kf_anahtar(text)') IS NULL THEN RAISE EXCEPTION 'Önce SQL 13-21 çalıştırılmalı'; END IF;
END $$;

ALTER TABLE csr_kys.kys_formlar DROP CONSTRAINT IF EXISTS kys_formlar_form_no_check;
ALTER TABLE csr_kys.kys_formlar DROP CONSTRAINT IF EXISTS kys_formlar_durum_check;
ALTER TABLE csr_kys.kys_formlar ADD CONSTRAINT kys_formlar_durum_check CHECK (durum IN ('ONAY_BEKLIYOR','ONAYLANDI','DUZELTME','ACIK','TAMAMLANDI','AMIR_ONAYI','IK_ONAYI','ARSIV'));
ALTER TABLE csr_kys.kys_formlar ADD CONSTRAINT kys_formlar_form_no_check CHECK (form_no IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','KYS.FR.036','İK.FR.048','İSG.FR.005','İSG.FR.007'));
-- Bir mal kabul için tek etiket formu
CREATE UNIQUE INDEX IF NOT EXISTS kys_formlar_fr020_klasor_ay ON csr_kys.kys_formlar ((veri->>'klasor'), (veri->>'ay')) WHERE form_no='KYS.FR.020';
CREATE UNIQUE INDEX IF NOT EXISTS kys_formlar_fr012_mal_kabul ON csr_kys.kys_formlar ((veri->>'mal_kabul_id')) WHERE form_no='KYS.FR.012';

CREATE OR REPLACE FUNCTION csr_kys.kf_yetki(p_rol text) RETURNS jsonb
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT jsonb_build_object(
    'fr014_olustur', p_rol IN ('depo_operatoru','depo_sefi','depo_lojistik','vardiya_amiri','kalite','sistem_sahibi'),
    'fr014_onay',    p_rol IN ('kalite','vardiya_sevkiyat','vardiya_izleme','depo_lojistik','sistem_sahibi'),
    'fr036_olustur', p_rol IN ('vardiya_amiri','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','insan_kaynaklari','sistem_sahibi'),
    'fr036_degerlendir', p_rol IN ('kalite','insan_kaynaklari','sistem_sahibi'),
    'fr012_olustur', p_rol IN ('depo_sefi','vardiya_amiri','sistem_sahibi'),
    'fr012_onay',    p_rol IN ('kalite','sistem_sahibi'),
    'fr006_olustur', p_rol IN ('vardiya_amiri','depo_sefi','ayristirma_sefi','kalite','vardiya_sevkiyat','sistem_sahibi'),
    'fr006_onay',    p_rol IN ('kalite','sistem_sahibi'),
    'isg_olustur', p_rol IN ('vardiya_amiri','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','insan_kaynaklari','vardiya_izleme','kalite','sistem_sahibi'),
    'rk_olustur', p_rol IS NOT NULL,
    'rk_amir',    p_rol IN ('vardiya_amiri','sistem_sahibi'),
    'rk_karar',   p_rol IN ('vardiya_amiri','insan_kaynaklari','vardiya_izleme','kalite','sistem_sahibi'),
    'isg_onay',    p_rol IN ('insan_kaynaklari','vardiya_izleme','kalite','sistem_sahibi'),
    'fr035_olustur', p_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','depo_sefi','ayristirma_sefi','sistem_sahibi'),
    'fr035_onay',    p_rol IN ('kalite','sistem_sahibi'),
    'fr020_olustur', p_rol IN ('kalite','sistem_sahibi'),
    'fr020_onay',    p_rol IN ('vardiya_sevkiyat','sistem_sahibi'),
    'sk_olustur', p_rol IS NOT NULL,
    'sk_amir',    p_rol IN ('vardiya_amiri','sistem_sahibi'),
    'sk_ik',      p_rol IN ('insan_kaynaklari','vardiya_izleme','sistem_sahibi'),
    'sk_tumu',    p_rol IN ('vardiya_amiri','insan_kaynaklari','vardiya_izleme','sistem_sahibi'),
    'tumu', p_rol IN ('kalite','insan_kaynaklari','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'))
$$;

-- Form → yetki anahtarları ve "bekleyen" durumu
CREATE OR REPLACE FUNCTION csr_kys.kf_anahtar(p_form text, OUT olustur text, OUT karar text, OUT bekleyen text, OUT on_ek text)
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE p_form WHEN 'İSG.FR.007' THEN 'rk_olustur' WHEN 'İSG.FR.005' THEN 'isg_olustur' WHEN 'KYS.FR.035' THEN 'fr035_olustur' WHEN 'KYS.FR.020' THEN 'fr020_olustur' WHEN 'İK.FR.048' THEN 'sk_olustur' WHEN 'KYS.FR.006' THEN 'fr006_olustur' WHEN 'KYS.FR.012' THEN 'fr012_olustur' WHEN 'KYS.FR.014' THEN 'fr014_olustur' WHEN 'KYS.FR.036' THEN 'fr036_olustur' END,
         CASE p_form WHEN 'İSG.FR.007' THEN 'rk_karar' WHEN 'İSG.FR.005' THEN 'isg_onay' WHEN 'KYS.FR.035' THEN 'fr035_onay' WHEN 'KYS.FR.020' THEN 'fr020_onay' WHEN 'İK.FR.048' THEN 'sk_amir' WHEN 'KYS.FR.006' THEN 'fr006_onay' WHEN 'KYS.FR.012' THEN 'fr012_onay' WHEN 'KYS.FR.014' THEN 'fr014_onay' WHEN 'KYS.FR.036' THEN 'fr036_degerlendir' END,
         CASE p_form WHEN 'KYS.FR.036' THEN 'ACIK' WHEN 'İK.FR.048' THEN 'AMIR_ONAYI' WHEN 'İSG.FR.007' THEN 'AMIR_ONAYI' ELSE 'ONAY_BEKLIYOR' END,
         CASE p_form WHEN 'İSG.FR.007' THEN 'RK' WHEN 'İSG.FR.005' THEN 'KZ' WHEN 'KYS.FR.035' THEN 'SA' WHEN 'KYS.FR.020' THEN 'KO' WHEN 'İK.FR.048' THEN 'SK' WHEN 'KYS.FR.006' THEN 'UM' WHEN 'KYS.FR.012' THEN 'HE' WHEN 'KYS.FR.014' THEN 'NG' ELSE 'DB' END
$$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_profil() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  RETURN jsonb_build_object('ad',b.ad,'rol',b.rol,'uid',b.uid) || y
    || jsonb_build_object(
      'fr014_bekleyen', CASE WHEN (y->>'fr014_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.014' AND durum='ONAY_BEKLIYOR' AND olusturan_uid<>b.uid) ELSE 0 END,
      'fr036_acik',     CASE WHEN (y->>'fr036_degerlendir')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.036' AND durum='ACIK' AND olusturan_uid<>b.uid) ELSE 0 END,
      'sk_bekleyen', (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='İK.FR.048'
          AND ((durum='AMIR_ONAYI' AND (y->>'sk_amir')::boolean AND (olusturan_uid<>b.uid OR b.rol='sistem_sahibi'))
            OR (durum='IK_ONAYI' AND (y->>'sk_ik')::boolean))),
      'isg_bekleyen', CASE WHEN (y->>'isg_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='İSG.FR.005' AND durum='ONAY_BEKLIYOR') ELSE 0 END,
      'rk_bekleyen', (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='İSG.FR.007' AND (olusturan_uid<>b.uid OR b.rol='sistem_sahibi')
          AND ((durum='AMIR_ONAYI' AND (y->>'rk_amir')::boolean) OR (durum='ONAY_BEKLIYOR' AND (y->>'isg_onay')::boolean))),
      'fr035_bekleyen', CASE WHEN (y->>'fr035_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.035' AND durum='ONAY_BEKLIYOR') ELSE 0 END,
      'fr020_bekleyen', CASE WHEN (y->>'fr020_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.020' AND durum='ONAY_BEKLIYOR' AND olusturan_uid<>b.uid) ELSE 0 END,
      'fr006_bekleyen', CASE WHEN (y->>'fr006_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.006' AND durum='ONAY_BEKLIYOR') ELSE 0 END,
      'fr012_bekleyen', CASE WHEN (y->>'fr012_onay')::boolean THEN (SELECT count(*) FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.012' AND durum='ONAY_BEKLIYOR' AND olusturan_uid<>b.uid) ELSE 0 END);
END $$;

CREATE OR REPLACE FUNCTION csr_kys.kf_veri_dogrula(p_form text, v jsonb) RETURNS jsonb
  LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
DECLARE x jsonb;
BEGIN
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  IF length(v::text) > 3500000 THEN RAISE EXCEPTION 'Form çok büyük (fotoğrafları azaltın)'; END IF;
  IF p_form='İSG.FR.007' THEN
    IF length(btrim(coalesce(v->>'aciklama','')))<3 THEN RAISE EXCEPTION 'Ramak kala / olay açıklamasını yazın'; END IF;
    IF length(btrim(coalesce(v->>'bolum','')))<2 THEN RAISE EXCEPTION 'Gözlem yapılan bölümü yazın'; END IF;
    IF coalesce(v->>'olay_tarihi','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN RAISE EXCEPTION 'Tarihi girin'; END IF;
    IF length(v::text) > 20000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='İSG.FR.005' THEN
    IF length(btrim(coalesce(v->>'sigortali_ad','')))<3 THEN RAISE EXCEPTION 'Kazazedenin adını soyadını yazın'; END IF;
    IF coalesce(v->>'tc','') !~ '^[1-9][0-9]{10}$' THEN RAISE EXCEPTION 'TC kimlik no 11 haneli olmalı'; END IF;
    IF coalesce(v->>'kaza_tarihi','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN RAISE EXCEPTION 'Kaza tarihini girin'; END IF;
    IF length(btrim(coalesce(v->>'olay','')))<3 THEN RAISE EXCEPTION 'Yaralanmaya neden olan olayı yazın'; END IF;
    IF v ? 'sahitler' AND (jsonb_typeof(v->'sahitler')<>'array' OR jsonb_array_length(v->'sahitler')>10) THEN RAISE EXCEPTION 'Şahit listesi geçersiz'; END IF;
    IF length(v::text) > 40000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='KYS.FR.035' THEN
    IF length(btrim(coalesce(v->>'tedarikci','')))<2 THEN RAISE EXCEPTION 'Tedarikçi adını yazın'; END IF;
    IF length(btrim(coalesce(v->>'malzeme','')))<2 THEN RAISE EXCEPTION 'Malzeme adını yazın'; END IF;
    IF length(btrim(coalesce(v->>'birim','')))<1 THEN RAISE EXCEPTION 'Birimi seçin'; END IF;
    IF jsonb_typeof(v->'fiziksel') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Fiziksel kontrol eksik'; END IF;
    IF length(v::text) > 30000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='KYS.FR.020' THEN
    IF length(btrim(coalesce(v->>'klasor','')))<2 THEN RAISE EXCEPTION 'Klasör adını yazın'; END IF;
    IF coalesce(v->>'ay','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'Ay/yıl seçin'; END IF;
    IF coalesce(v->>'sonuc','') NOT IN ('UYGUN','UYGUNSUZ') THEN RAISE EXCEPTION 'İnceleme sonucunu seçin'; END IF;
    IF jsonb_typeof(v->'kontroller') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Kontrol maddeleri eksik'; END IF;
    IF v ? 'hatalar' AND (jsonb_typeof(v->'hatalar')<>'array' OR jsonb_array_length(v->'hatalar')>200) THEN RAISE EXCEPTION 'Hatalı form listesi geçersiz'; END IF;
    IF length(v::text) > 60000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='İK.FR.048' THEN
    IF length(btrim(coalesce(v->>'konu','')))<3 THEN RAISE EXCEPTION 'Şikayetin konusunu yazın'; END IF;
    IF length(v::text) > 30000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='KYS.FR.006' THEN
    IF length(btrim(coalesce(v->>'tanim','')))<3 THEN RAISE EXCEPTION 'Uygunsuzluğun tanımını yazın'; END IF;
    IF jsonb_typeof(v->'bolumler') IS DISTINCT FROM 'array' OR jsonb_array_length(v->'bolumler')=0 THEN RAISE EXCEPTION 'Tespit yapılan bölümü işaretleyin'; END IF;
    IF length(v::text) > 30000 THEN RAISE EXCEPTION 'Form çok uzun'; END IF;
  ELSIF p_form='KYS.FR.012' THEN
    IF coalesce(v->>'mal_kabul_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Mal kabul seçilmedi'; END IF;
    IF length(btrim(coalesce(v->>'lot',''))) < 1 THEN RAISE EXCEPTION 'LOT no eksik'; END IF;
    IF length(v::text) > 20000 THEN RAISE EXCEPTION 'Etiket verisi çok uzun'; END IF;
  ELSIF p_form='KYS.FR.014' THEN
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

CREATE OR REPLACE FUNCTION public.csr_kys_form_kaydet(p_form text, p_veri jsonb, p_id bigint DEFAULT NULL, p_surum integer DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; f csr_kys.kys_formlar; v jsonb; d text; n int;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_form NOT IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','KYS.FR.036','İK.FR.048','İSG.FR.005','İSG.FR.007') THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  y := csr_kys.kf_yetki(b.rol); a := csr_kys.kf_anahtar(p_form);
  IF NOT (y->>a.olustur)::boolean THEN RAISE EXCEPTION 'Bu formu doldurma yetkiniz yok' USING ERRCODE='42501'; END IF;
  v := csr_kys.kf_veri_dogrula(p_form, coalesce(p_veri,'{}'));
  IF p_id IS NULL THEN
    IF p_form='KYS.FR.012' AND EXISTS (SELECT 1 FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.012' AND veri->>'mal_kabul_id'=v->>'mal_kabul_id') THEN
      RAISE EXCEPTION 'Bu mal kabul için etiket zaten onaya gönderilmiş'; END IF;
    IF p_form='KYS.FR.020' AND EXISTS (SELECT 1 FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.020' AND veri->>'klasor'=v->>'klasor' AND veri->>'ay'=v->>'ay') THEN
      RAISE EXCEPTION 'Bu klasör ve ay için kontrol formu zaten var'; END IF;
    d := to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYYMM');
    INSERT INTO csr_kys.kys_form_sayac(anahtar,son) VALUES (a.on_ek||d,1)
      ON CONFLICT (anahtar) DO UPDATE SET son=csr_kys.kys_form_sayac.son+1 RETURNING son INTO n;
    INSERT INTO csr_kys.kys_formlar(form_no,belge_no,durum,veri,olusturan_uid,olusturan)
      VALUES (p_form, CASE WHEN p_form='KYS.FR.006' THEN substr(d,5,2)||'/'||substr(d,1,4)||'/'||n ELSE a.on_ek||'-'||d||'-'||lpad(n::text,3,'0') END, CASE WHEN p_form='İSG.FR.007' AND b.rol IN ('vardiya_amiri','sistem_sahibi') THEN 'ONAY_BEKLIYOR' ELSE a.bekleyen END, v, b.uid, b.ad) RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid) VALUES (f.id,'GONDERILDI',b.uid);
  ELSE
    SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id FOR UPDATE;
    IF NOT FOUND OR f.form_no<>p_form THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    -- FR.012: düzeltmeyi gönderen ya da başka bir yetkili (Melik / vardiya amiri) yapabilir; diğerlerinde yalnız sahibi.
    IF f.olusturan_uid<>b.uid AND p_form<>'KYS.FR.012' THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    IF f.durum<>'DUZELTME' THEN RAISE EXCEPTION 'Yalnız düzeltme istenen form değiştirilebilir'; END IF;
    IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
    IF p_form='KYS.FR.020' AND (v->>'klasor' IS DISTINCT FROM f.veri->>'klasor' OR v->>'ay' IS DISTINCT FROM f.veri->>'ay')
       AND EXISTS (SELECT 1 FROM csr_kys.kys_formlar WHERE form_no='KYS.FR.020' AND id<>f.id AND veri->>'klasor'=v->>'klasor' AND veri->>'ay'=v->>'ay') THEN
      RAISE EXCEPTION 'Bu klasör ve ay için kontrol formu zaten var'; END IF;
    IF p_form='KYS.FR.012' AND v->>'mal_kabul_id' IS DISTINCT FROM f.veri->>'mal_kabul_id' THEN RAISE EXCEPTION 'Mal kabul değiştirilemez'; END IF;
    UPDATE csr_kys.kys_formlar SET veri=v, durum=CASE WHEN p_form='İSG.FR.007' AND b.rol IN ('vardiya_amiri','sistem_sahibi') THEN 'ONAY_BEKLIYOR' ELSE a.bekleyen END, surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid) VALUES (f.id,'YENIDEN_GONDERILDI',b.uid);
  END IF;
  RETURN csr_kys.kf_json(f, true);
END $$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_karar(p_id bigint, p_surum integer, p_islem text, p_veri jsonb DEFAULT '{}') RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; f csr_kys.kys_formlar; v jsonb := coalesce(p_veri,'{}'); g text := nullif(btrim(coalesce(p_veri->>'gerekce','')),''); yeni text; ht date;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF f.form_no='İK.FR.048' THEN
    IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
    IF p_islem NOT IN ('ONAYLA','DUZELTME') THEN RAISE EXCEPTION 'Geçersiz işlem'; END IF;
    IF p_islem='DUZELTME' AND g IS NULL THEN RAISE EXCEPTION 'Düzeltme gerekçesini yazın'; END IF;
    IF f.durum='AMIR_ONAYI' THEN
      IF NOT (y->>'sk_amir')::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
      IF f.olusturan_uid=b.uid AND b.rol<>'sistem_sahibi' THEN RAISE EXCEPTION 'Kendi şikayetinizi onaylayamazsınız'; END IF;
      IF p_islem='ONAYLA' THEN
        IF length(btrim(coalesce(v->>'yapilacak_islem','')))<3 THEN RAISE EXCEPTION 'Yapılacak işlemi yazın'; END IF;
        yeni := 'IK_ONAYI';
        f.degerlendirme := jsonb_build_object('yapilacak_islem',left(btrim(v->>'yapilacak_islem'),4000),'amir',b.ad,
          'amir_tarih',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD'));
      ELSE yeni := 'DUZELTME'; f.degerlendirme := jsonb_build_object('not',g); END IF;
    ELSIF f.durum='IK_ONAYI' THEN
      IF NOT (y->>'sk_ik')::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
      IF p_islem='ONAYLA' THEN
        IF length(btrim(coalesce(v->>'sonuc','')))<3 THEN RAISE EXCEPTION 'Sonucu yazın'; END IF;
        yeni := 'ARSIV';
        f.degerlendirme := f.degerlendirme || jsonb_build_object('sonuc',left(btrim(v->>'sonuc'),4000),'ik_onaylayan',b.ad,
          'onay_tarihi',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD'));
      ELSE yeni := 'DUZELTME'; f.degerlendirme := jsonb_build_object('not',g); END IF;
    ELSE RAISE EXCEPTION 'Bu şikayet onay beklemiyor'; END IF;
    UPDATE csr_kys.kys_formlar SET durum=yeni, degerlendirme=f.degerlendirme, karar_veren_uid=b.uid, karar_zamani=clock_timestamp(),
      surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid,gerekce) VALUES (f.id, p_islem||'→'||yeni, b.uid, g);
    RETURN csr_kys.kf_json(f, true);
  END IF;
  IF f.form_no='İSG.FR.007' AND f.durum='AMIR_ONAYI' THEN
    IF NOT (y->>'rk_amir')::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
    IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
    IF f.olusturan_uid=b.uid AND b.rol<>'sistem_sahibi' THEN RAISE EXCEPTION 'Kendi doldurduğunuz formu onaylayamazsınız'; END IF;
    IF p_islem='ONAYLA' THEN yeni := 'ONAY_BEKLIYOR';
      f.degerlendirme := jsonb_strip_nulls(jsonb_build_object('amir',b.ad,'amir_tarih',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD'),
        'amir_not',nullif(btrim(left(coalesce(v->>'amir_not',''),2000)),'')));
    ELSIF p_islem='DUZELTME' THEN IF g IS NULL THEN RAISE EXCEPTION 'Düzeltme gerekçesini yazın'; END IF; yeni := 'DUZELTME'; f.degerlendirme := jsonb_build_object('not',g);
    ELSE RAISE EXCEPTION 'Geçersiz işlem'; END IF;
    UPDATE csr_kys.kys_formlar SET durum=yeni, degerlendirme=f.degerlendirme, karar_veren_uid=b.uid, karar_zamani=clock_timestamp(),
      surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
    INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid,gerekce) VALUES (f.id, p_islem||'→'||yeni, b.uid, g);
    RETURN csr_kys.kf_json(f, true);
  END IF;
  a := csr_kys.kf_anahtar(f.form_no);
  IF f.form_no='İSG.FR.007' AND NOT (y->>'isg_onay')::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
  IF NOT (y->>a.karar)::boolean THEN RAISE EXCEPTION 'Onay yetkiniz yok' USING ERRCODE='42501'; END IF;
  IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  IF f.olusturan_uid=b.uid AND b.rol<>'sistem_sahibi' AND f.form_no NOT IN ('KYS.FR.006','KYS.FR.035') THEN RAISE EXCEPTION 'Kendi doldurduğunuz formu onaylayamazsınız'; END IF;
  IF f.form_no IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','İSG.FR.005','İSG.FR.007') THEN
    IF f.durum<>'ONAY_BEKLIYOR' THEN RAISE EXCEPTION 'Bu form onay beklemiyor'; END IF;
    IF p_islem='ONAYLA' AND f.form_no='KYS.FR.035' AND coalesce(v->>'karar','') NOT IN ('KABUL','SARTLI','RED') THEN
      RAISE EXCEPTION 'Kararı seçin (Kabul / Şartlı kabul / Red)'; END IF;
    IF p_islem='ONAYLA' AND f.form_no='İSG.FR.007' THEN
      IF coalesce(v->>'risk','') NOT IN ('DUSUK','ORTA','YUKSEK') THEN RAISE EXCEPTION 'Risk derecesini seçin'; END IF;
      IF coalesce(v->>'arastirma','') NOT IN ('EVET','HAYIR') THEN RAISE EXCEPTION 'Araştırma formu gerekli mi? seçin'; END IF;
      IF v ? 'aksiyonlar' AND (jsonb_typeof(v->'aksiyonlar')<>'array' OR jsonb_array_length(v->'aksiyonlar')>10) THEN RAISE EXCEPTION 'Faaliyet listesi geçersiz (en fazla 10)'; END IF;
      IF length(v::text) > 20000 THEN RAISE EXCEPTION 'Değerlendirme çok uzun'; END IF;
    END IF;
    IF p_islem='ONAYLA' AND f.form_no='KYS.FR.006' THEN
      IF coalesce(v->>'karar','') NOT IN ('KABUL','RED','SARTLI') THEN RAISE EXCEPTION 'Kararı seçin (Kabul / Red / Şartlı kabul)'; END IF;
      IF v->>'karar'='SARTLI' AND coalesce(v->>'sartli_tur','') NOT IN ('YENIDEN_ISLEM','URUN_KODU') THEN RAISE EXCEPTION 'Şartlı kabulde yeniden işlem ya da ürün kodu değişikliğini seçin'; END IF;
      IF v->>'karar'='SARTLI' AND v->>'sartli_tur'='URUN_KODU' AND length(btrim(coalesce(v->>'yeni_urun_kodu','')))<1 THEN RAISE EXCEPTION 'Yeni ürün kodunu yazın'; END IF;
    END IF;
    IF p_islem='ONAYLA' THEN yeni:='ONAYLANDI';
    ELSIF p_islem='DUZELTME' THEN IF g IS NULL THEN RAISE EXCEPTION 'Düzeltme gerekçesini yazın'; END IF; yeni:='DUZELTME';
    ELSE RAISE EXCEPTION 'Geçersiz işlem'; END IF;
    UPDATE csr_kys.kys_formlar SET durum=yeni, degerlendirme=jsonb_build_object('not',g)
        || CASE WHEN f.form_no='İSG.FR.005' AND yeni='ONAYLANDI' THEN jsonb_strip_nulls(jsonb_build_object(
             'sgk_bildirim_tarihi',nullif(left(coalesce(v->>'sgk_bildirim_tarihi',''),10),''),'sgk_bildirim_saati',nullif(left(coalesce(v->>'sgk_bildirim_saati',''),8),''),
             'aciklama',nullif(btrim(left(coalesce(v->>'aciklama',''),3000)),''))) ELSE '{}'::jsonb END
        || CASE WHEN f.form_no='İSG.FR.007' AND yeni='ONAYLANDI' THEN coalesce(f.degerlendirme,'{}'::jsonb) - 'not' || jsonb_build_object('risk',v->>'risk','arastirma',v->>'arastirma',
             'acil_faaliyet',nullif(btrim(left(coalesce(v->>'acil_faaliyet',''),3000)),''),'aksiyonlar',coalesce(v->'aksiyonlar','[]'::jsonb),
             'isg_uzmani',b.ad,'tarih',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD')) ELSE '{}'::jsonb END
        || CASE WHEN f.form_no IN ('KYS.FR.006','KYS.FR.035') AND yeni='ONAYLANDI' THEN jsonb_build_object('karar',v->>'karar',
             'sartli_tur',CASE WHEN v->>'karar'='SARTLI' THEN v->>'sartli_tur' END,
             'yeni_urun_kodu',CASE WHEN v->>'karar'='SARTLI' AND v->>'sartli_tur'='URUN_KODU' THEN left(btrim(v->>'yeni_urun_kodu'),100) END,'aciklama',nullif(btrim(left(coalesce(v->>'aciklama',''),3000)),''),
             'tarih',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD')) ELSE '{}'::jsonb END, karar_veren_uid=b.uid, karar_zamani=clock_timestamp(),
      surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=f.id RETURNING * INTO f;
  ELSE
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

-- Liste (fotoğrafsız). FR.012'de etiketi gönderenler de tüm etiketleri görür (mal kabul ekranında durum için).
CREATE OR REPLACE FUNCTION public.csr_kys_form_listesi(p_form text, p_mod text) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; karar boolean; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_form NOT IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','KYS.FR.036','İK.FR.048','İSG.FR.005','İSG.FR.007') OR p_mod NOT IN ('BENIM','BEKLEYEN','TUMU') THEN RAISE EXCEPTION 'Geçersiz filtre'; END IF;
  y := csr_kys.kf_yetki(b.rol); a := csr_kys.kf_anahtar(p_form);
  IF p_form='İK.FR.048' THEN
    IF p_mod='TUMU' AND NOT (y->>'sk_tumu')::boolean THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
      SELECT * FROM csr_kys.kys_formlar f WHERE f.form_no=p_form
        AND (p_mod<>'BENIM' OR f.olusturan_uid=b.uid)
        AND (p_mod<>'BEKLEYEN' OR (f.durum='AMIR_ONAYI' AND (y->>'sk_amir')::boolean AND (f.olusturan_uid<>b.uid OR b.rol='sistem_sahibi'))
                               OR (f.durum='IK_ONAYI' AND (y->>'sk_ik')::boolean))
      ORDER BY f.id DESC LIMIT 200) f;
    RETURN r;
  END IF;
  IF p_form='İSG.FR.007' THEN
    IF p_mod='TUMU' AND NOT (y->>'rk_karar')::boolean THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
      SELECT * FROM csr_kys.kys_formlar f WHERE f.form_no=p_form
        AND (p_mod<>'BENIM' OR f.olusturan_uid=b.uid)
        AND (p_mod<>'BEKLEYEN' OR ((f.olusturan_uid<>b.uid OR b.rol='sistem_sahibi')
          AND ((f.durum='AMIR_ONAYI' AND (y->>'rk_amir')::boolean) OR (f.durum='ONAY_BEKLIYOR' AND (y->>'isg_onay')::boolean))))
      ORDER BY f.id DESC LIMIT 200) f;
    RETURN r;
  END IF;
  karar := (y->>a.karar)::boolean;
  IF p_mod='BEKLEYEN' AND NOT karar THEN RETURN '[]'::jsonb; END IF;
  IF p_form='İSG.FR.005' AND p_mod='TUMU' AND NOT karar THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_mod='TUMU' AND NOT (karar OR (y->>'tumu')::boolean OR (p_form='KYS.FR.012' AND (y->>a.olustur)::boolean)) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
    SELECT * FROM csr_kys.kys_formlar f WHERE f.form_no=p_form
      AND (p_mod<>'BENIM' OR f.olusturan_uid=b.uid)
      AND (p_mod<>'BEKLEYEN' OR (f.durum=a.bekleyen AND (f.olusturan_uid<>b.uid OR b.rol='sistem_sahibi' OR p_form IN ('KYS.FR.006','KYS.FR.035'))))
    ORDER BY f.id DESC LIMIT CASE WHEN p_form='KYS.FR.012' THEN 1000 ELSE 200 END) f;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_getir(p_id bigint) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; f csr_kys.kys_formlar;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  a := csr_kys.kf_anahtar(f.form_no);
  IF f.form_no='İSG.FR.007' THEN
    IF NOT (f.olusturan_uid=b.uid OR (y->>'rk_karar')::boolean) THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    RETURN csr_kys.kf_json(f, true);
  END IF;
  IF f.form_no='İSG.FR.005' THEN
    IF NOT (f.olusturan_uid=b.uid OR (y->>'isg_onay')::boolean) THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    RETURN csr_kys.kf_json(f, true);
  END IF;
  IF f.form_no='İK.FR.048' THEN
    IF NOT (f.olusturan_uid=b.uid OR (y->>'sk_tumu')::boolean) THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
    RETURN csr_kys.kf_json(f, true);
  END IF;
  IF NOT (f.olusturan_uid=b.uid OR (y->>'tumu')::boolean OR (y->>a.karar)::boolean
     OR (f.form_no='KYS.FR.012' AND (y->>a.olustur)::boolean)) THEN
    RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  RETURN csr_kys.kf_json(f, true);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['csr_kys.kf_yetki(text)','csr_kys.kf_anahtar(text)','csr_kys.kf_veri_dogrula(text,jsonb)',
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

SELECT 'CSR_22_OK' AS sonuc,
  (SELECT count(*) FROM csr_kys.kys_formlar) AS mevcut_form,
  (SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname='kys_formlar_form_no_check') AS form_kurali;

COMMIT;
