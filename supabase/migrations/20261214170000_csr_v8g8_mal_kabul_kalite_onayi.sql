-- V8G8: Mal Kabul (HMD.FR.001) — son onaydan SONRA ek Kalite onayı (14.12.2026 karar: seçenek B).
-- Mevcut akış AYNEN kalır: amir / Melik Başak / sistem sahibi son onayı verir, malzeme o anda kullanıma açılır.
-- Kalite onayı (rol 'kalite' — Yıldız Büyüktürk) bunun üzerine AYRI bir imzadır; stok kullanımını ENGELLEMEZ.
-- Bekleyen listesine yalnız bu migration'dan SONRA son onayı verilen kayıtlar düşer (eski kayıtlar yığılmaz).
-- Yalnız YENİ tablo/fonksiyon; mevcut hiçbir tablo, fonksiyon ve yetki değişmez.

CREATE TABLE IF NOT EXISTS csr_hammadde.mal_kabul_kalite_ayar (
  id smallint PRIMARY KEY CHECK (id = 1),
  baslangic timestamptz NOT NULL
);
INSERT INTO csr_hammadde.mal_kabul_kalite_ayar(id, baslangic) VALUES (1, clock_timestamp()) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS csr_hammadde.mal_kabul_kalite_onaylari (
  mal_kabul_id bigint PRIMARY KEY REFERENCES csr_hammadde.mal_kabulleri(id),
  onaylayan_uid uuid NOT NULL,
  onay_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  kalite_notu text CHECK (length(coalesce(kalite_notu,'')) <= 2000)
);

ALTER TABLE csr_hammadde.mal_kabul_kalite_ayar ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_hammadde.mal_kabul_kalite_onaylari ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_hammadde.mal_kabul_kalite_ayar, csr_hammadde.mal_kabul_kalite_onaylari FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_hammadde.mal_kabul_kalite_ayar, csr_hammadde.mal_kabul_kalite_onaylari FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_hammadde.mal_kabul_kalite_ayar, csr_hammadde.mal_kabul_kalite_onaylari FROM authenticated'; END IF;
END $$;

-- Kalite onayı bekleyen: son onayı verilmiş (TAMAMLANDI / REDDEDİLDİ), başlangıç kaydı değil, son onayı ayar tarihinden sonra, kalite onayı yok.
CREATE OR REPLACE FUNCTION csr_hammadde.d_mkk_bekliyor(m csr_hammadde.mal_kabulleri) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT m.durum IN ('TAMAMLANDI','REDDEDİLDİ') AND NOT m.baslangic_kaydi
     AND m.onay_zamani >= (SELECT baslangic FROM csr_hammadde.mal_kabul_kalite_ayar WHERE id=1)
     AND NOT EXISTS (SELECT 1 FROM csr_hammadde.mal_kabul_kalite_onaylari k WHERE k.mal_kabul_id=m.id)
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.d_mkk_json(m csr_hammadde.mal_kabulleri) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object('id',m.id,'lot_no',m.lot_no,'firma_adi',t.firma_adi,'giris_tarihi',m.giris_tarihi,'kantar_fis_no',m.kantar_fis_no,
    'hammadde_cinsi',m.hammadde_cinsi,'oran',m.oran,'net_kg',m.net_kg,'balya_adedi',bb.balya_adedi,'arac_plaka',m.arac_plaka,'siparis_no',m.siparis_no,
    'karar',m.karar,'aciklama',m.aciklama,'durum',m.durum,
    'olusturan',(SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=m.olusturan_uid),'olusturma_zamani',m.olusturma_zamani,
    'onaylayan',(SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=m.onaylayan_uid),'onay_zamani',m.onay_zamani,
    'kalite_bekliyor',csr_hammadde.d_mkk_bekliyor(m),
    'kalite_onaylayan',(SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=k.onaylayan_uid),'kalite_onay_zamani',k.onay_zamani,'kalite_notu',k.kalite_notu)
  FROM (SELECT 1) x
  LEFT JOIN csr_hammadde.tedarikciler t ON t.id=m.tedarikci_id
  LEFT JOIN csr_hammadde.mal_kabul_balya_bilgisi bb ON bb.mal_kabul_id=m.id
  LEFT JOIN csr_hammadde.mal_kabul_kalite_onaylari k ON k.mal_kabul_id=m.id
$$;

