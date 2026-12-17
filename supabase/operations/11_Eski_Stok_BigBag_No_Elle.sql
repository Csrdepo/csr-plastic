-- CSR 11: Eski stok (ESKİ STOK (DEVİR)) BigBag'lerinde BigBag no elle girilebilsin.
-- Diğer kaynaklarda davranış AYNI: numara her zaman otomatik (sayaçtan).
-- Eski stokta numara verilmişse korunur ve o gün/kaynak sayacı en az o numaraya çekilir
-- (sonradan boş bırakılan kayıt otomatik numara alırsa çakışmasın).
-- Güvenlik: canlı fonksiyon beklenen V7 sürümü değilse hiçbir şey değişmez.
BEGIN;

DO $kontrol$
BEGIN
  -- Canlıda satır sonları Windows (CRLF); karşılaştırma \r atılarak yapılır.
  IF (SELECT md5(replace(prosrc, E'\r', '')) FROM pg_proc WHERE oid = 'csr_hammadde.bigbag_otomatik_numara'::regproc)
     IS DISTINCT FROM 'c9913e5544d5c1165a4683a6db126dac' THEN
    RAISE EXCEPTION 'bigbag_otomatik_numara beklenen sürüm değil; hiçbir şey değişmedi.';
  END IF;
END
$kontrol$;

CREATE OR REPLACE FUNCTION csr_hammadde.bigbag_otomatik_numara() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_no bigint;
BEGIN
    IF NEW.uretim_tarihi IS NULL THEN
        NEW.uretim_tarihi :=
            ((clock_timestamp()
            AT TIME ZONE 'Europe/Istanbul')
            - interval '8 hours')::date;
    END IF;

    IF NULLIF(btrim(NEW.kaynak), '') IS NULL THEN
        RAISE EXCEPTION 'BigBag kaynagi zorunludur';
    END IF;

    -- CSR 11: eski stokta elle verilen numara korunur.
    IF NEW.kaynak = 'ESKİ STOK (DEVİR)' AND NEW.bigbag_no IS NOT NULL THEN
        IF NEW.bigbag_no < 1 THEN
            RAISE EXCEPTION 'BigBag no 1 veya büyük olmalı';
        END IF;
        INSERT INTO csr_hammadde.bigbag_gunluk_sayac (uretim_tarihi, kaynak, son_no)
        VALUES (NEW.uretim_tarihi, NEW.kaynak, NEW.bigbag_no)
        ON CONFLICT (uretim_tarihi, kaynak)
        DO UPDATE SET son_no = GREATEST(csr_hammadde.bigbag_gunluk_sayac.son_no, EXCLUDED.son_no);
        RETURN NEW;
    END IF;

    INSERT INTO csr_hammadde.bigbag_gunluk_sayac (
        uretim_tarihi,
        kaynak,
        son_no
    )
    VALUES (
        NEW.uretim_tarihi,
        NEW.kaynak,
        1
    )
    ON CONFLICT (uretim_tarihi, kaynak)
    DO UPDATE SET son_no =
        csr_hammadde.bigbag_gunluk_sayac.son_no + 1
    RETURNING son_no INTO v_no;

    NEW.bigbag_no := v_no;

    RETURN NEW;
END;
$$;

SELECT 'CSR_11_OK' AS sonuc,
  (SELECT prosecdef FROM pg_proc WHERE oid = 'csr_hammadde.bigbag_otomatik_numara'::regproc) AS security_definer,
  (SELECT tgenabled FROM pg_trigger WHERE tgname = 'csr_00b_bigbag_otomatik_no') AS trigger_durumu;

COMMIT;
