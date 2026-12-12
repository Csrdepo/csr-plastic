-- V8E.1 - QR cuval akisi: onayli kg stoka, DOLDU, otomatik BigBag
--
-- Is akisi:
--  1. Amir QR etiketlerini uretir (d_qr_cuval_olustur, degismedi).
--  2. Operator QR'i okutup kg ekler -> hareket BEKLIYOR.
--  3. Amir onaylar -> kg ara urun stok defterine (d_girisler, tur ARA) yazilir,
--     satir qr_cuval_id ile cuvala baglanir. Ret edilen kg stoka girmez.
--  4. Operator (veya amir) cuvali DOLDU isaretler -> artik kg eklenemez.
--  5. Cuvalda bekleyen hareket kalmadiginda BigBag OTOMATIK olusur
--     (kaynak ARA URUN, TESLIM_BEKLIYOR, bolgesiz). Cuval KAPANDI olur.
--  6. Depo mevcut "Fiziksel Teslim" ekraninda bolge vererek teslim alir.
--
-- Eski toplu ara urun kapatma (csr_d_ara_kapat) yalniz QR'siz acik kg'i
-- kapatir; QR cuvallara ait kg yalniz kendi cuvaliyla kapanir.
--
-- Mevcut fonksiyonlarda yalniz isaretli parcalar degistirilir (/*V8E1*/).
-- Beklenen metin bulunamazsa hicbir sey degistirilmez, hata verilir.
-- Tekrar calistirmak guvenlidir.
BEGIN;

DO $on$
BEGIN
  IF to_regclass('csr_hammadde.d_qr_cuvallar') IS NULL OR to_regclass('csr_hammadde.d_qr_hareketler') IS NULL THEN
    RAISE EXCEPTION 'V8E.1: once V8E.0 (QR cuval semasi) uygulanmali';
  END IF;
END $on$;

-- ---------------------------------------------------------------------------
-- 1. Tablo degisiklikleri
-- ---------------------------------------------------------------------------
ALTER TABLE csr_hammadde.d_qr_cuvallar
  ADD COLUMN IF NOT EXISTS doldu_zamani timestamptz,
  ADD COLUMN IF NOT EXISTS doldu_uid uuid;

ALTER TABLE csr_hammadde.d_qr_cuvallar DROP CONSTRAINT IF EXISTS d_qr_cuvallar_durum_check;
ALTER TABLE csr_hammadde.d_qr_cuvallar ADD CONSTRAINT d_qr_cuvallar_durum_check
  CHECK (durum = ANY (ARRAY['BOS','ACIK','DOLDU','KAPANDI']));
ALTER TABLE csr_hammadde.d_qr_cuvallar DROP CONSTRAINT IF EXISTS d_qr_cuval_urun;
ALTER TABLE csr_hammadde.d_qr_cuvallar ADD CONSTRAINT d_qr_cuval_urun
  CHECK ((kod IS NULL AND sebep IS NULL AND durum = 'BOS')
      OR (kod IS NOT NULL AND sebep IS NOT NULL AND durum = ANY (ARRAY['ACIK','DOLDU','KAPANDI'])));
ALTER TABLE csr_hammadde.d_qr_cuvallar DROP CONSTRAINT IF EXISTS d_qr_cuval_doldu;
ALTER TABLE csr_hammadde.d_qr_cuvallar ADD CONSTRAINT d_qr_cuval_doldu
  CHECK ((durum = ANY (ARRAY['DOLDU','KAPANDI'])) = (doldu_zamani IS NOT NULL AND doldu_uid IS NOT NULL));

ALTER TABLE csr_hammadde.d_girisler
  ADD COLUMN IF NOT EXISTS qr_cuval_id bigint,
  ADD COLUMN IF NOT EXISTS qr_hareket_id bigint;
