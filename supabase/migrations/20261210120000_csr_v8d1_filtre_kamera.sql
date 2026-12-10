-- CSR V8D1: non-destructive filter and camera compatibility migration.
-- Based on the 2026-12-10 schema; never overwrite a changed live function.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $guard$
DECLARE v text;
BEGIN

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)');
    IF v IS NULL OR v NOT IN ('3a1f819a770591f5feb05a411da221c0','e56fcddb079836817fa9bbaaf4b9cbfe') THEN RAISE EXCEPTION 'V8D: live function changed: public.csr_bigbag_uretim_kaydet'; END IF;

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('csr_hammadde.bigbag_silo_kontrol()');
    IF v IS NULL OR v NOT IN ('a73723b18bc67cb535ad5b09ef354353','69d2d45587f0130b153df7e41839c406') THEN RAISE EXCEPTION 'V8D: live function changed: csr_hammadde.bigbag_silo_kontrol'; END IF;

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('public.csr_14b6b_bigbag_guard()');
    IF v IS NULL OR v NOT IN ('28db80725affa13b648f32309b91ed61','f0cc9de9191a4059dbb3eb2f65992a17') THEN RAISE EXCEPTION 'V8D: live function changed: public.csr_14b6b_bigbag_guard'; END IF;

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('public.csr_bigbag_operator_satirlari(date,smallint,bigint)');
    IF v IS NULL OR v NOT IN ('8c1fbd0f1f983f06fa7102c043833bfb','0d9011befb9635afc2c4a9684ec9dcf9') THEN RAISE EXCEPTION 'V8D: live function changed: public.csr_bigbag_operator_satirlari'; END IF;

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('public.csr_b5_bigbag_liste(text,bigint)');
    IF v IS NULL OR v NOT IN ('8f24c440171e63e0fe698bf811259e1b','ed27d792026c37293947a92a7c190f8c') THEN RAISE EXCEPTION 'V8D: live function changed: public.csr_b5_bigbag_liste'; END IF;

    SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) INTO v FROM pg_proc WHERE oid=to_regprocedure('public.csr_b5_numune_kaydet(bigint,bigint,text)');
    IF v IS NULL OR v NOT IN ('6af69bea5e5f32bca465051968234313','e5b7d29d95d0accb7b9cfcf260a58d14') THEN RAISE EXCEPTION 'V8D: live function changed: public.csr_b5_numune_kaydet'; END IF;

END;
$guard$;
ALTER TABLE public.bigbag_kayitlari ADD COLUMN IF NOT EXISTS lazer_filtre_elek text;

