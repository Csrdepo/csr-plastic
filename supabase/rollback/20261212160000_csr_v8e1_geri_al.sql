-- V8E.1 GERI ALMA - QR cuval akisini canlidan kaldirir, eski hale dondurur.
--
-- Ne yapar:
--  * V8E1'in mevcut fonksiyonlara yaptigi isaretli (/*V8E1*/) yamalari tersine cevirir:
--    d_bigbag_aktar, csr_d_ara_kapat, csr_d_depo_oku, bigbag_form_mutabakat,
--    csr_bigbag_operator_satirlari.
--  * d_qr_kg_ekle ve d_qr_hareket_onayla'yi V8E0 (V8E1 oncesi canli) haline dondurur.
--  * V8E1'in ekledigi yeni fonksiyonlari siler (public.csr_qr_* ve yardimcilar).
--
-- Ne YAPMAZ (veri kaybi olmasin diye):
--  * Tablolari, kolonlari, QR kayitlarini silmez. d_qr_kapat_izni bos bir yardimci tablodur, kalir.
--  * Onaylanmis QR kg'i ara urun stokunda kalir; eski toplu kapatma ile kapanabilir.
--
-- Beklenen metin bulunamazsa hicbir sey degistirilmez, hata verilir. Tekrar calistirmak guvenlidir.
BEGIN;

CREATE FUNCTION pg_temp.v8e1_geri(p_fn regprocedure, p_isaret text, p_yeni text, p_eski text) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE d text := replace(pg_get_functiondef(p_fn), E'\r', ''); n integer;
BEGIN
  IF strpos(d, p_isaret) = 0 THEN RETURN; END IF;  -- zaten geri alinmis
  n := (length(d) - length(replace(d, p_yeni, ''))) / length(p_yeni);
  IF n <> 1 THEN
    RAISE EXCEPTION 'V8E.1 geri alma: % icinde beklenen metin % kez bulundu; degisiklik yapilmadi', p_fn, n;
  END IF;
  EXECUTE replace(d, p_yeni, p_eski);
  IF strpos(replace(pg_get_functiondef(p_fn), E'\r', ''), p_isaret) > 0 THEN
    RAISE EXCEPTION 'V8E.1 geri alma: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;

-- 1. Yamalari ters sirayla geri al
SELECT pg_temp.v8e1_geri('public.csr_bigbag_operator_satirlari(date,smallint,bigint)'::regprocedure, '/*V8E1*/',
 $y$WHERE t.operator_uid=v_uid AND t.uretim_gunu=p_gun AND t.vardiya=p_vardiya AND b.kaynak IS DISTINCT FROM 'ARA ÜRÜN' /*V8E1*/;$y$,
 $e$WHERE t.operator_uid=v_uid AND t.uretim_gunu=p_gun AND t.vardiya=p_vardiya;$e$);
SELECT pg_temp.v8e1_geri('csr_hammadde.bigbag_form_mutabakat()'::regprocedure, '/*V8E1*/',
 $y$WHERE i.bigbag_id=t.bigbag_id
          ) AND NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari qb WHERE qb.id=t.bigbag_id AND qb.kaynak='ARA ÜRÜN' /*V8E1*/$y$,
 $e$WHERE i.bigbag_id=t.bigbag_id$e$);
SELECT pg_temp.v8e1_geri('public.csr_d_depo_oku()'::regprocedure, '/*V8E1*/',
 $y$jsonb_build_object('kod',u.kod,'kg',csr_hammadde.d_ara_eski_acik(u.kod) /*V8E1*/,'qr_acik_kg',csr_hammadde.d_bakiye('ARA',u.kod)-csr_hammadde.d_ara_eski_acik(u.kod),'toplam_kg',csr_hammadde.d_bakiye('ARA',u.kod),'acilis_girilebilir'$y$,
 $e$jsonb_build_object('kod',u.kod,'kg',csr_hammadde.d_bakiye('ARA',u.kod),'acilis_girilebilir'$e$);
SELECT pg_temp.v8e1_geri('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:hat*/',
 $y$WHERE x.tur='ARA' AND x.kod=p_kod AND x.kapatan_bigbag_id IS NULL AND x.qr_cuval_id IS NULL /*V8E1:hat*/;$y$,
 $e$WHERE x.tur='ARA' AND x.kod=p_kod AND x.kapatan_bigbag_id IS NULL;$e$);
SELECT pg_temp.v8e1_geri('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:emir*/',
 $y$FROM csr_hammadde.d_girisler WHERE tur='ARA' AND kod=p_kod AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:emir*/;$y$,
 $e$FROM csr_hammadde.d_girisler WHERE tur='ARA' AND kod=p_kod AND kapatan_bigbag_id IS NULL;$e$);
SELECT pg_temp.v8e1_geri('public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure, '/*V8E1:bakiye*/',
 $y$ bakiye:=csr_hammadde.d_ara_eski_acik(p_kod); /*V8E1:bakiye*/$y$,
 $e$ bakiye:=csr_hammadde.d_bakiye('ARA',p_kod);$e$);
SELECT pg_temp.v8e1_geri('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:kapat*/',
 $y$UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=NEW.id WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:kapat*/;$y$,
 $e$UPDATE csr_hammadde.d_girisler SET kapatan_bigbag_id=NEW.id WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL;$e$);
SELECT pg_temp.v8e1_geri('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:mutabakat*/',
 $y$WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL AND qr_cuval_id IS NULL /*V8E1:mutabakat*/) IS DISTINCT FROM dusum$y$,
 $e$WHERE tur='ARA' AND kod=NEW.urun_kodu AND kapatan_bigbag_id IS NULL) IS DISTINCT FROM dusum$e$);