DO $k$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='d_girisler_qr_cuval_fk') THEN
    ALTER TABLE csr_hammadde.d_girisler ADD CONSTRAINT d_girisler_qr_cuval_fk
      FOREIGN KEY (qr_cuval_id) REFERENCES csr_hammadde.d_qr_cuvallar(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='d_girisler_qr_hareket_fk') THEN
    ALTER TABLE csr_hammadde.d_girisler ADD CONSTRAINT d_girisler_qr_hareket_fk
      FOREIGN KEY (qr_hareket_id) REFERENCES csr_hammadde.d_qr_hareketler(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='d_girisler_qr_hareket_key') THEN
    ALTER TABLE csr_hammadde.d_girisler ADD CONSTRAINT d_girisler_qr_hareket_key UNIQUE (qr_hareket_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='d_girisler_qr_check') THEN
    ALTER TABLE csr_hammadde.d_girisler ADD CONSTRAINT d_girisler_qr_check
      CHECK ((qr_cuval_id IS NULL) = (qr_hareket_id IS NULL) AND (qr_cuval_id IS NULL OR tur = 'ARA'));
  END IF;
END $k$;
CREATE INDEX IF NOT EXISTS d_girisler_qr_acik_idx ON csr_hammadde.d_girisler (qr_cuval_id)
  WHERE qr_cuval_id IS NOT NULL AND kapatan_bigbag_id IS NULL;

-- Islem ici gecici izin: BigBag trigger'i yalniz bu izinle QR yoluna girer.
CREATE TABLE IF NOT EXISTS csr_hammadde.d_qr_kapat_izni (
  tx bigint NOT NULL,
  seri_no text NOT NULL,
  cuval_id bigint NOT NULL REFERENCES csr_hammadde.d_qr_cuvallar(id) ON DELETE RESTRICT,
  kod text NOT NULL,
  kg numeric NOT NULL,
  yapan_uid uuid NOT NULL,
  PRIMARY KEY (tx, seri_no)
);
ALTER TABLE csr_hammadde.d_qr_kapat_izni ENABLE ROW LEVEL SECURITY;
ALTER TABLE csr_hammadde.d_qr_kapat_izni FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE csr_hammadde.d_qr_kapat_izni FROM PUBLIC;
DO $r$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON TABLE csr_hammadde.d_qr_kapat_izni FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON TABLE csr_hammadde.d_qr_kapat_izni FROM authenticated; END IF;
END $r$;

-- ---------------------------------------------------------------------------
-- 2. Yeni yardimci fonksiyonlar
-- ---------------------------------------------------------------------------

-- Bir urun kodunun QR cuvallara ait OLMAYAN acik ara urun kg'i.
-- Defter butunlugu korunur: toplam bakiye - acik QR kg.
CREATE OR REPLACE FUNCTION csr_hammadde.d_ara_eski_acik(p_kod text) RETURNS numeric
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT csr_hammadde.d_bakiye('ARA',p_kod)
  - coalesce((SELECT sum(g.kg) FROM csr_hammadde.d_girisler g
              WHERE g.tur='ARA' AND g.kod=p_kod AND g.qr_cuval_id IS NOT NULL AND g.kapatan_bigbag_id IS NULL),0);
$$;

-- Bir QR cuvalin onaylanmis, henuz BigBag'e kapanmamis kg'i.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_acik_kg(p_cuval_id bigint) RETURNS numeric
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT coalesce(sum(g.kg),0) FROM csr_hammadde.d_girisler g
 WHERE g.qr_cuval_id=p_cuval_id AND g.kapatan_bigbag_id IS NULL;
$$;

-- BigBag trigger'inin QR yolu. Yalniz d_bigbag_aktar icinden, gecerli izinle cagrilir.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_bigbag_aktar(p_bigbag_id bigint) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  b public.bigbag_kayitlari%ROWTYPE;
  z csr_hammadde.d_qr_kapat_izni%ROWTYPE;
  c csr_hammadde.d_qr_cuvallar%ROWTYPE;
  acik numeric;
  v_istek uuid := gen_random_uuid();
  v_vardiya smallint;
