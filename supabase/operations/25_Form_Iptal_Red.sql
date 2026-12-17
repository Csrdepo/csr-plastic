-- CSR 25: Çıkmaz sokak kalmasın — her form İPTAL / RED ile sonuçlanabilir ve arşive düşer.
--   Sorun: "Düzeltme istendi" denen form, dolduran düzeltmezse sonsuza kadar açık kalıyordu; yanlış/mükerrer formu kapatmanın yolu yoktu.
--   KYS/İK/İSG formları (csr_kys.kys_formlar): dolduran kendi açık formunu GERİ ÇEKER; o aşamadaki onaylayan REDDEDER
--     (bekleyen ya da düzeltme bekleyen formu). Durum IPTAL, gerekçe zorunlu, arşivde görünür.
--   Uygunsuzluk (KYS.FR.010): dolduran (amir onayı/düzeltme aşamasında), amir (amir onayı/düzeltme), kalite (kalite/atandı/düzeltme) → IPTAL.
--   İzin (İK.FR.004): talep sahibi bekleyen ya da revize talebini geri çeker → REDDEDILDI ("Talep sahibi geri çekti").
--   Arşiv sorgusu (SQL 24) IPTAL'i de içerir. Mevcut kayıtlar değişmez.
BEGIN;

DO $$ BEGIN
  IF to_regprocedure('public.csr_kys_form_arsiv(text,date,date)') IS NULL THEN RAISE EXCEPTION 'Önce SQL 24 çalıştırılmalı'; END IF;
  IF to_regprocedure('public.csr_uyg_ata(bigint,integer,uuid,date,text)') IS NULL THEN RAISE EXCEPTION 'Önce SQL 23 çalıştırılmalı'; END IF;
  IF to_regclass('csr_ik.izin_talepleri') IS NULL THEN RAISE EXCEPTION 'İzin tablosu yok'; END IF;
END $$;

-- ---------- KYS / İK / İSG formları ----------
ALTER TABLE csr_kys.kys_formlar DROP CONSTRAINT IF EXISTS kys_formlar_durum_check;
ALTER TABLE csr_kys.kys_formlar ADD CONSTRAINT kys_formlar_durum_check CHECK (durum IN ('ONAY_BEKLIYOR','ONAYLANDI','DUZELTME','ACIK','TAMAMLANDI','AMIR_ONAYI','IK_ONAYI','ARSIV','IPTAL'));

