-- CSR 23: KYS.FR.010 Uygunsuzluk — Kalite (Yıldız Hanım) formu termin ile atar.
--   Atanabilir: Ulaş (vardiya_sevkiyat), Seçil (vardiya_izleme), Furkan (bakim_sefi), Kubilay (aritma_sefi), vardiya amirleri.
--   Akış: KALITE → (ata + termin) ATANDI → sorumlu "yaptım" der VEYA termin dolar → Kaliteye döner
--         → Kalite kapatır (mevcut değerlendirme) ya da ek termin verir (yeniden ATANDI).
--   Atanan kişiye zil + telefon bildirimi (csr_bildirimler, olay 'uygunsuzluk'). Sorumlu tamamlayınca Kaliteye bildirim.
--   Yalnız csr_kys.uygunsuzluklar'a yeni sütunlar + kurallar; mevcut kayıtlar ve diğer formlar değişmez.
BEGIN;

DO $$ BEGIN
  IF to_regclass('csr_kys.uygunsuzluklar') IS NULL THEN RAISE EXCEPTION 'V8G7 (uygunsuzluk) kurulu değil'; END IF;
END $$;

ALTER TABLE csr_kys.uygunsuzluklar
  ADD COLUMN IF NOT EXISTS atanan_uid uuid,
  ADD COLUMN IF NOT EXISTS atayan_uid uuid,
  ADD COLUMN IF NOT EXISTS atama_zamani timestamptz,
  ADD COLUMN IF NOT EXISTS termin date,
  ADD COLUMN IF NOT EXISTS atama_notu text,
  ADD COLUMN IF NOT EXISTS ek_termin_sayisi integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sorumlu_cevap text,
  ADD COLUMN IF NOT EXISTS sorumlu_cevap_zamani timestamptz;
ALTER TABLE csr_kys.uygunsuzluklar DROP CONSTRAINT IF EXISTS uygunsuzluklar_durum_check;
ALTER TABLE csr_kys.uygunsuzluklar ADD CONSTRAINT uygunsuzluklar_durum_check CHECK (durum IN ('AMIR_ONAYI','DUZELTME','KALITE','ATANDI','KAPANDI'));
ALTER TABLE csr_kys.uygunsuzluklar DROP CONSTRAINT IF EXISTS uygunsuzluklar_atama_check;
ALTER TABLE csr_kys.uygunsuzluklar ADD CONSTRAINT uygunsuzluklar_atama_check CHECK (
  (durum <> 'ATANDI' OR (atanan_uid IS NOT NULL AND termin IS NOT NULL))
  AND length(coalesce(atama_notu,'')) <= 2000 AND length(coalesce(sorumlu_cevap,'')) <= 4000);
ALTER TABLE csr_kys.uygunsuzluk_gecmisi DROP CONSTRAINT IF EXISTS uygunsuzluk_gecmisi_islem_check;
ALTER TABLE csr_kys.uygunsuzluk_gecmisi ADD CONSTRAINT uygunsuzluk_gecmisi_islem_check CHECK (islem IN
  ('GONDERILDI','YENIDEN_GONDERILDI','AMIR_ONAYLADI','DUZELTME_ISTENDI','DEGERLENDIRILDI','ATANDI','EK_TERMIN','SORUMLU_TAMAMLADI'));
CREATE INDEX IF NOT EXISTS uygunsuzluklar_atanan ON csr_kys.uygunsuzluklar(atanan_uid, durum);