BEGIN
  SELECT * INTO STRICT b FROM public.bigbag_kayitlari WHERE id=p_bigbag_id;
  SELECT * INTO z FROM csr_hammadde.d_qr_kapat_izni
   WHERE tx=txid_current() AND seri_no=b.seri_no AND yapan_uid IS NOT DISTINCT FROM auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR cuval BigBag kaydi yalniz kontrollu DOLDU islemiyle olusturulabilir' USING ERRCODE='42501';
  END IF;
  SELECT * INTO STRICT c FROM csr_hammadde.d_qr_cuvallar WHERE id=z.cuval_id FOR UPDATE;
  IF c.durum IS DISTINCT FROM 'DOLDU' OR c.kod IS DISTINCT FROM b.urun_kodu OR z.kod IS DISTINCT FROM b.urun_kodu
     OR z.kg IS DISTINCT FROM b.miktar OR b.durum IS DISTINCT FROM 'DEPO SEVK' OR b.bigbag_bolgesi IS NOT NULL THEN
    RAISE EXCEPTION 'QR cuval ve BigBag bilgileri eslesmedi';
  END IF;
  IF EXISTS (SELECT 1 FROM csr_hammadde.d_qr_hareketler h WHERE h.cuval_id=c.id AND h.durum='BEKLIYOR') THEN
    RAISE EXCEPTION 'QR cuvalinda onay bekleyen kg var';
  END IF;
  acik := csr_hammadde.d_qr_acik_kg(c.id);
  IF acik <= 0 OR acik IS DISTINCT FROM b.miktar THEN
    RAISE EXCEPTION 'QR cuval mutabakati bozuk';
  END IF;
  INSERT INTO csr_hammadde.d_cikislar(tur,kod,dusulen_kg,tartim_kg,bigbag_id,istek_id,gerekce,yapan_uid)
  VALUES ('ARA',b.urun_kodu,acik,b.miktar,b.id,v_istek,'QR CUVAL '||c.qr_no||' DOLDU',auth.uid());
  UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=b.id
   WHERE qr_cuval_id=c.id AND kapatan_bigbag_id IS NULL;
  SELECT s.vardiya::smallint INTO STRICT v_vardiya FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
  -- Fiziksel teslim depoda yapilir: TESLIM_BEKLIYOR, bolge teslimde verilir.
  INSERT INTO csr_hammadde.bigbag_uretim_teslimleri(bigbag_id,kayit_istek_id,form_satir_uid,operator_uid,uretim_gunu,vardiya,teslim_durumu,is_emri_no)
  VALUES (b.id,v_istek,gen_random_uuid(),auth.uid(),b.uretim_tarihi,v_vardiya,'TESLIM_BEKLIYOR',b.is_emri);
  INSERT INTO csr_hammadde.bigbag_uretim_gecmisi(bigbag_id,islem,onceki_veri,yeni_veri,gerekce,yapan_uid)
  VALUES (b.id,'STOGA_EKLENDI',NULL,
          jsonb_build_object('kaynak',b.kaynak,'kg',b.miktar,'dusulen_kg',acik,'seri_no',b.seri_no,'qr_no',c.qr_no,'sebep',c.sebep),
          'QR cuval doldu',auth.uid());
END $$;

-- Cuval DOLDU ve bekleyen hareket yoksa BigBag'i olusturur.
-- Onayli kg kalmadiysa (hepsi reddedildi) cuval tekrar ACIK olur.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_bigbag_olustur_dene(p_cuval_id bigint) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  c csr_hammadde.d_qr_cuvallar%ROWTYPE;
  b public.bigbag_kayitlari%ROWTYPE;
  acik numeric;
  bekleyen integer;
  seri text;
  gun date := ((clock_timestamp() AT TIME ZONE 'Europe/Istanbul') - interval '8 hours')::date;