CREATE OR REPLACE FUNCTION public.csr_kys_form_iptal(p_id bigint, p_surum integer, p_gerekce text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; f csr_kys.kys_formlar; g text := nullif(btrim(coalesce(p_gerekce,'')),''); sahip boolean; onayci boolean; tur text;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF g IS NULL OR length(g) < 3 THEN RAISE EXCEPTION 'İptal / ret gerekçesini yazın'; END IF;
  IF length(g) > 2000 THEN RAISE EXCEPTION 'Gerekçe çok uzun'; END IF;
  y := csr_kys.kf_yetki(b.rol);
  SELECT * INTO f FROM csr_kys.kys_formlar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF f.durum IN ('ONAYLANDI','TAMAMLANDI','ARSIV','IPTAL') THEN RAISE EXCEPTION 'Bu form zaten sonuçlanmış'; END IF;
  IF p_surum IS DISTINCT FROM f.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  a := csr_kys.kf_anahtar(f.form_no);
  sahip := f.olusturan_uid=b.uid;
  onayci := b.rol='sistem_sahibi' OR CASE
    WHEN f.form_no='İK.FR.048' THEN (f.durum IN ('AMIR_ONAYI','DUZELTME') AND (y->>'sk_amir')::boolean AND NOT sahip) OR (f.durum IN ('IK_ONAYI','DUZELTME') AND (y->>'sk_ik')::boolean)
    WHEN f.form_no='İSG.FR.007' THEN (f.durum IN ('AMIR_ONAYI','DUZELTME') AND (y->>'rk_amir')::boolean AND NOT sahip) OR (f.durum IN ('ONAY_BEKLIYOR','DUZELTME') AND (y->>'isg_onay')::boolean AND NOT sahip)
    WHEN f.form_no='KYS.FR.036' THEN f.durum='ACIK' AND (y->>'fr036_degerlendir')::boolean AND NOT sahip
    ELSE f.durum IN ('ONAY_BEKLIYOR','DUZELTME') AND (y->>a.karar)::boolean AND (NOT sahip OR f.form_no IN ('KYS.FR.006','KYS.FR.035')) END;
  IF NOT (sahip OR onayci) THEN RAISE EXCEPTION 'Bu formu iptal etme / reddetme yetkiniz yok' USING ERRCODE='42501'; END IF;
  tur := CASE WHEN sahip AND NOT (onayci AND b.rol<>'sistem_sahibi' AND f.form_no IN ('KYS.FR.006','KYS.FR.035')) THEN 'GERI_CEKILDI' ELSE 'REDDEDILDI' END;
  UPDATE csr_kys.kys_formlar SET durum='IPTAL',
    degerlendirme=coalesce(degerlendirme,'{}'::jsonb) - 'not' || jsonb_build_object('iptal_tur',tur,'iptal_gerekce',g,'iptal_eden',b.ad,
      'iptal_tarih',to_char(clock_timestamp() AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD HH24:MI'),'iptal_onceki_durum',f.durum),
    karar_veren_uid=b.uid, karar_zamani=clock_timestamp(), surum=surum+1, guncelleme_zamani=clock_timestamp()
    WHERE id=f.id RETURNING * INTO f;
  INSERT INTO csr_kys.kys_form_gecmisi(form_id,islem,yapan_uid,gerekce) VALUES (f.id, tur||'→IPTAL', b.uid, g);
  RETURN csr_kys.kf_json(f, true);
END $$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_arsiv(p_form text, p_baslangic date, p_bitis date) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; tumu boolean; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_form NOT IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','KYS.FR.036','İK.FR.048','İSG.FR.005','İSG.FR.007') THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis < p_baslangic OR p_bitis - p_baslangic > 370 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı (en fazla 1 yıl)'; END IF;
  y := csr_kys.kf_yetki(b.rol); a := csr_kys.kf_anahtar(p_form);
  tumu := CASE p_form
    WHEN 'İK.FR.048' THEN (y->>'sk_tumu')::boolean
    WHEN 'İSG.FR.005' THEN (y->>'isg_onay')::boolean
    WHEN 'İSG.FR.007' THEN (y->>'rk_karar')::boolean
    WHEN 'KYS.FR.012' THEN (y->>'tumu')::boolean OR (y->>a.karar)::boolean OR (y->>a.olustur)::boolean
    ELSE (y->>'tumu')::boolean OR (y->>a.karar)::boolean END;
  SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
    SELECT * FROM csr_kys.kys_formlar f
     WHERE f.form_no=p_form AND f.durum IN ('ONAYLANDI','TAMAMLANDI','ARSIV','IPTAL')
       AND (tumu OR f.olusturan_uid=b.uid)
       AND (coalesce(f.karar_zamani, f.olusturma_zamani) AT TIME ZONE 'Europe/Istanbul')::date BETWEEN p_baslangic AND p_bitis
     ORDER BY f.id DESC LIMIT 2000) f;
  RETURN r;
END $$;

-- ---------- Uygunsuzluk (KYS.FR.010) ----------
ALTER TABLE csr_kys.uygunsuzluklar ADD COLUMN IF NOT EXISTS iptal_eden_uid uuid, ADD COLUMN IF NOT EXISTS iptal_gerekcesi text, ADD COLUMN IF NOT EXISTS iptal_zamani timestamptz;
ALTER TABLE csr_kys.uygunsuzluklar DROP CONSTRAINT IF EXISTS uygunsuzluklar_durum_check;
ALTER TABLE csr_kys.uygunsuzluklar ADD CONSTRAINT uygunsuzluklar_durum_check CHECK (durum IN ('AMIR_ONAYI','DUZELTME','KALITE','ATANDI','KAPANDI','IPTAL'));
ALTER TABLE csr_kys.uygunsuzluklar DROP CONSTRAINT IF EXISTS uygunsuzluklar_iptal_check;
ALTER TABLE csr_kys.uygunsuzluklar ADD CONSTRAINT uygunsuzluklar_iptal_check CHECK ((durum <> 'IPTAL' OR (iptal_eden_uid IS NOT NULL AND length(btrim(coalesce(iptal_gerekcesi,''))) > 0)) AND length(coalesce(iptal_gerekcesi,'')) <= 2000);
ALTER TABLE csr_kys.uygunsuzluk_gecmisi DROP CONSTRAINT IF EXISTS uygunsuzluk_gecmisi_islem_check;
ALTER TABLE csr_kys.uygunsuzluk_gecmisi ADD CONSTRAINT uygunsuzluk_gecmisi_islem_check CHECK (islem IN
  ('GONDERILDI','YENIDEN_GONDERILDI','AMIR_ONAYLADI','DUZELTME_ISTENDI','DEGERLENDIRILDI','ATANDI','EK_TERMIN','SORUMLU_TAMAMLADI','IPTAL'));

CREATE OR REPLACE FUNCTION csr_kys.d_json(u csr_kys.uygunsuzluklar) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT to_jsonb(u) || jsonb_build_object(
    'amir_onaylayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.amir_onaylayan_uid),
    'duzeltme_isteyen', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.duzeltme_isteyen_uid),
    'degerlendiren', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.degerlendiren_uid),
    'atanan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.atanan_uid),
    'atayan', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.atayan_uid),
    'iptal_eden', (SELECT gorunen_isim FROM csr_yetki.atamalar WHERE kullanici_uid=u.iptal_eden_uid),
    'termin_doldu', u.durum='ATANDI' AND u.termin < csr_kys.uyg_bugun(),
    'kalite_adlari', (SELECT coalesce(jsonb_agg(DISTINCT gorunen_isim),'[]') FROM csr_yetki.atamalar WHERE rol='kalite'),
    'gecmis', (SELECT coalesce(jsonb_agg(jsonb_build_object('islem',g.islem,'yapan',a.gorunen_isim,'gerekce',g.gerekce,'zaman',g.zaman) ORDER BY g.id),'[]')
                 FROM csr_kys.uygunsuzluk_gecmisi g LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=g.yapan_uid WHERE g.uygunsuzluk_id=u.id))