CREATE OR REPLACE FUNCTION public.csr_bigbag_uretim_kaydet(p_istek_id uuid, p_satir_uid uuid, p_gun date, p_vardiya smallint, p_taslak_surumu bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_uid uuid := auth.uid();
    v_personel text;
    v_taslak jsonb;
    v_form jsonb;
    v_satir jsonb;
    v_kg numeric;
    v_urun text;
    v_hat text;
    v_emir text;
         v_backflush text;
         v_lazer text;
    v_bag_id bigint;
    v_seri_no text;

    v_mevcut
        csr_hammadde.bigbag_uretim_teslimleri%ROWTYPE;

BEGIN

    -- Personel ve uretim yetkisi

    IF v_uid IS NULL
       OR NOT coalesce(
           public.csr_operasyon_erisebilir(),
           false
       )
    THEN
        RAISE EXCEPTION 'Yetkisiz islem'
        USING ERRCODE='42501';
    END IF;

    SELECT a.gorunen_isim
    INTO v_personel

    FROM csr_yetki.atamalar a
    JOIN csr_yetki.roller r
        ON r.kod=a.rol

    WHERE a.kullanici_uid=v_uid
      AND a.rol='uretim_operatoru'
      AND 'uretim_yaz'=ANY(r.izinler);

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Uretim kayit yetkiniz yok'
        USING ERRCODE='42501';
    END IF;


    -- Aktivasyon kontrolu

    IF NOT EXISTS (
        SELECT 1
        FROM csr_hammadde.bigbag_uretim_ayar
        WHERE id=1 AND aktif=true
    ) THEN
        RAISE EXCEPTION
            'Yeni BigBag sistemi henuz aktif degil';
    END IF;


    -- Parametre kontrolu

    IF p_istek_id IS NULL
       OR p_satir_uid IS NULL
       OR p_gun IS NULL
       OR p_vardiya IS NULL
       OR p_vardiya NOT IN (1,2)
       OR p_taslak_surumu IS NULL
       OR p_taslak_surumu <= 0
    THEN
        RAISE EXCEPTION 'Gecersiz BigBag bilgileri';
    END IF;


    -- Mevcut taslak sistemiyle ayni kilit

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            v_uid::text || ':uretim_kayit:' ||
            p_gun::text || ':' ||
            p_vardiya::text,
            0
        )
    );


    -- BigBag olusturma islemlerini sirala

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'csr.uretim_ve_bigbag_kaydet',
            0
        )
    );


    -- Mukerrer kayit kontrolu

    SELECT *
    INTO v_mevcut
    FROM csr_hammadde.bigbag_uretim_teslimleri

    WHERE kayit_istek_id=p_istek_id
       OR form_satir_uid=p_satir_uid;

    IF FOUND THEN

        IF v_mevcut.operator_uid
               IS DISTINCT FROM v_uid
           OR v_mevcut.uretim_gunu
               IS DISTINCT FROM p_gun
           OR v_mevcut.vardiya
               IS DISTINCT FROM p_vardiya
           OR v_mevcut.form_satir_uid
               IS DISTINCT FROM p_satir_uid
           OR v_mevcut.kayit_istek_id
               IS DISTINCT FROM p_istek_id
        THEN
            RAISE EXCEPTION
                'BigBag kayit kimligi cakismasi';
        END IF;

        

        -- CSR_IPTAL_EDILMIS_ISTEK_KORUMASI

        IF EXISTS (
            SELECT 1
            FROM csr_hammadde.bigbag_uretim_iptalleri i
            WHERE i.bigbag_id=v_mevcut.bigbag_id
        ) OR EXISTS (
            SELECT 1
            FROM public.bigbag_kayitlari b
            WHERE b.id=v_mevcut.bigbag_id
              AND b.durum='IPTAL EDILDI'
        ) THEN

            RAISE EXCEPTION
                'Bu BigBag iptal edilmis. Yeni kayit kimligi gerekli'
            USING ERRCODE='P0001';

        END IF;

        SELECT seri_no
        INTO v_seri_no
        FROM public.bigbag_kayitlari
        WHERE id=v_mevcut.bigbag_id;

        RETURN jsonb_build_object(
            'basarili',true,
            'tekrar',true,
            'bigbag_id',v_mevcut.bigbag_id,
            'seri_no',v_seri_no,
            'teslim_durumu',v_mevcut.teslim_durumu
        );

    END IF;


    -- Aktif vardiya kontrolu

    IF NOT coalesce(
        csr_hammadde.planli_operasyon_yazabilir(),
        false
    ) THEN
        RAISE EXCEPTION
            'Aktif vardiya veya fazla mesai gerekli';
    END IF;


    -- Onaya gonderilen formdan yeni kayit acilamaz

    IF EXISTS (
        SELECT 1
        FROM csr_hammadde.form_onay_kayitlari k
        WHERE k.kullanici_uid=v_uid
          AND k.form_kodu='uretim_kayit'
          AND k.uretim_gunu=p_gun
          AND k.vardiya=p_vardiya
          AND k.durum IN (
              'ONAY_BEKLIYOR',
              'ONAYLANDI',
              'DUZELTME_BEKLIYOR'
          )
    ) THEN
        RAISE EXCEPTION
            'Form onay veya duzeltme surecinde';
    END IF;


    -- Mevcut taslak ve vardiya yetkisini kullan

    v_taslak :=
        csr_hammadde.csr_15_taslak_test(
            'uretim_kayit',
            p_gun,
            p_vardiya,
            'oku',
            0,
            NULL
        );

    IF (v_taslak->>'surum')::bigint
       IS DISTINCT FROM p_taslak_surumu
    THEN
        RAISE EXCEPTION
            'Taslak surumu degismis';
    END IF;

    v_form := v_taslak->'veri'->'f';

    IF jsonb_typeof(v_form)
       IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Uretim taslagi bulunamadi';
    END IF;


    -- BigBag satirini taslaktan al

    IF jsonb_typeof(v_form->'bigbag_listesi')
       IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'BigBag listesi bulunamadi';
    END IF;

    SELECT x.value
    INTO STRICT v_satir

    FROM jsonb_array_elements(
        v_form->'bigbag_listesi'
    ) x(value)

    WHERE x.value->>'form_satir_uid'
          =p_satir_uid::text;


    v_kg := csr_hammadde.form_sayi(
        v_satir->>'kg'
    );

    v_urun := nullif(
        btrim(v_form->>'uretilen_urun'),''
    );

    v_hat := nullif(
        btrim(v_form->>'hat_kombinasyonu'),''
    );

    v_emir := nullif(
        btrim(v_form->>'is_emri_no'),''
    );


    -- Kilogram kontrolu

    IF v_kg IS NULL
       OR v_kg <= 0
       OR v_kg::text IN (
           'NaN','Infinity','-Infinity'
       )
    THEN
        RAISE EXCEPTION
            'BigBag kilogrami gecersiz';
    END IF;


    -- Urun kontrolu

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
        RAISE EXCEPTION 'Gecersiz urun kodu';
    END IF;


    -- Hat kontrolu

    IF v_hat IS NULL
       OR v_hat NOT IN (
           '1.EXTRUDER / 1.YIKAMA',
           '2.EXTRUDER / 2.YIKAMA',
           '1.EXTRUDER / 2.YIKAMA',
           '2.EXTRUDER / 1.YIKAMA'
       )
    THEN
        RAISE EXCEPTION 'Gecersiz uretim hatti';
    END IF;

    IF v_emir IS NULL THEN
        RAISE EXCEPTION 'Is emri zorunludur';
    END IF;


    
        SELECT nullif(btrim(e.mesh_filtre_elek_tipi),''), nullif(btrim(e.lazer_filtre_elek_tipi),'')
        INTO STRICT v_backflush, v_lazer
        FROM public.is_emirleri e
        WHERE e.is_emri_no = v_emir
          AND e.tarih = p_gun
          AND e.uretim_aktif = true
          AND (
              nullif(v_form->>'is_emri_id','') IS NULL
              OR e.id::text = v_form->>'is_emri_id'
          )
        
