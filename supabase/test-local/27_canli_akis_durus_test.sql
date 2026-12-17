BEGIN;
-- 27_Canli_Akis_Duruslar.sql
-- Amaç: Üretim (ÜRT.FR.004 makina kullanım) ve ayrıştırma (ÜRT.FR.007) formlarına duruş saati
-- girilince Canlı Akış'ta "1.EXTRUDER duruş aldı", "1.YIKAMA duruş aldı", "Ayrıştırma hattı duruş aldı" görünsün.
-- Yalnız OKUR: taslak (operatör yazarken kaydedilen), onaya gönderilen ve kaydedilmiş formlardan duruşları toplar.
-- Tablo/kolon/tetikleyici EKLEMEZ. Olay zamanı = girilen duruş saati (gece vardiyasında 08:00 öncesi ertesi gün).
-- Aynı duruş taslakta ve kayıtta varsa bir kez gösterilir (önce kayıt, sonra onay, sonra taslak).


CREATE OR REPLACE FUNCTION csr_hammadde.v8o_saat(p_gun date, p_saat text) RETURNS timestamptz
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN p_gun IS NOT NULL AND coalesce(p_saat,'') ~ '^([01]?\d|2[0-3]):[0-5]\d' THEN
    ((p_gun + substring(p_saat from '^\d{1,2}:\d{2}')::time
      + CASE WHEN substring(p_saat from '^\d{1,2}:\d{2}')::time < time '08:00' THEN interval '1 day' ELSE interval '0' END)
     AT TIME ZONE 'Europe/Istanbul') END
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_gun(p text) RETURNS date
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN coalesce(p,'') ~ '^\d{4}-\d{2}-\d{2}' THEN left(p,10)::date
              WHEN coalesce(p,'') ~ '^\d{2}\.\d{2}\.\d{4}' THEN to_date(left(p,10),'DD.MM.YYYY') END
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_dizi(p jsonb) RETURNS SETOF jsonb
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT e FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p) = 'array' THEN p ELSE '[]'::jsonb END) e
   WHERE jsonb_typeof(e) = 'object'
$$;

