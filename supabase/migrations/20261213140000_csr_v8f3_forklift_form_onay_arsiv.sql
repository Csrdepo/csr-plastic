-- V8F3: Forklift kontrol formu amir onayı + arşiv okuma.
--  * forklift_form_kayitlari: onay_durumu (BEKLIYOR/ONAYLANDI, varsayılan BEKLIYOR), onaylayan_uid, onay_zamani
--  * csr_15_forklift_kontrol_onay: o vardiyada planlı vardiya amiri onaylar ya da gerekçeyle geri gönderir
--    (geri gönderme = mevcut iptal alanları; operatör aynı vardiyada formu yeniden doldurabilir)
--  * csr_15_forklift_kontrol_listesi: BENIM (operatör, aktif vardiya) / ONAY (amir, bekleyenler) / ARSIV (onaylılar)
-- Yalnız EKLEME. V8F1/V8F2 kaydetme fonksiyonu değişmez. Tekrar çalıştırmak güvenlidir.
BEGIN;

ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS onay_durumu text NOT NULL DEFAULT 'BEKLIYOR';
ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS onaylayan_uid uuid;
ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS onay_zamani timestamptz;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='forklift_form_kayitlari_v8f3_check') THEN
  ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD CONSTRAINT forklift_form_kayitlari_v8f3_check CHECK (
   (onay_durumu='BEKLIYOR' AND onaylayan_uid IS NULL AND onay_zamani IS NULL)
   OR (onay_durumu='ONAYLANDI' AND onaylayan_uid IS NOT NULL AND onay_zamani IS NOT NULL AND iptal_zamani IS NULL));
 END IF;
END$$;
CREATE INDEX IF NOT EXISTS forklift_form_onay_idx ON csr_hammadde.forklift_form_kayitlari(onay_durumu, uretim_gunu, vardiya) WHERE iptal_zamani IS NULL;

