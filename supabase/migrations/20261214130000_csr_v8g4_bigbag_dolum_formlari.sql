-- V8G4: BigBag dolum formları ve onayı.
--  * ÜRT.FR.014 Homojenizasyon Silosu BigBag Dolum Formu  -> günde 1 form (form='SILO', vardiya=0)
--  * ÜRT.FR.015 Dolum İstasyonu BigBag Dolum Formu        -> vardiyada 1 form (form='DOLUM', vardiya=1/2)
-- Satırlar OTOMATİK: csr_hammadde.bigbag_uretim_teslimleri + public.bigbag_kayitlari (mevcut kayıtlar).
--  SILO  = kaynak 'HOMOJENİZASYON SİLOSU'
--  DOLUM = diğer tüm kaynaklar (üretim hattı BigBag'leri + kapanan ara ürün/QR çuvalları)
-- Onay: vardiya amiri VEYA yetkili depo şefi (hareket arşivindeki aynı kişi kaydı). Biri onaylar, yeter.
-- Onay, o anki satırların imzasını (md5) saklar; sonradan satır değişirse durum 'DEGISTI' olur, yeniden onay gerekir.
-- MEVCUT TABLO/FONKSİYON DEĞİŞMEZ; stok ve depo akışına dokunulmaz. Yalnız yeni tablo + yeni fonksiyonlar.

CREATE TABLE IF NOT EXISTS csr_hammadde.bigbag_dolum_onaylari (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  form text NOT NULL,
  uretim_gunu date NOT NULL,
  vardiya smallint NOT NULL,
  satir_imza text NOT NULL,
  satir_sayisi integer NOT NULL CHECK (satir_sayisi > 0),
  toplam_kg numeric NOT NULL,
  satirlar jsonb NOT NULL,
  onaylayan_uid uuid NOT NULL,
  onay_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT bigbag_dolum_onay_form CHECK ((form='SILO' AND vardiya=0) OR (form='DOLUM' AND vardiya IN (1,2)))
);
CREATE INDEX IF NOT EXISTS bigbag_dolum_onaylari_anahtar ON csr_hammadde.bigbag_dolum_onaylari(form,uretim_gunu,vardiya,id DESC);
ALTER TABLE csr_hammadde.bigbag_dolum_onaylari ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_hammadde.bigbag_dolum_onaylari FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_hammadde.bigbag_dolum_onaylari FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_hammadde.bigbag_dolum_onaylari FROM authenticated'; END IF;
END $$;

-- Onaylayabilen: vardiya amiri veya yetkili depo şefi.
CREATE OR REPLACE FUNCTION csr_hammadde.d_bbf_onayci() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT auth.uid() IS NOT NULL AND coalesce(public.csr_operasyon_erisebilir(),false) AND EXISTS (
    SELECT 1 FROM csr_yetki.atamalar a WHERE a.kullanici_uid=auth.uid()
      AND (a.rol='vardiya_amiri' OR (a.rol='depo_sefi' AND a.kullanici_uid='46b96ea8-e258-46eb-afcf-3e9a69bf3a49'::uuid)))
$$;

-- Bir formun güncel satırları (iptal edilenler hariç), çuval no sırasıyla.
CREATE OR REPLACE FUNCTION csr_hammadde.d_bbf_satirlar(p_form text, p_gun date, p_vardiya smallint) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'bigbag_id',b.id,'seri_no',b.seri_no,'bigbag_no',b.bigbag_no,'urun_kodu',b.urun_kodu,
           'is_emri',coalesce(nullif(btrim(b.is_emri),''),t.is_emri_no),'kg',b.miktar,'tarih',t.uretim_gunu,
           'vardiya',t.vardiya,'kaynak',b.kaynak,'operator',a.gorunen_isim,'operator_uid',t.operator_uid,
           'qr_no',q.qr_no,'zaman',t.olusturma_zamani)
         ORDER BY t.olusturma_zamani, b.id),'[]'::jsonb)
  FROM csr_hammadde.bigbag_uretim_teslimleri t
  JOIN public.bigbag_kayitlari b ON b.id=t.bigbag_id
  LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=t.operator_uid
  LEFT JOIN csr_hammadde.d_qr_cuvallar q ON q.kapatan_bigbag_id=b.id
  WHERE t.uretim_gunu=p_gun
    AND coalesce(b.durum,'') <> 'IPTAL EDILDI'
    AND NOT EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id=b.id)
    AND ((p_form='SILO' AND b.kaynak='HOMOJENİZASYON SİLOSU')
      OR (p_form='DOLUM' AND b.kaynak IS DISTINCT FROM 'HOMOJENİZASYON SİLOSU' AND t.vardiya=p_vardiya))
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.d_bbf_imza(p_satirlar jsonb) RETURNS text
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT md5(coalesce(string_agg(concat_ws('|',x->>'bigbag_id',x->>'kg',x->>'urun_kodu',x->>'is_emri',x->>'operator_uid'),';' ORDER BY (x->>'bigbag_id')::bigint),''))
  FROM jsonb_array_elements(p_satirlar) x