SELECT pg_temp.v8e1_geri('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:bakiye*/',
 $y$ bakiye:=CASE WHEN t='ARA' THEN csr_hammadde.d_ara_eski_acik(NEW.urun_kodu) ELSE csr_hammadde.d_bakiye(t,NEW.urun_kodu) END; /*V8E1:bakiye*/$y$,
 $e$ bakiye:=csr_hammadde.d_bakiye(t,NEW.urun_kodu);$e$);
SELECT pg_temp.v8e1_geri('csr_hammadde.d_bigbag_aktar()'::regprocedure, '/*V8E1:qr*/',
 $y$ IF NEW.kaynak IS NULL OR NEW.kaynak NOT IN ('HOMOJENİZASYON SİLOSU','ARA ÜRÜN') THEN RETURN NEW; END IF;
 /*V8E1:qr*/ IF NEW.kaynak='ARA ÜRÜN' AND EXISTS(SELECT 1 FROM csr_hammadde.d_qr_kapat_izni z WHERE z.tx=txid_current() AND z.seri_no=NEW.seri_no) THEN PERFORM csr_hammadde.d_qr_bigbag_aktar(NEW.id); RETURN NEW; END IF;$y$,
 $e$ IF NEW.kaynak IS NULL OR NEW.kaynak NOT IN ('HOMOJENİZASYON SİLOSU','ARA ÜRÜN') THEN RETURN NEW; END IF;$e$);

-- 2. QR kg / onay fonksiyonlarini V8E1 oncesi haline dondur
CREATE OR REPLACE FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_hareket csr_hammadde.d_qr_hareketler%ROWTYPE;
BEGIN
    IF NOT csr_hammadde.d_qr_yetki(
        ARRAY['vardiya_amiri', 'sistem_sahibi'],
        'operasyon_duzelt'
    ) THEN
        RAISE EXCEPTION 'QR hareket onay yetkiniz yok.';
    END IF;

    IF p_karar NOT IN ('ONAYLANDI', 'REDDEDILDI') THEN
        RAISE EXCEPTION 'Karar ONAYLANDI veya REDDEDILDI olmalıdır.';
    END IF;

    IF p_karar = 'REDDEDILDI'
       AND length(btrim(coalesce(p_gerekce, ''))) = 0 THEN
        RAISE EXCEPTION 'Ret işlemi için gerekçe zorunludur.';
    END IF;

    SELECT *
    INTO v_hareket
    FROM csr_hammadde.d_qr_hareketler
    WHERE id = p_hareket_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR hareketi bulunamadı.';
    END IF;

    IF v_hareket.durum <> 'BEKLIYOR' THEN
        RAISE EXCEPTION 'Bu hareket daha önce sonuçlandırılmış.';
    END IF;

    IF v_hareket.yapan_uid = auth.uid() THEN
        RAISE EXCEPTION 'Kendi QR hareketinizi onaylayamazsınız.';
    END IF;

    UPDATE csr_hammadde.d_qr_hareketler
    SET
        durum = p_karar,
        onaylayan_uid = auth.uid(),
        onay_zamani = clock_timestamp(),
        ret_gerekcesi = CASE
            WHEN p_karar = 'REDDEDILDI'
            THEN btrim(p_gerekce)
            ELSE NULL
        END
    WHERE id = p_hareket_id;

    RETURN jsonb_build_object(
        'basarili', true,
        'hareket_id', p_hareket_id,
        'durum', p_karar,
        'onaylayan_uid', auth.uid()
    );
