-- V8N - Vardiya belgeleri: vardiya sonu amir onayi -> Dijital Arsiv (yazdirilabilir form)
--
-- Belge turleri (her biri vardiya bazinda tek form; 1 = 08:00-20:00, 2 = 20:00-08:00):
--   FORKLIFT_TASIMA : forkliftcilerin stok hareketleri (tir indirme, hammadde cekimi, presten tasima,
--                     uretime ara mamul, transfer, sayim, iptal). Onaylayan: o vardiyanin amiri.
--   BIGBAG_TESLIM   : uretimden depoya teslim alinan BigBag'ler (teslim zamanina gore). Onaylayan: o vardiyanin amiri.
--   DEPO_STOK       : o vardiyada acilan BigBag stok kayitlari. Onaylayan: depo sefi.
-- Kayitlar eskisi gibi aninda stoka isler; bu surum CANLI TABLOLARA DOKUNMAZ (tetikleyici yok, kolon yok).
-- Onay = o anki icerigin kopyasi (icerik) + parmak izi (md5) yeni bir revizyon satiri olarak saklanir.
-- Onaydan sonra kayit degisirse parmak izi tutmaz -> form "degisti" diye yeniden onaya duser (revizyon 01, 02 ...).
-- Bekleyenler kurulum gununden itibaren ve en fazla son 31 gun icin hesaplanir.
-- d_bakiye / d_ara_dogrula / FM V7 / FIX01-04 dokunulmaz.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261217100000_csr_v8n_geri_al.sql
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Tablolar
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS csr_hammadde.vardiya_belge_ayar (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  baslangic date NOT NULL
);
INSERT INTO csr_hammadde.vardiya_belge_ayar(id, baslangic)
  SELECT 1, s.uretim_gunu FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
  ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS csr_hammadde.vardiya_belgeleri (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tur text NOT NULL CHECK (tur IN ('FORKLIFT_TASIMA','BIGBAG_TESLIM','DEPO_STOK')),
  uretim_gunu date NOT NULL,
  vardiya smallint NOT NULL CHECK (vardiya IN (1,2)),
  revizyon integer NOT NULL CHECK (revizyon >= 0),
  icerik jsonb NOT NULL CHECK (jsonb_typeof(icerik) = 'array'),
  icerik_ozeti text NOT NULL,
  satir_sayisi integer NOT NULL CHECK (satir_sayisi >= 0),
  onaylayan_uid uuid NOT NULL,
  onaylayan_ad text NOT NULL,
  onay_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tur, uretim_gunu, vardiya, revizyon)
);

ALTER TABLE csr_hammadde.vardiya_belge_ayar ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_hammadde.vardiya_belgeleri ENABLE ROW LEVEL SECURITY;
DO $r$ BEGIN
  REVOKE ALL ON TABLE csr_hammadde.vardiya_belge_ayar, csr_hammadde.vardiya_belgeleri FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE csr_hammadde.vardiya_belge_ayar, csr_hammadde.vardiya_belgeleri FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE csr_hammadde.vardiya_belge_ayar, csr_hammadde.vardiya_belgeleri FROM authenticated;
  END IF;
END $r$;

-- Onayli belge arsivdir: degistirilemez, silinemez.
CREATE OR REPLACE FUNCTION csr_hammadde.v8n_belge_kilit() RETURNS trigger
  LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  RAISE EXCEPTION 'Onaylı vardiya belgesi değiştirilemez veya silinemez' USING ERRCODE = '42501';
END $$;
DROP TRIGGER IF EXISTS csr_v8n_belge_kilit ON csr_hammadde.vardiya_belgeleri;
CREATE TRIGGER csr_v8n_belge_kilit BEFORE UPDATE OR DELETE ON csr_hammadde.vardiya_belgeleri
  FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8n_belge_kilit();

-- ---------------------------------------------------------------------------
-- 2. Vardiya icerigi (salt okuma; canli tablolari degistirmez)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION csr_hammadde.v8n_icerik(p_tur text, p_gun date, p_vardiya smallint) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  b timestamptz := (p_gun + CASE WHEN p_vardiya = 1 THEN time '08:00' ELSE time '20:00' END) AT TIME ZONE 'Europe/Istanbul';
  e timestamptz := b + interval '12 hours';
  v jsonb;
