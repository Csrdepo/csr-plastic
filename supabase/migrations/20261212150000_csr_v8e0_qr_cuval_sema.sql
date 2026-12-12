-- V8E.0 - QR cuval altyapisi (sema kaymasi duzeltmesi)
--
-- Bu nesneler production veritabaninda dogrudan olusturulmus, ancak repoda
-- hicbir migration'da yoktu. Icerik 12.12.2026 tarihli production sema
-- export'undan (database/CSR_DATABASE_SCHEMA_20261212.sql) birebir alinmistir;
-- davranis degisikligi YOKTUR.
--
-- Guvenli calisma:
--  * Iki tablo da varsa (production) tablo DDL'i atlanir.
--  * Yalniz biri varsa hicbir sey yapilmaz, hata verilir.
--  * Fonksiyonlar CREATE OR REPLACE ile production'daki haliyle ayni yazilir.
--
-- Not: Tablolarda policy yok (FORCE RLS) ve tablo GRANT'i yok; erisim yalnizca
-- SECURITY DEFINER fonksiyonlar uzerinden. QR cuvalini BigBag'e kapatan
-- (ACIK -> KAPANDI) fonksiyon henuz yazilmadi.
BEGIN;

DO $qr$
DECLARE
  c boolean := to_regclass('csr_hammadde.d_qr_cuvallar') IS NOT NULL;
  h boolean := to_regclass('csr_hammadde.d_qr_hareketler') IS NOT NULL;
BEGIN
  IF c AND h THEN
    RAISE NOTICE 'V8E.0: QR tablolari zaten var; tablo DDL atlandi';
    RETURN;
  END IF;
  IF c OR h THEN
    RAISE EXCEPTION 'V8E.0: QR tablolarindan yalniz biri var; degisiklik yapilmadi';
  END IF;

  EXECUTE $ddl$
CREATE SEQUENCE IF NOT EXISTS "csr_hammadde"."d_qr_cuval_no_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
$ddl$;

  EXECUTE $ddl$
CREATE TABLE IF NOT EXISTS "csr_hammadde"."d_qr_cuvallar" (
    "id" bigint NOT NULL,
    "qr_no" "text" NOT NULL,
    "kod" "text",
    "sebep" "text",
    "durum" "text" DEFAULT 'BOS'::"text" NOT NULL,
    "olusturan_uid" "uuid" NOT NULL,
    "olusturma_zamani" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    "kapatan_bigbag_id" bigint,
    "kapanma_zamani" timestamp with time zone,
    "kapatan_uid" "uuid",
    CONSTRAINT "d_qr_cuval_kapanma" CHECK (((("durum" = 'KAPANDI'::"text") AND ("kapatan_bigbag_id" IS NOT NULL) AND ("kapanma_zamani" IS NOT NULL) AND ("kapatan_uid" IS NOT NULL)) OR (("durum" <> 'KAPANDI'::"text") AND ("kapatan_bigbag_id" IS NULL) AND ("kapanma_zamani" IS NULL) AND ("kapatan_uid" IS NULL)))),
    CONSTRAINT "d_qr_cuval_no_format" CHECK (("qr_no" ~ '^ARU[0-9]{6,}$'::"text")),
    CONSTRAINT "d_qr_cuval_sebep" CHECK ((("sebep" IS NULL) OR ("sebep" = ANY (ARRAY['gaz'::"text", 'renk'::"text", 'koku'::"text", 'yanik'::"text", 'kirlilik'::"text"])))),
    CONSTRAINT "d_qr_cuval_urun" CHECK (((("kod" IS NULL) AND ("sebep" IS NULL) AND ("durum" = 'BOS'::"text")) OR (("kod" IS NOT NULL) AND ("sebep" IS NOT NULL) AND ("durum" = ANY (ARRAY['ACIK'::"text", 'KAPANDI'::"text"]))))),
    CONSTRAINT "d_qr_cuvallar_durum_check" CHECK (("durum" = ANY (ARRAY['BOS'::"text", 'ACIK'::"text", 'KAPANDI'::"text"])))
)
$ddl$;

  EXECUTE $ddl$