CREATE OR REPLACE FUNCTION csr_kys.uyg_atanabilir(p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_rol IN ('vardiya_sevkiyat','vardiya_izleme','bakim_sefi','aritma_sefi','vardiya_amiri')
$$;
CREATE OR REPLACE FUNCTION csr_kys.uyg_bugun() RETURNS date
  LANGUAGE sql STABLE SET search_path TO '' AS $$ SELECT (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date $$;

-- Bildirim yazılamazsa işlem YİNE tamamlanır.
CREATE OR REPLACE FUNCTION csr_kys.uyg_bildir(p_alici uuid, p_rapor text, p_baslik text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF p_alici IS NULL OR to_regclass('public.csr_bildirimler') IS NULL THEN RETURN; END IF;
  EXECUTE 'INSERT INTO public.csr_bildirimler(alici, ariza_id, olay, baslik) VALUES ($1,$2,''uygunsuzluk'',$3)' USING p_alici, p_rapor, left(p_baslik,300);
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'CSR uygunsuzluk bildirimi yazılamadı (SQLSTATE %)', SQLSTATE;
END $$;

CREATE OR REPLACE FUNCTION csr_kys.d_json(u csr_kys.uygunsuzluklar) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT to_jsonb(u) || jsonb_build_object(
    'amir_onaylayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.amir_onaylayan_uid),
    'duzeltme_isteyen', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.duzeltme_isteyen_uid),
    'degerlendiren', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.degerlendiren_uid),
    'atanan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.atanan_uid),
    'atayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.atayan_uid),
    'termin_doldu', u.durum='ATANDI' AND u.termin < csr_kys.uyg_bugun(),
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
  RETURN jsonb_build_object('ad',b.ad,'rol',b.rol,'amir',b.rol='vardiya_amiri','kalite',b.rol='kalite','tumu',csr_kys.d_tumunu_gorur(b.rol),
    'sorumlu', csr_kys.uyg_atanabilir(b.rol),
    'atanacaklar', CASE WHEN b.rol='kalite' THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('uid',a.kullanici_uid,'ad',a.gorunen_isim) ORDER BY a.gorunen_isim),'[]')
        FROM csr_yetki.atamalar a WHERE csr_kys.uyg_atanabilir(a.rol)) ELSE '[]'::jsonb END);
END $$;

-- Kalite: ata (KALITE'den) veya ek termin (ATANDI, termin dolmuş). Kişi değiştirilebilir.
CREATE OR REPLACE FUNCTION public.csr_uyg_ata(p_id bigint, p_surum integer, p_atanan uuid, p_termin date, p_not text DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar; ar text; ek boolean;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL OR b.rol<>'kalite' THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT rol INTO ar FROM csr_yetki.atamalar WHERE kullanici_uid=p_atanan LIMIT 1;
  IF ar IS NULL OR NOT csr_kys.uyg_atanabilir(ar) THEN RAISE EXCEPTION 'Atanacak kişiyi seçin (Ulaş / Seçil / Furkan / Kubilay / vardiya amiri)'; END IF;
  IF p_termin IS NULL OR p_termin < csr_kys.uyg_bugun() THEN RAISE EXCEPTION 'Termin bugün ya da ileri bir tarih olmalı'; END IF;
  IF p_termin > csr_kys.uyg_bugun() + 365 THEN RAISE EXCEPTION 'Termin en fazla 1 yıl olabilir'; END IF;
  IF length(coalesce(p_not,'')) > 2000 THEN RAISE EXCEPTION 'Not çok uzun'; END IF;
  SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF u.tespit_eden_uid=b.uid THEN RAISE EXCEPTION 'Kendi formunuzu atayamazsınız'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  ek := u.durum='ATANDI';
  IF NOT (u.durum='KALITE' OR (ek AND u.termin < csr_kys.uyg_bugun())) THEN RAISE EXCEPTION 'Termin dolmadan ek termin verilemez'; END IF;
  ek := ek OR u.atanan_uid IS NOT NULL;
  UPDATE csr_kys.uygunsuzluklar SET durum='ATANDI', atanan_uid=p_atanan, atayan_uid=b.uid, atama_zamani=clock_timestamp(), termin=p_termin,
    atama_notu=nullif(btrim(coalesce(p_not,'')),''), ek_termin_sayisi=ek_termin_sayisi+CASE WHEN ek THEN 1 ELSE 0 END,
    sorumlu_cevap=CASE WHEN ek THEN sorumlu_cevap END, sorumlu_cevap_zamani=CASE WHEN ek THEN sorumlu_cevap_zamani END,
    surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
  INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid,gerekce)
    VALUES (u.id, CASE WHEN ek THEN 'EK_TERMIN' ELSE 'ATANDI' END, b.uid, 'Termin '||to_char(p_termin,'DD.MM.YYYY')||coalesce(' — '||u.atama_notu,''));
  PERFORM csr_kys.uyg_bildir(p_atanan, u.rapor_no, '⚠️ Uygunsuzluk '||u.rapor_no||' size atandı · termin '||to_char(p_termin,'DD.MM.YYYY'));
  RETURN csr_kys.d_json(u);
END $$;

-- Atanan kişi: yaptığı faaliyeti yazar → Kaliteye döner.
CREATE OR REPLACE FUNCTION public.csr_uyg_sorumlu_tamam(p_id bigint, p_surum integer, p_cevap text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_cevap,''))) < 3 THEN RAISE EXCEPTION 'Yapılan faaliyeti yazın'; END IF;
  IF length(p_cevap) > 4000 THEN RAISE EXCEPTION 'Açıklama çok uzun'; END IF;
  SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR u.atanan_uid IS DISTINCT FROM b.uid THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF u.durum<>'ATANDI' THEN RAISE EXCEPTION 'Bu form size atanmış durumda değil'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  UPDATE csr_kys.uygunsuzluklar SET durum='KALITE', sorumlu_cevap=btrim(p_cevap), sorumlu_cevap_zamani=clock_timestamp(),
    surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
  INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid,gerekce) VALUES (u.id,'SORUMLU_TAMAMLADI',b.uid,left(btrim(p_cevap),500));
  PERFORM csr_kys.uyg_bildir(u.atayan_uid, u.rapor_no, '✓ Uygunsuzluk '||u.rapor_no||': '||b.ad||' faaliyeti tamamladı');
  RETURN csr_kys.d_json(u);
