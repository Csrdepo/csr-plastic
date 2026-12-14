-- V8G1: Ayrıştırma çizelgesine "Ara şeffaf (kg)" alanı (dağınık, üretime giden).
-- Kullanıcı kararı (14.12.2026): üretime giden dağınık ara şeffaf girilsin, çıkan toplama eklensin, formda en başta olsun.
-- Değişen: ayristirma_cizelgeleri.ara_seffaf_kg kolonu (varsayılan 0) + 5 fonksiyon (canlı tanımları yerel kopyayla md5 doğrulandı):
--   ayristirma_fm_onay_veri_v7 (FM V7), ayristirma_pilot_hesap_kontrol, csr_ayr_form_ilk_onay, csr_ayr_form_onayla, csr_15_fire_verimlilik.
-- Geriye uyum: taslakta ara_seffaf_kg yoksa 0 sayılır; eski taslaklar aynen onaylanır. Toplam kontrolü ara şeffafı da içerir.
-- Tekrar çalıştırılabilir. Geri alma: supabase/rollback/20261214100000_csr_v8g1_geri_al.sql
BEGIN;
ALTER TABLE public.ayristirma_cizelgeleri ADD COLUMN IF NOT EXISTS ara_seffaf_kg numeric DEFAULT 0;

CREATE OR REPLACE FUNCTION csr_hammadde.ayristirma_fm_onay_veri_v7(p_form text, p_veri jsonb, p_kg numeric, p_kg_surum bigint, p_baslangic timestamp with time zone, p_bitis timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE f jsonb; a text; n numeric; toplam numeric:=0; j jsonb; c integer; d integer;
BEGIN
 IF p_form IS NULL OR p_form NOT IN ('ayristirma_cizelge','ayristirma_makina') OR jsonb_typeof(p_veri) IS DISTINCT FROM 'object' OR p_kg IS NULL OR p_kg<0 OR p_kg>='Infinity'::numeric OR p_kg_surum IS NULL OR p_kg_surum<=0 THEN RAISE EXCEPTION 'Gecersiz onay girdisi' USING ERRCODE='22023'; END IF;
 PERFORM csr_hammadde.ayristirma_fm_sure_dk_v7(p_baslangic,p_bitis);
 f:=CASE WHEN jsonb_typeof(p_veri->'f')='object' THEN p_veri->'f' ELSE p_veri END;
 IF p_form='ayristirma_cizelge' THEN
  FOREACH a IN ARRAY ARRAY['bal_kopugu_kg','renkli_kg','jelatin_kg','pp_pet_serit_kg','hammadde_torbasi_kg','demir_kg','kasa_kg','cop_kg','pres_ara_seffaf_kg','pres_renkli_kg','pres_bal_kopugu_kg','pres_hammadde_torbasi_kg'] LOOP
   n:=(f->>a)::numeric;
   IF n IS NULL OR n<0 OR n>='Infinity'::numeric THEN RAISE EXCEPTION 'Gecersiz cizelge kg: %',a USING ERRCODE='22023'; END IF;
   toplam:=toplam+n;
  END LOOP;
  -- V8G1: ara şeffaf (dağınık, üretime giden); eski taslakta yoksa 0
  n:=coalesce((f->>'ara_seffaf_kg')::numeric,0);
  IF n<0 OR n>='Infinity'::numeric THEN RAISE EXCEPTION 'Gecersiz cizelge kg: ara_seffaf_kg' USING ERRCODE='22023'; END IF;
  toplam:=toplam+n;
  n:=(f->>'toplam_kg')::numeric;
  IF n IS NULL OR n<0 OR n>='Infinity'::numeric OR abs(n-toplam)>0.000001 THEN RAISE EXCEPTION 'Cizelge toplam kg uyusmuyor' USING ERRCODE='22023'; END IF;
 ELSE
  IF (f->>'verilen_kg')::numeric IS DISTINCT FROM p_kg OR (f->>'hat_besleme_surumu')::bigint IS DISTINCT FROM p_kg_surum THEN RAISE EXCEPTION 'Hat besleme surumu veya kg uyusmuyor' USING ERRCODE='22023'; END IF;
  c:=(f->>'calisma_dk')::integer; d:=(f->>'durma_dk')::integer;
  j:=csr_hammadde.ayristirma_fm_makina_hesap_v7(p_baslangic,p_bitis,c,d,p_kg);
  IF (f->>'kapasite')::numeric IS DISTINCT FROM (j->>'kapasite')::numeric THEN RAISE EXCEPTION 'Kapasite uyusmuyor' USING ERRCODE='22023'; END IF;
 END IF;
END $function$;

CREATE OR REPLACE FUNCTION csr_hammadde.ayristirma_pilot_hesap_kontrol()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE f jsonb; k csr_hammadde.ayristirma_hat_besleme%ROWTYPE; a text; n numeric; toplam numeric:=0; cal int; dur int;
BEGIN
 IF NEW.durum IS NOT DISTINCT FROM OLD.durum OR NEW.durum NOT IN ('ONAY_BEKLIYOR','ONAYLANDI') THEN RETURN NEW; END IF;
 f:=CASE WHEN jsonb_typeof(NEW.veri->'f')='object' THEN NEW.veri->'f' ELSE NEW.veri END;
 IF NEW.form_kodu='ayristirma_cizelge' AND NEW.durum='ONAYLANDI' THEN
   FOREACH a IN ARRAY ARRAY['bal_kopugu_kg','renkli_kg','jelatin_kg','pp_pet_serit_kg','hammadde_torbasi_kg','demir_kg','kasa_kg','cop_kg','pres_ara_seffaf_kg','pres_renkli_kg','pres_bal_kopugu_kg','pres_hammadde_torbasi_kg'] LOOP
     n:=(f->>a)::numeric;
     IF n IS NULL OR n<0 OR n>='Infinity'::numeric THEN RAISE EXCEPTION 'Gecersiz cizelge kg: %',a; END IF;
     toplam:=toplam+n;
   END LOOP;
   -- V8G1: ara şeffaf; eski taslakta yoksa 0
   n:=coalesce((f->>'ara_seffaf_kg')::numeric,0);
   IF n<0 OR n>='Infinity'::numeric THEN RAISE EXCEPTION 'Gecersiz cizelge kg: ara_seffaf_kg'; END IF;
   toplam:=toplam+n;
   IF (f->>'toplam_kg')::numeric IS NULL OR abs((f->>'toplam_kg')::numeric-toplam)>0.000001 OR (f->>'toplam_kg')::numeric>='Infinity'::numeric THEN RAISE EXCEPTION 'Cizelge toplam kg uyusmuyor'; END IF;
 ELSIF NEW.form_kodu='ayristirma_makina' THEN
   PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('AYR_HAT_BESLEME:'||NEW.is_emri_id::text||':'||NEW.uretim_gunu::text||':'||NEW.vardiya::text,0));
   SELECT * INTO k FROM csr_hammadde.ayristirma_hat_besleme WHERE is_emri_id=NEW.is_emri_id AND uretim_gunu=NEW.uretim_gunu AND vardiya=NEW.vardiya FOR UPDATE;
   IF NOT FOUND OR (f->>'verilen_kg')::numeric IS DISTINCT FROM k.verilen_kg OR (f->>'hat_besleme_surumu')::bigint IS DISTINCT FROM k.surum THEN RAISE EXCEPTION 'Hat besleme kaydi degisti veya eksik; formu duzeltip yeniden gonderin'; END IF;
   cal:=(f->>'calisma_dk')::int; dur:=(f->>'durma_dk')::int;
   IF cal IS NULL OR dur IS NULL OR cal<0 OR dur<0 OR cal::bigint+dur::bigint>720 THEN RAISE EXCEPTION 'Gecersiz makina sureleri'; END IF;
   IF (cal=0 AND (f->>'kapasite') IS NOT NULL) OR (cal>0 AND ((f->>'kapasite')::numeric IS NULL OR (f->>'kapasite')::numeric<0 OR (f->>'kapasite')::numeric>='Infinity'::numeric OR abs((f->>'kapasite')::numeric-round(k.verilen_kg*60/cal,2))>0.01)) THEN RAISE EXCEPTION 'Makina kapasitesi uyusmuyor'; END IF;
 END IF;
 RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION csr_hammadde.csr_ayr_form_ilk_onay(p_is_emri_id bigint, p_vardiya smallint, p_form text, p_surum bigint, p_kg_surum bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

DECLARE
    v_uid uuid := auth.uid();

    e public.is_emirleri%ROWTYPE;
    r csr_hammadde.ayristirma_form_taslaklari%ROWTYPE;
    k csr_hammadde.ayristirma_hat_besleme%ROWTYPE;

    c public.ayristirma_cizelgeleri%ROWTYPE;
    m public.ayristirma_makina_kullanim%ROWTYPE;

    v_veri jsonb;
    v_vardiya text;
    v_hat text;
    v_onaylayan text;
    v_yapan text;
    v_yapan_uid uuid;
    v_id bigint;
    v_alan text;
    v_deger numeric;

BEGIN

    -- 1. Yetki kontrolu

    IF NOT COALESCE(
        csr_hammadde.ayristirma_form_yetki(
            p_form,'onayla'
        ),
        false
    )
    THEN
        RAISE EXCEPTION 'Form onaylama yetkiniz yok'
        USING ERRCODE='42501';
    END IF;

    IF p_form IS NULL
       OR p_form NOT IN (
           'ayristirma_cizelge',
           'ayristirma_makina'
       )
       OR p_vardiya IS NULL
       OR p_vardiya NOT IN (1,2)
       OR p_surum IS NULL
       OR p_surum<=0
    THEN
        RAISE EXCEPTION 'Gecersiz form bilgisi';
    END IF;

    SELECT * INTO e
    FROM public.is_emirleri
    WHERE id=p_is_emri_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Is emri bulunamadi';
    END IF;

    v_vardiya := CASE p_vardiya
        WHEN 1 THEN 'SABAH'
        ELSE 'GECE'
    END;

    v_hat := CASE
        regexp_replace(
            upper(btrim(e.ayristirma_hatti)),
            '[[:space:]]+','','g'
        )
        WHEN '1.HAT' THEN '1. HAT'
        WHEN '2.HAT' THEN '2. HAT'
        ELSE NULL
    END;

    IF v_hat IS NULL THEN
        RAISE EXCEPTION 'Gecersiz ayristrma hatti';
    END IF;


    -- 2. Es zamanli onay korumasi

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'AYR_FORM:'||
            e.id::text||':'||
            e.tarih::text||':'||
            p_vardiya::text||':'||
            p_form,
            0
        )
    );

    SELECT * INTO r
    FROM csr_hammadde.ayristirma_form_taslaklari
    WHERE is_emri_id=e.id
      AND uretim_gunu=e.tarih
      AND vardiya=p_vardiya
      AND form_kodu=p_form
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Form taslagi bulunamadi';
    END IF;


    -- 3. Mukerrer onay engeli

    IF r.durum='ONAYLANDI' THEN

        IF r.onaylayan_uid=v_uid
           AND p_surum IN (r.surum,r.surum-1)
        THEN
            RETURN jsonb_build_object(
                'basarili',true,
                'tekrar',true,
                'durum',r.durum,
                'nihai_kayit_id',r.nihai_kayit_id,
                'surum',r.surum
            );
        END IF;

        RAISE EXCEPTION 'Form daha once onaylanmis';

    END IF;

    IF r.surum IS DISTINCT FROM p_surum THEN

        RETURN jsonb_build_object(
            'basarili',false,
            'cakisma',true,
            'surum',r.surum
        );

    END IF;


    -- 4. Onaylayan personel

    SELECT gorunen_isim INTO v_onaylayan
    FROM csr_yetki.atamalar
    WHERE kullanici_uid=v_uid;

    IF NULLIF(btrim(v_onaylayan),'') IS NULL THEN
        RAISE EXCEPTION 'Onaylayan personel bulunamadi';
    END IF;

    v_veri := CASE
        WHEN jsonb_typeof(r.veri->'f')='object'
        THEN r.veri->'f'
        ELSE r.veri
    END;

    IF jsonb_typeof(v_veri)
       IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Gecersiz form verisi';
    END IF;


    -- =====================================
    -- 5. AYRISTIRMA CIZELGESI
    -- =====================================

    IF p_form='ayristirma_cizelge' THEN

        IF r.durum NOT IN (
            'TASLAK','DUZELTME_BEKLIYOR'
        )
        THEN
            RAISE EXCEPTION 'Cizelge onaya uygun degil';
        END IF;

        IF NOT COALESCE(
            csr_hammadde.ayristirma_taslak_zaman_yetki(
                e.tarih,
                p_vardiya,
                r.olusturma_zamani
            ),
            false
        )
        THEN
            RAISE EXCEPTION 'Aktif vardiya veya ek sure gerekli'
            USING ERRCODE='42501';
        END IF;

        -- Kg kaydi ile onayi ayni anda kilitle

        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended(
                'AYR_HAT_BESLEME:'||
                e.id::text||':'||
                e.tarih::text||':'||
                p_vardiya::text,
                0
            )
        );

        SELECT * INTO k
        FROM csr_hammadde.ayristirma_hat_besleme
        WHERE is_emri_id=e.id
          AND uretim_gunu=e.tarih
          AND vardiya=p_vardiya
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Operatorun manuel hat besleme kg kaydi eksik';
        END IF;

        IF p_kg_surum IS DISTINCT FROM k.surum THEN

            RETURN jsonb_build_object(
                'basarili',false,
                'kg_cakisma',true,
                'hat_besleme_kg',k.verilen_kg,
                'hat_besleme_surumu',k.surum
            );

        END IF;

        -- Eski kayitlari koru

        IF EXISTS (
            SELECT 1
            FROM public.ayristirma_cizelgeleri
            WHERE tarih=e.tarih
              AND vardiya=v_vardiya
              AND (
                  is_emri_id=e.id
                  OR is_emri_no=e.is_emri_no
              )
        )
        THEN
            RAISE EXCEPTION
                'Bu is emri ve vardiya icin mevcut cizelge var';
        END IF;

        c := jsonb_populate_record(
            NULL::public.ayristirma_cizelgeleri,
            v_veri
        );

        -- Sayisal alanlarin dogrulanmasi

        FOREACH v_alan IN ARRAY ARRAY[
            'bal_kopugu_kg',
            'renkli_kg',
            'jelatin_kg',
            'pp_pet_serit_kg',
            'hammadde_torbasi_kg',
            'demir_kg',
            'kasa_kg',
            'cop_kg',
            'pres_ara_seffaf_kg',
            'pres_renkli_kg',
            'pres_bal_kopugu_kg',
            'pres_hammadde_torbasi_kg',
            'toplam_kg'
        ]
        LOOP

            v_deger :=
                (v_veri->>v_alan)::numeric;

            IF v_deger IS NULL
               OR v_deger<0
               OR v_deger>='Infinity'::numeric
            THEN
                RAISE EXCEPTION
                    'Eksik veya gecersiz kg: %',
                    v_alan;
            END IF;

        END LOOP;

        -- V8G1: ara şeffaf isteğe bağlı (eski taslakta yok), varsa geçerli olmalı
        IF COALESCE((v_veri->>'ara_seffaf_kg')::numeric,0)<0
           OR COALESCE((v_veri->>'ara_seffaf_kg')::numeric,0)>='Infinity'::numeric
        THEN
            RAISE EXCEPTION 'Eksik veya gecersiz kg: ara_seffaf_kg';
        END IF;

        IF NULLIF(btrim(c.dokuman_no),'') IS NULL
           OR NULLIF(
               btrim(e.ayristirma_lot_no),''
           ) IS NULL
        THEN
            RAISE EXCEPTION
                'Dokuman veya LOT bilgisi eksik';
        END IF;

        SELECT gorunen_isim INTO v_yapan
        FROM csr_yetki.atamalar
        WHERE kullanici_uid=r.olusturan_uid;

        IF NULLIF(btrim(v_yapan),'') IS NULL THEN
            RAISE EXCEPTION
                'Formu olusturan personel bulunamadi';
        END IF;


        -- Nihai cizelge kaydi

        INSERT INTO public.ayristirma_cizelgeleri (
            dokuman_no,
            is_emri_id,
            is_emri_no,
            tarih,
            vardiya,
            verilen_balya_no,
            hat_1,
            hat_2,
            elle_ayristirma,
            ara_seffaf_kg,
            bal_kopugu_kg,
            renkli_kg,
            jelatin_kg,
            pp_pet_serit_kg,
            hammadde_torbasi_kg,
            demir_kg,
            kasa_kg,
            cop_kg,
            pres_ara_seffaf_kg,
            pres_renkli_kg,
            pres_bal_kopugu_kg,
            pres_hammadde_torbasi_kg,
            verilen_toplam_kg,
            toplam_kg,
            fark_kg,
            yapan,
            kontrol_eden,
            aciklama,
            olusturan_kullanici
        )
        VALUES (
            c.dokuman_no,
            e.id,
            e.is_emri_no,
            e.tarih,
            v_vardiya,
            e.ayristirma_lot_no,
            v_hat='1. HAT',
            v_hat='2. HAT',
            COALESCE(c.elle_ayristirma,false),
            COALESCE(c.ara_seffaf_kg,0),
            c.bal_kopugu_kg,
            c.renkli_kg,
            c.jelatin_kg,
            c.pp_pet_serit_kg,
            c.hammadde_torbasi_kg,
            c.demir_kg,
            c.kasa_kg,
            c.cop_kg,
            c.pres_ara_seffaf_kg,
            c.pres_renkli_kg,
            c.pres_bal_kopugu_kg,
            c.pres_hammadde_torbasi_kg,
            k.verilen_kg,
            c.toplam_kg,
            k.verilen_kg-c.toplam_kg,
            v_yapan,
            v_onaylayan,
            c.aciklama,
            r.olusturan_uid::text
        )
        RETURNING id INTO v_id;

        v_veri := r.veri || jsonb_build_object(
            'onaylanan_hat_besleme_kg',
            k.verilen_kg,
            'onaylanan_hat_besleme_surumu',
            k.surum
        );


    -- =====================================
    -- 6. MAKINA KULLANIM FORMU
    -- =====================================

    ELSE

        IF r.durum<>'ONAY_BEKLIYOR' THEN
            RAISE EXCEPTION
                'Form amir onayina gonderilmemis';
        END IF;

        IF r.gonderen_uid IS NULL
           OR r.gonderen_uid=v_uid
           OR r.olusturan_uid=v_uid
        THEN
            RAISE EXCEPTION
                'Kendi formunuzu onaylayamazsiniz'
            USING ERRCODE='42501';
        END IF;

        IF NOT COALESCE(
            csr_hammadde.planli_operasyon_yazabilir(),
            false
        )
        THEN
            RAISE EXCEPTION
                'Aktif amir vardiyasi gerekli'
            USING ERRCODE='42501';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.ayristirma_makina_kullanim
            WHERE tarih=e.tarih
              AND vardiya=v_vardiya
              AND is_emri_no=e.is_emri_no
        )
        THEN
            RAISE EXCEPTION
                'Bu vardiya icin mevcut makina formu var';
        END IF;

        v_yapan_uid := r.gonderen_uid;

        SELECT gorunen_isim INTO v_yapan
        FROM csr_yetki.atamalar
        WHERE kullanici_uid=v_yapan_uid;

        IF NULLIF(btrim(v_yapan),'') IS NULL THEN
            RAISE EXCEPTION
                'Formu gonderen personel bulunamadi';
        END IF;

        m := jsonb_populate_record(
            NULL::public.ayristirma_makina_kullanim,
            v_veri
        );

        IF m.calisma_dk IS NULL
           OR m.durma_dk IS NULL
           OR m.calisma_dk<0
           OR m.durma_dk<0
           OR m.calisma_dk::bigint+
              m.durma_dk::bigint>720
           OR jsonb_typeof(m.satirlar)
              IS DISTINCT FROM 'array'
           OR m.oranlar IS NULL
        THEN
            RAISE EXCEPTION
                'Makina formu bilgileri eksik veya gecersiz';
        END IF;


        INSERT INTO public.ayristirma_makina_kullanim (
            istek_id,
            yapan_uid,
            formu_dolduran,
            tarih,
            vardiya,
            is_emri_no,
            hat,
            oranlar,
            lot_no,
            satirlar,
            calisma_dk,
            durma_dk,
            kapasite,
            konveyor_hz,
            balya_adedi,
            verilen_kg,
            kirici_sikisma,
            kontrol_eden,
            notlar
        )
        VALUES (
            pg_catalog.gen_random_uuid(),
            v_yapan_uid,
            v_yapan,
            e.tarih,
            v_vardiya,
            e.is_emri_no,
            v_hat,
            m.oranlar,
            e.ayristirma_lot_no,
            m.satirlar,
            m.calisma_dk,
            m.durma_dk,
            m.kapasite,
            m.konveyor_hz,
            m.balya_adedi,
            m.verilen_kg,
            m.kirici_sikisma,
            v_onaylayan,
            m.notlar
        )
        RETURNING id INTO v_id;


        -- Mevcut kimlik triggeri kaydi
        -- onaylayan amir adina olusturuyor.
        -- Gercek form sahibini ayni islemde geri yaz.

        UPDATE public.ayristirma_makina_kullanim
        SET
            yapan_uid=v_yapan_uid,
            formu_dolduran=v_yapan
        WHERE id=v_id;

        v_veri := r.veri;

    END IF;


    -- =====================================
    -- 7. FORMU ONAYLA VE KILITLE
    -- =====================================

    UPDATE csr_hammadde.ayristirma_form_taslaklari
    SET
        durum='ONAYLANDI',
        veri=v_veri,
        surum=surum+1,
        onaylayan_uid=v_uid,
        onay_zamani=clock_timestamp(),
        nihai_kayit_id=v_id,
        guncelleyen_uid=v_uid,
        guncelleme_zamani=clock_timestamp(),
        karar_gerekcesi=NULL
    WHERE is_emri_id=e.id
      AND uretim_gunu=e.tarih
      AND vardiya=p_vardiya
      AND form_kodu=p_form
    RETURNING * INTO r;

    RETURN jsonb_build_object(
        'basarili',true,
        'tekrar',false,
        'nihai_aktarim',true,
        'form_kodu',p_form,
        'nihai_kayit_id',v_id,
        'surum',r.surum,
        'durum',r.durum
    );

