-- V8E.4 - QR ara urun kg'i vardiya uretim formuna baglanir; tek onay.
--
--  * Operator QR'a kg eklerken IS EMRINI secer (aktif vardiya gunundeki uretim is emirleri).
--  * Amir uretim formunu (FR.001) onaylayinca ayni gun + vardiya + is emrindeki bekleyen QR kg
--    onaylanir ve ara urun stoguna girer (her vardiya yalniz kendi ekledigi kg kadar).
--  * QR kg forma ara urun satiri olarak YAZILMAZ: stoga ikinci kez girmez (cift sayim yok).
--    Form ve raporlar QR kg'ini okuma fonksiyonlariyla gosterir/toplar.
--  * Formu onaylanmis vardiya + is emrine sonradan QR kg eklenemez.
--  * QR sekmesindeki ayri onay yedek olarak kalir (ornek: amirin kendi ekledigi kg).
-- d_bakiye ve d_ara_dogrula degismez. d_onay_aktar'a yalniz isaretli tek satir eklenir (/*V8E4*/).
-- Tekrar calistirmak guvenlidir.
BEGIN;

DO $on$
BEGIN
  IF to_regprocedure('csr_hammadde.d_qr_bigbag_olustur_dene(bigint)') IS NULL THEN
    RAISE EXCEPTION 'V8E.4: once V8E.1 uygulanmali';
  END IF;
END $on$;

ALTER TABLE csr_hammadde.d_qr_hareketler ADD COLUMN IF NOT EXISTS is_emri_no text;
CREATE INDEX IF NOT EXISTS d_qr_hareket_form_idx ON csr_hammadde.d_qr_hareketler (uretim_gunu, vardiya, is_emri_no, durum);

-- Bu gun + vardiya + is emri icin onaylanmis uretim formu var mi?
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_form_onayli(p_gun date, p_vardiya smallint, p_is_emri_no text) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT EXISTS (SELECT 1 FROM csr_hammadde.form_onay_kayitlari o
   WHERE o.form_kodu='uretim_kayit' AND o.durum='ONAYLANDI' AND o.uretim_gunu=p_gun AND o.vardiya=p_vardiya
     AND btrim(coalesce(o.veri->'f'->>'is_emri_no',''))=btrim(coalesce(p_is_emri_no,'')));
$$;

