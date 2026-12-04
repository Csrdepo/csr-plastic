BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
 IF (SELECT md5(trim(both chr(10) from replace(prosrc,chr(13),''))) FROM pg_proc WHERE oid=to_regprocedure('csr_hammadde.uretim_nihai_veri_dogrula(text,date,smallint,jsonb,timestamptz)')) IS DISTINCT FROM 'e27ea0493b3e9950490c0ddab6f9927c' THEN RAISE EXCEPTION 'Fonksiyon surumu degismis: uretim_nihai_veri_dogrula'; END IF;
 IF (SELECT md5(trim(both chr(10) from replace(prosrc,chr(13),''))) FROM pg_proc WHERE oid=to_regprocedure('csr_hammadde.uretim_onay_dolum_kontrol()')) IS DISTINCT FROM '0cbaa236b3a3eca0b072fe01b322e069' THEN RAISE EXCEPTION 'Fonksiyon surumu degismis: uretim_onay_dolum_kontrol'; END IF;
 IF (SELECT md5(trim(both chr(10) from replace(prosrc,chr(13),''))) FROM pg_proc WHERE oid=to_regprocedure('csr_hammadde.form_uretim_aktar_test(bigint,text)')) IS DISTINCT FROM '059b0676dc218296b4fea7f01bade096' THEN RAISE EXCEPTION 'Fonksiyon surumu degismis: form_uretim_aktar_test'; END IF;
 IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid IN ('public.is_emirleri'::regclass,'public.uretim_kayit_formlari'::regclass) AND contype='c' AND pg_get_constraintdef(oid) ILIKE '%dolum_tipi%') THEN RAISE EXCEPTION 'Dolum tipi CHECK kisiti var; once inceleyin'; END IF;
 IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid IN ('public.is_emirleri'::regclass,'public.uretim_kayit_formlari'::regclass) AND attname='dolum_tipi' AND NOT attisdropped AND (atttypid NOT IN ('text'::regtype,'varchar'::regtype) OR (atttypid='varchar'::regtype AND atttypmod>0 AND atttypmod-4 < length('Big Bag + Homojenizasyon Silosu')))) THEN RAISE EXCEPTION 'Dolum tipi sutun tipi uyumsuz'; END IF;