END;
$function$;

CREATE OR REPLACE FUNCTION public.csr_ayr_form_onayla(p_is_emri_id bigint, p_vardiya smallint, p_form text, p_surum bigint, p_kg_surum bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

DECLARE

    v_uid uuid := auth.uid();

    e public.is_emirleri%ROWTYPE;

    r csr_hammadde.ayristirma_form_taslaklari%ROWTYPE;

    k csr_hammadde.ayristirma_hat_besleme%ROWTYPE;

    c public.ayristirma_cizelgeleri%ROWTYPE;

    m public.ayristirma_makina_kullanim%ROWTYPE;

    v_veri jsonb;
    v_yeni_veri jsonb;
    v_onaylayan text;
    v_vardiya text;
    v_sayi integer;

BEGIN

    IF v_uid IS NULL
       OR NOT COALESCE(
           csr_hammadde.ayristirma_form_yetki(
               p_form,'onayla'
           ),false
       )
    THEN
        RAISE EXCEPTION
            'Form onaylama yetkiniz yok'
        USING ERRCODE='42501';
    END IF;

    IF p_form IS NULL
       OR p_form NOT IN (
           'ayristirma_cizelge',
           'ayristirma_makina'
       )
       OR p_vardiya IS NULL
       OR p_vardiya NOT IN (1,2)
       OR p_surum IS NULL
       OR p_surum<=0
    THEN
        RAISE EXCEPTION 'Gecersiz form bilgisi';
    END IF;

    SELECT * INTO e
    FROM public.is_emirleri
    WHERE id=p_is_emri_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Is emri bulunamadi';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'AYR_FORM:'||
            e.id::text||':'||
            e.tarih::text||':'||
            p_vardiya::text||':'||
            p_form,0
        )
    );

    SELECT * INTO r
    FROM csr_hammadde.ayristirma_form_taslaklari
    WHERE is_emri_id=e.id
      AND uretim_gunu=e.tarih
      AND vardiya=p_vardiya
      AND form_kodu=p_form
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Form taslagi bulunamadi';
    END IF;


    -- İlk onay veya başarılı onayın tekrarı

    IF r.nihai_kayit_id IS NULL
       OR r.durum='ONAYLANDI'
    THEN

        RETURN csr_hammadde.csr_ayr_form_ilk_onay(
            p_is_emri_id,
            p_vardiya,
            p_form,
            p_surum,
            p_kg_surum
        );

    END IF;


    -- Yeniden onay kontrolleri

    IF NOT public.csr_ayr_yeni_sistem_aktif()
    THEN
        RAISE EXCEPTION
            'Yeniden onay sistemi henuz aktif degil';
    END IF;

    IF r.surum IS DISTINCT FROM p_surum THEN

        RETURN jsonb_build_object(
            'basarili',false,
            'cakisma',true,
            'surum',r.surum
        );

    END IF;

    IF NOT COALESCE(
        csr_hammadde.planli_operasyon_yazabilir(),
        false
    )
    THEN
        RAISE EXCEPTION
            'Aktif calisma vardiyasi gerekli'
        USING ERRCODE='42501';
    END IF;

    SELECT gorunen_isim INTO v_onaylayan
    FROM csr_yetki.atamalar
    WHERE kullanici_uid=v_uid;

    IF NULLIF(btrim(v_onaylayan),'') IS NULL THEN
        RAISE EXCEPTION
            'Onaylayan personel bulunamadi';
    END IF;

    v_vardiya := CASE p_vardiya
        WHEN 1 THEN 'SABAH'
        ELSE 'GECE'
    END;

    v_veri := CASE
        WHEN jsonb_typeof(r.veri->'f')='object'
        THEN r.veri->'f'
        ELSE r.veri
    END;

    IF jsonb_typeof(v_veri)
       IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Gecersiz form verisi';
    END IF;

    v_yeni_veri := r.veri;

    -- Hat besleme kaydını işlem boyunca kilitle

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            'AYR_HAT_BESLEME:'||
            e.id::text||':'||
            e.tarih::text||':'||
            p_vardiya::text,0
        )
    );

    SELECT * INTO k
    FROM csr_hammadde.ayristirma_hat_besleme
    WHERE is_emri_id=e.id
      AND uretim_gunu=e.tarih
      AND vardiya=p_vardiya
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Hat besleme kaydi eksik';
    END IF;


    -- =====================================
    -- 4. Mevcut çizelge kaydını güncelle
    -- =====================================

    IF p_form='ayristirma_cizelge' THEN

        IF NOT COALESCE(
            csr_hammadde.ayristirma_gecmis_duzeltme_yetki(
                e.id,e.tarih,p_vardiya,p_form
            ),false
        )
        THEN
            RAISE EXCEPTION
                'Cizelge yeniden onay yetkiniz yok'
            USING ERRCODE='42501';
        END IF;

        IF p_kg_surum IS DISTINCT FROM k.surum THEN

            RETURN jsonb_build_object(
                'basarili',false,
                'kg_cakisma',true,
                'hat_besleme_kg',k.verilen_kg,
                'hat_besleme_surumu',k.surum
            );

        END IF;

        c := jsonb_populate_record(
            NULL::public.ayristirma_cizelgeleri,
            v_veri
        );

        UPDATE public.ayristirma_cizelgeleri
        SET

            elle_ayristirma=
                COALESCE(c.elle_ayristirma,false),

            ara_seffaf_kg=COALESCE(c.ara_seffaf_kg,0),
            bal_kopugu_kg=c.bal_kopugu_kg,
            renkli_kg=c.renkli_kg,
            jelatin_kg=c.jelatin_kg,
            pp_pet_serit_kg=c.pp_pet_serit_kg,
            hammadde_torbasi_kg=c.hammadde_torbasi_kg,
            demir_kg=c.demir_kg,
            kasa_kg=c.kasa_kg,
            cop_kg=c.cop_kg,

            pres_ara_seffaf_kg=c.pres_ara_seffaf_kg,
            pres_renkli_kg=c.pres_renkli_kg,
            pres_bal_kopugu_kg=c.pres_bal_kopugu_kg,

            pres_hammadde_torbasi_kg=
                c.pres_hammadde_torbasi_kg,

            verilen_toplam_kg=k.verilen_kg,
            toplam_kg=c.toplam_kg,
            fark_kg=k.verilen_kg-c.toplam_kg,

            aciklama=c.aciklama,
            kontrol_eden=v_onaylayan

        WHERE id=r.nihai_kayit_id
          AND is_emri_id=e.id
          AND tarih=e.tarih
          AND vardiya=v_vardiya
          AND is_emri_no=e.is_emri_no;

        GET DIAGNOSTICS v_sayi=ROW_COUNT;

        v_yeni_veri := r.veri || jsonb_build_object(
            'onaylanan_hat_besleme_kg',
            k.verilen_kg,
            'onaylanan_hat_besleme_surumu',
            k.surum
        );


    -- =====================================
    -- 5. Mevcut makina kaydını güncelle
    -- =====================================

    ELSE

        IF r.durum IS DISTINCT FROM 'ONAY_BEKLIYOR'
        THEN
            RAISE EXCEPTION
                'Form yeniden onaya gonderilmemis';
        END IF;

        IF r.gonderen_uid IS NULL
           OR r.gonderen_uid=v_uid
           OR r.olusturan_uid=v_uid
        THEN
            RAISE EXCEPTION
                'Kendi formunuzu onaylayamazsiniz'
            USING ERRCODE='42501';
        END IF;

        m := jsonb_populate_record(
            NULL::public.ayristirma_makina_kullanim,
            v_veri
        );

        UPDATE public.ayristirma_makina_kullanim
        SET

            oranlar=m.oranlar,
            satirlar=m.satirlar,

            calisma_dk=m.calisma_dk,
            durma_dk=m.durma_dk,

            kapasite=m.kapasite,
            konveyor_hz=m.konveyor_hz,
            balya_adedi=m.balya_adedi,

            verilen_kg=k.verilen_kg,

            kirici_sikisma=m.kirici_sikisma,
            notlar=m.notlar,
            kontrol_eden=v_onaylayan

        WHERE id=r.nihai_kayit_id
          AND tarih=e.tarih
          AND vardiya=v_vardiya
          AND is_emri_no=e.is_emri_no;

        GET DIAGNOSTICS v_sayi=ROW_COUNT;

    END IF;


    IF v_sayi<>1 THEN
        RAISE EXCEPTION
            'Nihai arsiv kaydi bulunamadi';
    END IF;


    -- 6. Yeniden onay ve işlem geçmişi
    -- Mevcut hesaplama triggeri de çalışır.

    UPDATE csr_hammadde.ayristirma_form_taslaklari
    SET

        durum='ONAYLANDI',
        veri=v_yeni_veri,
        surum=surum+1,

        onaylayan_uid=v_uid,
        onay_zamani=clock_timestamp(),

        guncelleyen_uid=v_uid,
        guncelleme_zamani=clock_timestamp()

    WHERE is_emri_id=e.id
      AND uretim_gunu=e.tarih
      AND vardiya=p_vardiya
      AND form_kodu=p_form

    RETURNING * INTO r;


    RETURN jsonb_build_object(

        'basarili',true,
        'yeniden_onay',true,
        'nihai_aktarim',true,

        'nihai_kayit_id',r.nihai_kayit_id,
        'surum',r.surum,
        'durum',r.durum

    );