BEGIN
  SELECT * INTO STRICT c FROM csr_hammadde.d_qr_cuvallar WHERE id=p_cuval_id FOR UPDATE;
  IF c.durum IS DISTINCT FROM 'DOLDU' THEN
    RETURN jsonb_build_object('bigbag_olustu',false,'cuval_durum',c.durum);
  END IF;
  SELECT count(*) INTO bekleyen FROM csr_hammadde.d_qr_hareketler WHERE cuval_id=c.id AND durum='BEKLIYOR';
  IF bekleyen > 0 THEN
    RETURN jsonb_build_object('bigbag_olustu',false,'cuval_durum',c.durum,'bekleyen_hareket',bekleyen);
  END IF;
  acik := csr_hammadde.d_qr_acik_kg(c.id);
  IF acik <= 0 THEN
    UPDATE csr_hammadde.d_qr_cuvallar SET durum='ACIK', doldu_zamani=NULL, doldu_uid=NULL WHERE id=c.id;
    RETURN jsonb_build_object('bigbag_olustu',false,'cuval_durum','ACIK','geri_acildi',true);
  END IF;
  seri := public.sonraki_csr_no();
  INSERT INTO csr_hammadde.d_qr_kapat_izni(tx,seri_no,cuval_id,kod,kg,yapan_uid)
  VALUES (txid_current(),seri,c.id,c.kod,acik,auth.uid());
  -- aciklama laboratuvar alanidir (csr_03c_lab_guard); QR baglantisi cuval kaydinda ve BigBag gecmisinde tutulur.
  INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,uretim_tarihi,kaynak,durum,sayim_durumu)
  VALUES (seri,acik,c.kod,gun,'ARA ÜRÜN','DEPO SEVK','Sayılmadı')
  RETURNING * INTO b;
  DELETE FROM csr_hammadde.d_qr_kapat_izni WHERE tx=txid_current() AND seri_no=seri;
  UPDATE csr_hammadde.d_qr_cuvallar
     SET durum='KAPANDI', kapatan_bigbag_id=b.id, kapanma_zamani=clock_timestamp(), kapatan_uid=auth.uid()
   WHERE id=c.id;
  RETURN jsonb_build_object('bigbag_olustu',true,'cuval_durum','KAPANDI','bigbag_id',b.id,'seri_no',b.seri_no,'kg',b.miktar,'uretim_tarihi',b.uretim_tarihi);
END $$;