-- Yeni kg ekleme: is emri zorunlu. (Eski 4 parametreli surum kaldirilir.)
DROP FUNCTION IF EXISTS public.csr_qr_kg_ekle(text,text,text,numeric);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_kg_ekle(text,text,text,numeric);
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_kg_ekle(p_qr_no text, p_kod text, p_sebep text, p_kg numeric, p_is_emri_no text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
    v_cuval csr_hammadde.d_qr_cuvallar%ROWTYPE;
    v_gun date;
    v_vardiya smallint;
    v_hareket_id bigint;
    v_emir text := btrim(coalesce(p_is_emri_no,''));
BEGIN
    IF NOT csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'], 'uretim_yaz') THEN
        RAISE EXCEPTION 'QR KG giriş yetkiniz yok.';
    END IF;
    IF p_qr_no IS NULL OR btrim(p_qr_no) = '' OR p_kod IS NULL OR btrim(p_kod) = '' THEN
        RAISE EXCEPTION 'QR numarası ve ürün kodu zorunludur.';
    END IF;
    IF p_kg IS NULL OR p_kg <= 0 OR p_kg >= 1000000000 OR p_kg::text IN ('NaN','Infinity','-Infinity') THEN
        RAISE EXCEPTION 'Geçersiz KG miktarı.';
    END IF;
    IF p_sebep IS NULL OR p_sebep NOT IN ('gaz', 'renk', 'koku', 'yanik', 'kirlilik') THEN
        RAISE EXCEPTION 'Geçersiz ara ürün sebebi.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.kod = p_kod AND u.ara IS TRUE) THEN
        RAISE EXCEPTION 'Ürün kodu bulunamadı veya ara ürün değil.';
    END IF;
    SELECT a.uretim_gunu, a.vardiya INTO v_gun, v_vardiya FROM csr_hammadde.aktif_vardiya() a LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aktif vardiya atamanız bulunamadı.';
    END IF;
    IF v_emir = '' THEN
        RAISE EXCEPTION 'İş emri seçin.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.is_emirleri e WHERE e.tarih = v_gun AND btrim(e.is_emri_no) = v_emir AND e.uretim_aktif IS TRUE) THEN
        RAISE EXCEPTION 'Bu vardiya için aktif üretim iş emri bulunamadı: %', v_emir;
    END IF;
    IF csr_hammadde.d_qr_form_onayli(v_gun, v_vardiya, v_emir) THEN
        RAISE EXCEPTION 'Bu iş emrinin vardiya formu onaylanmış. KG eklenemez.';
    END IF;
    SELECT * INTO v_cuval FROM csr_hammadde.d_qr_cuvallar WHERE qr_no = upper(btrim(p_qr_no)) FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR çuvalı bulunamadı.';
    END IF;
    IF v_cuval.durum = 'KAPANDI' THEN
        RAISE EXCEPTION 'Bu QR çuvalı kapatılmış. Tekrar kullanılamaz.';
    END IF;
    IF v_cuval.durum = 'DOLDU' THEN
        RAISE EXCEPTION 'Bu QR çuvalı doldu olarak işaretlenmiş. KG eklenemez.';
    END IF;
    IF v_cuval.durum = 'BOS' THEN
        UPDATE csr_hammadde.d_qr_cuvallar SET kod = p_kod, sebep = p_sebep, durum = 'ACIK' WHERE id = v_cuval.id;
    ELSE
        IF v_cuval.kod <> p_kod THEN
            RAISE EXCEPTION 'Bu QR farklı bir ürün koduna atanmış.';
        END IF;
        IF v_cuval.sebep <> p_sebep THEN
            RAISE EXCEPTION 'Bu QR farklı bir ara ürün sebebine atanmış.';
        END IF;
    END IF;
    INSERT INTO csr_hammadde.d_qr_hareketler (cuval_id, kg, uretim_gunu, vardiya, yapan_uid, is_emri_no)
    VALUES (v_cuval.id, p_kg, v_gun, v_vardiya, auth.uid(), v_emir)
    RETURNING id INTO v_hareket_id;
    RETURN jsonb_build_object('basarili', true, 'hareket_id', v_hareket_id, 'qr_no', v_cuval.qr_no,
        'kod', p_kod, 'sebep', p_sebep, 'kg', p_kg, 'uretim_gunu', v_gun, 'vardiya', v_vardiya,
        'is_emri_no', v_emir, 'durum', 'BEKLIYOR');
END;
$$;
CREATE OR REPLACE FUNCTION public.csr_qr_kg_ekle(p_qr_no text, p_kod text, p_sebep text, p_kg numeric, p_is_emri_no text) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_kg_ekle(p_qr_no,p_kod,p_sebep,p_kg,p_is_emri_no) $$;

-- Form onayi: ayni gun + vardiya + is emrindeki bekleyen QR kg'i onaylar, stoga yazar.
-- Yalniz d_onay_aktar tetikleyicisinden cagrilir. Onaylayanin kendi ekledigi kg atlanir
-- (kendi onayi yasak); o kg QR sekmesinde baska amirin onayina kalir.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_form_onayla(p_gun date, p_vardiya smallint, p_is_emri_no text, p_onaylayan uuid) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  h csr_hammadde.d_qr_hareketler%ROWTYPE;
  c csr_hammadde.d_qr_cuvallar%ROWTYPE;
  n integer := 0;
BEGIN
  IF p_onaylayan IS NULL OR btrim(coalesce(p_is_emri_no,'')) = '' THEN RETURN 0; END IF;
  FOR h IN SELECT * FROM csr_hammadde.d_qr_hareketler
            WHERE uretim_gunu=p_gun AND vardiya=p_vardiya AND btrim(coalesce(is_emri_no,''))=btrim(p_is_emri_no)
              AND durum='BEKLIYOR' AND yapan_uid IS DISTINCT FROM p_onaylayan
            ORDER BY id FOR UPDATE LOOP
    SELECT * INTO STRICT c FROM csr_hammadde.d_qr_cuvallar WHERE id=h.cuval_id FOR UPDATE;
    CONTINUE WHEN c.durum NOT IN ('ACIK','DOLDU');
    UPDATE csr_hammadde.d_qr_hareketler SET durum='ONAYLANDI', onaylayan_uid=p_onaylayan, onay_zamani=clock_timestamp() WHERE id=h.id;
    INSERT INTO csr_hammadde.d_girisler(tur,kod,kg,sebep,form_id,satir_no,yapan_uid,uretim_gunu,vardiya,is_emri,qr_cuval_id,qr_hareket_id)
    VALUES ('ARA',c.kod,h.kg,c.sebep,NULL,0,h.yapan_uid,h.uretim_gunu,h.vardiya,h.is_emri_no,c.id,h.id);
    n := n + 1;
  END LOOP;
  -- DOLDU cuvallarin son bekleyen kg'i onaylandiysa BigBag olusur.
  FOR c IN SELECT DISTINCT q.* FROM csr_hammadde.d_qr_cuvallar q JOIN csr_hammadde.d_qr_hareketler x ON x.cuval_id=q.id
            WHERE q.durum='DOLDU' AND x.uretim_gunu=p_gun AND x.vardiya=p_vardiya AND btrim(coalesce(x.is_emri_no,''))=btrim(p_is_emri_no) LOOP
    PERFORM csr_hammadde.d_qr_bigbag_olustur_dene(c.id);
  END LOOP;
  RETURN n;
END $$;

-- Form ekrani: bu gun + vardiya + is emrine eklenen QR kg (bekleyen + onayli), sebep bazinda.
CREATE OR REPLACE FUNCTION public.csr_qr_form_ara(p_gun date, p_vardiya smallint, p_is_emri_no text) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(),false) THEN
    RAISE EXCEPTION 'Yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT jsonb_build_object(
      'gaz',coalesce(sum(h.kg) FILTER (WHERE c.sebep='gaz'),0),
      'renk',coalesce(sum(h.kg) FILTER (WHERE c.sebep='renk'),0),
      'koku',coalesce(sum(h.kg) FILTER (WHERE c.sebep='koku'),0),
      'yanik',coalesce(sum(h.kg) FILTER (WHERE c.sebep='yanik'),0),
      'kirlilik',coalesce(sum(h.kg) FILTER (WHERE c.sebep='kirlilik'),0),
      'toplam',coalesce(sum(h.kg),0),
      'bekleyen',coalesce(sum(h.kg) FILTER (WHERE h.durum='BEKLIYOR'),0),
      'satirlar',coalesce(jsonb_agg(jsonb_build_object('qr_no',c.qr_no,'kod',c.kod,'sebep',c.sebep,'kg',h.kg,'durum',h.durum) ORDER BY h.id) FILTER (WHERE h.id IS NOT NULL),'[]'::jsonb))
    FROM csr_hammadde.d_qr_hareketler h JOIN csr_hammadde.d_qr_cuvallar c ON c.id=h.cuval_id
    WHERE h.uretim_gunu=p_gun AND h.vardiya=p_vardiya AND btrim(coalesce(h.is_emri_no,''))=btrim(coalesce(p_is_emri_no,''))
      AND h.durum IN ('BEKLIYOR','ONAYLANDI'));