END;
$guard$;
ALTER TABLE public.uretim_kayit_formlari ADD COLUMN silo_kg numeric;
CREATE OR REPLACE FUNCTION csr_hammadde.uretim_nihai_veri_dogrula(p_form text, p_gun date, p_vardiya smallint, p_veri jsonb, p_zaman timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    f jsonb := p_veri->'f';
    r jsonb;
    v_liste text;
    v_kg numeric;
    v_toplam numeric := 0;
    v_net numeric;
    v_silo numeric;
    v_dolu integer := 0;
    v_saat text;
    v_baslangic timestamp;
    v_bitis timestamp;
    v_olcum timestamp;
    v_onceki_bitis timestamp;
    v_vardiya_bas timestamp;
    v_vardiya_bit timestamp;
    v_simdi timestamp;
    v_emir public.is_emirleri%ROWTYPE;
    v_extruder text;
    v_yikama text;
BEGIN

    IF p_form NOT IN (
        'uretim_kayit',
        'uretim_makina',
        'uretim_hat_kontrol'
    ) THEN
        RETURN;
    END IF;

    IF jsonb_typeof(f) IS DISTINCT FROM 'object'
       OR p_gun IS NULL
       OR p_vardiya IS NULL
       OR p_vardiya NOT IN (1,2)
       OR p_zaman IS NULL
    THEN
        RAISE EXCEPTION 'Form bilgileri gecersiz';
    END IF;

    v_simdi := p_zaman AT TIME ZONE 'Europe/Istanbul';

    v_vardiya_bas := p_gun +
        CASE WHEN p_vardiya = 2
             THEN time '20:00'
             ELSE time '08:00'
        END;

    v_vardiya_bit := v_vardiya_bas + interval '12 hours';

    SELECT *
    INTO STRICT v_emir
    FROM public.is_emirleri
    WHERE btrim(is_emri_no) = btrim(f->>'is_emri_no')
      AND tarih = p_gun;

    IF nullif(btrim(v_emir.uretim_lot_no),'') IS NULL
       OR btrim(v_emir.uretim_lot_no)
          IS DISTINCT FROM btrim(f->>'hammadde_lot_no')
    THEN
        RAISE EXCEPTION 'Is emri ve LOT eslesmiyor';
    END IF;

    v_extruder := substring(v_emir.extruder_hatti FROM '[12]');
    v_yikama := substring(v_emir.yikama_hatti FROM '[12]');

    IF v_extruder IS NULL OR v_yikama IS NULL THEN
        RAISE EXCEPTION 'Is emri hat bilgileri eksik';
    END IF;

    -- FR.001 URETIM KAYIT

    IF p_form = 'uretim_kayit' THEN

        IF f->>'uretilen_urun'
           IS DISTINCT FROM v_emir.urun_kodu
        THEN
            RAISE EXCEPTION 'Urun kodu is emriyle eslesmiyor';
        END IF;

        IF f->>'hat_kombinasyonu' IS DISTINCT FROM
           (v_extruder || '.EXTRUDER / ' ||
            v_yikama || '.YIKAMA')
        THEN
            RAISE EXCEPTION 'Uretim hatti is emriyle eslesmiyor';
        END IF;

        IF coalesce(f->>'dolum_tipi','') NOT IN (
            'Big Bag','Homojenizasyon Silosu','Big Bag + Homojenizasyon Silosu'
        ) THEN
            RAISE EXCEPTION 'Dolum tipi gecersiz';
        END IF;

        IF jsonb_typeof(f->'bigbag_listesi')
           IS DISTINCT FROM 'array'
        THEN
            RAISE EXCEPTION 'BigBag listesi gecersiz';
        END IF;

        FOR r IN
            SELECT value
            FROM jsonb_array_elements(f->'bigbag_listesi')
        LOOP

            IF nullif(btrim(r->>'kg'),'') IS NULL THEN
                CONTINUE;
            END IF;

            v_kg := csr_hammadde.form_sayi(r->>'kg');

            IF v_kg IS NULL OR v_kg <= 0
               OR v_kg::text IN ('NaN','Infinity','-Infinity')
            THEN
                RAISE EXCEPTION 'BigBag KG gecersiz';
            END IF;

            IF r->'is_emri_listesi' IS DISTINCT FROM
               jsonb_build_array(f->>'is_emri_no')
            THEN
                RAISE EXCEPTION 'BigBag is emri eslesmiyor';
            END IF;

            v_toplam := v_toplam + v_kg;

        END LOOP;

        v_net := csr_hammadde.form_sayi(f->>'uretilen_kg');

        IF v_net IS NULL OR v_net < 0
           OR v_net::text IN ('NaN','Infinity','-Infinity')
        THEN
            RAISE EXCEPTION 'Uretim KG gecersiz';
        END IF;

        IF f->>'dolum_tipi' = 'Big Bag' THEN

            IF v_toplam <= 0 THEN
                RAISE EXCEPTION 'BigBag KG bilgisi zorunlu';
            END IF;

            IF nullif(btrim(f->>'silo_kg'),'') IS NOT NULL THEN
                RAISE EXCEPTION 'BigBag formunda silo KG girilemez';
            END IF;

            IF v_net > 0 AND v_net <> v_toplam THEN
                RAISE EXCEPTION
                    'Uretim KG ve BigBag toplami eslesmiyor';
            END IF;

        ELSIF f->>'dolum_tipi' = 'Big Bag + Homojenizasyon Silosu' THEN
            v_silo := csr_hammadde.form_sayi(f->>'silo_kg');
            IF v_silo IS NULL OR v_silo <= 0 OR v_silo::text IN ('NaN','Infinity','-Infinity') THEN
                RAISE EXCEPTION 'Cift dolumda silo KG zorunlu';
            END IF;
            IF v_toplam <= 0 THEN
                RAISE EXCEPTION 'Cift dolumda BigBag KG zorunlu';
            END IF;
            IF v_net <> v_toplam + v_silo THEN
                RAISE EXCEPTION 'Cift dolum toplam KG eslesmiyor';
            END IF;
        ELSE

            IF jsonb_array_length(f->'bigbag_listesi') <> 0 THEN
                RAISE EXCEPTION
                    'Silo formunda BigBag listesi bos olmali';
            END IF;

            IF v_net <= 0 THEN
                RAISE EXCEPTION 'Silo uretim KG zorunlu';
            END IF;
            IF nullif(btrim(f->>'silo_kg'),'') IS NOT NULL AND csr_hammadde.form_sayi(f->>'silo_kg') IS DISTINCT FROM v_net THEN
                RAISE EXCEPTION 'Silo KG toplamla eslesmiyor';
            END IF;

        END IF;

    END IF;

    -- FR.003 MAKINE KULLANIM

    IF p_form = 'uretim_makina' THEN

        IF f->>'secili_extruder'
           IS DISTINCT FROM (v_extruder || '.EXTRUDER')
           OR f->>'secili_yikama'
           IS DISTINCT FROM (v_yikama || '.YIKAMA')
        THEN
            RAISE EXCEPTION 'Makine hatti is emriyle eslesmiyor';
        END IF;

        FOREACH v_liste IN ARRAY ARRAY[
            'yikama_satirlari',
            'granul_satirlari'
        ]
        LOOP

            v_dolu := 0;
            v_onceki_bitis := NULL;

            IF jsonb_typeof(f->v_liste)
               IS DISTINCT FROM 'array'
            THEN
                RAISE EXCEPTION 'Makine satirlari gecersiz';
            END IF;

            FOR r IN
                SELECT value
                FROM jsonb_array_elements(f->v_liste)
            LOOP

                IF NOT EXISTS (
                    SELECT 1
                    FROM jsonb_each_text(r) x
                    WHERE x.key <> 'id'
                      AND nullif(btrim(x.value),'') IS NOT NULL
                ) THEN
                    CONTINUE;
                END IF;

                IF coalesce(r->>'baslangic_saati','')
                    !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                   OR coalesce(r->>'durus_saati','')
                    !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
                THEN
                    RAISE EXCEPTION
                        'Baslangic ve durus saati zorunlu';
                END IF;

                v_baslangic :=
                    p_gun + (r->>'baslangic_saati')::time;

                v_bitis :=
                    p_gun + (r->>'durus_saati')::time;

                IF p_vardiya = 2 THEN
                    IF v_baslangic < v_vardiya_bas THEN
                        v_baslangic :=
                            v_baslangic + interval '1 day';
                    END IF;

                    IF v_bitis < v_vardiya_bas THEN
                        v_bitis := v_bitis + interval '1 day';
                    END IF;
                END IF;

                IF v_baslangic < v_vardiya_bas
                   OR v_bitis > v_vardiya_bit
                   OR v_bitis <= v_baslangic
                   OR v_bitis > v_simdi
                   OR (
                       v_onceki_bitis IS NOT NULL
                       AND v_baslangic < v_onceki_bitis
                   )
                THEN
                    RAISE EXCEPTION
                        'Makine calisma saatleri gecersiz veya gelecekte';
                END IF;

                v_onceki_bitis := v_bitis;
                v_dolu := v_dolu + 1;

            END LOOP;

            IF v_dolu = 0 THEN
                RAISE EXCEPTION
                    'Makine calisma bilgileri bos olamaz: %',
                    v_liste;
            END IF;

        END LOOP;

    END IF;

    -- FR.002 HAT KONTROL

    IF p_form = 'uretim_hat_kontrol' THEN

        IF f->'aktif_hatlar' IS DISTINCT FROM
           jsonb_build_object(
               'extruder1',v_extruder = '1',
               'extruder2',v_extruder = '2',
               'yikama1',v_yikama = '1',
               'yikama2',v_yikama = '2'
           )
        THEN
            RAISE EXCEPTION 'Aktif hatlar is emriyle eslesmiyor';
        END IF;

        IF jsonb_typeof(f->'satirlar')
           IS DISTINCT FROM 'array'
        THEN
            RAISE EXCEPTION 'Hat kontrol satirlari gecersiz';
        END IF;

        v_dolu := 0;

        FOR r IN
            SELECT value
            FROM jsonb_array_elements(f->'satirlar')
        LOOP

            IF NOT EXISTS (
                SELECT 1
                FROM jsonb_each_text(r) x
                WHERE x.key NOT IN ('saat','id')
                  AND nullif(btrim(x.value),'') IS NOT NULL
            ) THEN
                CONTINUE;
            END IF;

            v_saat := r->>'saat';

            IF v_saat = '24:00' AND p_vardiya = 2 THEN

                v_olcum := (p_gun + 1)::timestamp;

            ELSE

                IF coalesce(v_saat,'')
                   !~ '^([01][0-9]|2[0-3]):00$'
                THEN
                    RAISE EXCEPTION 'Kontrol saati gecersiz';
                END IF;

                v_olcum := p_gun + v_saat::time;

                IF p_vardiya = 2
                   AND v_olcum < v_vardiya_bas
                THEN
                    v_olcum := v_olcum + interval '1 day';
                END IF;

            END IF;

            IF v_olcum < v_vardiya_bas
               OR v_olcum >= v_vardiya_bit
               OR v_olcum > v_simdi
            THEN
                RAISE EXCEPTION
                    'Gelecek veya vardiya disi saate olcum girilemez';
            END IF;

            v_dolu := v_dolu + 1;

        END LOOP;

        IF v_dolu = 0 THEN
            RAISE EXCEPTION
                'Hat kontrol formu tamamen bos olamaz';
        END IF;

    END IF;

END;
$function$;
CREATE OR REPLACE FUNCTION csr_hammadde.uretim_onay_dolum_kontrol()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    f jsonb;
    b jsonb;
    v_tip text;
    v_kg numeric;
    v_adet integer := 0;
BEGIN

    IF NEW.form_kodu <> 'uretim_kayit' THEN
        RETURN NEW;
    END IF;

    f := NEW.veri->'f';
    v_tip := f->>'dolum_tipi';

    IF v_tip IS NULL OR v_tip NOT IN (
        'Big Bag',
        'Homojenizasyon Silosu',
        'Big Bag + Homojenizasyon Silosu'
    ) THEN
        RAISE EXCEPTION 'Gecerli dolum tipi secilmelidir';
    END IF;

    IF jsonb_typeof(f->'bigbag_listesi')
        IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'BigBag listesi gecersiz';
    END IF;

    FOR b IN
        SELECT value
        FROM jsonb_array_elements(f->'bigbag_listesi')
    LOOP

        IF jsonb_typeof(b) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'BigBag satiri gecersiz';
        END IF;

        IF nullif(btrim(b->>'kg'),'') IS NULL THEN
            CONTINUE;
        END IF;

        v_kg := csr_hammadde.form_sayi(b->>'kg');

        IF v_kg IS NULL OR v_kg <= 0
           OR v_kg::text IN ('NaN','Infinity','-Infinity')
        THEN
            RAISE EXCEPTION 'BigBag KG sifirdan buyuk olmalidir';
        END IF;

        v_adet := v_adet + 1;

    END LOOP;

    IF v_tip IN ('Big Bag','Big Bag + Homojenizasyon Silosu') AND v_adet = 0 THEN
        RAISE EXCEPTION
            'Big Bag secildi. En az bir BigBag KG girilmelidir';
    END IF;

    IF v_tip = 'Homojenizasyon Silosu'
       AND jsonb_array_length(f->'bigbag_listesi') > 0 THEN
        RAISE EXCEPTION
            'Silo uretiminde BigBag listesi bos olmalidir';
    END IF;

    IF v_tip = 'Big Bag + Homojenizasyon Silosu' THEN
        v_kg := csr_hammadde.form_sayi(f->>'silo_kg');
        IF v_kg IS NULL OR v_kg <= 0 OR v_kg::text IN ('NaN','Infinity','-Infinity') THEN
            RAISE EXCEPTION 'Cift dolumda silo KG zorunlu';
        END IF;
    END IF;
    RETURN NEW;

END;
$function$;
CREATE OR REPLACE FUNCTION csr_hammadde.form_uretim_aktar_test(p_onay_id bigint, p_aciklama text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

DECLARE

    v_uid uuid := auth.uid();

    v_kayit
        csr_hammadde.form_onay_kayitlari%ROWTYPE;

    v_f jsonb;

    v_bag jsonb;

    v_bigbagler jsonb := '[]'::jsonb;

    v_bigbag_ids jsonb := '[]'::jsonb;

    v_bigbag_id bigint;

    v_kg numeric;

    v_toplam_bigbag numeric := 0;

    v_net_kg numeric;
    v_silo_kg numeric;

    v_ara_mamul_kg numeric;

    v_saat numeric;

    v_kapasite numeric;

    v_urun text;

    v_hat text;

    v_vardiya text;

    v_is_emri text;

    v_bag_is_emri text;

    v_operator text;

    v_amir text;

    v_aciklama text;

    v_form_id bigint;

    v_son_bigbag_no bigint;

    v_bigbag_sayisi integer := 0;

    v_zaman timestamptz;

    v_sonuc jsonb;

BEGIN

    -- Oturum kontrolu

    IF v_uid IS NULL
       OR NOT coalesce(
           public.csr_operasyon_erisebilir(),
           false
       )
    THEN

        RAISE EXCEPTION 'Yetkisiz islem'
        USING ERRCODE = '42501';

    END IF;

    v_aciklama :=
        nullif(btrim(p_aciklama),'');

    IF char_length(v_aciklama) > 2000 THEN

        RAISE EXCEPTION
        'Aciklama en fazla 2000 karakter olabilir'
        USING ERRCODE = '22023';

    END IF;

    -- Onay kaydini kilitle

    SELECT k.*
    INTO v_kayit
    FROM csr_hammadde.form_onay_kayitlari k
    WHERE k.id = p_onay_id
    FOR UPDATE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
        'Onay kaydi bulunamadi'
        USING ERRCODE = '42501';

    END IF;

    IF v_kayit.form_kodu <>
        'uretim_kayit'
    THEN

        RAISE EXCEPTION
        'Bu fonksiyon sadece uretim formu icindir'
        USING ERRCODE = '22023';

    END IF;

    -- Mukerrer aktarim kontrolu

    IF v_kayit.aktarim_zamani IS NOT NULL THEN

        IF v_kayit.aktarim_yapan_uid
            IS DISTINCT FROM v_uid

           OR NOT EXISTS (
               SELECT 1
               FROM csr_yetki.atamalar a
               JOIN csr_yetki.roller r
                   ON r.kod = a.rol
               WHERE a.kullanici_uid = v_uid
                 AND a.rol IN (
                     'vardiya_amiri',
                     'sistem_sahibi'
                 )
                 AND 'operasyon_duzelt' =
                     ANY(r.izinler)
           )

        THEN

            RAISE EXCEPTION 'Yetkisiz islem'
            USING ERRCODE = '42501';

        END IF;

        RETURN v_kayit.aktarim_sonucu ||
            jsonb_build_object(
                'tekrar',true
            );

    END IF;

    -- Amir yetkisi

    IF NOT coalesce(
        csr_hammadde.form_onaylayabilir(
            p_onay_id
        ),
        false
    ) THEN

        RAISE EXCEPTION
        'Bu form icin onay yetkiniz yok'
        USING ERRCODE = '42501';

    END IF;

    -- Amir aktif calismali veya muaf olmali

    IF NOT coalesce(
        csr_hammadde.planli_operasyon_yazabilir(),
        false
    ) THEN

        RAISE EXCEPTION
        'Aktif calisma veya fazla mesai gerekli'
        USING ERRCODE = '42501';

    END IF;

    -- Gercek personel isimleri

    SELECT a.gorunen_isim
    INTO v_operator
    FROM csr_yetki.atamalar a
    WHERE a.kullanici_uid =
        v_kayit.kullanici_uid;

    SELECT a.gorunen_isim
    INTO v_amir
    FROM csr_yetki.atamalar a
    WHERE a.kullanici_uid = v_uid;

    IF nullif(btrim(v_operator),'') IS NULL
       OR nullif(btrim(v_amir),'') IS NULL
    THEN

        RAISE EXCEPTION
        'Personel bilgisi bulunamadi';

    END IF;

    -- Orijinal onay kopyasini kullan

    v_f := v_kayit.veri->'f';

    IF jsonb_typeof(v_f)
       IS DISTINCT FROM 'object'
    THEN

        RAISE EXCEPTION
        'Uretim formu gecersiz'
        USING ERRCODE = '22023';

    END IF;

    -- Orijinal tarih ve vardiya

    IF v_kayit.uretim_gunu >
       (
           clock_timestamp()
           AT TIME ZONE 'Europe/Istanbul'
       )::date
    THEN

        RAISE EXCEPTION
        'Gelecek tarihli uretim aktarilamaz';

    END IF;

    v_vardiya := CASE v_kayit.vardiya

        WHEN 1 THEN 'SABAH'

        WHEN 2 THEN 'GECE'

    END;

    IF v_vardiya IS NULL THEN

        RAISE EXCEPTION
        'Gecersiz vardiya';

    END IF;

    -- Uretim alanlari

    v_urun := nullif(
        btrim(v_f->>'uretilen_urun'),
        ''
    );

    v_hat := nullif(
        btrim(v_f->>'hat_kombinasyonu'),
        ''
    );

    v_is_emri := nullif(
        btrim(v_f->>'is_emri_no'),
        ''
    );

    -- Mevcut React urun kodlari

    IF v_urun IS NULL
       OR v_urun NOT IN (
           'r-LDPE 1000',
           'r-LDPE 2000',
           'r-LDPE 3000',
           'r-LDPE 4000',
           'r-LDPE 5000',
           'r-LDPE 6000',
           'r-LDPE 6001',
           'r-LDPE 6003',
           'r-LDPE 6005'
       )
    THEN

        RAISE EXCEPTION
        'Gecersiz urun kodu'
        USING ERRCODE = '22023';

    END IF;

    IF v_hat IS NULL
       OR v_hat NOT IN (
           '1.EXTRUDER / 1.YIKAMA',
           '2.EXTRUDER / 2.YIKAMA',
           '1.EXTRUDER / 2.YIKAMA',
           '2.EXTRUDER / 1.YIKAMA'
       )
    THEN

        RAISE EXCEPTION
        'Gecersiz uretim hatti'
        USING ERRCODE = '22023';

    END IF;

    -- BigBag satirlarini dogrula

    IF jsonb_typeof(v_f->'bigbag_listesi')
       IS DISTINCT FROM 'array'
    THEN

        RAISE EXCEPTION
        'BigBag listesi gecersiz'
        USING ERRCODE = '22023';

    END IF;

    FOR v_bag IN

        SELECT value
        FROM jsonb_array_elements(
            v_f->'bigbag_listesi'
        )

    LOOP

        IF jsonb_typeof(v_bag)
           IS DISTINCT FROM 'object'
        THEN

            RAISE EXCEPTION
            'BigBag satiri gecersiz';

        END IF;

        v_kg := csr_hammadde.form_sayi(
            v_bag->>'kg'
        );

        -- Bos satirlar aktarilmaz

        IF v_kg = 0 THEN
            CONTINUE;
        END IF;

        -- Silo is emirleri

        IF jsonb_typeof(
            v_bag->'is_emri_listesi'
        ) = 'array'
        THEN

            SELECT coalesce(
                string_agg(
                    x,', ' ORDER BY sira
                ),
                ''
            )

            INTO v_bag_is_emri

            FROM jsonb_array_elements_text(
                v_bag->'is_emri_listesi'
            )
            WITH ORDINALITY AS t(x,sira)

            WHERE nullif(btrim(x),'')
                IS NOT NULL;

        ELSE

            v_bag_is_emri :=
                coalesce(v_is_emri,'');

        END IF;

        v_toplam_bigbag :=
            v_toplam_bigbag + v_kg;

        v_bigbagler :=
            v_bigbagler ||
            jsonb_build_array(
                jsonb_build_object(
                    'kg',v_kg,
                    'is_emri',v_bag_is_emri
                )
            );

    END LOOP;

    -- React uretim hesaplamalari

    v_net_kg := csr_hammadde.form_sayi(
        v_f->>'uretilen_kg'
    );

    IF v_net_kg = 0 THEN

        v_net_kg := v_toplam_bigbag;

    END IF;

    IF v_f->>'dolum_tipi' = 'Big Bag + Homojenizasyon Silosu' THEN
        v_silo_kg := csr_hammadde.form_sayi(v_f->>'silo_kg');
        IF v_silo_kg IS NULL OR v_silo_kg <= 0 OR v_silo_kg::text IN ('NaN','Infinity','-Infinity')
           OR v_toplam_bigbag <= 0 OR v_net_kg IS DISTINCT FROM v_toplam_bigbag + v_silo_kg THEN
            RAISE EXCEPTION 'Cift dolum toplam KG eslesmiyor';
        END IF;
        v_net_kg := v_toplam_bigbag + v_silo_kg;
    ELSIF v_f->>'dolum_tipi' = 'Homojenizasyon Silosu' THEN
        v_silo_kg := v_net_kg;
    END IF;

    v_ara_mamul_kg :=

        csr_hammadde.form_sayi(
            v_f->'ara_mamul'->>'gaz'
        )

        + csr_hammadde.form_sayi(
            v_f->'ara_mamul'->>'renk'
        )

        + csr_hammadde.form_sayi(
            v_f->'ara_mamul'->>'koku'
        )

        + csr_hammadde.form_sayi(
            v_f->'ara_mamul'->>'yanik'
        )

        + csr_hammadde.form_sayi(
            v_f->'ara_mamul'->>'kirlilik'
        );

    v_saat := csr_hammadde.form_sayi(
        v_f->>'kesintisiz_sure_saat'
    );

    v_kapasite :=
        csr_hammadde.form_sayi(
            v_f->>'saatlik_kapasite'
        );

    IF v_kapasite = 0
       AND v_saat > 0
    THEN

        v_kapasite := round(
            (
                v_net_kg +
                v_ara_mamul_kg
            ) / v_saat,
            1
        );

    END IF;

    -- Mevcut uretim fonksiyonuyla ayni kilit

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'csr.uretim_ve_bigbag_kaydet',
            0
        )
    );

    -- Islem kimligi daha once kullanilmis mi?

    IF EXISTS (

        SELECT 1
        FROM public.uretim_kayit_formlari u

        WHERE u.kayit_istek_kullanici =
            v_kayit.kullanici_uid

          AND u.kayit_istek_id =
              v_kayit.aktarim_istek_id

    ) THEN

        RAISE EXCEPTION
        'Aktarim kimligi kullanilmis; mutabakat gerekli';

    END IF;

    v_zaman := clock_timestamp();

    -- URETIM ANA KAYDI

    INSERT INTO public.uretim_kayit_formlari (

        dokuman_no,
        is_emri_no,
        vardiya,
        tarih,
        hammadde,
        hammadde_cinsi,
        hammadde_lot_no,
        hat_tipi,
        besleme_tipi,
        besleme_ayristirma_kg,
        besleme_stok_balya_kg,
        uretilen_urun,
        uretilen_kg,
        ara_mamul,
        mesh_filtre_takoz_kg,
        lazer_filtre_takoz_kg,
        havuz_alti_kg,
        lazer_filtre_elek,
        mesh_filtre_elek_tip,
        mesh_filtre_elek_adet,
        kesintisiz_sure_saat,
        saatlik_kapasite_kg_h,
        dolum_tipi,
        silo_kg,
        bigbag_kg_listesi,
        formu_dolduran,
        kontrol_eden,
        olusturan_kullanici,
        operator_aciklamasi,
        kayit_istek_id,
        kayit_istek_kullanici

    )

    VALUES (

        'ÜRT.FR.001',
        v_is_emri,
        v_vardiya,
        v_kayit.uretim_gunu::text,
        v_f->>'hammadde',
        v_f->>'hammadde_cinsi',
        v_f->>'hammadde_lot_no',
        v_hat,
        v_f->>'besleme_tipi',
        csr_hammadde.form_sayi(
            v_f->>'besleme_ayristirma_kg'
        ),
        csr_hammadde.form_sayi(
            v_f->>'besleme_stok_balya_kg'
        ),
        v_urun,
        v_net_kg,
        coalesce(
            v_f->'ara_mamul',
            '{}'::jsonb
        ),

        csr_hammadde.form_sayi(
            v_f->>'mesh_filtre_takoz_kg'
        )::text,

        csr_hammadde.form_sayi(
            v_f->>'lazer_filtre_takoz_kg'
        )::text,

        csr_hammadde.form_sayi(
            v_f->>'havuz_alti_kg'
        )::text,

        v_f->>'lazer_filtre_elek',
        v_f->>'mesh_filtre_elek_tip',
        v_f->>'mesh_filtre_elek_adet',
        v_saat,
        v_kapasite::text,
        v_f->>'dolum_tipi',
        v_silo_kg,
        v_f->'bigbag_listesi',
        v_operator,
        v_amir,
        v_operator,

        nullif(
            btrim(v_f->>'operator_aciklamasi'),
            ''
        ),

        v_kayit.aktarim_istek_id,
        v_kayit.kullanici_uid

    )

    RETURNING id INTO v_form_id;

    -- BIGBAG DEPO AKTARIMI

    SELECT coalesce(max(bigbag_no),0)

    INTO v_son_bigbag_no

    FROM public.bigbag_kayitlari;

    FOR v_bag IN

        SELECT value
        FROM jsonb_array_elements(
            v_bigbagler
        )

    LOOP

        v_bigbag_sayisi :=
            v_bigbag_sayisi + 1;

        INSERT INTO public.bigbag_kayitlari (

            seri_no,
            bigbag_no,
            miktar,
            urun_kodu,
            uretim_tarihi,
            hat_secimi,
            durum,
            musteri,
            sayim_durumu,
            bigbag_bolgesi,
            is_emri,
            kaynak,
            son_islem_yapan,
            son_islem_zamani,
            islem_gecmisi

        )

        VALUES (

            public.sonraki_csr_no(),

            v_son_bigbag_no +
                v_bigbag_sayisi,

            (v_bag->>'kg')::numeric,

            v_urun,

            v_kayit.uretim_gunu,

            v_hat,

            'DEPO SEVK',

            '',

            'Sayılmadı',

            '',

            v_bag->>'is_emri',

            'DOLUM İSTASYONU',

            v_amir,

            v_zaman::text,

            jsonb_build_array(
                jsonb_build_object(

                    'id',
                    'onay-' ||
                    p_onay_id::text ||
                    '-' ||
                    v_bigbag_sayisi::text,

                    'kullanici',v_amir,

                    'zaman',v_zaman,

                    'ozet',
                    'Onaylanan üretim formundan depoya aktarıldı',

                    'detaylar',
                    jsonb_build_array(

                        'Operatör: ' ||
                        v_operator,

                        'Onaylayan: ' ||
                        v_amir,

                        'Üretim kayıt ID: ' ||
                        v_form_id::text,

                        'Silo iş emirleri: ' ||
                        coalesce(
                            v_bag->>'is_emri',
                            ''
                        ),

                        'Ürün: ' ||
                        v_urun,

                        'Miktar: ' ||
                        (v_bag->>'kg') ||
                        ' kg'

                    )

                )
            )

        )

        RETURNING id INTO v_bigbag_id;

        v_bigbag_ids :=
            v_bigbag_ids ||
            jsonb_build_array(
                v_bigbag_id
            );

    END LOOP;

    -- Aktarim sonucu

    v_sonuc := jsonb_build_object(

        'basarili',true,

        'tekrar',false,

        'onay_id',p_onay_id,

        'id',v_form_id,

        'durum','ONAYLANDI',

        'nihai_aktarim',true,

        'bigbag_sayisi',v_bigbag_sayisi,

        'bigbag_ids',v_bigbag_ids,

        'bigbag_toplam_kg',
            v_toplam_bigbag,

        'uretim_kg',v_net_kg,
        'silo_kg',v_silo_kg,

        'operator_uid',
            v_kayit.kullanici_uid,

        'onaylayan_uid',v_uid

    );

    -- Son yetki kontrolu

    IF NOT coalesce(
        csr_hammadde.form_onaylayabilir(
            p_onay_id
        ),
        false
    )

    OR NOT coalesce(
        csr_hammadde.planli_operasyon_yazabilir(),
        false
    )

    THEN

        RAISE EXCEPTION
        'Aktarim yetkisi sona ermis'
        USING ERRCODE = '42501';

    END IF;

    -- Onay ve aktarimi birlikte tamamla

    UPDATE csr_hammadde.form_onay_kayitlari

    SET

        durum = 'ONAYLANDI',

        onaylayan_uid = v_uid,

        karar_zamani = v_zaman,

        amir_aciklamasi = v_aciklama,

        nihai_kayit_id = v_form_id,

        nihai_kayit_tablosu =
            'public.uretim_kayit_formlari',

        aktarim_zamani = v_zaman,

        aktarim_yapan_uid = v_uid,

        aktarim_sonucu = v_sonuc

    WHERE id = p_onay_id

      AND durum = 'ONAY_BEKLIYOR';

    IF NOT FOUND THEN

        RAISE EXCEPTION
        'Onay kaydi degismis; aktarim geri alindi';

    END IF;

    RETURN v_sonuc;

END;

$function$;
COMMIT;