FOR SHARE;

        IF v_backflush IS NULL OR v_lazer IS NULL THEN
            RAISE EXCEPTION
                'Is emrinde mesh veya lazer elek bilgisi eksik: %',
                v_emir;
        END IF;


        -- Varsa BigBag'e ozel silo is emirleri

    IF jsonb_typeof(
        v_satir->'is_emri_listesi'
    )='array'
    THEN

        SELECT coalesce(
            string_agg(
                x,', ' ORDER BY sira
            ),
            v_emir
        )
        INTO v_emir

        FROM jsonb_array_elements_text(
            v_satir->'is_emri_listesi'
        )
        WITH ORDINALITY AS t(x,sira)

        WHERE nullif(btrim(x),'') IS NOT NULL;

    END IF;


    -- BigBag'i dogrudan stoga ekle

    INSERT INTO public.bigbag_kayitlari (

        seri_no,
        miktar,
        urun_kodu,
        uretim_tarihi,
        hat_secimi,
                 back_flush_filtre,
                 lazer_filtre_elek,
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
        v_kg,
        v_urun,
        p_gun,
        v_hat,
                 v_backflush,
                 v_lazer,
        'DEPO SEVK',
        '',
        'Sayılmadı',
        '',
        v_emir,
        'DOLUM İSTASYONU',
        v_personel,
        clock_timestamp()::text,

        jsonb_build_array(
            jsonb_build_object(
                'id',p_istek_id,
                'kullanici',v_personel,
                'zaman',clock_timestamp(),
                'ozet',
                    'Uretimden aninda stok kaydi',
                'detaylar',
                    jsonb_build_array(
                        'Miktar: ' || v_kg || ' kg',
                        'Fiziksel teslim bekliyor'
                    )
            )
        )

    )

    RETURNING id,seri_no
    INTO v_bag_id,v_seri_no;


    -- Fiziksel teslim kaydi

    INSERT INTO
    csr_hammadde.bigbag_uretim_teslimleri (

        bigbag_id,
        kayit_istek_id,
        form_satir_uid,
        uretim_gunu,
        vardiya,
        operator_uid,
        is_emri_no,
        teslim_durumu

    )

    VALUES (

        v_bag_id,
        p_istek_id,
        p_satir_uid,
        p_gun,
        p_vardiya,
        v_uid,
        v_form->>'is_emri_no',
        'TESLIM_BEKLIYOR'

    );


    -- Degistirilemez islem gecmisi

    INSERT INTO
    csr_hammadde.bigbag_uretim_gecmisi (

        bigbag_id,
        islem,
        yeni_veri,
        yapan_uid

    )

    VALUES (

        v_bag_id,
        'STOGA_EKLENDI',

        jsonb_build_object(
            'kg',v_kg,
            'urun',v_urun,
            'seri_no',v_seri_no,
            'form_satir_uid',p_satir_uid
        ),

        v_uid

    );


    RETURN jsonb_build_object(

        'basarili',true,
        'tekrar',false,
        'bigbag_id',v_bag_id,
        'seri_no',v_seri_no,
        'kg',v_kg,
        'teslim_durumu','TESLIM_BEKLIYOR'

    );

END;

$$;