-- ---------------------------------------------------------------------------
-- 3. QR fonksiyonlari (V8E.0'daki halleri degistiriliyor)
-- ---------------------------------------------------------------------------

-- Degisiklik: DOLDU cuvala kg eklenemez.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_kg_ekle(p_qr_no text, p_kod text, p_sebep text, p_kg numeric) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
    v_cuval csr_hammadde.d_qr_cuvallar%ROWTYPE;
    v_gun date;
    v_vardiya smallint;
    v_hareket_id bigint;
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
    SELECT * INTO v_cuval FROM csr_hammadde.d_qr_cuvallar WHERE qr_no = upper(btrim(p_qr_no)) FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR çuvalı bulunamadı.';
    END IF;
    IF v_cuval.durum = 'KAPANDI' THEN
        RAISE EXCEPTION 'Bu QR çuvalı kapatılmış. Tekrar kullanılamaz.';
    END IF;
    IF v_cuval.durum = 'DOLDU' THEN  /*V8E1*/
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
    INSERT INTO csr_hammadde.d_qr_hareketler (cuval_id, kg, uretim_gunu, vardiya, yapan_uid)
    VALUES (v_cuval.id, p_kg, v_gun, v_vardiya, auth.uid())
    RETURNING id INTO v_hareket_id;
    RETURN jsonb_build_object('basarili', true, 'hareket_id', v_hareket_id, 'qr_no', v_cuval.qr_no,
        'kod', p_kod, 'sebep', p_sebep, 'kg', p_kg, 'uretim_gunu', v_gun, 'vardiya', v_vardiya, 'durum', 'BEKLIYOR');
END;
$$;

-- Degisiklik: onaylanan kg ara urun stok defterine yazilir; cuval DOLDU ise
-- son bekleyen hareket sonuclaninca BigBag otomatik olusur.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_hareket_onayla(p_hareket_id bigint, p_karar text, p_gerekce text DEFAULT NULL::text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
    v_hareket csr_hammadde.d_qr_hareketler%ROWTYPE;
    v_cuval csr_hammadde.d_qr_cuvallar%ROWTYPE;
    v_bigbag jsonb := NULL;
BEGIN
    IF NOT csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri', 'sistem_sahibi'], 'operasyon_duzelt') THEN
        RAISE EXCEPTION 'QR hareket onay yetkiniz yok.';
    END IF;
    IF p_karar IS NULL OR p_karar NOT IN ('ONAYLANDI', 'REDDEDILDI') THEN
        RAISE EXCEPTION 'Karar ONAYLANDI veya REDDEDILDI olmalıdır.';
    END IF;
    IF p_karar = 'REDDEDILDI' AND length(btrim(coalesce(p_gerekce, ''))) = 0 THEN
        RAISE EXCEPTION 'Ret işlemi için gerekçe zorunludur.';
    END IF;
    PERFORM csr_hammadde.d_kilit();
    SELECT * INTO v_hareket FROM csr_hammadde.d_qr_hareketler WHERE id = p_hareket_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR hareketi bulunamadı.';
    END IF;
    IF v_hareket.durum <> 'BEKLIYOR' THEN
        RAISE EXCEPTION 'Bu hareket daha önce sonuçlandırılmış.';
    END IF;
    IF v_hareket.yapan_uid = auth.uid() THEN
        RAISE EXCEPTION 'Kendi QR hareketinizi onaylayamazsınız.';
    END IF;
    SELECT * INTO STRICT v_cuval FROM csr_hammadde.d_qr_cuvallar WHERE id = v_hareket.cuval_id FOR UPDATE;
    IF v_cuval.durum NOT IN ('ACIK','DOLDU') THEN
        RAISE EXCEPTION 'QR çuvalı bu işlem için uygun değil.';
    END IF;
    UPDATE csr_hammadde.d_qr_hareketler
       SET durum = p_karar, onaylayan_uid = auth.uid(), onay_zamani = clock_timestamp(),
           ret_gerekcesi = CASE WHEN p_karar = 'REDDEDILDI' THEN btrim(p_gerekce) ELSE NULL END
     WHERE id = p_hareket_id;
    IF p_karar = 'ONAYLANDI' THEN
        INSERT INTO csr_hammadde.d_girisler(tur,kod,kg,sebep,form_id,satir_no,yapan_uid,uretim_gunu,vardiya,qr_cuval_id,qr_hareket_id)
        VALUES ('ARA',v_cuval.kod,v_hareket.kg,v_cuval.sebep,NULL,0,v_hareket.yapan_uid,v_hareket.uretim_gunu,v_hareket.vardiya,v_cuval.id,v_hareket.id);
    END IF;
    IF v_cuval.durum = 'DOLDU' THEN
        v_bigbag := csr_hammadde.d_qr_bigbag_olustur_dene(v_cuval.id);
    END IF;
    RETURN jsonb_build_object('basarili', true, 'hareket_id', p_hareket_id, 'durum', p_karar,
        'onaylayan_uid', auth.uid(), 'qr_no', v_cuval.qr_no, 'cuval', v_bigbag);
END;
$$;

-- Yeni: operator (veya amir) cuvali DOLDU isaretler.
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_cuval_doldu(p_qr_no text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  c csr_hammadde.d_qr_cuvallar%ROWTYPE;
BEGIN
  IF NOT (csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz')
       OR csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt')) THEN
    RAISE EXCEPTION 'Çuvalı doldu olarak işaretleme yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  IF p_qr_no IS NULL OR btrim(p_qr_no) = '' THEN
    RAISE EXCEPTION 'QR numarası zorunludur.';
  END IF;
  PERFORM csr_hammadde.d_kilit();
  SELECT * INTO c FROM csr_hammadde.d_qr_cuvallar WHERE qr_no = upper(btrim(p_qr_no)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR çuvalı bulunamadı.';
  END IF;
  IF c.durum = 'BOS' THEN
    RAISE EXCEPTION 'Boş çuval doldu olarak işaretlenemez.';
  ELSIF c.durum = 'KAPANDI' THEN
    RAISE EXCEPTION 'Bu QR çuvalı zaten BigBag olarak kapatılmış.';
  ELSIF c.durum = 'DOLDU' THEN
    RETURN jsonb_build_object('basarili',true,'tekrar',true,'qr_no',c.qr_no) || csr_hammadde.d_qr_bigbag_olustur_dene(c.id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM csr_hammadde.d_qr_hareketler h WHERE h.cuval_id=c.id AND h.durum <> 'REDDEDILDI') THEN
    RAISE EXCEPTION 'Bu çuvalda onaylı veya onay bekleyen KG kaydı yok.';
  END IF;
  UPDATE csr_hammadde.d_qr_cuvallar SET durum='DOLDU', doldu_zamani=clock_timestamp(), doldu_uid=auth.uid() WHERE id=c.id;
  RETURN jsonb_build_object('basarili',true,'tekrar',false,'qr_no',c.qr_no) || csr_hammadde.d_qr_bigbag_olustur_dene(c.id);
END $$;

-- ---------------------------------------------------------------------------
-- 4. Mevcut fonksiyonlara kontrollu yamalar
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.v8e1_yama(p_fn regprocedure, p_isaret text, p_eski text, p_yeni text) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE d text := replace(pg_get_functiondef(p_fn), E'\r', ''); n integer;
BEGIN
  IF strpos(d, p_isaret) > 0 THEN RETURN; END IF;  -- zaten uygulanmis
  n := (length(d) - length(replace(d, p_eski, ''))) / length(p_eski);
  IF n <> 1 THEN
    RAISE EXCEPTION 'V8E.1: % icinde beklenen metin % kez bulundu; degisiklik yapilmadi', p_fn, n;
  END IF;
  EXECUTE replace(d, p_eski, p_yeni);
  IF strpos(replace(pg_get_functiondef(p_fn), E'\r', ''), p_isaret) = 0 THEN
    RAISE EXCEPTION 'V8E.1: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;

-- 4a. BigBag trigger'i: QR yolu + eski toplu kapatma QR kg'ini kapsamasin.
SELECT pg_temp.v8e1_yama('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:qr*/',
 $e$ IF NEW.kaynak IS NULL OR NEW.kaynak NOT IN ('HOMOJENİZASYON SİLOSU','ARA ÜRÜN') THEN RETURN NEW; END IF;$e$,
 $y$ IF NEW.kaynak IS NULL OR NEW.kaynak NOT IN ('HOMOJENİZASYON SİLOSU','ARA ÜRÜN') THEN RETURN NEW; END IF;
 /*V8E1:qr*/ IF NEW.kaynak='ARA ÜRÜN' AND EXISTS(SELECT 1 FROM csr_hammadde.d_qr_kapat_izni z WHERE z.tx=txid_current() AND z.seri_no=NEW.seri_no) THEN PERFORM csr_hammadde.d_qr_bigbag_aktar(NEW.id); RETURN NEW; END IF;$y$);
SELECT pg_temp.v8e1_yama('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:bakiye*/',
 $e$ bakiye:=csr_hammadde.d_bakiye(t,NEW.urun_kodu);$e$,
 $y$ bakiye:=CASE WHEN t='ARA' THEN csr_hammadde.d_ara_eski_acik(NEW.urun_kodu) ELSE csr_hammadde.d_bakiye(t,NEW.urun_kodu) END; /*V8E1:bakiye*/$y$);
SELECT pg_temp.v8e1_yama('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:mutabakat*/',
 $e$WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL) IS DISTINCT FROM dusum$e$,
 $y$WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:mutabakat*/) IS DISTINCT FROM dusum$y$);
SELECT pg_temp.v8e1_yama('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:kapat*/',
 $e$UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=NEW.id WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL;$e$,
 $y$UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=NEW.id WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:kapat*/;$y$);

-- 4b. Eski toplu ara urun kapatma yalniz QR'siz acik kg'i kapatir.
SELECT pg_temp.v8e1_yama('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:bakiye*/',
 $e$ bakiye:=csr_hammadde.d_bakiye('ARA',p_kod);$e$,
 $y$ bakiye:=csr_hammadde.d_ara_eski_acik(p_kod); /*V8E1:bakiye*/$y$);
SELECT pg_temp.v8e1_yama('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:emir*/',
 $e$FROM csr_hammadde.d_girisler WHERE tur='ARA' AND kod=p_kod AND kapatan_bigbag_id IS NULL;$e$,
 $y$FROM csr_hammadde.d_girisler WHERE tur='ARA' AND kod=p_kod AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:emir*/;$y$);
SELECT pg_temp.v8e1_yama('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:hat*/',
 $e$WHERE x.tur='ARA' AND x.kod=p_kod AND x.kapatan_bigbag_id IS NULL;$e$,
 $y$WHERE x.tur='ARA' AND x.kod=p_kod AND x.kapatan_bigbag_id IS NULL AND x.qr_cuval_id IS NULL /*V8E1:hat*/;$y$);

-- 4c. Depo stok ozeti: 'kg' eski toplu kapatmanin bekledigi QR'siz acik kg'dir;
--     QR cuvallardaki ve toplam kg ayrica dondurulur.
SELECT pg_temp.v8e1_yama('public.csr_d_depo_oku()'::regprocedure, '/*V8E1*/',
 $e$jsonb_build_object('kod',u.kod,'kg',csr_hammadde.d_bakiye('ARA',u.kod),'acilis_girilebilir'$e$,
 $y$jsonb_build_object('kod',u.kod,'kg',csr_hammadde.d_ara_eski_acik(u.kod) /*V8E1*/,'qr_acik_kg',csr_hammadde.d_bakiye('ARA',u.kod)-csr_hammadde.d_ara_eski_acik(u.kod),'toplam_kg',csr_hammadde.d_bakiye('ARA',u.kod),'acilis_girilebilir'$y$);

-- 4d. Uretim formu BigBag mutabakati ve operator BigBag listesi QR ara urun
--     BigBag'lerini kapsamaz: bunlar birden fazla vardiyada dolar, tek forma ait degildir.
SELECT pg_temp.v8e1_yama('csr_hammadde.bigbag_form_mutabakat()'::regprocedure, '/*V8E1*/',
 $e$WHERE i.bigbag_id=t.bigbag_id$e$,
 $y$WHERE i.bigbag_id=t.bigbag_id
          ) AND NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari qb WHERE qb.id=t.bigbag_id AND qb.kaynak='ARA ÜRÜN' /*V8E1*/$y$);
SELECT pg_temp.v8e1_yama('public.csr_bigbag_operator_satirlari(date,smallint,bigint)'::regprocedure, '/*V8E1*/',
 $e$WHERE t.operator_uid=v_uid AND t.uretim_gunu=p_gun AND t.vardiya=p_vardiya;$e$,
 $y$WHERE t.operator_uid=v_uid AND t.uretim_gunu=p_gun AND t.vardiya=p_vardiya AND b.kaynak IS DISTINCT FROM 'ARA ÜRÜN' /*V8E1*/;$y$);

-- ---------------------------------------------------------------------------
-- 5. Arayuz icin public RPC'ler (frontend yalniz public semayi cagirir)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.csr_qr_cuval_olustur(p_adet integer) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_cuval_olustur(p_adet) $$;
CREATE OR REPLACE FUNCTION public.csr_qr_kg_ekle(p_qr_no text, p_kod text, p_sebep text, p_kg numeric) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_kg_ekle(p_qr_no,p_kod,p_sebep,p_kg) $$;
CREATE OR REPLACE FUNCTION public.csr_qr_hareket_onayla(p_hareket_id bigint, p_karar text, p_gerekce text DEFAULT NULL) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_hareket_onayla(p_hareket_id,p_karar,p_gerekce) $$;
CREATE OR REPLACE FUNCTION public.csr_qr_cuval_doldu(p_qr_no text) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_cuval_doldu(p_qr_no) $$;

-- Tek cuvalin durumu ve hareketleri (okutma ekrani icin).
CREATE OR REPLACE FUNCTION public.csr_qr_cuval_oku(p_qr_no text) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE c csr_hammadde.d_qr_cuvallar%ROWTYPE;
BEGIN
  IF NOT (csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz')
       OR csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt')
       OR coalesce(public.csr_bigbag_teslim_alabilir(),false)) THEN
    RAISE EXCEPTION 'QR çuval görüntüleme yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  SELECT * INTO c FROM csr_hammadde.d_qr_cuvallar WHERE qr_no = upper(btrim(coalesce(p_qr_no,'')));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR çuvalı bulunamadı.';
  END IF;
  RETURN jsonb_build_object(
    'basarili',true,'qr_no',c.qr_no,'kod',c.kod,'sebep',c.sebep,'durum',c.durum,
    'onayli_kg',CASE WHEN c.durum='KAPANDI' THEN (SELECT coalesce(sum(kg),0) FROM csr_hammadde.d_girisler WHERE qr_cuval_id=c.id) ELSE csr_hammadde.d_qr_acik_kg(c.id) END,
    'bekleyen_kg',(SELECT coalesce(sum(kg),0) FROM csr_hammadde.d_qr_hareketler WHERE cuval_id=c.id AND durum='BEKLIYOR'),
    'doldu_zamani',c.doldu_zamani,'kapanma_zamani',c.kapanma_zamani,
    'bigbag',(SELECT jsonb_build_object('bigbag_id',b.id,'seri_no',b.seri_no,'kg',b.miktar,'bigbag_bolgesi',b.bigbag_bolgesi) FROM public.bigbag_kayitlari b WHERE b.id=c.kapatan_bigbag_id),
    'hareketler',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.id,'kg',h.kg,'durum',h.durum,'uretim_gunu',h.uretim_gunu,'vardiya',h.vardiya,
        'zaman',h.zaman,'personel',a.gorunen_isim,'ret_gerekcesi',h.ret_gerekcesi) ORDER BY h.zaman DESC),'[]'::jsonb)
      FROM csr_hammadde.d_qr_hareketler h LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=h.yapan_uid WHERE h.cuval_id=c.id));