-- BEKLEYEN: yalnız kalite. TUMU (giriş tarihi aralığı, en çok 92 gün): kalite + mal kabul son onay yetkilileri.
CREATE OR REPLACE FUNCTION public.csr_mkk_liste(p_mod text, p_baslangic date DEFAULT NULL, p_bitis date DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_rol text; r jsonb;
BEGIN
  SELECT a.rol INTO v_rol FROM csr_yetki.atamalar a WHERE a.kullanici_uid=auth.uid() AND auth.uid() IS NOT NULL;
  IF v_rol IS NULL OR NOT public.csr_operasyon_erisebilir() THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_mod='BEKLEYEN' THEN
    IF v_rol<>'kalite' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    SELECT coalesce(jsonb_agg(csr_hammadde.d_mkk_json(m) ORDER BY m.onay_zamani),'[]') INTO r
      FROM csr_hammadde.mal_kabulleri m WHERE csr_hammadde.d_mkk_bekliyor(m);
  ELSIF p_mod='TUMU' THEN
    IF v_rol<>'kalite' AND NOT coalesce(csr_hammadde.yetki('menu_onay'),false) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
    IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis<p_baslangic OR p_bitis-p_baslangic>92 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı'; END IF;
    SELECT coalesce(jsonb_agg(csr_hammadde.d_mkk_json(m) ORDER BY m.id DESC),'[]') INTO r
      FROM csr_hammadde.mal_kabulleri m WHERE NOT m.baslangic_kaydi AND m.giris_tarihi BETWEEN p_baslangic AND p_bitis;
  ELSE RAISE EXCEPTION 'Geçersiz liste'; END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.csr_mkk_onayla(p_mal_kabul_id bigint, p_not text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_rol text; m csr_hammadde.mal_kabulleri;
BEGIN
  SELECT a.rol INTO v_rol FROM csr_yetki.atamalar a WHERE a.kullanici_uid=auth.uid() AND auth.uid() IS NOT NULL;
  IF v_rol IS DISTINCT FROM 'kalite' OR NOT public.csr_operasyon_erisebilir() THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT * INTO m FROM csr_hammadde.mal_kabulleri WHERE id=p_mal_kabul_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mal kabul bulunamadı'; END IF;
  IF EXISTS (SELECT 1 FROM csr_hammadde.mal_kabul_kalite_onaylari WHERE mal_kabul_id=m.id) THEN RETURN csr_hammadde.d_mkk_json(m); END IF;
  IF NOT csr_hammadde.d_mkk_bekliyor(m) THEN RAISE EXCEPTION 'Bu mal kabul kalite onayı beklemiyor (önce son onay verilmeli)'; END IF;
  IF m.olusturan_uid=auth.uid() THEN RAISE EXCEPTION 'Kendi kaydınızı onaylayamazsınız'; END IF;
  INSERT INTO csr_hammadde.mal_kabul_kalite_onaylari(mal_kabul_id, onaylayan_uid, kalite_notu) VALUES (m.id, auth.uid(), nullif(btrim(p_not),''));
  RETURN csr_hammadde.d_mkk_json(m);
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.d_mkk_bekliyor(csr_hammadde.mal_kabulleri)','csr_hammadde.d_mkk_json(csr_hammadde.mal_kabulleri)',
      'public.csr_mkk_liste(text,date,date)','public.csr_mkk_onayla(bigint,text)'] LOOP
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
  IF NOT has_function_privilege('authenticated','public.csr_mkk_onayla(bigint,text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.csr_mkk_liste(text,date,date)','EXECUTE')
     OR has_function_privilege('anon','public.csr_mkk_onayla(bigint,text)','EXECUTE')
     OR has_function_privilege('authenticated','csr_hammadde.d_mkk_json(csr_hammadde.mal_kabulleri)','EXECUTE')
     OR has_table_privilege('authenticated','csr_hammadde.mal_kabul_kalite_onaylari','SELECT')
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='csr_hammadde.mal_kabul_kalite_onaylari'::regclass) THEN
    RAISE EXCEPTION 'V8G8 yetki dogrulamasi basarisiz'; END IF;
END $$;

SELECT 'CSR_V8G8_MAL_KABUL_KALITE_OK' AS sonuc,
  (SELECT baslangic FROM csr_hammadde.mal_kabul_kalite_ayar WHERE id=1) AS kalite_onayi_baslangic;