BEGIN
  IF p_tur = 'FORKLIFT_TASIMA' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', h.id, 'tur', h.tur, 'zaman', h.zaman, 'malzeme', h.malzeme_turu, 'balya', h.balya_adedi, 'kg', h.kg,
        'daginik', h.daginik_malzeme, 'daginik_tamami', h.daginik_tamami,
        'kaynak', kb.bolge_adi, 'hedef', hb.bolge_adi, 'forklift', f.arac_adi,
        'yapan', (SELECT a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = h.yapan_uid LIMIT 1),
        'is_emri', ie.is_emri_no, 'gerekce', h.gerekce, 'ters_id', h.ters_hareket_id) ORDER BY h.id), '[]'::jsonb)
      INTO v
      FROM csr_hammadde.stok_hareketleri h
      LEFT JOIN csr_hammadde.forkliftler f ON f.id = h.forklift_id
      LEFT JOIN csr_hammadde.bolge_kullanimlari k ON k.id = h.kaynak_kullanim_id
      LEFT JOIN csr_hammadde.bolge_kullanimlari t ON t.id = h.hedef_kullanim_id
      LEFT JOIN csr_hammadde.bolgeler kb ON kb.id = k.bolge_id
      LEFT JOIN csr_hammadde.bolgeler hb ON hb.id = t.bolge_id
      LEFT JOIN public.is_emirleri ie ON ie.id = h.is_emri_id
     WHERE h.forklift_id IS NOT NULL AND h.tur <> 'BASLANGIC' AND h.zaman >= b AND h.zaman < e;
  ELSIF p_tur = 'BIGBAG_TESLIM' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', bb.id, 'seri_no', bb.seri_no, 'urun_kodu', bb.urun_kodu, 'kg', bb.miktar, 'hat', bb.hat_secimi,
        'kaynak', bb.kaynak, 'is_emri', coalesce(t.is_emri_no, bb.is_emri),
        'uretim_gunu', t.uretim_gunu, 'uretim_vardiya', t.vardiya,
        'operator', (SELECT a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = t.operator_uid LIMIT 1),
        'teslim_alan', (SELECT a.gorunen_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = t.teslim_alan_uid LIMIT 1),
        'teslim_zamani', t.teslim_zamani,
        'iptal', EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id = bb.id)) ORDER BY t.teslim_zamani, bb.id), '[]'::jsonb)
      INTO v
      FROM csr_hammadde.bigbag_uretim_teslimleri t
      JOIN public.bigbag_kayitlari bb ON bb.id = t.bigbag_id
     WHERE t.teslim_zamani >= b AND t.teslim_zamani < e;
  ELSIF p_tur = 'DEPO_STOK' THEN
    -- Yalniz kayit bilgileri: durum (satis), bolge, sayim ve laboratuvar degerleri sonradan degisir; belgeyi yeniden acmaz.
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', bb.id, 'seri_no', bb.seri_no, 'bigbag_no', bb.bigbag_no, 'urun_kodu', bb.urun_kodu, 'kg', bb.miktar,
        'uretim_tarihi', bb.uretim_tarihi, 'is_emri', bb.is_emri, 'hat', bb.hat_secimi, 'kaynak', bb.kaynak,
        'back_flush', bb.back_flush_filtre, 'lazer_filtre', bb.lazer_filtre_elek, 'kayit_zamani', bb.created_at,
        'iptal', EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id = bb.id)) ORDER BY bb.id), '[]'::jsonb)
      INTO v
      FROM public.bigbag_kayitlari bb
     WHERE bb.created_at >= b AND bb.created_at < e;
  ELSE
    RAISE EXCEPTION 'Geçersiz belge türü' USING ERRCODE = '22023';
  END IF;
  RETURN v;
END $$;

-- Son N gunde kaydi veya onayli belgesi olan vardiyalar
CREATE OR REPLACE FUNCTION csr_hammadde.v8n_vardiyalar(p_tur text, p_ilk date)
  RETURNS TABLE(uretim_gunu date, vardiya smallint)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH z AS (
    SELECT h.zaman AS an FROM csr_hammadde.stok_hareketleri h
     WHERE p_tur = 'FORKLIFT_TASIMA' AND h.forklift_id IS NOT NULL AND h.tur <> 'BASLANGIC'
       AND h.zaman >= (p_ilk + time '08:00') AT TIME ZONE 'Europe/Istanbul'
    UNION ALL
    SELECT t.teslim_zamani FROM csr_hammadde.bigbag_uretim_teslimleri t
     WHERE p_tur = 'BIGBAG_TESLIM' AND t.teslim_zamani >= (p_ilk + time '08:00') AT TIME ZONE 'Europe/Istanbul'
    UNION ALL
    SELECT bb.created_at FROM public.bigbag_kayitlari bb
     WHERE p_tur = 'DEPO_STOK' AND bb.created_at >= (p_ilk + time '08:00') AT TIME ZONE 'Europe/Istanbul')
  SELECT s.uretim_gunu, s.vardiya FROM z, LATERAL csr_hammadde.vardiya_saatleri(z.an) s
  UNION
  SELECT d.uretim_gunu, d.vardiya FROM csr_hammadde.vardiya_belgeleri d WHERE d.tur = p_tur AND d.uretim_gunu >= p_ilk