$$;

CREATE OR REPLACE FUNCTION public.csr_uyg_iptal(p_id bigint, p_surum integer, p_gerekce text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; u csr_kys.uygunsuzluklar; g text := nullif(btrim(coalesce(p_gerekce,'')),'');
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF g IS NULL OR length(g) < 3 THEN RAISE EXCEPTION 'İptal gerekçesini yazın'; END IF;
  IF length(g) > 2000 THEN RAISE EXCEPTION 'Gerekçe çok uzun'; END IF;
  SELECT * INTO u FROM csr_kys.uygunsuzluklar WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF u.durum IN ('KAPANDI','IPTAL') THEN RAISE EXCEPTION 'Bu form zaten sonuçlanmış'; END IF;
  IF p_surum IS DISTINCT FROM u.surum THEN RAISE EXCEPTION 'Form başka bir yerde değişti; sayfayı yenileyin'; END IF;
  IF NOT (b.rol='sistem_sahibi'
       OR (u.tespit_eden_uid=b.uid AND u.durum IN ('AMIR_ONAYI','DUZELTME'))
       OR (b.rol='vardiya_amiri' AND u.tespit_eden_uid<>b.uid AND u.durum IN ('AMIR_ONAYI','DUZELTME'))
       OR (b.rol='kalite' AND u.tespit_eden_uid<>b.uid AND u.durum IN ('KALITE','ATANDI','DUZELTME'))) THEN
    RAISE EXCEPTION 'Bu formu iptal etme yetkiniz yok' USING ERRCODE='42501'; END IF;
  UPDATE csr_kys.uygunsuzluklar SET durum='IPTAL', iptal_eden_uid=b.uid, iptal_gerekcesi=g, iptal_zamani=clock_timestamp(),
    surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=u.id RETURNING * INTO u;
  INSERT INTO csr_kys.uygunsuzluk_gecmisi(uygunsuzluk_id,islem,yapan_uid,gerekce) VALUES (u.id,'IPTAL',b.uid,g);
  RETURN csr_kys.d_json(u);
END $$;

-- ---------- İzin (İK.FR.004): talep sahibi geri çeker ----------
CREATE OR REPLACE FUNCTION public.csr_izin_geri_cek(p_id bigint, p_surum integer, p_gerekce text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_uid uuid := auth.uid(); t csr_ik.izin_talepleri; g text := nullif(btrim(coalesce(p_gerekce,'')),'');
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM csr_yetki.atamalar WHERE kullanici_uid=v_uid) THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF g IS NULL OR length(g) < 3 THEN RAISE EXCEPTION 'Geri çekme gerekçesini yazın'; END IF;
  IF length(g) > 1900 THEN RAISE EXCEPTION 'Gerekçe çok uzun'; END IF;
  SELECT * INTO t FROM csr_ik.izin_talepleri WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR t.talep_eden_uid<>v_uid THEN RAISE EXCEPTION 'Kayıt bulunamadı'; END IF;
  IF t.durum NOT IN ('ILK_ONAY','SON_ONAY','REVIZE') THEN RAISE EXCEPTION 'Yalnız sonuçlanmamış talep geri çekilebilir'; END IF;
  IF p_surum IS DISTINCT FROM t.surum THEN RAISE EXCEPTION 'Talep başka bir yerde değişti; sayfayı yenileyin'; END IF;
  UPDATE csr_ik.izin_talepleri SET durum='REDDEDILDI', karar_veren_uid=v_uid, karar_gerekcesi='Talep sahibi geri çekti: '||g,
    surum=surum+1, guncelleme_zamani=clock_timestamp() WHERE id=t.id;
  INSERT INTO csr_ik.izin_gecmisi(talep_id,islem,yapan_uid,gerekce) VALUES (t.id,'REDDEDILDI',v_uid,'Talep sahibi geri çekti: '||g);
  RETURN jsonb_build_object('id',t.id,'durum','REDDEDILDI');
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.csr_kys_form_iptal(bigint,integer,text)','public.csr_kys_form_arsiv(text,date,date)','csr_kys.d_json(csr_kys.uygunsuzluklar)',
      'public.csr_uyg_iptal(bigint,integer,text)','public.csr_izin_geri_cek(bigint,integer,text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
      IF f LIKE 'public.%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
      ELSE EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f); END IF;
    END IF;
  END LOOP;
END $$;

SELECT 'CSR_25_OK' AS sonuc,
  (SELECT count(*) FROM csr_kys.kys_formlar WHERE durum NOT IN ('ONAYLANDI','TAMAMLANDI','ARSIV','IPTAL')) AS acik_kys_form,
  (SELECT count(*) FROM csr_kys.uygunsuzluklar WHERE durum NOT IN ('KAPANDI','IPTAL')) AS acik_uygunsuzluk,
  (SELECT count(*) FROM csr_ik.izin_talepleri WHERE durum NOT IN ('ONAYLANDI','REDDEDILDI')) AS acik_izin;

COMMIT;