CREATE OR REPLACE FUNCTION csr_hammadde.bigbag_silo_kontrol() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_emir text;
    v_adet integer;
         v_elek text;
         v_lazer text;
         v_lazerler text[] := ARRAY[]::text[];
         v_elekler text[] := ARRAY[]::text[];
    v_gun date :=
        ((clock_timestamp()
        AT TIME ZONE 'Europe/Istanbul')
        - interval '8 hours')::date;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_emri IS NOT DISTINCT FROM OLD.is_emri
        AND NEW.kaynak IS NOT DISTINCT FROM OLD.kaynak
        AND NEW.uretim_tarihi IS NOT DISTINCT FROM
            OLD.uretim_tarihi THEN
            RETURN NEW;
        END IF;
    ELSE
        NEW.uretim_tarihi :=
            coalesce(NEW.uretim_tarihi, v_gun);
    END IF;

    IF NEW.uretim_tarihi IS NULL
    OR NEW.uretim_tarihi > v_gun THEN
        RAISE EXCEPTION 'Gecersiz uretim tarihi';
    END IF;

    IF NEW.kaynak IS DISTINCT FROM 'HOMOJENİZASYON SİLOSU' THEN
        -- Old stock without linked work orders retains the existing manual path.
        -- New linked direct-fill rows also get server-side authoritative filters.
        IF TG_OP <> 'INSERT' OR NEW.kaynak IS DISTINCT FROM 'DOLUM İSTASYONU'
           OR nullif(btrim(NEW.is_emri),'') IS NULL THEN RETURN NEW; END IF;
    END IF;

    IF nullif(btrim(NEW.is_emri),'') IS NULL THEN
        RAISE EXCEPTION
            'Silo icin is emri zorunludur';
    END IF;

    FOR v_emir IN
        SELECT DISTINCT upper(btrim(x))
        FROM regexp_split_to_table(
            NEW.is_emri, '[;,\n]+'
        ) AS t(x)
        WHERE btrim(x) <> ''
    LOOP
        SELECT count(*),
        min(nullif(btrim(e.mesh_filtre_elek_tipi), '')),
        min(nullif(btrim(e.lazer_filtre_elek_tipi), ''))
        INTO v_adet, v_elek, v_lazer
        FROM public.is_emirleri e
        WHERE upper(btrim(e.is_emri_no)) = v_emir
        AND e.tarih BETWEEN
            NEW.uretim_tarihi - 4
            AND NEW.uretim_tarihi
        AND (
            nullif(btrim(e.extruder_hatti),'') IS NOT NULL
            OR nullif(btrim(e.yikama_hatti),'') IS NOT NULL
        );

        IF v_adet <> 1 THEN
            RAISE EXCEPTION
                'Gecersiz veya 5 gun disinda is emri: %',
                v_emir;
        END IF;

        IF TG_OP = 'INSERT' THEN
            IF v_elek IS NULL OR v_lazer IS NULL THEN
                RAISE EXCEPTION
                    'Is emrinde mesh veya lazer elek bilgisi eksik: %',
                    v_emir;
            END IF;

            IF NOT (v_elek = ANY(v_elekler)) THEN
                v_elekler :=
                    array_append(v_elekler, v_elek);
            END IF;
            IF NOT (v_lazer = ANY(v_lazerler)) THEN v_lazerler := array_append(v_lazerler,v_lazer); END IF;
        END IF;
    END LOOP;

    IF TG_OP = 'INSERT' THEN
        SELECT string_agg(x, ' / ' ORDER BY x)
        INTO NEW.back_flush_filtre
        FROM unnest(v_elekler) AS t(x);
        SELECT string_agg(x, ' / ' ORDER BY x) INTO NEW.lazer_filtre_elek FROM unnest(v_lazerler) AS t(x);
    END IF;


    IF NEW.is_emri !~ '[^;,[:space:]]' THEN
        RAISE EXCEPTION 'Gecerli is emri gerekli';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.csr_14b6b_bigbag_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
DECLARE
    u uuid := auth.uid();
    genel boolean;
    sinirli boolean;
    foto boolean;
BEGIN

    IF u IS NULL AND current_user IN (
        'postgres',
        'service_role',
        'supabase_admin'
    ) THEN
        RETURN NEW;
    END IF;

    IF u IS NULL
       OR NOT public.csr_operasyon_erisebilir()
    THEN
        RAISE EXCEPTION 'BigBag düzenleme yetkiniz yok.'
        USING ERRCODE = '42501';
    END IF;

    genel := u IN (
        'f64098e8-ab1a-4500-9b50-e867b80567ea'::uuid,
        '3d563e47-49f5-4738-871f-e27dcf6f3716'::uuid,
        '4386e538-4117-4e88-bed9-cf9e39f63ed7'::uuid,
        '03233228-e589-4c92-a369-ec340ae7ff4d'::uuid,
        '46b96ea8-e258-46eb-afcf-3e9a69bf3a49'::uuid,
        '1d17a3a7-f4b6-4ae1-8aed-8741c2cb2675'::uuid
    );

    sinirli := u =
        'ec343d03-cdb8-4bbd-b669-9bcc83ddbc02'::uuid;

    foto := genel OR sinirli OR u =
        '6b295e4d-585c-441f-acfb-d9f6b4484375'::uuid;

    -- Kayıt kimliği korunur.
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.seri_no IS DISTINCT FROM OLD.seri_no
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
        RAISE EXCEPTION 'BigBag kayıt kimliği değiştirilemez.'
        USING ERRCODE = '42501';
    END IF;

    -- Kilo, ürün ve stok bölgesi.
    IF NEW.miktar IS DISTINCT FROM OLD.miktar
       OR NEW.urun_kodu IS DISTINCT FROM OLD.urun_kodu
       OR NEW.bigbag_bolgesi IS DISTINCT FROM OLD.bigbag_bolgesi
    THEN
        

        IF NOT (genel OR sinirli)

           AND NOT (

               NEW.miktar
                   IS DISTINCT FROM OLD.miktar

               AND NEW.urun_kodu
                   IS NOT DISTINCT FROM OLD.urun_kodu

               AND NEW.bigbag_bolgesi
                   IS NOT DISTINCT FROM OLD.bigbag_bolgesi

               AND csr_hammadde.bigbag_kg_duzeltme_izinli(
                   OLD.id,
                   NEW.miktar
               )

           )

        THEN

    
            RAISE EXCEPTION 'Kilo, ürün veya bölge düzenleme yetkiniz yok.'
            USING ERRCODE = '42501';
        END IF;
    END IF;

    -- Genel kayıt düzenleme alanları.
    IF NEW.bigbag_no IS DISTINCT FROM OLD.bigbag_no
       OR NEW.uretim_tarihi IS DISTINCT FROM OLD.uretim_tarihi
       OR NEW.is_emri IS DISTINCT FROM OLD.is_emri
       OR NEW.hat_secimi IS DISTINCT FROM OLD.hat_secimi
       OR NEW.kaynak IS DISTINCT FROM OLD.kaynak
       OR NEW.back_flush_filtre IS DISTINCT FROM OLD.back_flush_filtre
       OR NEW.lazer_filtre_elek IS DISTINCT FROM OLD.lazer_filtre_elek
    THEN
        IF NOT genel THEN
            RAISE EXCEPTION 'Üretim bilgilerini düzenleme yetkiniz yok.'
            USING ERRCODE = '42501';
        END IF;
    END IF;

    -- Numune fotoğrafı.
    IF NEW.numune_gorsel IS DISTINCT FROM OLD.numune_gorsel
    THEN
        IF NOT foto AND NOT (CASE WHEN current_user = 'postgres' THEN coalesce(csr_hammadde.bigbag_numune_izinli(OLD.id, NEW.numune_gorsel),false) ELSE false END) THEN
            RAISE EXCEPTION 'Numune fotoğrafı düzenleme yetkiniz yok.'
            USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;