END $$;

-- Değerlendirip kapatma: KALITE'de veya termini dolmuş ATANDI'da.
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
  IF NOT (u.durum='KALITE' OR (u.durum='ATANDI' AND u.termin < csr_kys.uyg_bugun())) THEN RAISE EXCEPTION 'Bu form değerlendirme beklemiyor (termin dolmadı)'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  UPDATE csr_kys.uygunsuzluklar SET durum='KAPANDI',degerlendirme=btrim(p_degerlendirme),sonuc=p_sonuc,dof=p_dof,
    dof_no=CASE WHEN p_dof='GEREKLI' THEN btrim(p_dof_no) END,degerlendiren_uid=b.uid,degerlendirme_zamani=clock_timestamp(),
    surum=surum+1,guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
  INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid) VALUES (u.id,'DEGERLENDIRILDI',b.uid);
  RETURN csr_kys.d_json(u);
END $$;

-- BEKLEYEN: amir → AMIR_ONAYI; kalite → KALITE + termini dolmuş ATANDI; sorumlu → kendisine atanmış ATANDI.
CREATE OR REPLACE FUNCTION public.csr_uyg_listesi(p_mod text, p_baslangic date DEFAULT NULL, p_bitis date DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; r jsonb; t date := csr_kys.uyg_bugun();
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_mod='BENIM' THEN
    SELECT coalesce(jsonb_agg(csr_kys.d_json(u) ORDER BY u.id DESC),'[]') INTO r
      FROM (SELECT * FROM csr_kys.uygunsuzluklar WHERE tespit_eden_uid=b.uid ORDER BY id DESC LIMIT 100) u;
  ELSIF p_mod='BEKLEYEN' THEN
    SELECT coalesce(jsonb_agg(csr_kys.d_json(u) ORDER BY u.id),'[]') INTO r FROM csr_kys.uygunsuzluklar u
     WHERE (b.rol='vardiya_amiri' AND u.durum='AMIR_ONAYI' AND u.tespit_eden_uid<>b.uid)
        OR (b.rol='kalite' AND u.tespit_eden_uid<>b.uid AND (u.durum='KALITE' OR (u.durum='ATANDI' AND u.termin < t)))
        OR (u.durum='ATANDI' AND u.atanan_uid=b.uid);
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
  FOREACH f IN ARRAY ARRAY['csr_kys.uyg_atanabilir(text)','csr_kys.uyg_bugun()','csr_kys.uyg_bildir(uuid,text,text)','csr_kys.d_json(csr_kys.uygunsuzluklar)',
      'public.csr_uyg_profilim()','public.csr_uyg_ata(bigint,integer,uuid,date,text)','public.csr_uyg_sorumlu_tamam(bigint,integer,text)',
      'public.csr_uyg_degerlendir(bigint,integer,text,text,text,text)','public.csr_uyg_listesi(text,date,date)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
      IF f LIKE 'public.%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
      ELSE EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f); END IF;
    END IF;
  END LOOP;
END $$;

SELECT 'CSR_23_OK' AS sonuc,
  (SELECT count(*) FROM csr_kys.uygunsuzluklar) AS mevcut_uygunsuzluk,
  (SELECT count(*) FROM csr_yetki.atamalar a WHERE csr_kys.uyg_atanabilir(a.rol)) AS atanabilir_kisi;

COMMIT;
