-- V8I - BigBag musteri iadesi ve KARANTINA durumu
--
-- Akis:
--  1. Depo sefi veya vardiya amiri satilmis (SATILDI) BigBag icin iade kabul eder: depo bolgesi + neden.
--     TAM iade: BigBag'in kendi kaydi KARANTINA olur (musteri bilgisi iade kaydinda saklanir).
--     YARIM iade: satilan kayit SATILDI kalir; donen kg icin yeni iade BigBag'i (SERINO-I1 ...) KARANTINA acilir.
--  2. Kalite (Yildiz Hanim) karar verir: NORMAL (DEPO SEVK), KARANTINA (kalir), AGROMEL (AGROMELDEN BESLEME).
--     Sistem BigBag durumunu kendisi degistirir. Karantinada kalan icin sonra yeniden karar verilebilir.
--  3. Depo sefi / vardiya amiri karari gorur, fiziksel islemi yapar, "Tamamlandi" der (gerekirse yeni bolge).
--
-- KARANTINA: satilamaz, sevkiyata eklenemez (sevkiyat yalniz DEPO SEVK alir), Agromel'e verilemez,
-- elle durum degistirilemez; yalniz iade islemi (csr_iade_api) degistirir.
-- Mevcut fonksiyonlarda yalniz isaretli parcalar (/*V8I...*/) eklenir; beklenen metin tam 1 kez
-- bulunmazsa hicbir sey degistirilmez. d_bakiye / d_ara_dogrula'ya dokunulmaz.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261216120000_csr_v8i_geri_al.sql
BEGIN;

DO $on$
BEGIN
  IF to_regprocedure('csr_hammadde.d_form_emir(text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'V8I: once V8H uygulanmis olmali';
  END IF;
END $on$;

-- ---------------------------------------------------------------------------
-- 1. Tablolar
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS csr_hammadde.bigbag_iadeleri (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bigbag_id bigint NOT NULL REFERENCES public.bigbag_kayitlari(id) ON DELETE RESTRICT,
  kaynak_bigbag_id bigint NOT NULL REFERENCES public.bigbag_kayitlari(id) ON DELETE RESTRICT,
  tur text NOT NULL CHECK (tur IN ('TAM','YARIM')),
  kg numeric NOT NULL CHECK (kg > 0 AND kg < 1000000000),
  musteri text,
  satis_tarihi date,
  bolge text NOT NULL CHECK (length(bolge) BETWEEN 1 AND 100),
  neden text NOT NULL CHECK (length(neden) BETWEEN 1 AND 1000),
  kabul_eden_uid uuid NOT NULL,
  kabul_eden_isim text NOT NULL,
  kabul_zamani timestamptz NOT NULL DEFAULT clock_timestamp(),
  durum text NOT NULL DEFAULT 'KARAR_BEKLIYOR'
    CHECK (durum IN ('KARAR_BEKLIYOR','KARANTINA','NORMAL_STOK','AGROMEL')),
  karar_veren_uid uuid,
  karar_veren_isim text,
  karar_notu text CHECK (karar_notu IS NULL OR length(karar_notu) <= 1000),
  karar_zamani timestamptz,
  karar_gecmisi jsonb NOT NULL DEFAULT '[]'::jsonb,
  aksiyon_tamam boolean NOT NULL DEFAULT false,
  tamamlayan_uid uuid,
  tamamlayan_isim text,
  tamamlama_zamani timestamptz,
  CHECK ((tur = 'TAM') = (bigbag_id = kaynak_bigbag_id)),
  CHECK (NOT aksiyon_tamam OR durum <> 'KARAR_BEKLIYOR')
);
-- Bir BigBag icin ayni anda tek acik (karari verilmemis / karantinadaki) iade.
CREATE UNIQUE INDEX IF NOT EXISTS bigbag_iadeleri_acik_uq ON csr_hammadde.bigbag_iadeleri (bigbag_id)
  WHERE durum IN ('KARAR_BEKLIYOR','KARANTINA');
CREATE INDEX IF NOT EXISTS bigbag_iadeleri_kaynak_ix ON csr_hammadde.bigbag_iadeleri (kaynak_bigbag_id);
ALTER TABLE csr_hammadde.bigbag_iadeleri ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_hammadde.bigbag_iadeleri FROM PUBLIC;
DO $r$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON csr_hammadde.bigbag_iadeleri FROM %I', r);
    END IF;
  END LOOP;
END $r$;

-- Islem (transaction) icinde gecerli iade izni: guard'lar yalniz iade fonksiyonunun yazmasina izin verir.
CREATE TABLE IF NOT EXISTS csr_hammadde.v8i_iade_izni (
  tx bigint NOT NULL,
  bigbag_id bigint NOT NULL,
  yapan_uid uuid NOT NULL,
  islem text NOT NULL CHECK (islem IN ('KABUL','KARAR','TAMAMLA')),
  PRIMARY KEY (tx, bigbag_id, islem)
);
ALTER TABLE csr_hammadde.v8i_iade_izni ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON csr_hammadde.v8i_iade_izni FROM PUBLIC;
DO $r$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON csr_hammadde.v8i_iade_izni FROM %I', r);
    END IF;
  END LOOP;
END $r$;

-- Guard'lar istemci oturumunda da cagirabilsin diye authenticated calistirabilir; yalniz kendi islemindeki izni gorur.
CREATE OR REPLACE FUNCTION csr_hammadde.v8i_iade_izinli(p_bigbag_id bigint, p_islem text DEFAULT NULL) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM csr_hammadde.v8i_iade_izni z
     WHERE z.tx = txid_current() AND z.bigbag_id = p_bigbag_id AND z.yapan_uid = auth.uid()
       AND (p_islem IS NULL OR z.islem = p_islem))