END;
$function$;

CREATE OR REPLACE FUNCTION public.csr_15_fire_verimlilik(p_is_emri_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE e public.is_emirleri%ROWTYPE; sonuc jsonb;
BEGIN
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT EXISTS (
 SELECT 1 FROM csr_yetki.atamalar WHERE kullanici_uid=auth.uid() AND rol='vardiya_amiri') THEN
 RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
 SELECT * INTO e FROM public.is_emirleri WHERE id=p_is_emri_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'İş emri bulunamadı'; END IF;
 WITH u AS (
 SELECT f.id,f.tarih,f.vardiya,f.hat_tipi,f.besleme_ayristirma_kg,f.besleme_stok_balya_kg,f.uretilen_kg,
 f.mesh_filtre_takoz_kg,f.lazer_filtre_takoz_kg,f.havuz_alti_kg,
 CASE WHEN f.besleme_ayristirma_kg>=0 AND f.besleme_stok_balya_kg>=0
 AND f.besleme_ayristirma_kg::text NOT IN ('NaN','Infinity','-Infinity')
 AND f.besleme_stok_balya_kg::text NOT IN ('NaN','Infinity','-Infinity')
 THEN f.besleme_ayristirma_kg+f.besleme_stok_balya_kg END AS kayitli_giris_kg
 FROM csr_hammadde.is_emri_kayit_baglantilari b JOIN public.uretim_kayit_formlari f ON f.id=b.uretim_kaydi_id
 WHERE b.is_emri_id=e.id
 ), a AS (
 SELECT f.id,f.tarih,f.vardiya,f.hat_1,f.hat_2,f.ara_seffaf_kg,f.bal_kopugu_kg,f.renkli_kg,f.jelatin_kg,f.pp_pet_serit_kg,
 f.hammadde_torbasi_kg,f.demir_kg,f.kasa_kg,f.cop_kg,f.pres_ara_seffaf_kg,f.pres_renkli_kg,
 f.pres_bal_kopugu_kg,f.pres_hammadde_torbasi_kg,f.verilen_toplam_kg,f.toplam_kg,f.fark_kg
 FROM csr_hammadde.is_emri_kayit_baglantilari b JOIN public.ayristirma_cizelgeleri f ON f.id=b.ayristirma_kaydi_id
 WHERE b.is_emri_id=e.id
 ), l AS (
 SELECT DISTINCT m.id,m.lot_no FROM csr_hammadde.stok_hareketleri h
 JOIN csr_hammadde.stok_hareketi_lotlari k ON k.hareket_id=h.id
 JOIN csr_hammadde.mal_kabulleri m ON m.id=k.mal_kabul_id
 WHERE h.is_emri_id=e.id AND h.tur IN ('HAM_CEKIM','URETIM_CEKIM')
 AND NOT EXISTS(SELECT 1 FROM csr_hammadde.stok_hareketleri t WHERE t.ters_hareket_id=h.id)
 )
 SELECT jsonb_build_object('is_emri_id',e.id,'is_emri_no',e.is_emri_no,
 'uretim_formlari',(SELECT coalesce(jsonb_agg(to_jsonb(u)||jsonb_build_object('form_cikis_giris_yuzde',CASE WHEN u.kayitli_giris_kg>0 AND u.uretilen_kg>=0 AND u.uretilen_kg::text NOT IN ('NaN','Infinity','-Infinity') THEN round(100*u.uretilen_kg/u.kayitli_giris_kg,2) END) ORDER BY u.id),'[]'::jsonb) FROM u),
 'ayristirma_formlari',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id),'[]'::jsonb) FROM a),
 'lot_mutabakatlari',(SELECT coalesce(jsonb_agg(jsonb_build_object('lot_no',l.lot_no,'giris_kg',x.giris_kg,'olculen_cikis_kg',x.olculen_cikis_kg,'fark_kg',x.fark_kg,'olcum_referansi',x.olcum_referansi,'karar_zamani',x.karar_zamani) ORDER BY l.id),'[]'::jsonb) FROM l JOIN csr_hammadde.lot_mutabakatlari x ON x.mal_kabul_id=l.id AND x.durum='ONAYLANDI'),
 'uretim_formu_sayisi',(SELECT count(*) FROM u), 'ayristirma_formu_sayisi',(SELECT count(*) FROM a),
 'kesin_fire_kg',NULL::numeric,'kesin_verim_yuzde',NULL::numeric,
 'uyari','Form oranı yalnızca kayıtlı çıkış/giriş oranıdır; vardiya devri, tekrar eden formlar ve ara mamul doğrulanmadığından kesin verim değildir. Atık alanları ayrı gösterilir; toplam fire hesaplanmaz. LOT mutabakatı iş emrine tahsis edilmiş kg değildir. Bağlantısız kayıtlar dahil edilmez.') INTO sonuc;
 RETURN sonuc;
END; $function$;

DO $$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='ayristirma_cizelgeleri' AND column_name='ara_seffaf_kg')<>1
     OR (SELECT count(*) FROM pg_proc WHERE proname IN ('ayristirma_fm_onay_veri_v7','ayristirma_pilot_hesap_kontrol','csr_ayr_form_ilk_onay','csr_ayr_form_onayla','csr_15_fire_verimlilik') AND pg_get_functiondef(oid) LIKE '%ara_seffaf_kg%')<>5
  THEN RAISE EXCEPTION 'V8G1 dogrulanamadi'; END IF;
END $$;
COMMIT;
SELECT 'CSR_V8G1_ARA_SEFFAF_OK' AS sonuc;