END;
$$;

CREATE OR REPLACE FUNCTION public.csr_bigbag_operator_satirlari(p_gun date, p_vardiya smallint, p_onay_id bigint DEFAULT NULL::bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_liste jsonb;
BEGIN
    IF v_uid IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(),false)
       OR NOT EXISTS (
           SELECT 1 FROM csr_yetki.atamalar a
           JOIN csr_yetki.roller r ON r.kod=a.rol
           WHERE a.kullanici_uid=v_uid AND a.rol='uretim_operatoru'
             AND 'uretim_yaz'=ANY(r.izinler)
       ) THEN
        RAISE EXCEPTION 'BigBag form satirlari erisim yetkiniz yok' USING ERRCODE='42501';
    END IF;
    IF NOT public.csr_bigbag_yeni_sistem_aktif() THEN
        RAISE EXCEPTION 'Yeni BigBag sistemi aktif degil';
    END IF;
    IF p_gun IS NULL OR p_vardiya IS NULL OR p_vardiya NOT IN (1,2) THEN
        RAISE EXCEPTION 'Gecersiz vardiya bilgisi' USING ERRCODE='22023';
    END IF;
    IF p_onay_id IS NULL THEN
        -- Reuse the existing active-shift / draft grace-period permission.
        PERFORM csr_hammadde.csr_15_taslak_test('uretim_kayit',p_gun,p_vardiya,'oku',0::bigint,NULL::jsonb);
    ELSE
        IF NOT EXISTS (
            SELECT 1 FROM csr_hammadde.form_onay_kayitlari k
            WHERE k.id=p_onay_id AND k.kullanici_uid=v_uid
              AND k.form_kodu='uretim_kayit' AND k.uretim_gunu=p_gun
              AND k.vardiya=p_vardiya AND k.durum='DUZELTME_BEKLIYOR'
        ) THEN
            RAISE EXCEPTION 'Duzeltme formu erisim yetkiniz yok' USING ERRCODE='42501';
        END IF;
        PERFORM csr_hammadde.form_duzeltme_taslak(p_onay_id,'oku',0::bigint,NULL::jsonb);
    END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'bigbag_id',b.id,'seri_no',b.seri_no,'kg',b.miktar,
        'urun_kodu',b.urun_kodu,'hat',b.hat_secimi,'is_emri',b.is_emri,
        'lazer_filtre_elek',b.lazer_filtre_elek,'back_flush_filtre',b.back_flush_filtre,
        'form_satir_uid',t.form_satir_uid,'surum',t.surum,
        'teslim_durumu',t.teslim_durumu,'durum',b.durum,
        'iptal',(b.durum='IPTAL EDILDI' OR i.bigbag_id IS NOT NULL)
    ) ORDER BY b.id),'[]'::jsonb)
    INTO v_liste
    FROM csr_hammadde.bigbag_uretim_teslimleri t
    JOIN public.bigbag_kayitlari b ON b.id=t.bigbag_id
    LEFT JOIN csr_hammadde.bigbag_uretim_iptalleri i ON i.bigbag_id=b.id
    WHERE t.operator_uid=v_uid AND t.uretim_gunu=p_gun AND t.vardiya=p_vardiya;
    RETURN jsonb_build_object('basarili',true,'bigbagler',v_liste);
END;
$$;