END;
$$;

CREATE OR REPLACE FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_cuval csr_hammadde.d_qr_cuvallar%ROWTYPE;
    v_gun date;
    v_vardiya smallint;
    v_hareket_id bigint;
BEGIN
    IF NOT csr_hammadde.d_qr_yetki(
        ARRAY['uretim_operatoru'],
        'uretim_yaz'
    ) THEN
        RAISE EXCEPTION 'QR KG giriş yetkiniz yok.';
    END IF;

    IF p_qr_no IS NULL OR btrim(p_qr_no) = ''
       OR p_kod IS NULL OR btrim(p_kod) = '' THEN
        RAISE EXCEPTION 'QR numarası ve ürün kodu zorunludur.';
    END IF;

    IF p_kg IS NULL OR p_kg <= 0 OR p_kg >= 1000000000 THEN
        RAISE EXCEPTION 'Geçersiz KG miktarı.';
    END IF;

    IF p_sebep IS NULL OR p_sebep NOT IN
       ('gaz', 'renk', 'koku', 'yanik', 'kirlilik') THEN
        RAISE EXCEPTION 'Geçersiz ara ürün sebebi.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM csr_hammadde.d_urun_kodlari u
        WHERE u.kod = p_kod
          AND u.ara IS TRUE
    ) THEN
        RAISE EXCEPTION 'Ürün kodu bulunamadı veya ara ürün değil.';
    END IF;

    SELECT a.uretim_gunu, a.vardiya
    INTO v_gun, v_vardiya
    FROM csr_hammadde.aktif_vardiya() a
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aktif vardiya atamanız bulunamadı.';
    END IF;

    SELECT *
    INTO v_cuval
    FROM csr_hammadde.d_qr_cuvallar
    WHERE qr_no = upper(btrim(p_qr_no))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR çuvalı bulunamadı.';
    END IF;

    IF v_cuval.durum = 'KAPANDI' THEN
        RAISE EXCEPTION 'Bu QR çuvalı kapatılmış. Tekrar kullanılamaz.';
    END IF;

    IF v_cuval.durum = 'BOS' THEN
        UPDATE csr_hammadde.d_qr_cuvallar
        SET kod = p_kod,
            sebep = p_sebep,
            durum = 'ACIK'
        WHERE id = v_cuval.id;
    ELSE
        IF v_cuval.kod <> p_kod THEN
            RAISE EXCEPTION 'Bu QR farklı bir ürün koduna atanmış.';
        END IF;

        IF v_cuval.sebep <> p_sebep THEN
            RAISE EXCEPTION 'Bu QR farklı bir ara ürün sebebine atanmış.';
        END IF;
    END IF;

    INSERT INTO csr_hammadde.d_qr_hareketler (
        cuval_id, kg, uretim_gunu, vardiya, yapan_uid
    )
    VALUES (
        v_cuval.id, p_kg, v_gun, v_vardiya, auth.uid()
    )
    RETURNING id INTO v_hareket_id;

    RETURN jsonb_build_object(
        'basarili', true,
        'hareket_id', v_hareket_id,
        'qr_no', v_cuval.qr_no,
        'kod', p_kod,
        'sebep', p_sebep,
        'kg', p_kg,
        'uretim_gunu', v_gun,
        'vardiya', v_vardiya,
        'durum', 'BEKLIYOR'
    );
END;
$$;

REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text") TO "authenticated";
REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) TO "authenticated";

-- 3. V8E1'in ekledigi yeni fonksiyonlari sil
DROP FUNCTION IF EXISTS public.csr_qr_cuval_olustur(integer);
DROP FUNCTION IF EXISTS public.csr_qr_kg_ekle(text,text,text,numeric);
DROP FUNCTION IF EXISTS public.csr_qr_hareket_onayla(bigint,text,text);
DROP FUNCTION IF EXISTS public.csr_qr_cuval_doldu(text);
DROP FUNCTION IF EXISTS public.csr_qr_cuval_oku(text);
DROP FUNCTION IF EXISTS public.csr_qr_ozet();
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_cuval_doldu(text);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_bigbag_olustur_dene(bigint);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_bigbag_aktar(bigint);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_acik_kg(bigint);
DROP FUNCTION IF EXISTS csr_hammadde.d_ara_eski_acik(text);

COMMIT;
SELECT 'CSR_V8E1_GERI_ALMA_OK' AS sonuc;
