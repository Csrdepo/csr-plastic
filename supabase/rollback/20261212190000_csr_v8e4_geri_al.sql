-- V8E.4 GERI ALMA - QR kg'inin is emri / form baglantisini kaldirir, V8E3 sonrasi hale dondurur.
-- Tablolar, kolonlar ve QR kayitlari silinmez (is_emri_no kolonu bos kalir, zararsizdir).
-- Tekrar calistirmak guvenlidir.
BEGIN;

-- 1. d_onay_aktar: V8E4 satirini kaldir
DO $y$
DECLARE
  f regprocedure := 'csr_hammadde.d_onay_aktar()'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  desen text := '\n    PERFORM csr_hammadde\.d_qr_form_onayla\(NEW\.uretim_gunu, NEW\.vardiya, f\.is_emri_no, NEW\.onaylayan_uid\); /\*V8E4\*/';
BEGIN
  IF strpos(d, '/*V8E4*/') = 0 THEN RETURN; END IF;
  EXECUTE regexp_replace(d, desen, '');
  IF strpos(replace(pg_get_functiondef(f), E'\r', ''), '/*V8E4*/') > 0 THEN
    RAISE EXCEPTION 'V8E.4 geri alma: d_onay_aktar dogrulamasi basarisiz';
  END IF;
END $y$;

-- 2. Yeni fonksiyonlari sil
DROP FUNCTION IF EXISTS public.csr_qr_kg_ekle(text,text,text,numeric,text);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_kg_ekle(text,text,text,numeric,text);
DROP FUNCTION IF EXISTS public.csr_qr_form_ara(date,smallint,text);
DROP FUNCTION IF EXISTS public.csr_qr_ara_rapor(date,date);
DROP FUNCTION IF EXISTS public.csr_qr_is_emirleri();
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_form_onayla(date,smallint,text,uuid);
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_form_onayli(date,smallint,text);

-- 3. V8E1'deki 4 parametreli kg ekleme geri gelir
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
CREATE OR REPLACE FUNCTION public.csr_qr_kg_ekle(p_qr_no text, p_kod text, p_sebep text, p_kg numeric) RETURNS jsonb
  LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT csr_hammadde.d_qr_kg_ekle(p_qr_no,p_kod,p_sebep,p_kg) $$;
DO $g$
DECLARE r text;
BEGIN
  REVOKE ALL ON FUNCTION csr_hammadde.d_qr_kg_ekle(text,text,text,numeric) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN GRANT ALL ON FUNCTION csr_hammadde.d_qr_kg_ekle(text,text,text,numeric) TO authenticated; END IF;
  REVOKE ALL ON FUNCTION public.csr_qr_kg_ekle(text,text,text,numeric) FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON FUNCTION public.csr_qr_kg_ekle(text,text,text,numeric) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN GRANT EXECUTE ON FUNCTION public.csr_qr_kg_ekle(text,text,text,numeric) TO authenticated; END IF;
END $g$;

COMMIT;
SELECT 'CSR_V8E4_GERI_ALMA_OK' AS sonuc;