END $$;

-- Rapor: tarih araligindaki ONAYLI QR kg, gun + vardiya + is emri + sebep bazinda.
CREATE OR REPLACE FUNCTION public.csr_qr_ara_rapor(p_bas date, p_bit date) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(),false) THEN
    RAISE EXCEPTION 'Yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  IF p_bas IS NULL OR p_bit IS NULL OR p_bit < p_bas OR p_bit - p_bas > 400 THEN
    RAISE EXCEPTION 'Geçersiz tarih aralığı.';
  END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('uretim_gunu',g.uretim_gunu,'vardiya',g.vardiya,'is_emri_no',g.is_emri_no,
      'gaz',g.gaz,'renk',g.renk,'koku',g.koku,'yanik',g.yanik,'kirlilik',g.kirlilik) ORDER BY g.uretim_gunu,g.vardiya,g.is_emri_no)
    FROM (SELECT h.uretim_gunu,h.vardiya,h.is_emri_no,
            coalesce(sum(h.kg) FILTER (WHERE c.sebep='gaz'),0) gaz, coalesce(sum(h.kg) FILTER (WHERE c.sebep='renk'),0) renk,
            coalesce(sum(h.kg) FILTER (WHERE c.sebep='koku'),0) koku, coalesce(sum(h.kg) FILTER (WHERE c.sebep='yanik'),0) yanik,
            coalesce(sum(h.kg) FILTER (WHERE c.sebep='kirlilik'),0) kirlilik
          FROM csr_hammadde.d_qr_hareketler h JOIN csr_hammadde.d_qr_cuvallar c ON c.id=h.cuval_id
          WHERE h.durum='ONAYLANDI' AND h.uretim_gunu BETWEEN p_bas AND p_bit AND h.is_emri_no IS NOT NULL
          GROUP BY h.uretim_gunu,h.vardiya,h.is_emri_no) g),'[]'::jsonb);