$$;
REVOKE ALL ON FUNCTION csr_hammadde.v8i_iade_izinli(bigint,text) FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION csr_hammadde.v8i_iade_izinli(bigint,text) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION csr_hammadde.v8i_iade_izinli(bigint,text) TO authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 2. Mevcut guard yamalari
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.v8i_yama(p_fn text, p_isaret text, p_degisim text[]) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; o text; y text; etiket text := 'V8I';
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'V8I: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) > 0 THEN RETURN; END IF;  -- zaten uygulanmis

  FOR i IN 1 .. array_length(p_degisim, 1) / 2 LOOP
    o := replace(p_degisim[2*i-1], chr(13), ''); y := replace(p_degisim[2*i], chr(13), '');
    n := (length(d) - length(replace(d, o, ''))) / length(o);
    IF n <> 1 THEN
      RAISE EXCEPTION '%: % icinde %. beklenen metin % kez bulundu; degisiklik yapilmadi', etiket, p_fn, i, n;
    END IF;
    d := replace(d, o, y);
  END LOOP;
  SELECT coalesce(proacl::text, 'NULL') INTO acl FROM pg_proc WHERE oid = f;
  EXECUTE d;
  IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
    RAISE EXCEPTION '%: % yetkileri degisti', etiket, p_fn;
  END IF;
  IF strpos(pg_get_functiondef(f), p_isaret) = 0 THEN
    RAISE EXCEPTION 'V8I: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;
SELECT pg_temp.v8i_yama('public.csr_03c3b_satis_guard()', '/*V8I:durum*/', ARRAY[
 $o$'IPTAL EDILDI'$o$,
 $n$'IPTAL EDILDI', 'KARANTINA' /*V8I:durum*/$n$,
 $o$IF OLD.durum IS DISTINCT FROM NEW.durum THEN$o$,
 $n$IF OLD.durum IS DISTINCT FROM NEW.durum THEN /*V8I:izin*/ IF (NEW.durum = 'KARANTINA' OR OLD.durum = 'KARANTINA') AND NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, NULL), false) THEN RAISE EXCEPTION 'Karantina durumu yalniz iade islemiyle degisir.' USING ERRCODE = '42501'; END IF;$n$]);
