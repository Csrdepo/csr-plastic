-- CSR 19: İDA.FR.001 Duyuru Formu.
--   Duyuru yapar: Ulaş (vardiya_sevkiyat), Seçil (vardiya_izleme), Yıldız (kalite), Gülcan (insan_kaynaklari), şefler, vardiya amirleri, sistem sahibi.
--   Onay yok; yayınlanınca uygulamaya giren her personelin önüne pencere olarak çıkar, "Okudum" deyince bir daha çıkmaz.
--   Yayın bitiş tarihi (isteğe bağlı) geçince pencere çıkmaz. Yapan / sistem sahibi duyuruyu yayından kaldırabilir.
--   Yeni tablolar csr_kys.duyurular, csr_kys.duyuru_okuma; erişim yalnız RPC ile. Mevcut tablolara dokunmaz. Tekrar çalıştırılabilir.
BEGIN;

DO $$ BEGIN
  IF to_regclass('csr_kys.kys_form_sayac') IS NULL THEN RAISE EXCEPTION 'Önce SQL 13 çalıştırılmalı'; END IF;
END $$;

CREATE TABLE IF NOT EXISTS csr_kys.duyurular (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  belge_no text NOT NULL UNIQUE,
  baslik text NOT NULL CHECK (length(btrim(baslik)) BETWEEN 3 AND 200),
  metin text NOT NULL CHECK (length(btrim(metin)) BETWEEN 3 AND 8000),
  duyuru_tarihi date NOT NULL,
  yayin_bitis date,
  veri jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(veri)='object'),
  olusturan_uid uuid NOT NULL,
  olusturan text,
  kaldirildi boolean NOT NULL DEFAULT false,
  olusturma_zamani timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS csr_kys.duyuru_okuma (
  duyuru_id bigint NOT NULL REFERENCES csr_kys.duyurular(id),
  kullanici_uid uuid NOT NULL,
  zaman timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (duyuru_id, kullanici_uid)
);
REVOKE ALL ON csr_kys.duyurular, csr_kys.duyuru_okuma FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON csr_kys.duyurular, csr_kys.duyuru_okuma FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON csr_kys.duyurular, csr_kys.duyuru_okuma FROM authenticated'; END IF;
END $$;
ALTER TABLE csr_kys.duyurular ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_kys.duyuru_okuma ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION csr_kys.duyuru_yapabilir(p_rol text) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT p_rol IN ('vardiya_sevkiyat','vardiya_izleme','kalite','insan_kaynaklari','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','vardiya_amiri','sistem_sahibi')
$$;

CREATE OR REPLACE FUNCTION csr_kys.duyuru_json(d csr_kys.duyurular, p_uid uuid, p_sayi boolean) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT to_jsonb(d) - 'olusturan_uid' || jsonb_build_object(
    'benim', d.olusturan_uid=p_uid,
    'okudum', EXISTS (SELECT 1 FROM csr_kys.duyuru_okuma o WHERE o.duyuru_id=d.id AND o.kullanici_uid=p_uid),
    'okuyan_sayisi', CASE WHEN p_sayi THEN (SELECT count(*) FROM csr_kys.duyuru_okuma o WHERE o.duyuru_id=d.id) END,
    'personel_sayisi', CASE WHEN p_sayi THEN (SELECT count(*) FROM csr_yetki.atamalar) END)
$$;

CREATE OR REPLACE FUNCTION public.csr_duyuru_yayinla(p_veri jsonb) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; d csr_kys.duyurular; t date := (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date; bit date; ay text; n int;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL OR NOT csr_kys.duyuru_yapabilir(b.rol) THEN RAISE EXCEPTION 'Duyuru yapma yetkiniz yok' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_veri) IS DISTINCT FROM 'object' OR length(p_veri::text) > 20000 THEN RAISE EXCEPTION 'Geçersiz duyuru'; END IF;
  IF length(btrim(coalesce(p_veri->>'baslik','')))<3 THEN RAISE EXCEPTION 'Duyuru başlığını yazın'; END IF;
  IF length(btrim(coalesce(p_veri->>'metin','')))<3 THEN RAISE EXCEPTION 'Duyuru metnini yazın'; END IF;
  BEGIN bit := nullif(p_veri->>'yayin_bitis','')::date; EXCEPTION WHEN others THEN RAISE EXCEPTION 'Yayın bitiş tarihi geçersiz'; END;
  IF bit IS NOT NULL AND bit < t THEN RAISE EXCEPTION 'Yayın bitiş tarihi bugünden önce olamaz'; END IF;
  ay := to_char(t,'YYYYMM');
  INSERT INTO csr_kys.kys_form_sayac(anahtar,son) VALUES ('DY'||ay,1)
    ON CONFLICT (anahtar) DO UPDATE SET son=csr_kys.kys_form_sayac.son+1 RETURNING son INTO n;
  INSERT INTO csr_kys.duyurular(belge_no,baslik,metin,duyuru_tarihi,yayin_bitis,veri,olusturan_uid,olusturan)
    VALUES ('DY-'||ay||'-'||lpad(n::text,3,'0'), btrim(p_veri->>'baslik'), btrim(p_veri->>'metin'), t, bit,
      jsonb_strip_nulls(jsonb_build_object('toplanti_tarihi',nullif(p_veri->>'toplanti_tarihi',''),'toplanti_saati',nullif(left(p_veri->>'toplanti_saati',20),''),
        'toplanti_yeri',nullif(left(btrim(coalesce(p_veri->>'toplanti_yeri','')),200),''))), b.uid, b.ad)
    RETURNING * INTO d;
  INSERT INTO csr_kys.duyuru_okuma(duyuru_id,kullanici_uid) VALUES (d.id,b.uid) ON CONFLICT DO NOTHING;
  RETURN csr_kys.duyuru_json(d, b.uid, true);