$$;

-- Form özeti: satır, toplam, imza, son onay, durum (BEKLIYOR / ONAYLANDI / DEGISTI).
CREATE OR REPLACE FUNCTION csr_hammadde.d_bbf_ozet(p_form text, p_gun date, p_vardiya smallint) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE s jsonb := csr_hammadde.d_bbf_satirlar(p_form,p_gun,p_vardiya); i text; o record;
BEGIN
  i := csr_hammadde.d_bbf_imza(s);
  SELECT x.*, a.gorunen_isim AS onaylayan INTO o FROM csr_hammadde.bigbag_dolum_onaylari x
    LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=x.onaylayan_uid
   WHERE x.form=p_form AND x.uretim_gunu=p_gun AND x.vardiya=p_vardiya ORDER BY x.id DESC LIMIT 1;
  RETURN jsonb_build_object('form',p_form,'uretim_gunu',p_gun,'vardiya',p_vardiya,
    'satir_sayisi',jsonb_array_length(s),
    'toplam_kg',(SELECT coalesce(sum((x->>'kg')::numeric),0) FROM jsonb_array_elements(s) x),
    'imza',i,'satirlar',s,
    'durum',CASE WHEN o.id IS NULL THEN 'BEKLIYOR' WHEN o.satir_imza=i THEN 'ONAYLANDI' ELSE 'DEGISTI' END,
    'onaylayan',o.onaylayan,'onay_zamani',o.onay_zamani,'onayli_satirlar',CASE WHEN o.id IS NOT NULL AND o.satir_imza<>i THEN o.satirlar END);
END $$;

-- Liste: tarih aralığındaki formlar (satırı olan veya daha önce onaylanmış olan), yeni gün önce.
CREATE OR REPLACE FUNCTION public.csr_bbf_liste(p_baslangic date, p_bitis date) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE r jsonb;
BEGIN
  IF NOT csr_hammadde.d_bbf_onayci() THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis<p_baslangic OR p_bitis-p_baslangic>62 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı (en çok 62 gün)'; END IF;
  WITH anahtar AS (
    SELECT DISTINCT CASE WHEN b.kaynak='HOMOJENİZASYON SİLOSU' THEN 'SILO' ELSE 'DOLUM' END AS form, t.uretim_gunu AS gun,
           CASE WHEN b.kaynak='HOMOJENİZASYON SİLOSU' THEN 0 ELSE t.vardiya END::smallint AS vardiya
      FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id=t.bigbag_id
     WHERE t.uretim_gunu BETWEEN p_baslangic AND p_bitis
    UNION
    SELECT form, uretim_gunu, vardiya FROM csr_hammadde.bigbag_dolum_onaylari WHERE uretim_gunu BETWEEN p_baslangic AND p_bitis)
  SELECT coalesce(jsonb_agg(z - 'satirlar' - 'onayli_satirlar' ORDER BY z->>'uretim_gunu' DESC, z->>'form' DESC, (z->>'vardiya')::int DESC),'[]'::jsonb) INTO r
    FROM (SELECT csr_hammadde.d_bbf_ozet(form,gun,vardiya) z FROM anahtar) q
   WHERE (z->>'satir_sayisi')::int>0 OR z->>'durum'<>'BEKLIYOR';
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.csr_bbf_detay(p_form text, p_gun date, p_vardiya smallint) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT csr_hammadde.d_bbf_onayci() THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF NOT ((p_form='SILO' AND p_vardiya=0) OR (p_form='DOLUM' AND p_vardiya IN (1,2))) OR p_gun IS NULL THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  RETURN csr_hammadde.d_bbf_ozet(p_form,p_gun,p_vardiya);
END $$;