CREATE OR REPLACE FUNCTION public.csr_b5_bigbag_liste(p_mod text, p_onceki_id bigint DEFAULT NULL::bigint) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE v_yetki jsonb; v_liste jsonb; v_son bigint;
BEGIN
 v_yetki := public.csr_b5_yetki();
 IF NOT coalesce((v_yetki->>'aktif')::boolean,false) OR p_mod IS NULL OR p_mod NOT IN ('amir','depo') OR
    NOT coalesce((v_yetki->>(CASE WHEN p_mod='amir' THEN 'amir' ELSE 'teslim' END))::boolean,false) THEN
   RAISE EXCEPTION 'BigBag liste yetkiniz yok' USING ERRCODE='42501';
 END IF;
 IF p_onceki_id IS NOT NULL AND p_onceki_id<=0 THEN RAISE EXCEPTION 'Gecersiz imlec'; END IF;
 WITH q AS (
  SELECT b.id AS bigbag_id,b.seri_no,b.miktar AS kg,b.urun_kodu,b.hat_secimi,b.is_emri,b.lazer_filtre_elek,b.back_flush_filtre,b.uretim_tarihi,b.bigbag_bolgesi,b.durum,
   t.surum,t.vardiya,t.uretim_gunu,t.teslim_durumu,t.teslim_zamani,t.qr_yazdirma_zamani,t.uretim_onay_id IS NOT NULL AS uretim_onaylandi,
   a.gorunen_isim AS operator, b.numune_gorsel IS NOT NULL AND b.numune_gorsel<>'' AS numune_var,
   CASE WHEN p_mod='amir' THEN coalesce(csr_hammadde.bigbag_amir_duzeltebilir(b.id),false)
     AND t.teslim_durumu='TESLIM_BEKLIYOR' AND t.qr_yazdirma_zamani IS NULL ELSE false END AS amir_islem
  FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id=t.bigbag_id
  LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=t.operator_uid
  WHERE b.durum='DEPO SEVK' AND NOT EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id=b.id)
    AND (p_onceki_id IS NULL OR b.id<p_onceki_id)
  ORDER BY b.id DESC LIMIT 100
 ) SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.bigbag_id DESC),'[]'::jsonb),CASE WHEN count(*)=100 THEN min(q.bigbag_id) END INTO v_liste,v_son FROM q;
 RETURN jsonb_build_object('basarili',true,'bigbagler',v_liste,'sonraki_imlec',v_son);
END $$;

CREATE OR REPLACE FUNCTION public.csr_b5_numune_kaydet(p_bigbag_id bigint, p_surum bigint, p_gorsel text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE t csr_hammadde.bigbag_uretim_teslimleri%ROWTYPE; b public.bigbag_kayitlari%ROWTYPE; v_uid uuid:=auth.uid(); v_surum bigint; v_bytes bytea;
BEGIN
 IF v_uid IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT coalesce(csr_hammadde.planli_operasyon_yazabilir(),false) OR NOT public.csr_bigbag_yeni_sistem_aktif() OR NOT EXISTS(
   SELECT 1 FROM csr_yetki.atamalar a JOIN csr_yetki.roller r ON r.kod=a.rol WHERE a.kullanici_uid=v_uid AND a.rol='uretim_operatoru' AND 'uretim_yaz'=ANY(r.izinler)) THEN RAISE EXCEPTION 'Numune kayit yetkiniz yok' USING ERRCODE='42501'; END IF;
 -- Old V8C clients may still send inline JPEG; V8D sends only a verified private object reference.
 IF p_gorsel IS NULL THEN RAISE EXCEPTION 'Numune fotografi gerekli'; END IF;
 IF left(p_gorsel,9)='csr-file:' THEN
   IF length(p_gorsel)>100 THEN RAISE EXCEPTION 'Gecersiz dosya adresi'; END IF;
   -- The storage reference trigger validates owner, bucket, metadata and existence before the row is changed.
 ELSE
   IF length(p_gorsel)>3400000 OR p_gorsel !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'Gecersiz veya buyuk numune fotografi'; END IF;
   v_bytes:=decode(split_part(p_gorsel,',',2),'base64');
   IF octet_length(v_bytes)>2500000 OR (CASE WHEN p_gorsel LIKE 'data:image/jpeg;%' THEN substring(v_bytes FROM 1 FOR 3)<>decode('ffd8ff','hex') ELSE substring(v_bytes FROM 1 FOR 4)<>decode('52494646','hex') OR substring(v_bytes FROM 9 FOR 4)<>decode('57454250','hex') END) THEN RAISE EXCEPTION 'Gecersiz JPEG veya WebP fotografi'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('csr.uretim_ve_bigbag_kaydet',0));
 SELECT * INTO STRICT t FROM csr_hammadde.bigbag_uretim_teslimleri WHERE bigbag_id=p_bigbag_id FOR UPDATE;
 SELECT * INTO STRICT b FROM public.bigbag_kayitlari WHERE id=p_bigbag_id FOR UPDATE;
 IF t.operator_uid IS DISTINCT FROM v_uid THEN RAISE EXCEPTION 'Yalniz kendi BigBag numunenizi ekleyebilirsiniz' USING ERRCODE='42501'; END IF;
 IF t.surum IS DISTINCT FROM p_surum THEN RAISE EXCEPTION 'BigBag bilgileri degismis. Listeyi yenileyin'; END IF;
 IF b.durum IS DISTINCT FROM 'DEPO SEVK' OR t.teslim_durumu IS DISTINCT FROM 'TESLIM_BEKLIYOR' OR t.qr_yazdirma_zamani IS NOT NULL OR t.uretim_onay_id IS NOT NULL OR t.uretim_kaydi_id IS NOT NULL OR EXISTS(SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri WHERE bigbag_id=p_bigbag_id) OR EXISTS(
   SELECT 1 FROM csr_hammadde.form_onay_kayitlari k WHERE k.kullanici_uid=v_uid AND k.form_kodu='uretim_kayit' AND k.uretim_gunu=t.uretim_gunu AND k.vardiya=t.vardiya AND k.durum IN ('ONAY_BEKLIYOR','ONAYLANDI')) THEN RAISE EXCEPTION 'Numune ekleme kapali; teslim veya onay durumunu kontrol edin'; END IF;
 IF b.numune_gorsel IS NOT DISTINCT FROM p_gorsel THEN RETURN jsonb_build_object('basarili',true,'surum',t.surum,'tekrar',true); END IF;
 INSERT INTO csr_hammadde.bigbag_numune_izni VALUES(txid_current(),p_bigbag_id,v_uid,md5(p_gorsel));
 UPDATE public.bigbag_kayitlari SET numune_gorsel=p_gorsel WHERE id=p_bigbag_id;
 DELETE FROM csr_hammadde.bigbag_numune_izni WHERE islem_id=txid_current() AND bigbag_id=p_bigbag_id;
 UPDATE csr_hammadde.bigbag_uretim_teslimleri SET surum=surum+1,guncelleme_zamani=clock_timestamp() WHERE bigbag_id=p_bigbag_id RETURNING surum INTO v_surum;
 INSERT INTO csr_hammadde.bigbag_uretim_gecmisi(bigbag_id,islem,onceki_veri,yeni_veri,yapan_uid)
 VALUES(p_bigbag_id,'NUMUNE_EKLENDI',jsonb_build_object('numune_var',nullif(b.numune_gorsel,'') IS NOT NULL,'surum',t.surum),jsonb_build_object('numune_var',true,'surum',v_surum),v_uid);
 RETURN jsonb_build_object('basarili',true,'surum',v_surum,'tekrar',false);