CREATE TABLE IF NOT EXISTS "csr_hammadde"."d_qr_hareketler" (
    "id" bigint NOT NULL,
    "cuval_id" bigint NOT NULL,
    "kg" numeric NOT NULL,
    "uretim_gunu" "date" NOT NULL,
    "vardiya" smallint NOT NULL,
    "yapan_uid" "uuid" NOT NULL,
    "zaman" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    "durum" "text" DEFAULT 'BEKLIYOR'::"text" NOT NULL,
    "onaylayan_uid" "uuid",
    "onay_zamani" timestamp with time zone,
    "ret_gerekcesi" "text",
    CONSTRAINT "d_qr_hareket_kendi_onayi_yasak" CHECK ((("onaylayan_uid" IS NULL) OR ("onaylayan_uid" <> "yapan_uid"))),
    CONSTRAINT "d_qr_hareket_onay" CHECK (((("durum" = 'BEKLIYOR'::"text") AND ("onaylayan_uid" IS NULL) AND ("onay_zamani" IS NULL) AND ("ret_gerekcesi" IS NULL)) OR (("durum" = 'ONAYLANDI'::"text") AND ("onaylayan_uid" IS NOT NULL) AND ("onay_zamani" IS NOT NULL) AND ("ret_gerekcesi" IS NULL)) OR (("durum" = 'REDDEDILDI'::"text") AND ("onaylayan_uid" IS NOT NULL) AND ("onay_zamani" IS NOT NULL) AND ("length"("btrim"(COALESCE("ret_gerekcesi", ''::"text"))) > 0)))),
    CONSTRAINT "d_qr_hareketler_durum_check" CHECK (("durum" = ANY (ARRAY['BEKLIYOR'::"text", 'ONAYLANDI'::"text", 'REDDEDILDI'::"text"]))),
    CONSTRAINT "d_qr_hareketler_kg_check" CHECK ((("kg" > (0)::numeric) AND ("kg" < (1000000000)::numeric) AND (("kg")::"text" <> ALL (ARRAY['NaN'::"text", 'Infinity'::"text", '-Infinity'::"text"])))),
    CONSTRAINT "d_qr_hareketler_vardiya_check" CHECK (("vardiya" = ANY (ARRAY[1, 2])))
)
$ddl$;

  EXECUTE $ddl$
ALTER SEQUENCE "csr_hammadde"."d_qr_cuval_no_seq" OWNER TO "postgres"
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_cuvallar" FORCE ROW LEVEL SECURITY
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_cuvallar" OWNER TO "postgres"
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_cuvallar" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "csr_hammadde"."d_qr_cuvallar_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
)
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_hareketler" FORCE ROW LEVEL SECURITY
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_hareketler" OWNER TO "postgres"
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_hareketler" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "csr_hammadde"."d_qr_hareketler_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
)
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_cuvallar"
    ADD CONSTRAINT "d_qr_cuvallar_pkey" PRIMARY KEY ("id")
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_cuvallar"
    ADD CONSTRAINT "d_qr_cuvallar_qr_no_key" UNIQUE ("qr_no")
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_hareketler"
    ADD CONSTRAINT "d_qr_hareketler_pkey" PRIMARY KEY ("id")
$ddl$;

  EXECUTE $ddl$
CREATE INDEX "d_qr_cuvallar_kod_durum_idx" ON "csr_hammadde"."d_qr_cuvallar" USING "btree" ("kod", "durum")
$ddl$;

  EXECUTE $ddl$
CREATE INDEX "d_qr_hareket_bekleyen_idx" ON "csr_hammadde"."d_qr_hareketler" USING "btree" ("zaman") WHERE ("durum" = 'BEKLIYOR'::"text")
$ddl$;

  EXECUTE $ddl$
CREATE INDEX "d_qr_hareket_cuval_idx" ON "csr_hammadde"."d_qr_hareketler" USING "btree" ("cuval_id", "zaman")
$ddl$;

  EXECUTE $ddl$