END $$;

-- Amir onay listesi ve acik/dolu cuval ozeti.
CREATE OR REPLACE FUNCTION public.csr_qr_ozet() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT (csr_hammadde.d_qr_yetki(ARRAY['uretim_operatoru'],'uretim_yaz')
       OR csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt')) THEN
    RAISE EXCEPTION 'QR çuval görüntüleme yetkiniz yok.' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object('basarili',true,
    'onay_yetkisi',csr_hammadde.d_qr_yetki(ARRAY['vardiya_amiri','sistem_sahibi'],'operasyon_duzelt'),
    'bekleyenler',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',h.id,'qr_no',c.qr_no,'kod',c.kod,'sebep',c.sebep,'kg',h.kg,
        'uretim_gunu',h.uretim_gunu,'vardiya',h.vardiya,'zaman',h.zaman,'personel',a.gorunen_isim,
        'kendi',h.yapan_uid=auth.uid()) ORDER BY h.zaman),'[]'::jsonb)
      FROM csr_hammadde.d_qr_hareketler h JOIN csr_hammadde.d_qr_cuvallar c ON c.id=h.cuval_id
      LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=h.yapan_uid WHERE h.durum='BEKLIYOR'),
    'cuvallar',(SELECT coalesce(jsonb_agg(jsonb_build_object('qr_no',c.qr_no,'kod',c.kod,'sebep',c.sebep,'durum',c.durum,
        'onayli_kg',csr_hammadde.d_qr_acik_kg(c.id),
        'bekleyen_kg',(SELECT coalesce(sum(kg),0) FROM csr_hammadde.d_qr_hareketler WHERE cuval_id=c.id AND durum='BEKLIYOR'))
        ORDER BY c.kod,c.qr_no),'[]'::jsonb)
      FROM csr_hammadde.d_qr_cuvallar c WHERE c.durum IN ('ACIK','DOLDU')),
    'bos_cuval_adedi',(SELECT count(*) FROM csr_hammadde.d_qr_cuvallar WHERE durum='BOS'),
    'ara_urun_kodlari',(SELECT coalesce(jsonb_agg(kod ORDER BY kod),'[]'::jsonb) FROM csr_hammadde.d_urun_kodlari WHERE ara));
END $$;

-- ---------------------------------------------------------------------------
-- 6. Yetkiler: ic fonksiyonlar kimseye acik degil; public RPC'ler yalniz oturumlu kullanici.
-- ---------------------------------------------------------------------------
DO $g$
DECLARE f text; r text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'csr_hammadde.d_ara_eski_acik(text)','csr_hammadde.d_qr_acik_kg(bigint)','csr_hammadde.d_qr_bigbag_aktar(bigint)',
    'csr_hammadde.d_qr_bigbag_olustur_dene(bigint)','csr_hammadde.d_qr_cuval_doldu(text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, r); END IF;
    END LOOP;
  END LOOP;
  FOREACH f IN ARRAY ARRAY[
    'public.csr_qr_cuval_olustur(integer)','public.csr_qr_kg_ekle(text,text,text,numeric)','public.csr_qr_hareket_onayla(bigint,text,text)',
    'public.csr_qr_cuval_doldu(text)','public.csr_qr_cuval_oku(text)','public.csr_qr_ozet()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', f); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f); END IF;
  END LOOP;
END $g$;

COMMIT;
SELECT 'CSR_V8E1_QR_AKIS_OK' AS sonuc;