$$;

DO $r$ BEGIN
  REVOKE ALL ON FUNCTION csr_hammadde.v8n_icerik(text,date,smallint) FROM PUBLIC;
  REVOKE ALL ON FUNCTION csr_hammadde.v8n_vardiyalar(text,date) FROM PUBLIC;
  REVOKE ALL ON FUNCTION csr_hammadde.v8n_belge_kilit() FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION csr_hammadde.v8n_icerik(text,date,smallint) FROM anon;
    REVOKE ALL ON FUNCTION csr_hammadde.v8n_vardiyalar(text,date) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION csr_hammadde.v8n_icerik(text,date,smallint) FROM authenticated;
    REVOKE ALL ON FUNCTION csr_hammadde.v8n_vardiyalar(text,date) FROM authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 3. API: yetki / bekleyenler / canli / onayla / arsiv / belge
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.csr_vardiya_belge_api(p_islem text, p_veri jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
  u uuid := auth.uid(); v_rol text; v_isim text;
  v jsonb := coalesce(p_veri, '{}'::jsonb);
  v_okur boolean; v_amir boolean; v_sef boolean;
  v_tur text; v_gun date; v_var smallint; v_icerik jsonb; v_ozet text;
  v_son csr_hammadde.vardiya_belgeleri%ROWTYPE; v_rev integer; v_id bigint;
  v_ilk date; v_bugun date; v_liste jsonb := '[]'::jsonb; r record;
  v_bas date; v_bit date;
BEGIN
  IF u IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501';
  END IF;
  SELECT a.rol, a.gorunen_isim INTO v_rol, v_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = u LIMIT 1;
  v_amir := coalesce(v_rol = 'vardiya_amiri', false);
  v_sef := coalesce(v_rol = 'depo_sefi', false);
  v_okur := coalesce(v_rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'), false);
  IF NOT v_okur THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE = '42501'; END IF;

  SELECT s.uretim_gunu INTO v_bugun FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
  SELECT greatest(a.baslangic, v_bugun - 31) INTO v_ilk FROM csr_hammadde.vardiya_belge_ayar a WHERE a.id = 1;
  v_ilk := coalesce(v_ilk, v_bugun);

  IF p_islem IN ('yetki','bekleyenler') THEN
    FOR r IN
      SELECT x.tur, d.uretim_gunu, d.vardiya
        FROM (VALUES ('FORKLIFT_TASIMA'),('BIGBAG_TESLIM'),('DEPO_STOK')) x(tur),
             LATERAL csr_hammadde.v8n_vardiyalar(x.tur, v_ilk) d
       WHERE CASE WHEN x.tur = 'DEPO_STOK' THEN v_sef
                  ELSE v_amir AND csr_hammadde.forklift_amir_vardiyada(u, d.uretim_gunu, d.vardiya) END
         AND (d.uretim_gunu + CASE WHEN d.vardiya = 1 THEN time '08:00' ELSE time '20:00' END) AT TIME ZONE 'Europe/Istanbul' <= clock_timestamp()
       ORDER BY d.uretim_gunu, d.vardiya, x.tur
    LOOP
      v_icerik := csr_hammadde.v8n_icerik(r.tur, r.uretim_gunu, r.vardiya);
      v_ozet := md5(v_icerik::text);
      SELECT * INTO v_son FROM csr_hammadde.vardiya_belgeleri d
       WHERE d.tur = r.tur AND d.uretim_gunu = r.uretim_gunu AND d.vardiya = r.vardiya ORDER BY d.revizyon DESC LIMIT 1;
      IF v_son.id IS NULL AND jsonb_array_length(v_icerik) = 0 THEN CONTINUE; END IF;
      IF v_son.id IS NOT NULL AND v_son.icerik_ozeti = v_ozet THEN CONTINUE; END IF;
      v_liste := v_liste || jsonb_build_object('tur', r.tur, 'uretim_gunu', r.uretim_gunu, 'vardiya', r.vardiya,
        'satir_sayisi', jsonb_array_length(v_icerik), 'durum', CASE WHEN v_son.id IS NULL THEN 'YENI' ELSE 'DEGISTI' END,
        'son_revizyon', v_son.revizyon, 'son_onaylayan', v_son.onaylayan_ad, 'son_onay_zamani', v_son.onay_zamani,
        'devam_ediyor', (r.uretim_gunu + CASE WHEN r.vardiya = 1 THEN time '20:00' ELSE time '08:00' END
                          + CASE WHEN r.vardiya = 2 THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE 'Europe/Istanbul' > clock_timestamp());
      v_son := NULL;
    END LOOP;
    IF p_islem = 'yetki' THEN
      RETURN jsonb_build_object('okuma', true,
        'onay_turleri', to_jsonb(CASE WHEN v_amir THEN ARRAY['FORKLIFT_TASIMA','BIGBAG_TESLIM'] WHEN v_sef THEN ARRAY['DEPO_STOK'] ELSE ARRAY[]::text[] END),
        'bekleyen', jsonb_array_length(v_liste));
    END IF;
    RETURN v_liste;
  END IF;

  IF p_islem IN ('canli','onayla') THEN
    v_tur := v->>'tur';
    IF v_tur IS NULL OR v_tur NOT IN ('FORKLIFT_TASIMA','BIGBAG_TESLIM','DEPO_STOK')
       OR coalesce(v->>'uretim_gunu','') !~ '^\d{4}-\d{2}-\d{2}$' OR coalesce(v->>'vardiya','') NOT IN ('1','2') THEN
      RAISE EXCEPTION 'Geçersiz vardiya bilgisi' USING ERRCODE = '22023';
    END IF;
    v_gun := (v->>'uretim_gunu')::date; v_var := (v->>'vardiya')::smallint;
    IF p_islem = 'onayla' THEN
      IF v_tur = 'DEPO_STOK' AND NOT v_sef THEN
        RAISE EXCEPTION 'Depo stok formunu yalnız depo şefi onaylayabilir' USING ERRCODE = '42501';
      END IF;
      IF v_tur <> 'DEPO_STOK' AND NOT (v_amir AND csr_hammadde.forklift_amir_vardiyada(u, v_gun, v_var)) THEN
        RAISE EXCEPTION 'Bu formu yalnız o vardiyanın amiri onaylayabilir' USING ERRCODE = '42501';
      END IF;
      IF (v_gun + CASE WHEN v_var = 1 THEN time '08:00' ELSE time '20:00' END) AT TIME ZONE 'Europe/Istanbul' > clock_timestamp() THEN
        RAISE EXCEPTION 'Başlamamış vardiya onaylanamaz' USING ERRCODE = '22023';
      END IF;
      PERFORM pg_advisory_xact_lock(hashtext('csr_v8n|' || v_tur || '|' || v_gun || '|' || v_var));
    END IF;
    v_icerik := csr_hammadde.v8n_icerik(v_tur, v_gun, v_var);
    v_ozet := md5(v_icerik::text);
    SELECT * INTO v_son FROM csr_hammadde.vardiya_belgeleri d
     WHERE d.tur = v_tur AND d.uretim_gunu = v_gun AND d.vardiya = v_var ORDER BY d.revizyon DESC LIMIT 1;
    IF p_islem = 'canli' THEN
      RETURN jsonb_build_object('tur', v_tur, 'uretim_gunu', v_gun, 'vardiya', v_var, 'satirlar', v_icerik, 'ozet', v_ozet,
        'son_revizyon', v_son.revizyon, 'son_onaylayan', v_son.onaylayan_ad, 'son_onay_zamani', v_son.onay_zamani,
        'guncel', v_son.id IS NOT NULL AND v_son.icerik_ozeti = v_ozet);
    END IF;
    IF v->>'ozet' IS DISTINCT FROM v_ozet THEN
      RAISE EXCEPTION 'Kayıtlar siz bakarken değişti; formu yenileyip tekrar kontrol edin' USING ERRCODE = '40001';
    END IF;
    IF v_son.id IS NOT NULL AND v_son.icerik_ozeti = v_ozet THEN
      RAISE EXCEPTION 'Bu vardiya formu zaten onaylı' USING ERRCODE = '22023';
    END IF;
    IF v_son.id IS NULL AND jsonb_array_length(v_icerik) = 0 THEN
      RAISE EXCEPTION 'Onaylanacak kayıt yok' USING ERRCODE = '22023';
    END IF;
    v_rev := coalesce(v_son.revizyon + 1, 0);
    INSERT INTO csr_hammadde.vardiya_belgeleri(tur, uretim_gunu, vardiya, revizyon, icerik, icerik_ozeti, satir_sayisi, onaylayan_uid, onaylayan_ad)
    VALUES (v_tur, v_gun, v_var, v_rev, v_icerik, v_ozet, jsonb_array_length(v_icerik), u, coalesce(nullif(btrim(v_isim), ''), 'Bilinmiyor'))
    RETURNING id INTO v_id;
    RETURN jsonb_build_object('id', v_id, 'revizyon', v_rev);
  END IF;

  IF p_islem = 'arsiv' THEN
    v_bas := coalesce(nullif(v->>'bas','')::date, v_bugun - 31);
    v_bit := coalesce(nullif(v->>'bit','')::date, v_bugun);
    IF v_bit < v_bas OR v_bit - v_bas > 400 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı' USING ERRCODE = '22023'; END IF;
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', d.id, 'tur', d.tur, 'uretim_gunu', d.uretim_gunu, 'vardiya', d.vardiya,
        'revizyon', d.revizyon, 'satir_sayisi', d.satir_sayisi, 'onaylayan', d.onaylayan_ad, 'onay_zamani', d.onay_zamani,
        'son_revizyon', NOT EXISTS (SELECT 1 FROM csr_hammadde.vardiya_belgeleri y
                                     WHERE y.tur = d.tur AND y.uretim_gunu = d.uretim_gunu AND y.vardiya = d.vardiya AND y.revizyon > d.revizyon))
        ORDER BY d.uretim_gunu DESC, d.vardiya DESC, d.tur, d.revizyon DESC)
      FROM csr_hammadde.vardiya_belgeleri d
     WHERE d.uretim_gunu BETWEEN v_bas AND v_bit
       AND (nullif(v->>'tur','') IS NULL OR d.tur = v->>'tur')), '[]'::jsonb);
  END IF;

  IF p_islem = 'belge' THEN
    SELECT * INTO v_son FROM csr_hammadde.vardiya_belgeleri d WHERE d.id = nullif(v->>'id','')::bigint;
    IF v_son.id IS NULL THEN RAISE EXCEPTION 'Belge bulunamadı' USING ERRCODE = 'P0002'; END IF;
    RETURN jsonb_build_object('id', v_son.id, 'tur', v_son.tur, 'uretim_gunu', v_son.uretim_gunu, 'vardiya', v_son.vardiya,
      'revizyon', v_son.revizyon, 'satirlar', v_son.icerik, 'satir_sayisi', v_son.satir_sayisi,
      'onaylayan', v_son.onaylayan_ad, 'onay_zamani', v_son.onay_zamani);
  END IF;

  RAISE EXCEPTION 'Geçersiz işlem' USING ERRCODE = '22023';