END $_$;

-- V8D private sample-photo storage. Existing inline photos are intentionally retained.
DO $pre$
BEGIN
 IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN RAISE EXCEPTION 'Supabase Storage is missing; V8D stopped'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'Storage RLS is not enabled'; END IF;
 IF EXISTS(SELECT 1 FROM storage.buckets WHERE id='csr-bigbag-numune-v8d' AND (public IS DISTINCT FROM false OR file_size_limit IS DISTINCT FROM 2500000::bigint OR allowed_mime_types IS DISTINCT FROM ARRAY['image/webp','image/jpeg']::text[])) THEN RAISE EXCEPTION 'Existing V8D bucket settings differ; no change'; END IF;
END;
$pre$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('csr-bigbag-numune-v8d','csr-bigbag-numune-v8d',false,2500000,ARRAY['image/webp','image/jpeg']::text[])
ON CONFLICT(id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.csr_v8d_numune_yukleme_izinli(p_yol text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL OR p_yol IS NULL THEN RETURN false; END IF;
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR coalesce(public.csr_ayristirma_sefi_mi(),false) THEN RETURN false; END IF;
 IF p_yol !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|webp)$' OR split_part(p_yol,'/',1)<>u::text THEN RETURN false; END IF;
 -- Staging permission mirrors existing BigBag insert/photo-update identities plus the existing live production operator permission.
 -- Actual record changes still use the original BigBag RLS and trigger/RPC checks.
 RETURN u=ANY(ARRAY['03233228-e589-4c92-a369-ec340ae7ff4d'::uuid,'141838d1-505d-4a42-ba13-2636696e25e1'::uuid,'1d17a3a7-f4b6-4ae1-8aed-8741c2cb2675'::uuid,'3d563e47-49f5-4738-871f-e27dcf6f3716'::uuid,'4386e538-4117-4e88-bed9-cf9e39f63ed7'::uuid,'43ab5cb0-fb33-46ca-b707-549d7d338c31'::uuid,'46b96ea8-e258-46eb-afcf-3e9a69bf3a49'::uuid,'4f46059c-ad0d-4436-a427-ca6909820d64'::uuid,'56def887-4840-400a-9815-cefc09e6687d'::uuid,'6b295e4d-585c-441f-acfb-d9f6b4484375'::uuid,'ec343d03-cdb8-4bbd-b669-9bcc83ddbc02'::uuid,'f64098e8-ab1a-4500-9b50-e867b80567ea'::uuid]) OR EXISTS(SELECT 1 FROM csr_yetki.atamalar a JOIN csr_yetki.roller r ON r.kod=a.rol WHERE a.kullanici_uid=u AND a.rol='uretim_operatoru' AND 'uretim_yaz'=ANY(r.izinler));
END;
$fn$;
REVOKE ALL ON FUNCTION public.csr_v8d_numune_yukleme_izinli(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.csr_v8d_numune_yukleme_izinli(text) TO authenticated,anon;

CREATE OR REPLACE FUNCTION public.csr_v8d_numune_okuma_izinli(p_yol text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO '' AS $fn$
BEGIN
 IF auth.uid() IS NULL OR p_yol IS NULL THEN RETURN false; END IF;
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) THEN RETURN false; END IF;
 -- Owner can verify its own staged upload; attached files follow the existing BigBag SELECT RLS.
 IF public.csr_v8d_numune_yukleme_izinli(p_yol) THEN RETURN true; END IF;
 RETURN EXISTS(SELECT 1 FROM public.bigbag_kayitlari b WHERE b.numune_gorsel LIKE 'csr-file:%' AND b.numune_gorsel='csr-file:'||p_yol);
END;
$fn$;
REVOKE ALL ON FUNCTION public.csr_v8d_numune_okuma_izinli(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.csr_v8d_numune_okuma_izinli(text) TO authenticated,anon;

-- Restrictive policies also prevent pre-existing permissive cross-bucket rules from opening this bucket.
-- CASE limits the helper calls to this bucket; all other bucket rules are unchanged.
DO $pol$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='csr_v8d_numune_select_allow') THEN
  CREATE POLICY csr_v8d_numune_select_allow ON storage.objects FOR SELECT TO authenticated USING(bucket_id='csr-bigbag-numune-v8d' AND public.csr_v8d_numune_okuma_izinli(name));
  CREATE POLICY csr_v8d_numune_select_scope ON storage.objects AS RESTRICTIVE FOR SELECT TO PUBLIC USING(CASE WHEN bucket_id='csr-bigbag-numune-v8d' THEN public.csr_v8d_numune_okuma_izinli(name) ELSE true END);
  CREATE POLICY csr_v8d_numune_insert_allow ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='csr-bigbag-numune-v8d' AND public.csr_v8d_numune_yukleme_izinli(name));
  CREATE POLICY csr_v8d_numune_insert_scope ON storage.objects AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK(CASE WHEN bucket_id='csr-bigbag-numune-v8d' THEN public.csr_v8d_numune_yukleme_izinli(name) ELSE true END);
  CREATE POLICY csr_v8d_numune_update_scope ON storage.objects AS RESTRICTIVE FOR UPDATE TO PUBLIC USING(bucket_id<>'csr-bigbag-numune-v8d') WITH CHECK(bucket_id<>'csr-bigbag-numune-v8d');
  CREATE POLICY csr_v8d_numune_delete_scope ON storage.objects AS RESTRICTIVE FOR DELETE TO PUBLIC USING(bucket_id<>'csr-bigbag-numune-v8d');
 END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname IN ('csr_v8d_numune_select_allow','csr_v8d_numune_select_scope','csr_v8d_numune_insert_allow','csr_v8d_numune_insert_scope','csr_v8d_numune_update_scope','csr_v8d_numune_delete_scope'))<>6 THEN RAISE EXCEPTION 'Incomplete V8D storage policies'; END IF;