END $$;

-- Giriş penceresi: yayındaki, okunmamış duyurular (eskiden yeniye).
CREATE OR REPLACE FUNCTION public.csr_duyuru_okunmamis() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RETURN '[]'::jsonb; END IF;
  SELECT coalesce(jsonb_agg(csr_kys.duyuru_json(d, b.uid, false) ORDER BY d.id),'[]') INTO r FROM csr_kys.duyurular d
   WHERE NOT d.kaldirildi AND (d.yayin_bitis IS NULL OR d.yayin_bitis >= (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date)
     AND NOT EXISTS (SELECT 1 FROM csr_kys.duyuru_okuma o WHERE o.duyuru_id=d.id AND o.kullanici_uid=b.uid);
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.csr_duyuru_okudum(p_id bigint) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM csr_kys.duyurular WHERE id=p_id) THEN RAISE EXCEPTION 'Duyuru bulunamadı'; END IF;
  INSERT INTO csr_kys.duyuru_okuma(duyuru_id,kullanici_uid) VALUES (p_id,b.uid) ON CONFLICT DO NOTHING;
  RETURN true;
END $$;

-- Duyuru arşivi (tüm personel görür; okuyan sayısı yalnız duyuru yapabilenlere).
CREATE OR REPLACE FUNCTION public.csr_duyuru_listesi() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT coalesce(jsonb_agg(x.j ORDER BY x.id DESC),'[]') INTO r FROM (
    SELECT d.id, csr_kys.duyuru_json(d, b.uid, csr_kys.duyuru_yapabilir(b.rol)) j FROM csr_kys.duyurular d
     WHERE NOT d.kaldirildi OR d.olusturan_uid=b.uid OR b.rol='sistem_sahibi' ORDER BY d.id DESC LIMIT 200) x;
  RETURN jsonb_build_object('yapabilir', csr_kys.duyuru_yapabilir(b.rol), 'duyurular', r);
END $$;

CREATE OR REPLACE FUNCTION public.csr_duyuru_kaldir(p_id bigint) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; d csr_kys.duyurular;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  SELECT * INTO d FROM csr_kys.duyurular WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR NOT (d.olusturan_uid=b.uid OR b.rol='sistem_sahibi') THEN RAISE EXCEPTION 'Duyuru bulunamadı'; END IF;
  UPDATE csr_kys.duyurular SET kaldirildi=true WHERE id=p_id RETURNING * INTO d;
  RETURN csr_kys.duyuru_json(d, b.uid, true);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['csr_kys.duyuru_yapabilir(text)','csr_kys.duyuru_json(csr_kys.duyurular,uuid,boolean)',
    'public.csr_duyuru_yayinla(jsonb)','public.csr_duyuru_okunmamis()','public.csr_duyuru_okudum(bigint)','public.csr_duyuru_listesi()','public.csr_duyuru_kaldir(bigint)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
      IF f LIKE 'public.%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
      ELSE EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f); END IF;
    END IF;
  END LOOP;
END $$;

SELECT 'CSR_19_OK' AS sonuc,
  (SELECT count(*) FROM pg_proc WHERE proname LIKE 'csr_duyuru_%' AND pronamespace='public'::regnamespace) AS rpc_sayisi,
  (SELECT relrowsecurity FROM pg_class WHERE oid='csr_kys.duyurular'::regclass) AS rls;

COMMIT;