END $f$;
DO $r$ BEGIN
  REVOKE ALL ON FUNCTION public.csr_vardiya_belge_api(text,jsonb) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION public.csr_vardiya_belge_api(text,jsonb) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.csr_vardiya_belge_api(text,jsonb) TO authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 4. Dogrulama
-- ---------------------------------------------------------------------------
DO $d$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') AND (
       NOT has_function_privilege('authenticated', 'public.csr_vardiya_belge_api(text,jsonb)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'csr_hammadde.v8n_icerik(text,date,smallint)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'csr_hammadde.vardiya_belgeleri', 'SELECT')
    OR has_table_privilege('authenticated', 'csr_hammadde.vardiya_belgeleri', 'INSERT')) THEN
    RAISE EXCEPTION 'V8N dogrulama: yetkiler';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND has_function_privilege('anon', 'public.csr_vardiya_belge_api(text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8N dogrulama: anon';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'csr_v8n_belge_kilit' AND tgrelid = 'csr_hammadde.vardiya_belgeleri'::regclass) THEN
    RAISE EXCEPTION 'V8N dogrulama: kilit';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8N_VARDIYA_BELGELERI_OK' AS sonuc,
  (SELECT baslangic FROM csr_hammadde.vardiya_belge_ayar WHERE id = 1) AS baslangic_gunu,
  (SELECT string_agg(a.gorunen_isim || ' (' || a.rol || ')', ', ' ORDER BY a.rol, a.gorunen_isim)
     FROM csr_yetki.atamalar a WHERE a.rol IN ('vardiya_amiri','depo_sefi')) AS onaylayabilenler;
