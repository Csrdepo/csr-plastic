ALTER TABLE public.is_emirleri
    ADD COLUMN IF NOT EXISTS backflush_elek_no text;

CREATE OR REPLACE FUNCTION public.csr_gunluk_is_emri(p_bolum text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_rol text;
    s record;
    v_emirler jsonb;
    v_personeller jsonb := '[]'::jsonb;
    v_atamalar jsonb := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL OR NOT coalesce(public.csr_operasyon_erisebilir(), false) THEN
        RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501';
    END IF;
    SELECT rol INTO v_rol FROM csr_yetki.atamalar WHERE kullanici_uid=v_uid;
    IF p_bolum IS NULL OR p_bolum NOT IN ('uretim','ayristirma') THEN
        RAISE EXCEPTION 'Geçersiz bölüm' USING ERRCODE='22023';
    END IF;
    IF NOT coalesce(v_rol IN ('sistem_sahibi','vardiya_amiri') OR
        (p_bolum='uretim' AND v_rol='uretim_operatoru') OR
        (p_bolum='ayristirma' AND v_rol IN ('ayristirma_operatoru','ayristirma_sefi')),false) THEN
        RAISE EXCEPTION 'İş emri erişim yetkisi yok' USING ERRCODE='42501';
    END IF;
    SELECT * INTO s FROM csr_hammadde.vardiya_saatleri(clock_timestamp());
    IF v_rol='ayristirma_operatoru' THEN
        SELECT * INTO s FROM csr_hammadde.aktif_vardiya();
        IF NOT FOUND THEN RAISE EXCEPTION 'Aktif vardiya seçilmelidir' USING ERRCODE='42501'; END IF;
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]'::jsonb) INTO v_emirler
    FROM (
        SELECT e.id,e.is_emri_no,e.tarih,
            CASE WHEN p_bolum='ayristirma' THEN e.ayristirma_lot_no END AS ayristirma_lot_no,
            CASE WHEN p_bolum='uretim' THEN e.uretim_lot_no END AS uretim_lot_no,
            CASE WHEN p_bolum='ayristirma' THEN e.stok_bolgesi_ayristirma END AS stok_bolgesi_ayristirma,
            CASE WHEN p_bolum='uretim' THEN e.stok_bolgesi_uretim END AS stok_bolgesi_uretim,
            CASE WHEN p_bolum='ayristirma' THEN e.ayristirma_hatti END AS ayristirma_hatti,
            CASE WHEN p_bolum='ayristirma' THEN e.manuel_ayristirma END AS manuel_ayristirma,
            CASE WHEN p_bolum='ayristirma' THEN e.ayristirma_kapasitesi END AS ayristirma_kapasitesi,
            CASE WHEN p_bolum='uretim' THEN e.extruder_hatti END AS extruder_hatti,
            CASE WHEN p_bolum='uretim' THEN e.yikama_hatti END AS yikama_hatti,
            CASE WHEN p_bolum='uretim' THEN e.urun_kodu END AS urun_kodu,
            CASE WHEN p_bolum='uretim' THEN e.dolum_tipi END AS dolum_tipi,
            CASE WHEN p_bolum='uretim' THEN e.lazer_filtre_elek_tipi END AS lazer_filtre_elek_tipi,
            CASE WHEN p_bolum='uretim' THEN e.mesh_filtre_elek_tipi END AS mesh_filtre_elek_tipi,
CASE WHEN p_bolum='uretim' THEN e.backflush_elek_no END AS backflush_elek_no,
            CASE WHEN p_bolum='uretim' THEN e.uretim_kapasitesi END AS uretim_kapasitesi,
            CASE WHEN p_bolum='ayristirma' THEN (SELECT coalesce(jsonb_agg(DISTINCT m.oran ORDER BY m.oran) FILTER (WHERE m.oran IS NOT NULL),'[]'::jsonb)
                FROM csr_hammadde.is_emri_lotlari l
                JOIN csr_hammadde.mal_kabulleri m ON m.id=l.mal_kabul_id
                WHERE l.is_emri_id=e.id AND l.amac='AYRIŞTIRMA' AND m.durum='TAMAMLANDI'
                  AND upper(btrim(m.lot_no))=ANY(ARRAY(SELECT upper(btrim(x)) FROM regexp_split_to_table(coalesce(e.ayristirma_lot_no,''),',') x))) ELSE '[]'::jsonb END AS oranlar
        FROM public.is_emirleri e
        WHERE e.tarih=s.uretim_gunu
          AND (CASE WHEN p_bolum='ayristirma' THEN e.ayristirma_aktif ELSE e.uretim_aktif END)
          AND (CASE WHEN p_bolum='ayristirma' THEN nullif(btrim(e.ayristirma_hatti),'') IS NOT NULL
                    ELSE nullif(btrim(e.extruder_hatti),'') IS NOT NULL OR nullif(btrim(e.yikama_hatti),'') IS NOT NULL END)
    ) q;
    -- Mevcut görev atama RPC'si sadece vardiya amirlerine açık.
    IF p_bolum='ayristirma' AND v_rol IN ('vardiya_amiri','ayristirma_sefi') THEN
        SELECT coalesce(jsonb_agg(jsonb_build_object('uid',a.kullanici_uid,'ad',a.gorunen_isim) ORDER BY a.gorunen_isim),'[]'::jsonb)
        INTO v_personeller FROM csr_yetki.atamalar a WHERE a.rol='ayristirma_operatoru';
        SELECT coalesce(jsonb_agg(jsonb_build_object('is_emri_id',g.is_emri_id,'uid',g.kullanici_uid,'vardiya',g.vardiya) ORDER BY g.is_emri_id,g.vardiya,g.kullanici_uid),'[]'::jsonb)
        INTO v_atamalar FROM csr_hammadde.ayristirma_gorevleri g WHERE g.uretim_gunu=s.uretim_gunu AND g.iptal_zamani IS NULL;
    END IF;
    RETURN jsonb_build_object('gun',s.uretim_gunu,'vardiya',s.vardiya,'rol',v_rol,'emirler',v_emirler,'personeller',v_personeller,'atamalar',v_atamalar);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.csr_bigbag_uretim_kaydet(p_istek_id uuid, p_satir_uid uuid, p_gun date, p_vardiya smallint, p_taslak_surumu bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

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


    
        SELECT nullif(btrim(e.backflush_elek_no),'')
        INTO STRICT v_backflush
        FROM public.is_emirleri e
        WHERE e.is_emri_no = v_emir
          AND e.tarih = p_gun
          AND e.uretim_aktif = true
          AND (
              nullif(v_form->>'is_emri_id','') IS NULL
              OR e.id::text = v_form->>'is_emri_id'
          )
        
FOR SHARE;

        IF v_backflush IS NULL THEN
            RAISE EXCEPTION
                'Back-Flush elek numarasi eksik: %',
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

$function$
;

CREATE OR REPLACE FUNCTION csr_hammadde.bigbag_silo_kontrol()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_emir text;
    v_adet integer;
         v_elek text;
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

    IF NEW.kaynak IS DISTINCT FROM
        'HOMOJENİZASYON SİLOSU' THEN
        RETURN NEW;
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
        min(nullif(btrim(e.backflush_elek_no), ''))
        INTO v_adet, v_elek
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
            IF v_elek IS NULL THEN
                RAISE EXCEPTION
                    'Back-Flush elek numarasi eksik: %',
                    v_emir;
            END IF;

            IF NOT (v_elek = ANY(v_elekler)) THEN
                v_elekler :=
                    array_append(v_elekler, v_elek);
            END IF;
        END IF;
    END LOOP;

    IF TG_OP = 'INSERT' THEN
        SELECT string_agg(x, ' / ' ORDER BY x)
        INTO NEW.back_flush_filtre
        FROM unnest(v_elekler) AS t(x);
    END IF;


    IF NEW.is_emri !~ '[^;,[:space:]]' THEN
        RAISE EXCEPTION 'Gecerli is emri gerekli';
    END IF;

    RETURN NEW;
END;
$function$
;

NOTIFY pgrst, 'reload schema';