CREATE OR REPLACE FUNCTION public.csr_15_forklift_kontrol_onay(p_istek_id uuid, p_form_id bigint, p_onay boolean, p_gerekce text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
/*V8F3*/
DECLARE k csr_hammadde.forklift_form_kayitlari%ROWTYPE; u uuid:=auth.uid(); v_ger text:=nullif(btrim(coalesce(p_gerekce,'')),'');
BEGIN
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT EXISTS(SELECT 1 FROM csr_yetki.atamalar WHERE kullanici_uid=u AND rol='vardiya_amiri') THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
 IF p_istek_id IS NULL OR p_form_id IS NULL OR p_onay IS NULL THEN RAISE EXCEPTION 'Geçersiz istek'; END IF;
 SELECT * INTO k FROM csr_hammadde.forklift_form_kayitlari WHERE id=p_form_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Form bulunamadı'; END IF;
 IF NOT EXISTS(SELECT 1 FROM csr_hammadde.personel_vardiyalari WHERE kullanici_uid=u AND uretim_gunu=k.uretim_gunu AND vardiya=k.vardiya) THEN
  RAISE EXCEPTION 'Bu formu yalnız o vardiyanın amiri onaylayabilir' USING ERRCODE='42501';
 END IF;
 -- Aynı istek tekrar gelirse (internet koptu vb.) aynı sonucu döndür.
 IF k.iptal_zamani IS NOT NULL THEN
  IF NOT p_onay AND k.iptal_istek_id=p_istek_id THEN RETURN jsonb_build_object('id',k.id,'durum','GERI_GONDERILDI'); END IF;
  RAISE EXCEPTION 'Form geri gönderilmiş';
 END IF;
 IF k.onay_durumu='ONAYLANDI' THEN
  IF p_onay AND k.onaylayan_uid=u THEN RETURN jsonb_build_object('id',k.id,'durum','ONAYLANDI'); END IF;
  RAISE EXCEPTION 'Form zaten onaylanmış';
 END IF;
 IF p_onay THEN
  UPDATE csr_hammadde.forklift_form_kayitlari SET onay_durumu='ONAYLANDI', onaylayan_uid=u, onay_zamani=now() WHERE id=k.id;
  RETURN jsonb_build_object('id',k.id,'durum','ONAYLANDI');
 END IF;
 IF v_ger IS NULL OR length(v_ger)>1000 THEN RAISE EXCEPTION 'Geri gönderme gerekçesi zorunludur (en fazla 1000 karakter)'; END IF;
 IF EXISTS(SELECT 1 FROM csr_hammadde.forklift_form_kayitlari WHERE iptal_istek_id=p_istek_id) THEN RAISE EXCEPTION 'İşlem kimliği daha önce kullanılmış'; END IF;
 UPDATE csr_hammadde.forklift_form_kayitlari SET iptal_zamani=now(), iptal_eden_uid=u, iptal_gerekcesi=v_ger, iptal_istek_id=p_istek_id WHERE id=k.id;
 RETURN jsonb_build_object('id',k.id,'durum','GERI_GONDERILDI');
END $$;
ALTER FUNCTION public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.csr_15_forklift_kontrol_listesi(p_mod text, p_baslangic date DEFAULT NULL, p_bitis date DEFAULT NULL, p_forklift_id bigint DEFAULT NULL, p_limit integer DEFAULT 100, p_onceki_id bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
/*V8F3*/
DECLARE u uuid:=auth.uid(); r text; v_gun date; v_var smallint; v jsonb;
BEGIN
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
 SELECT rol INTO r FROM csr_yetki.atamalar WHERE kullanici_uid=u;
 IF p_mod IS NULL OR p_mod NOT IN ('BENIM','ONAY','ARSIV') OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Geçersiz filtre'; END IF;
 IF p_mod='BENIM' THEN
  IF r IS DISTINCT FROM 'forklift_operatoru' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT a.uretim_gunu, a.vardiya INTO v_gun, v_var FROM csr_hammadde.aktif_vardiya() a;
  IF v_gun IS NULL THEN RAISE EXCEPTION 'Aktif vardiya seçilmelidir' USING ERRCODE='42501'; END IF;
 ELSIF p_mod='ONAY' THEN
  IF r IS DISTINCT FROM 'vardiya_amiri' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
 ELSE
  IF r IS NULL OR r NOT IN ('vardiya_amiri','bakim_sefi','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi') THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis<p_baslangic OR p_bitis-p_baslangic>366 THEN RAISE EXCEPTION 'Geçerli tarih aralığı seçilmelidir (en fazla 1 yıl)'; END IF;
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id DESC),'[]'::jsonb) INTO v FROM (
  SELECT k.id,k.forklift_id,f.arac_adi,f.enerji_turu,k.atasman,k.uretim_gunu,k.vardiya,k.zaman,k.saat_sayaci,k.cevaplar,k.notlar,k.sonuc,
   ya.gorunen_isim AS yapan,k.onay_durumu,oa.gorunen_isim AS onaylayan,k.onay_zamani,k.iptal_zamani,k.iptal_gerekcesi,ia.gorunen_isim AS iptal_eden,
   (SELECT coalesce(jsonb_agg(m ORDER BY o),'[]'::jsonb) FROM jsonb_array_elements(t.maddeler) WITH ORDINALITY e(m,o)
     WHERE (m->>'enerji' IS NULL OR m->>'enerji'=f.enerji_turu) AND (m->>'atasman' IS NULL OR m->>'atasman'=k.atasman)) AS maddeler
  FROM csr_hammadde.forklift_form_kayitlari k
  JOIN csr_hammadde.forklift_form_sablonlari t ON t.id=k.sablon_id AND t.tur='VARDIYA_KONTROL'
  JOIN csr_hammadde.forkliftler f ON f.id=k.forklift_id
  LEFT JOIN csr_yetki.atamalar ya ON ya.kullanici_uid=k.yapan_uid
  LEFT JOIN csr_yetki.atamalar oa ON oa.kullanici_uid=k.onaylayan_uid
  LEFT JOIN csr_yetki.atamalar ia ON ia.kullanici_uid=k.iptal_eden_uid
  WHERE k.sonuc IS NOT NULL
   AND (p_forklift_id IS NULL OR k.forklift_id=p_forklift_id) AND (p_onceki_id IS NULL OR k.id<p_onceki_id)
   AND CASE p_mod
    WHEN 'BENIM' THEN k.yapan_uid=u AND k.uretim_gunu=v_gun AND k.vardiya=v_var
    WHEN 'ONAY' THEN k.iptal_zamani IS NULL AND k.onay_durumu='BEKLIYOR'
     AND EXISTS(SELECT 1 FROM csr_hammadde.personel_vardiyalari p WHERE p.kullanici_uid=u AND p.uretim_gunu=k.uretim_gunu AND p.vardiya=k.vardiya)
    ELSE k.iptal_zamani IS NULL AND k.onay_durumu='ONAYLANDI' AND k.uretim_gunu BETWEEN p_baslangic AND p_bitis
   END
  ORDER BY k.id DESC LIMIT p_limit) q;
 RETURN v;
END $$;
ALTER FUNCTION public.csr_15_forklift_kontrol_listesi(text,date,date,bigint,integer,bigint) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.csr_15_forklift_kontrol_listesi(text,date,date,bigint,integer,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_15_forklift_kontrol_listesi(text,date,date,bigint,integer,bigint) TO authenticated, service_role;

SELECT 'CSR_V8F3_FORKLIFT_ONAY_ARSIV_OK' AS sonuc;
COMMIT;