END;
$pol$;

-- One immutable file reference per BigBag; old data URLs do not enter this index.
CREATE UNIQUE INDEX IF NOT EXISTS csr_v8d_numune_dosya_tek ON public.bigbag_kayitlari(numune_gorsel) WHERE numune_gorsel LIKE 'csr-file:%';
CREATE OR REPLACE FUNCTION csr_hammadde.v8d_numune_dosya_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE p text; m jsonb; sz text; mime text;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.numune_gorsel IS NOT DISTINCT FROM OLD.numune_gorsel THEN RETURN NEW; END IF;
 END IF;
 IF NEW.numune_gorsel IS NULL OR left(NEW.numune_gorsel,9)<>'csr-file:' THEN RETURN NEW; END IF;
 p:=substring(NEW.numune_gorsel FROM 10);
 IF NOT coalesce(public.csr_v8d_numune_yukleme_izinli(p),false) THEN RAISE EXCEPTION 'Numune dosyasi bu oturuma ait degil' USING ERRCODE='42501'; END IF;
 SELECT o.metadata INTO m FROM storage.objects o WHERE o.bucket_id='csr-bigbag-numune-v8d' AND o.name=p FOR SHARE;
 IF NOT FOUND OR m IS NULL THEN RAISE EXCEPTION 'Numune dosyasi depoda bulunamadi'; END IF;
 sz:=m->>'size'; mime:=m->>'mimetype';
 IF sz IS NULL OR sz !~ '^[0-9]{1,9}$' THEN RAISE EXCEPTION 'Numune dosya boyutu dogrulanamadi'; END IF;
 IF sz::bigint<1 OR sz::bigint>2500000 OR mime IS DISTINCT FROM (CASE WHEN right(p,5)='.webp' THEN 'image/webp' ELSE 'image/jpeg' END) THEN RAISE EXCEPTION 'Numune dosya tipi veya boyutu gecersiz'; END IF;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION csr_hammadde.v8d_numune_dosya_guard() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE TRIGGER csr_v8d_numune_dosya_guard BEFORE INSERT OR UPDATE OF numune_gorsel ON public.bigbag_kayitlari FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8d_numune_dosya_guard();

-- Existing rows and the legacy is_emirleri.backflush_elek_no column are deliberately untouched.
-- No inventory writes or test BigBags.
NOTIFY pgrst, 'reload schema';
SELECT 'CSR_V8D_SQL_OK' AS sonuc,
 (SELECT count(*) FROM public.bigbag_kayitlari) AS mevcut_bigbag,
 (SELECT NOT public FROM storage.buckets WHERE id='csr-bigbag-numune-v8d') AS numune_deposu_ozel,
 (SELECT count(*) FROM public.bigbag_kayitlari WHERE numune_gorsel LIKE 'data:image/%') AS mevcut_eski_fotograf,
 (SELECT count(*) FROM public.is_emirleri WHERE uretim_aktif AND (nullif(btrim(lazer_filtre_elek_tipi),'') IS NULL OR nullif(btrim(mesh_filtre_elek_tipi),'') IS NULL)) AS filtre_bilgisi_eksik_aktif_emir;
COMMIT;