SELECT pg_temp.v8i_yama('public.csr_03c3a_agro_guard()', '/*V8I:agro*/', ARRAY[
 $o$ELSIF auth.uid() NOT IN ($o$,
 $n$ELSIF NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, 'KARAR'), false) /*V8I:agro*/ AND auth.uid() NOT IN ($n$]);
SELECT pg_temp.v8i_yama('public.csr_14b6b_bigbag_guard()', '/*V8I:bolge*/', ARRAY[
 $o$IF NOT (genel OR sinirli)$o$,
 $n$IF NOT (genel OR sinirli OR coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, NULL), false) /*V8I:bolge*/)$n$]);
SELECT pg_temp.v8i_yama('csr_hammadde.planli_operasyon_guard()', '/*V8I:plan*/', ARRAY[
 $o$ IF auth.uid() IS NULL THEN$o$,
 $n$ IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'bigbag_kayitlari' AND TG_OP = 'UPDATE' THEN /*V8I:plan*/ IF coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, 'KARAR'), false) THEN RETURN NEW; END IF; END IF; IF auth.uid() IS NULL THEN$n$]);

-- ---------------------------------------------------------------------------
-- 3. Iade API
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.csr_iade_api(p_islem text, p_veri jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
  u uuid := auth.uid();
  v_rol text; v_isim text; v_kabul boolean; v_karar boolean;
  v jsonb := coalesce(p_veri, '{}'::jsonb);
  b public.bigbag_kayitlari%ROWTYPE;
  yb public.bigbag_kayitlari%ROWTYPE;
  i csr_hammadde.bigbag_iadeleri%ROWTYPE;
  v_tur text; v_kg numeric; v_bolge text; v_neden text; v_not text; v_karar_kod text;
  v_onceki numeric; v_seri text; v_n integer; v_id bigint; v_yeni_durum text; v_an timestamptz := clock_timestamp();
  v_olay jsonb; v_sonuc jsonb;
BEGIN
  IF u IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
    RAISE EXCEPTION 'Iade islemi yetkiniz yok' USING ERRCODE = '42501';
  END IF;
  SELECT a.rol, a.gorunen_isim INTO v_rol, v_isim FROM csr_yetki.atamalar a WHERE a.kullanici_uid = u;
  v_kabul := v_rol IN ('depo_sefi','vardiya_amiri');
  v_karar := v_rol = 'kalite';
  IF NOT coalesce(v_kabul OR v_karar, false) THEN
    RAISE EXCEPTION 'Iade islemi yetkiniz yok' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(v_isim), '') IS NULL THEN
    RAISE EXCEPTION 'Personel profili bulunamadi' USING ERRCODE = '42501';
  END IF;

  IF p_islem = 'yetki' THEN
    RETURN jsonb_build_object('kabul', v_kabul, 'karar', v_karar,
      'bekleyen', (SELECT count(*) FROM csr_hammadde.bigbag_iadeleri WHERE durum = 'KARAR_BEKLIYOR'),
      'aksiyon', (SELECT count(*) FROM csr_hammadde.bigbag_iadeleri WHERE durum <> 'KARAR_BEKLIYOR' AND NOT aksiyon_tamam));
  END IF;

  IF p_islem = 'aday' THEN
    IF NOT v_kabul THEN RAISE EXCEPTION 'Iade kabul yetkiniz yok' USING ERRCODE = '42501'; END IF;
    SELECT * INTO b FROM public.bigbag_kayitlari WHERE upper(btrim(seri_no)) = upper(btrim(v->>'seri_no'));
    IF NOT FOUND THEN RAISE EXCEPTION 'BigBag bulunamadi' USING ERRCODE = 'P0002'; END IF;
    RETURN jsonb_build_object('bigbag_id', b.id, 'seri_no', b.seri_no, 'kg', b.miktar, 'urun_kodu', b.urun_kodu,
      'durum', b.durum, 'musteri', b.musteri, 'satis_tarihi', b.satis_tarihi, 'bolge', b.bigbag_bolgesi,
      'onceki_iade_kg', (SELECT coalesce(sum(r.kg), 0) FROM csr_hammadde.bigbag_iadeleri r WHERE r.kaynak_bigbag_id = b.id
        AND r.tur = 'YARIM' AND r.musteri IS NOT DISTINCT FROM b.musteri AND r.satis_tarihi IS NOT DISTINCT FROM b.satis_tarihi),
      'iade_edilebilir', b.durum = 'SATILDI');
  END IF;

  IF p_islem = 'liste' THEN
    RETURN coalesce((SELECT jsonb_agg(x ORDER BY (x->>'acik')::boolean DESC, (x->>'id')::bigint DESC) FROM (
      SELECT jsonb_build_object('id', r.id, 'tur', r.tur, 'kg', r.kg, 'musteri', r.musteri, 'satis_tarihi', r.satis_tarihi,
        'bolge', r.bolge, 'neden', r.neden, 'kabul_eden', r.kabul_eden_isim, 'kabul_zamani', r.kabul_zamani,
        'durum', r.durum, 'karar_veren', r.karar_veren_isim, 'karar_notu', r.karar_notu, 'karar_zamani', r.karar_zamani,
        'karar_gecmisi', r.karar_gecmisi, 'aksiyon_tamam', r.aksiyon_tamam, 'tamamlayan', r.tamamlayan_isim,
        'tamamlama_zamani', r.tamamlama_zamani,
        'bigbag_id', r.bigbag_id, 'seri_no', bb.seri_no, 'urun_kodu', bb.urun_kodu, 'bigbag_durum', bb.durum,
        'bigbag_bolge', bb.bigbag_bolgesi, 'kaynak_seri_no', kb.seri_no, 'kaynak_kg', kb.miktar,
        'acik', r.durum IN ('KARAR_BEKLIYOR','KARANTINA') OR NOT r.aksiyon_tamam) AS x
      FROM csr_hammadde.bigbag_iadeleri r
      JOIN public.bigbag_kayitlari bb ON bb.id = r.bigbag_id
      JOIN public.bigbag_kayitlari kb ON kb.id = r.kaynak_bigbag_id
      WHERE r.durum IN ('KARAR_BEKLIYOR','KARANTINA') OR NOT r.aksiyon_tamam
         OR r.kabul_zamani >= v_an - make_interval(days => least(greatest(coalesce((v->>'gun')::integer, 60), 1), 400))
      ORDER BY r.id DESC LIMIT 300) s), '[]'::jsonb);
  END IF;

  IF p_islem = 'kabul' THEN
    IF NOT v_kabul THEN RAISE EXCEPTION 'Iade kabul yetkiniz yok' USING ERRCODE = '42501'; END IF;
    v_tur := upper(btrim(coalesce(v->>'tur', '')));
    v_bolge := nullif(btrim(coalesce(v->>'bolge', '')), '');
    v_neden := nullif(btrim(coalesce(v->>'neden', '')), '');
    IF v_tur NOT IN ('TAM','YARIM') THEN RAISE EXCEPTION 'Iade turu TAM veya YARIM olmali' USING ERRCODE = '22023'; END IF;
    IF v_bolge IS NULL OR length(v_bolge) > 100 THEN RAISE EXCEPTION 'Depo bolgesi zorunludur' USING ERRCODE = '22023'; END IF;
    IF v_neden IS NULL OR length(v_neden) > 1000 THEN RAISE EXCEPTION 'Iade nedeni zorunludur (en fazla 1000 karakter)' USING ERRCODE = '22023'; END IF;
    SELECT * INTO b FROM public.bigbag_kayitlari
     WHERE id = CASE WHEN (v->>'bigbag_id') ~ '^[0-9]{1,18}$' THEN (v->>'bigbag_id')::bigint END FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'BigBag bulunamadi' USING ERRCODE = 'P0002'; END IF;
    IF b.durum IS DISTINCT FROM 'SATILDI' THEN
      RAISE EXCEPTION 'Yalniz satilmis (SATILDI) BigBag iade alinabilir; listeyi yenileyin' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri WHERE bigbag_id = b.id) THEN
      RAISE EXCEPTION 'Iptal edilen BigBag iade alinamaz' USING ERRCODE = '22023';
    END IF;
    IF b.miktar IS NULL OR b.miktar <= 0 THEN RAISE EXCEPTION 'BigBag kilosu gecersiz' USING ERRCODE = '22023'; END IF;
    -- Ayni satisa (musteri + satis tarihi) ait onceki yarim iadeler.
    SELECT coalesce(sum(r.kg), 0) INTO v_onceki FROM csr_hammadde.bigbag_iadeleri r
     WHERE r.kaynak_bigbag_id = b.id AND r.tur = 'YARIM'
       AND r.musteri IS NOT DISTINCT FROM b.musteri AND r.satis_tarihi IS NOT DISTINCT FROM b.satis_tarihi;
    v_olay := jsonb_build_object('id', 'iade-' || txid_current()::text, 'kullanici', v_isim, 'zaman', v_an);

    IF v_tur = 'TAM' THEN
      IF v_onceki > 0 THEN
        RAISE EXCEPTION 'Bu BigBag icin daha once yarim iade alinmis; kalan kilo icin YARIM iade secin' USING ERRCODE = '22023';
      END IF;
      v_kg := b.miktar;
      INSERT INTO csr_hammadde.v8i_iade_izni(tx, bigbag_id, yapan_uid, islem) VALUES (txid_current(), b.id, u, 'KABUL')
        ON CONFLICT DO NOTHING;
      IF v_bolge IS DISTINCT FROM b.bigbag_bolgesi THEN
        INSERT INTO csr_hammadde.bigbag_bolge_duzeltme_izni(islem_id, bigbag_id, yapan_uid, yeni_bolge, islem_turu)
          VALUES (txid_current(), b.id, u, v_bolge, 'BOLGE_DUZELTME')
          ON CONFLICT (islem_id, bigbag_id) DO UPDATE SET yeni_bolge = EXCLUDED.yeni_bolge, yapan_uid = EXCLUDED.yapan_uid,
            islem_turu = EXCLUDED.islem_turu;
      END IF;
      UPDATE public.bigbag_kayitlari SET durum = 'KARANTINA', musteri = NULL, satis_tarihi = NULL, bigbag_bolgesi = v_bolge,
        son_islem_yapan = v_isim, son_islem_zamani = v_an::text,
        islem_gecmisi = jsonb_build_array(v_olay || jsonb_build_object('ozet', 'Iade alindi (tam) - Kalite karari bekliyor',
          'detaylar', jsonb_build_array('Durum: SATILDI → KARANTINA', 'Müşteri: ' || coalesce(b.musteri, '-'),
            'Bölge: ' || coalesce(b.bigbag_bolgesi, '-') || ' → ' || v_bolge, 'Neden: ' || v_neden)))
          || CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
       WHERE id = b.id;
      v_id := b.id;
    ELSE
      v_kg := CASE WHEN (v->>'kg') ~ '^[0-9]{1,9}([.,][0-9]{1,3})?$' THEN replace(v->>'kg', ',', '.')::numeric END;
      IF v_kg IS NULL OR v_kg <= 0 THEN RAISE EXCEPTION 'Donen kilo gecersiz' USING ERRCODE = '22023'; END IF;
      IF v_onceki + v_kg > b.miktar THEN
        RAISE EXCEPTION 'Iade kilosu satilan kiloyu asiyor (satilan % kg, onceki iade % kg)', b.miktar, v_onceki USING ERRCODE = '22023';
      END IF;
      IF v_onceki = 0 AND v_kg = b.miktar THEN
        RAISE EXCEPTION 'Kilonun tamami donuyorsa TAM iade secin' USING ERRCODE = '22023';
      END IF;
      v_n := (SELECT count(*) FROM csr_hammadde.bigbag_iadeleri WHERE kaynak_bigbag_id = b.id AND tur = 'YARIM') + 1;
      LOOP
        v_seri := b.seri_no || '-I' || v_n;
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari WHERE seri_no = v_seri);
        v_n := v_n + 1;
      END LOOP;
      INSERT INTO public.bigbag_kayitlari(seri_no, uretim_tarihi, miktar, urun_kodu, is_emri, hat_secimi, kaynak, durum,
          back_flush_filtre, lazer_filtre_elek, bigbag_bolgesi, son_islem_yapan, son_islem_zamani, islem_gecmisi)
        VALUES (v_seri, b.uretim_tarihi, v_kg, b.urun_kodu, b.is_emri, b.hat_secimi, 'İADE', 'DEPO SEVK',
          b.back_flush_filtre, b.lazer_filtre_elek, v_bolge, v_isim, v_an::text, '[]'::jsonb)
        RETURNING id INTO v_id;
      INSERT INTO csr_hammadde.v8i_iade_izni(tx, bigbag_id, yapan_uid, islem) VALUES (txid_current(), v_id, u, 'KABUL')
        ON CONFLICT DO NOTHING;
      UPDATE public.bigbag_kayitlari SET durum = 'KARANTINA',
        islem_gecmisi = jsonb_build_array(v_olay || jsonb_build_object('ozet', 'Iade alindi (yarim) - Kalite karari bekliyor',
          'detaylar', jsonb_build_array('Satılan BigBag: ' || b.seri_no || ' (' || b.miktar || ' kg)', 'Dönen: ' || v_kg || ' kg',
            'Müşteri: ' || coalesce(b.musteri, '-'), 'Bölge: ' || v_bolge, 'Neden: ' || v_neden)))
       WHERE id = v_id;
      UPDATE public.bigbag_kayitlari SET son_islem_yapan = v_isim, son_islem_zamani = v_an::text,
        islem_gecmisi = jsonb_build_array(v_olay || jsonb_build_object('ozet', 'Yarim iade alindi',
          'detaylar', jsonb_build_array('Dönen: ' || v_kg || ' kg', 'İade BigBag: ' || v_seri, 'Neden: ' || v_neden)))
          || CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
       WHERE id = b.id;
    END IF;
    INSERT INTO csr_hammadde.bigbag_iadeleri(bigbag_id, kaynak_bigbag_id, tur, kg, musteri, satis_tarihi, bolge, neden,
        kabul_eden_uid, kabul_eden_isim, kabul_zamani)
      VALUES (v_id, b.id, v_tur, v_kg, b.musteri, b.satis_tarihi, v_bolge, v_neden, u, v_isim, v_an)
      RETURNING * INTO i;
    DELETE FROM csr_hammadde.v8i_iade_izni WHERE tx = txid_current();
    SELECT seri_no INTO v_seri FROM public.bigbag_kayitlari WHERE id = v_id;
    RETURN jsonb_build_object('id', i.id, 'bigbag_id', v_id, 'seri_no', v_seri, 'kg', v_kg, 'tur', v_tur);
  END IF;

  IF p_islem IN ('karar','tamamla') THEN
    SELECT * INTO i FROM csr_hammadde.bigbag_iadeleri
     WHERE id = CASE WHEN (v->>'iade_id') ~ '^[0-9]{1,18}$' THEN (v->>'iade_id')::bigint END FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Iade kaydi bulunamadi' USING ERRCODE = 'P0002'; END IF;
    SELECT * INTO b FROM public.bigbag_kayitlari WHERE id = i.bigbag_id FOR UPDATE;
  END IF;

  IF p_islem = 'karar' THEN
    IF NOT v_karar THEN RAISE EXCEPTION 'Iade karari yalniz Kalite tarafindan verilir' USING ERRCODE = '42501'; END IF;
    v_karar_kod := upper(btrim(coalesce(v->>'karar', '')));
    v_not := nullif(btrim(coalesce(v->>'not', '')), '');
    IF v_karar_kod NOT IN ('NORMAL','KARANTINA','AGROMEL') THEN
      RAISE EXCEPTION 'Karar NORMAL, KARANTINA veya AGROMEL olmali' USING ERRCODE = '22023';
    END IF;
    IF v_not IS NOT NULL AND length(v_not) > 1000 THEN RAISE EXCEPTION 'Not en fazla 1000 karakter' USING ERRCODE = '22023'; END IF;
    IF i.durum NOT IN ('KARAR_BEKLIYOR','KARANTINA') OR b.durum IS DISTINCT FROM 'KARANTINA' THEN
      RAISE EXCEPTION 'Bu iade icin karar verilmis; listeyi yenileyin' USING ERRCODE = '22023';
    END IF;
    IF v_karar_kod = 'KARANTINA' AND i.durum = 'KARANTINA' THEN
      RAISE EXCEPTION 'BigBag zaten karantinada' USING ERRCODE = '22023';
    END IF;
    v_yeni_durum := CASE v_karar_kod WHEN 'NORMAL' THEN 'DEPO SEVK' WHEN 'AGROMEL' THEN 'AGROMELDEN BESLEME' ELSE 'KARANTINA' END;
    INSERT INTO csr_hammadde.v8i_iade_izni(tx, bigbag_id, yapan_uid, islem) VALUES (txid_current(), b.id, u, 'KARAR')
      ON CONFLICT DO NOTHING;
    UPDATE public.bigbag_kayitlari SET durum = v_yeni_durum, son_islem_yapan = v_isim, son_islem_zamani = v_an::text,
      islem_gecmisi = jsonb_build_array(jsonb_build_object('id', 'iade-karar-' || txid_current()::text, 'kullanici', v_isim,
        'zaman', v_an, 'ozet', 'Kalite iade karari',
        'detaylar', jsonb_build_array('Karar: ' || CASE v_karar_kod WHEN 'NORMAL' THEN 'Normal stok' WHEN 'AGROMEL' THEN 'Agromelden besleme' ELSE 'Karantina' END,
          'Durum: KARANTINA → ' || v_yeni_durum, 'Not: ' || coalesce(v_not, '-'))))
        || CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
     WHERE id = b.id;
    UPDATE csr_hammadde.bigbag_iadeleri SET
      durum = CASE v_karar_kod WHEN 'NORMAL' THEN 'NORMAL_STOK' ELSE v_karar_kod END,
      karar_veren_uid = u, karar_veren_isim = v_isim, karar_notu = v_not, karar_zamani = v_an,
      karar_gecmisi = karar_gecmisi || jsonb_build_array(jsonb_build_object('karar', v_karar_kod, 'kullanici', v_isim,
        'zaman', v_an, 'not', v_not)),
      aksiyon_tamam = false, tamamlayan_uid = NULL, tamamlayan_isim = NULL, tamamlama_zamani = NULL
     WHERE id = i.id;
    DELETE FROM csr_hammadde.v8i_iade_izni WHERE tx = txid_current();
    RETURN jsonb_build_object('id', i.id, 'karar', v_karar_kod, 'bigbag_durum', v_yeni_durum);
  END IF;

  IF p_islem = 'tamamla' THEN
    IF NOT v_kabul THEN RAISE EXCEPTION 'Iade tamamlama yetkiniz yok' USING ERRCODE = '42501'; END IF;
    IF i.durum = 'KARAR_BEKLIYOR' THEN RAISE EXCEPTION 'Kalite karari bekleniyor' USING ERRCODE = '22023'; END IF;
    IF i.aksiyon_tamam THEN RAISE EXCEPTION 'Bu iade zaten tamamlandi; listeyi yenileyin' USING ERRCODE = '22023'; END IF;
    v_bolge := nullif(btrim(coalesce(v->>'bolge', '')), '');
    IF v_bolge IS NOT NULL AND length(v_bolge) > 100 THEN RAISE EXCEPTION 'Depo bolgesi en fazla 100 karakter' USING ERRCODE = '22023'; END IF;
    IF v_bolge IS NOT NULL AND v_bolge IS DISTINCT FROM b.bigbag_bolgesi THEN
      IF EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri WHERE bigbag_id = b.id) THEN
        RAISE EXCEPTION 'Iptal edilen BigBag bolgesi degistirilemez' USING ERRCODE = '22023';
      END IF;
      INSERT INTO csr_hammadde.v8i_iade_izni(tx, bigbag_id, yapan_uid, islem) VALUES (txid_current(), b.id, u, 'TAMAMLA')
        ON CONFLICT DO NOTHING;
      INSERT INTO csr_hammadde.bigbag_bolge_duzeltme_izni(islem_id, bigbag_id, yapan_uid, yeni_bolge, islem_turu)
        VALUES (txid_current(), b.id, u, v_bolge, 'BOLGE_DUZELTME')
        ON CONFLICT (islem_id, bigbag_id) DO UPDATE SET yeni_bolge = EXCLUDED.yeni_bolge, yapan_uid = EXCLUDED.yapan_uid,
          islem_turu = EXCLUDED.islem_turu;
      UPDATE public.bigbag_kayitlari SET bigbag_bolgesi = v_bolge, son_islem_yapan = v_isim, son_islem_zamani = v_an::text,
        islem_gecmisi = jsonb_build_array(jsonb_build_object('id', 'iade-tamam-' || txid_current()::text, 'kullanici', v_isim,
          'zaman', v_an, 'ozet', 'Iade islemi tamamlandi',
          'detaylar', jsonb_build_array('Bölge: ' || coalesce(b.bigbag_bolgesi, '-') || ' → ' || v_bolge)))
          || CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
       WHERE id = b.id;
    END IF;
    UPDATE csr_hammadde.bigbag_iadeleri SET aksiyon_tamam = true, tamamlayan_uid = u, tamamlayan_isim = v_isim,
      tamamlama_zamani = v_an WHERE id = i.id;
    DELETE FROM csr_hammadde.v8i_iade_izni WHERE tx = txid_current();
    RETURN jsonb_build_object('id', i.id, 'tamam', true);
  END IF;

  RAISE EXCEPTION 'Desteklenmeyen iade islemi' USING ERRCODE = '22023';