END $$;

-- QR ekrani: operatorun aktif vardiya gunundeki uretim is emirleri.
CREATE OR REPLACE FUNCTION public.csr_qr_is_emirleri() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_gun date; v_vardiya smallint;
BEGIN
  IF NOT csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz') THEN RETURN '[]'::jsonb; END IF;
  SELECT a.uretim_gunu, a.vardiya INTO v_gun, v_vardiya FROM csr_hammadde.aktif_vardiya() a LIMIT 1;
  IF NOT FOUND THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('is_emri_no',btrim(e.is_emri_no),'urun_kodu',e.urun_kodu,
      'extruder_hatti',e.extruder_hatti,'form_onayli',csr_hammadde.d_qr_form_onayli(v_gun,v_vardiya,btrim(e.is_emri_no))) ORDER BY e.id)
    FROM public.is_emirleri e WHERE e.tarih=v_gun AND e.uretim_aktif IS TRUE AND btrim(coalesce(e.is_emri_no,''))<>''),'[]'::jsonb);
END $$;

-- d_onay_aktar: form onayinda QR kg'ini da onayla (ara urun eslesme kontrolunden hemen sonra).
DO $y$
DECLARE
  f regprocedure := 'csr_hammadde.d_onay_aktar()'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  desen text := '(RAISE\s+EXCEPTION\s+''Onay ve ara urun kaydi eslesmedi'';\s*END\s+IF;)';
  n integer;
BEGIN
  IF strpos(d, '/*V8E4*/') > 0 THEN RETURN; END IF;
  SELECT count(*) INTO n FROM regexp_matches(d, desen, 'g');
  IF n <> 1 THEN
    RAISE EXCEPTION 'V8E.4: d_onay_aktar icinde beklenen yer % kez bulundu; degisiklik yapilmadi', n;
  END IF;
  EXECUTE regexp_replace(d, desen, E'\\1\n    PERFORM csr_hammadde.d_qr_form_onayla(NEW.uretim_gunu, NEW.vardiya, f.is_emri_no, NEW.onaylayan_uid); /*V8E4*/');
  IF strpos(replace(pg_get_functiondef(f), E'\r', ''), '/*V8E4*/') = 0 THEN
    RAISE EXCEPTION 'V8E.4: d_onay_aktar dogrulamasi basarisiz';
  END IF;
END $y$;

-- Yetkiler
DO $g$
DECLARE f text; r text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.d_qr_form_onayli(date,smallint,text)','csr_hammadde.d_qr_form_onayla(date,smallint,text,uuid)',
                           'csr_hammadde.d_qr_kg_ekle(text,text,text,numeric,text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, r); END IF;
    END LOOP;
  END LOOP;
  FOREACH f IN ARRAY ARRAY['public.csr_qr_kg_ekle(text,text,text,numeric,text)','public.csr_qr_form_ara(date,smallint,text)',
                           'public.csr_qr_ara_rapor(date,date)','public.csr_qr_is_emirleri()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f); END IF;
  END LOOP;
END $g$;

COMMIT;
SELECT 'CSR_V8E4_QR_FORM_TEK_ONAY_OK' AS sonuc;