CREATE INDEX "d_qr_hareket_vardiya_idx" ON "csr_hammadde"."d_qr_hareketler" USING "btree" ("uretim_gunu", "vardiya", "durum")
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_cuvallar"
    ADD CONSTRAINT "d_qr_cuval_urun_fk" FOREIGN KEY ("kod") REFERENCES "csr_hammadde"."d_urun_kodlari"("kod") ON DELETE RESTRICT
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_cuvallar"
    ADD CONSTRAINT "d_qr_cuvallar_kapatan_bigbag_id_fkey" FOREIGN KEY ("kapatan_bigbag_id") REFERENCES "public"."bigbag_kayitlari"("id") ON DELETE RESTRICT
$ddl$;

  EXECUTE $ddl$
ALTER TABLE ONLY "csr_hammadde"."d_qr_hareketler"
    ADD CONSTRAINT "d_qr_hareketler_cuval_id_fkey" FOREIGN KEY ("cuval_id") REFERENCES "csr_hammadde"."d_qr_cuvallar"("id") ON DELETE RESTRICT
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_cuvallar" ENABLE ROW LEVEL SECURITY
$ddl$;

  EXECUTE $ddl$
ALTER TABLE "csr_hammadde"."d_qr_hareketler" ENABLE ROW LEVEL SECURITY
$ddl$;

END $qr$;

CREATE OR REPLACE FUNCTION "csr_hammadde"."d_qr_cuval_olustur"("p_adet" integer) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_i integer;
    v_qr text;
    v_liste jsonb := '[]'::jsonb;
BEGIN
    IF NOT csr_hammadde.d_qr_yetki(
        ARRAY['vardiya_amiri', 'sistem_sahibi'],
        'operasyon_duzelt'
    ) THEN
        RAISE EXCEPTION 'QR oluşturma yetkiniz yok.';
    END IF;

    IF p_adet IS NULL OR p_adet NOT IN (100, 500, 1000) THEN
        RAISE EXCEPTION 'Adet yalnızca 100, 500 veya 1000 olabilir.';
    END IF;

    FOR v_i IN 1..p_adet LOOP

        v_qr := 'ARU' ||
            lpad(
                nextval('csr_hammadde.d_qr_cuval_no_seq')::text,
                6,
                '0'
            );

        INSERT INTO csr_hammadde.d_qr_cuvallar (
            qr_no,
            olusturan_uid
        )
        VALUES (
            v_qr,
            auth.uid()
        );

        v_liste := v_liste || jsonb_build_array(v_qr);

    END LOOP;

    RETURN jsonb_build_object(
        'basarili', true,
        'olusturulan_adet', p_adet,
        'qr_numaralari', v_liste
    );
END;
$$;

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

CREATE OR REPLACE FUNCTION "csr_hammadde"."d_qr_yetki"("p_roller" "text"[], "p_izin" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    SELECT
        auth.uid() IS NOT NULL
        AND coalesce(public.csr_operasyon_erisebilir(), false)
        AND EXISTS (
            SELECT 1
            FROM csr_yetki.atamalar a
            JOIN csr_yetki.roller r
              ON r.kod = a.rol
            WHERE a.kullanici_uid = auth.uid()
              AND a.rol = ANY(p_roller)
              AND p_izin = ANY(r.izinler)
        );
$$;

ALTER FUNCTION "csr_hammadde"."d_qr_cuval_olustur"("p_adet" integer) OWNER TO "postgres";
ALTER FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text") OWNER TO "postgres";
ALTER FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) OWNER TO "postgres";
ALTER FUNCTION "csr_hammadde"."d_qr_yetki"("p_roller" "text"[], "p_izin" "text") OWNER TO "postgres";
REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_cuval_olustur"("p_adet" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "csr_hammadde"."d_qr_cuval_olustur"("p_adet" integer) TO "authenticated";
REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "csr_hammadde"."d_qr_hareket_onayla"("p_hareket_id" bigint, "p_karar" "text", "p_gerekce" "text") TO "authenticated";
REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "csr_hammadde"."d_qr_kg_ekle"("p_qr_no" "text", "p_kod" "text", "p_sebep" "text", "p_kg" numeric) TO "authenticated";
REVOKE ALL ON FUNCTION "csr_hammadde"."d_qr_yetki"("p_roller" "text"[], "p_izin" "text") FROM PUBLIC;

COMMIT;
SELECT 'CSR_V8E0_QR_SEMA_OK' AS sonuc;