-- Onay: ekranda görülen imza güncel olmalı; kendi doldurduğu satırı olan formu onaylayamaz.
CREATE OR REPLACE FUNCTION public.csr_bbf_onayla(p_form text, p_gun date, p_vardiya smallint, p_imza text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE z jsonb;
BEGIN
  IF NOT csr_hammadde.d_bbf_onayci() THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF NOT ((p_form='SILO' AND p_vardiya=0) OR (p_form='DOLUM' AND p_vardiya IN (1,2))) OR p_gun IS NULL THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('csr_bbf|'||p_form||'|'||p_gun||'|'||p_vardiya));
  z := csr_hammadde.d_bbf_ozet(p_form,p_gun,p_vardiya);
  IF (z->>'satir_sayisi')::int=0 THEN RAISE EXCEPTION 'Formda onaylanacak BigBag yok'; END IF;
  IF p_imza IS DISTINCT FROM z->>'imza' THEN RAISE EXCEPTION 'Form siz bakarken değişti; sayfayı yenileyip tekrar kontrol edin'; END IF;
  IF z->>'durum'='ONAYLANDI' THEN RETURN z - 'satirlar' - 'onayli_satirlar'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(z->'satirlar') x WHERE (x->>'operator_uid')::uuid=auth.uid()) THEN
    RAISE EXCEPTION 'Kendi doldurduğunuz BigBag''lerin formunu onaylayamazsınız'; END IF;
  INSERT INTO csr_hammadde.bigbag_dolum_onaylari(form,uretim_gunu,vardiya,satir_imza,satir_sayisi,toplam_kg,satirlar,onaylayan_uid)
  VALUES (p_form,p_gun,p_vardiya,z->>'imza',(z->>'satir_sayisi')::int,(z->>'toplam_kg')::numeric,z->'satirlar',auth.uid());
  RETURN csr_hammadde.d_bbf_ozet(p_form,p_gun,p_vardiya) - 'satirlar' - 'onayli_satirlar';
END $$;

-- Yetkiler: yardımcılar kapalı, yalnız 3 public RPC oturumlu kullanıcıya (içeride rol kontrolü var).
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.d_bbf_onayci()','csr_hammadde.d_bbf_satirlar(text,date,smallint)','csr_hammadde.d_bbf_imza(jsonb)',
                           'csr_hammadde.d_bbf_ozet(text,date,smallint)','public.csr_bbf_liste(date,date)',
                           'public.csr_bbf_detay(text,date,smallint)','public.csr_bbf_onayla(text,date,smallint,text)'] LOOP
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
  IF NOT has_function_privilege('authenticated','public.csr_bbf_onayla(text,date,smallint,text)','EXECUTE')
     OR has_function_privilege('authenticated','csr_hammadde.d_bbf_satirlar(text,date,smallint)','EXECUTE')
     OR has_function_privilege('anon','public.csr_bbf_liste(date,date)','EXECUTE')
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='csr_hammadde.bigbag_dolum_onaylari'::regclass) THEN
    RAISE EXCEPTION 'V8G4 yetki dogrulamasi basarisiz'; END IF;
END $$;

SELECT 'CSR_V8G4_BIGBAG_DOLUM_FORMLARI_OK' AS sonuc;