END $f$;
REVOKE ALL ON FUNCTION public.csr_iade_api(text,jsonb) FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.csr_iade_api(text,jsonb) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.csr_iade_api(text,jsonb) TO authenticated;
  END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 4. Dogrulama
-- ---------------------------------------------------------------------------
DO $d$
DECLARE x record;
BEGIN
  FOR x IN SELECT * FROM (VALUES
    ('public.csr_03c3b_satis_guard()','/*V8I:durum*/'),
    ('public.csr_03c3a_agro_guard()','/*V8I:agro*/'),
    ('public.csr_14b6b_bigbag_guard()','/*V8I:bolge*/'),
    ('csr_hammadde.planli_operasyon_guard()','/*V8I:plan*/')) v(fn, isaret) LOOP
    IF strpos(pg_get_functiondef(to_regprocedure(x.fn)), x.isaret) = 0 THEN
      RAISE EXCEPTION 'V8I dogrulama: % yamasi yok', x.fn;
    END IF;
  END LOOP;
  IF has_table_privilege('authenticated', 'csr_hammadde.bigbag_iadeleri', 'SELECT')
     OR NOT has_function_privilege('authenticated', 'public.csr_iade_api(text,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.csr_iade_api(text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'V8I dogrulama: yetkiler';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8I_IADE_OK' AS sonuc,
  (SELECT count(*) FROM csr_hammadde.bigbag_iadeleri) AS iade_kaydi,
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE durum = 'KARANTINA') AS karantina;