CREATE OR REPLACE FUNCTION csr_hammadde.v8o_duruslar(p_alt timestamptz, p_ust timestamptz)
RETURNS TABLE(zaman timestamptz, kategori text, baslik text, detay text, kisi text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH
  -- Üretim makina formu kaynakları: f = form içeriği, kaynak önceliği (1 kayıt, 2 onay, 3 taslak)
  uk(oncelik, gun, f, kisi) AS (
    SELECT 1, csr_hammadde.v8o_gun(m.tarih), to_jsonb(m), coalesce(nullif(m.formu_dolduran,''), m.olusturan_kullanici)
      FROM public.makina_kullanim_formlari m WHERE m.created_at >= p_alt - interval '3 days'
    UNION ALL
    SELECT 2, r.uretim_gunu, coalesce(r.veri->'f', r.veri), csr_hammadde.v8o_ad(r.kullanici_uid)
      FROM csr_hammadde.form_onay_kayitlari r
     WHERE r.form_kodu = 'uretim_makina' AND r.uretim_gunu >= (p_alt AT TIME ZONE 'Europe/Istanbul')::date - 2
    UNION ALL
    SELECT 3, t.uretim_gunu, coalesce(t.veri->'f', t.veri), csr_hammadde.v8o_ad(t.kullanici_uid)
      FROM csr_hammadde.form_taslaklari t
     WHERE t.form_kodu = 'uretim_makina' AND t.uretim_gunu >= (p_alt AT TIME ZONE 'Europe/Istanbul')::date - 2
  ),
  us AS (
    SELECT uk.oncelik, uk.kisi, uk.f, x.hat, x.s, csr_hammadde.v8o_saat(uk.gun, x.s->>'durus_saati') AS zaman
      FROM uk, LATERAL (
        SELECT coalesce(nullif(uk.f->>'secili_yikama',''), nullif(split_part(uk.f->>'hat_secimi',' / ',2),''), 'Yıkama hattı') AS hat, s
          FROM csr_hammadde.v8o_dizi(uk.f->'yikama_satirlari') s
        UNION ALL
        SELECT coalesce(nullif(uk.f->>'secili_extruder',''), nullif(split_part(uk.f->>'hat_secimi',' / ',1),''), 'Extruder'), s
          FROM csr_hammadde.v8o_dizi(uk.f->'granul_satirlari') s) x
  ),
  -- Ayrıştırma makina formu kaynakları
  ak(oncelik, gun, f, kisi) AS (
    SELECT 1, m.tarih, to_jsonb(m), m.formu_dolduran
      FROM public.ayristirma_makina_kullanim m WHERE m.created_at >= p_alt - interval '3 days'
    UNION ALL
    SELECT 2, r.uretim_gunu, coalesce(r.veri->'f', r.veri), csr_hammadde.v8o_ad(r.kullanici_uid)
      FROM csr_hammadde.form_onay_kayitlari r
     WHERE r.form_kodu = 'ayristirma_makina' AND r.uretim_gunu >= (p_alt AT TIME ZONE 'Europe/Istanbul')::date - 2
    UNION ALL
    SELECT 3, a.uretim_gunu, coalesce(a.veri->'f', a.veri), csr_hammadde.v8o_ad(coalesce(a.guncelleyen_uid, a.olusturan_uid))
      FROM csr_hammadde.ayristirma_form_taslaklari a
     WHERE a.form_kodu = 'ayristirma_makina' AND a.uretim_gunu >= (p_alt AT TIME ZONE 'Europe/Istanbul')::date - 2
    UNION ALL
    SELECT 3, t.uretim_gunu, coalesce(t.veri->'f', t.veri), csr_hammadde.v8o_ad(t.kullanici_uid)
      FROM csr_hammadde.form_taslaklari t
     WHERE t.form_kodu = 'ayristirma_makina' AND t.uretim_gunu >= (p_alt AT TIME ZONE 'Europe/Istanbul')::date - 2
  ),
  hepsi AS (
    SELECT us.oncelik, us.zaman, 'DURUS'::text AS kategori, us.hat AS anahtar,
      us.hat || ' duruş aldı' AS baslik,
      concat_ws(' · ', 'Saat ' || left(us.s->>'durus_saati', 5),
        'Sebep: ' || nullif(btrim(us.s->>'durma_sebebi'), ''),
        'Süre: ' || nullif(btrim(us.s->>'durma_suresi'), ''),
        nullif(us.f->>'is_emri_no', '')) AS detay,
      us.kisi
      FROM us WHERE us.zaman IS NOT NULL
    UNION ALL
    SELECT ak.oncelik, csr_hammadde.v8o_saat(ak.gun, s->>'durus'), 'DURUS',
      'AYR|' || coalesce(nullif(ak.f->>'hat',''), ''),
      coalesce('Ayrıştırma ' || nullif(ak.f->>'hat', ''), 'Ayrıştırma hattı') || ' duruş aldı',
      concat_ws(' · ', 'Saat ' || left(s->>'durus', 5),
        'Sebep: ' || nullif(btrim(s->>'sebep'), ''), nullif(ak.f->>'is_emri_no', '')),
      ak.kisi
      FROM ak, LATERAL csr_hammadde.v8o_dizi(ak.f->'satirlar') s
     WHERE csr_hammadde.v8o_saat(ak.gun, s->>'durus') IS NOT NULL
  )
  SELECT DISTINCT ON (h.zaman, h.anahtar) h.zaman, h.kategori, h.baslik, h.detay, h.kisi
    FROM hepsi h
   WHERE h.zaman >= p_alt AND h.zaman < p_ust
   ORDER BY h.zaman, h.anahtar, h.oncelik
$$;
REVOKE ALL ON FUNCTION csr_hammadde.v8o_duruslar(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;

-- Canlı akışa ekle (canlı fonksiyon metni yerinde yamalanır; tam 1 eşleşme şart, tekrar çalıştırılabilir)
DO $$
DECLARE d text; n int;
  e text := 'WITH o(zaman, kategori, baslik, detay, kisi) AS (';
  y text := 'WITH o(zaman, kategori, baslik, detay, kisi) AS (' || chr(10)
         || '    SELECT dr.zaman, dr.kategori, dr.baslik, dr.detay, dr.kisi FROM csr_hammadde.v8o_duruslar(v_alt, v_ust) dr' || chr(10)
         || '    UNION ALL';
BEGIN
  d := pg_get_functiondef('public.csr_canli_akis(jsonb)'::regprocedure);
  IF strpos(d, 'v8o_duruslar') > 0 THEN RETURN; END IF;
  n := (length(d) - length(replace(d, e, ''))) / length(e);
  IF n <> 1 THEN RAISE EXCEPTION 'YAMA csr_canli_akis: % eşleşme', n; END IF;
  EXECUTE replace(d, e, y);
END $$;

SELECT 'CSR_27_OK' AS sonuc,
  (strpos(pg_get_functiondef('public.csr_canli_akis(jsonb)'::regprocedure), 'v8o_duruslar') > 0) AS akisa_eklendi,
  (SELECT count(*) FROM csr_hammadde.v8o_duruslar(now() - interval '2 days', now())) AS son_2_gun_durus;


-- test verisi
SET session_replication_role = replica;
DO $$ DECLARE c record; BEGIN FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='ayristirma_makina_kullanim' AND is_nullable='NO' AND column_name<>'id' LOOP EXECUTE format('ALTER TABLE public.ayristirma_makina_kullanim ALTER COLUMN %I DROP NOT NULL', c.column_name); END LOOP; END $$;
INSERT INTO public.makina_kullanim_formlari(created_at, tarih, hat_secimi, is_emri_no, formu_dolduran, yikama_satirlari, granul_satirlari)
VALUES (now(), to_char((now() AT TIME ZONE 'Europe/Istanbul' - interval '8 hours')::date,'YYYY-MM-DD'), '1.EXTRUDER / 1.YIKAMA', 'L-201', 'Ahmet',
  '[{"baslangic_saati":"08:00","durus_saati":"09:15","durma_sebebi":"elek tıkandı","durma_suresi":"20 dk"}]',
  '[{"durus_saati":"10:30","durma_sebebi":"bıçak"},{"durus_saati":""}]');
INSERT INTO csr_hammadde.form_taslaklari(kullanici_uid, form_kodu, uretim_gunu, vardiya, veri, surum)
SELECT gen_random_uuid(), 'uretim_makina', (now() AT TIME ZONE 'Europe/Istanbul' - interval '8 hours')::date, 1,
  '{"f":{"secili_extruder":"1.EXTRUDER","secili_yikama":"1.YIKAMA","yikama_satirlari":[{"durus_saati":"09:15","durma_sebebi":"elek tıkandı"}],"granul_satirlari":[{"durus_saati":"07:30","durma_sebebi":"gece"}]}}', 1;
INSERT INTO public.ayristirma_makina_kullanim(vardiya, yapan_uid, istek_id, created_at, tarih, hat, is_emri_no, formu_dolduran, satirlar)
VALUES ('SABAH', gen_random_uuid(), gen_random_uuid(), now(), (now() AT TIME ZONE 'Europe/Istanbul' - interval '8 hours')::date, '1. HAT', 'L-201', 'Veli', '[{"baslangic":"08:00","durus":"11:05","sebep":"sıkışma"}]');
SELECT to_char(zaman AT TIME ZONE 'Europe/Istanbul','DD HH24:MI'), kategori, baslik, detay, kisi FROM csr_hammadde.v8o_duruslar(now() - interval '2 days', now() + interval '1 day') ORDER BY zaman;
CREATE OR REPLACE FUNCTION public.csr_operasyon_erisebilir() RETURNS boolean LANGUAGE sql AS 'select true';
INSERT INTO csr_yetki.atamalar(kullanici_uid, rol, gorunen_isim) SELECT '3d563e47-49f5-4738-871f-e27dcf6f3716','vardiya_amiri','TEST' WHERE NOT EXISTS (SELECT 1 FROM csr_yetki.atamalar WHERE kullanici_uid='3d563e47-49f5-4738-871f-e27dcf6f3716');
SELECT set_config('request.jwt.claim.sub','3d563e47-49f5-4738-871f-e27dcf6f3716', true);
SELECT jsonb_path_query_array(public.csr_canli_akis('{}'::jsonb), '$.olaylar[*] ? (@.kategori == "DURUS").baslik');
SELECT strpos(pg_get_functiondef('public.csr_canli_akis(jsonb)'::regprocedure),'v8o_duruslar')>0;
ROLLBACK;
