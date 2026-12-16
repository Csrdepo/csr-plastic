-- V8H GERI ALMA - Uretim formlarini yeniden vardiya basina tek forma dondurur.
--
-- Ne yapar:
--  * V8H'nin isaretli (/*V8H...*/) fonksiyon yamalarini ters sirayla geri alir;
--    csr_15_taslak_test ve form_onaya_gonder eski (is emri parametresiz) imzalarina doner.
--  * form_taslaklari anahtarini, bekleyen onay indeksini ve surum kisitini eski haline getirir.
--  * is_emri_id kolonlarini ve V8H yardimci fonksiyonlarini kaldirir.
--
-- Ne YAPMAZ (veri kaybi olmasin diye):
--  * Ayni vardiyada birden fazla is emri taslagi/formu VARSA durur, hicbir sey degistirmez.
--    (Eski anahtar bunlari tasiyamaz; once kayitlarin durumuna karar verilmeli.)
--  * Taslak, onay veya BigBag kaydi silmez.
--
-- Beklenen metin bulunamazsa hicbir sey degistirilmez, hata verilir. Tekrar calistirmak guvenlidir.
BEGIN;

DO $on$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'csr_hammadde' AND table_name = 'form_taslaklari' AND column_name = 'is_emri_id') THEN
    IF EXISTS (SELECT 1 FROM csr_hammadde.form_taslaklari
               GROUP BY kullanici_uid, form_kodu, uretim_gunu, vardiya HAVING count(*) > 1) THEN
      RAISE EXCEPTION 'V8H geri alma DURDU: ayni vardiyada birden fazla is emri taslagi var';
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'csr_hammadde' AND table_name = 'form_onay_kayitlari' AND column_name = 'is_emri_id') THEN
    IF EXISTS (SELECT 1 FROM csr_hammadde.form_onay_kayitlari
               GROUP BY kullanici_uid, form_kodu, uretim_gunu, vardiya HAVING count(DISTINCT is_emri_id) > 1) THEN
      RAISE EXCEPTION 'V8H geri alma DURDU: ayni vardiyada birden fazla is emri formu var';
    END IF;
  END IF;
END $on$;

CREATE FUNCTION pg_temp.v8h_geri(p_fn text, p_isaret text, p_degisim text[], p_eski_imza text DEFAULT NULL) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; r text; o text; y text;
BEGIN
  IF f IS NULL THEN
    IF p_eski_imza IS NOT NULL AND to_regprocedure(p_eski_imza) IS NOT NULL
       AND strpos(pg_get_functiondef(to_regprocedure(p_eski_imza)), p_isaret) = 0 THEN
      RETURN;  -- zaten geri alinmis
    END IF;
    RAISE EXCEPTION 'V8H geri alma: % bulunamadi', p_fn;
  END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) = 0 THEN RETURN; END IF;  -- zaten geri alinmis
  FOR i IN 1 .. array_length(p_degisim, 1) / 2 LOOP
    -- Yapistirmada satir sonlari CRLF olabilir: once LF'e indir, govde CRLF ise ona cevir.
    o := replace(p_degisim[2*i-1], chr(13), ''); y := replace(p_degisim[2*i], chr(13), '');
    n := (length(d) - length(replace(d, o, ''))) / length(o);
    IF n = 0 AND strpos(o, chr(10)) > 0 THEN
      o := replace(o, chr(10), chr(13) || chr(10)); y := replace(y, chr(10), chr(13) || chr(10));
      n := (length(d) - length(replace(d, o, ''))) / length(o);
    END IF;
    IF n <> 1 THEN
      RAISE EXCEPTION 'V8H geri alma: % icinde %. beklenen metin % kez bulundu; degisiklik yapilmadi', p_fn, i, n;
    END IF;
    d := replace(d, o, y);
  END LOOP;
  SELECT coalesce(proacl::text, 'NULL') INTO acl FROM pg_proc WHERE oid = f;
  EXECUTE d;
  IF p_eski_imza IS NOT NULL THEN
    EXECUTE format('DROP FUNCTION %s', f::text);
    f := to_regprocedure(p_eski_imza);
    IF f IS NULL THEN RAISE EXCEPTION 'V8H geri alma: % olusmadi', p_eski_imza; END IF;
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f::text);
    FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f::text, r);
      END IF;
    END LOOP;
    IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
      RAISE EXCEPTION 'V8H geri alma: % yetkileri eskisiyle ayni degil', p_eski_imza;
    END IF;
  END IF;
  IF strpos(pg_get_functiondef(f), p_isaret) > 0 THEN
    RAISE EXCEPTION 'V8H geri alma: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;

-- 1. Yamalari ters sirayla geri al
SELECT pg_temp.v8h_geri('public.csr_uretim_api(text,jsonb)', '/*V8H:api*/', ARRAY[
 $o$                WHEN 'taslak_temizle' THEN 'temizle'
            END,

            v_surum,
            p_parametre->'veri',
            v_emir
        );$o$,
 $n$                WHEN 'taslak_temizle' THEN 'temizle'
            END,

            v_surum,
            p_parametre->'veri'
        );$n$,
 $o$                v_form,v_gun,v_vardiya,v_surum,v_emir
            );$o$,
 $n$                v_form,v_gun,v_vardiya,v_surum
            );$n$,
 $o$        v_surum := coalesce(
            (p_parametre->>'surum')::bigint,0
        );

        IF nullif(p_parametre->>'is_emri_id','') IS NOT NULL
           AND (p_parametre->>'is_emri_id') !~ '^[0-9]{1,18}$'
        THEN
            RAISE EXCEPTION 'Gecersiz is emri'
            USING ERRCODE = '22023';
        END IF;

        v_emir := nullif(p_parametre->>'is_emri_id','')::bigint;

        IF v_form IS NULL$o$,
 $n$        v_surum := coalesce(
            (p_parametre->>'surum')::bigint,0
        );

        IF v_form IS NULL$n$,
 $o$    -- V8H: operatorun bu vardiyadaki taslaklari (is emri basina)

    IF v_islem = 'taslaklar' THEN

        v_form := p_parametre->>'form';
        v_gun := (p_parametre->>'gun')::date;
        v_vardiya := (p_parametre->>'vardiya')::smallint;

        IF v_form IS NULL OR v_form NOT IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
           OR v_gun IS NULL OR v_vardiya IS NULL OR v_vardiya NOT IN (1,2)
        THEN
            RAISE EXCEPTION 'Gecersiz uretim formu'
            USING ERRCODE = '22023';
        END IF;

        SELECT coalesce(jsonb_agg(jsonb_build_object(
                   'is_emri_id',t.is_emri_id,
                   'is_emri_no',t.veri->'f'->>'is_emri_no',
                   'surum',t.surum,
                   'guncelleme',t.guncelleme
               ) ORDER BY t.guncelleme),'[]'::jsonb)
        INTO v_sonuc
        FROM csr_hammadde.form_taslaklari t
        WHERE t.kullanici_uid = v_uid
          AND t.form_kodu = v_form
          AND t.uretim_gunu = v_gun
          AND t.vardiya = v_vardiya
          AND t.veri <> '{}'::jsonb;

        RETURN v_sonuc;

    END IF;

    -- Taslak islemleri
$o$,
 $n$    -- Taslak islemleri
$n$,
 $o$                k.onceki_onay_id,
                k.is_emri_id,
                k.veri->'f'->>'is_emri_no' AS is_emri_no

            FROM csr_hammadde.form_onay_kayitlari k$o$,
 $n$                k.onceki_onay_id

            FROM csr_hammadde.form_onay_kayitlari k$n$,
 $o$    v_amir boolean;
    v_emir bigint; /*V8H:api*/
$o$,
 $n$    v_amir boolean;
$n$], NULL);
SELECT pg_temp.v8h_geri('public.csr_b5_numune_kaydet(bigint,bigint,text)', '/*V8H:numune*/', ARRAY[
 $o$AND k.uretim_gunu=t.uretim_gunu AND k.vardiya=t.vardiya AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', t.is_emri_no) /*V8H:numune*/ AND k.durum IN ('ONAY_BEKLIYOR','ONAYLANDI'))$o$,
 $n$AND k.uretim_gunu=t.uretim_gunu AND k.vardiya=t.vardiya AND k.durum IN ('ONAY_BEKLIYOR','ONAYLANDI'))$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.bigbag_amir_duzeltebilir(bigint)', '/*V8H:amirbb*/', ARRAY[
 $o$          AND k.vardiya = v_teslim.vardiya
          AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', v_teslim.is_emri_no) /*V8H:amirbb*/
          AND k.durum IN ($o$,
 $n$          AND k.vardiya = v_teslim.vardiya
          AND k.durum IN ($n$], NULL);
SELECT pg_temp.v8h_geri('public.csr_bigbag_operator_satirlari(date,smallint,bigint)', '/*V8H:satirlar*/', ARRAY[
 $o$'teslim_durumu',t.teslim_durumu,'durum',b.durum,'is_emri_no',t.is_emri_no /*V8H:satirlar*/,$o$,
 $n$'teslim_durumu',t.teslim_durumu,'durum',b.durum,$n$], NULL);
SELECT pg_temp.v8h_geri('public.csr_bigbag_uretim_kg_duzelt(bigint,bigint,bigint,text)', '/*V8H:kgduzelt*/', ARRAY[
 $o$            'oku',

            0,

            NULL,

            v_slot

        );$o$,
 $n$            'oku',

            0,

            NULL

        );$n$,
 $o$    v_slot := csr_hammadde.v8h_satir_slot(v_uid, v_teslim.uretim_gunu, v_teslim.vardiya, v_teslim.form_satir_uid);

    v_taslak :=

        csr_hammadde.csr_15_taslak_test($o$,
 $n$    v_taslak :=

        csr_hammadde.csr_15_taslak_test($n$,
 $o$          AND k.vardiya=v_teslim.vardiya

          AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', v_teslim.is_emri_no)

          AND k.durum IN ($o$,
 $n$          AND k.vardiya=v_teslim.vardiya

          AND k.durum IN ($n$,
 $o$    v_yeni_surum bigint;

    v_slot bigint; /*V8H:kgduzelt*/
$o$,
 $n$    v_yeni_surum bigint;
$n$], NULL);
SELECT pg_temp.v8h_geri('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)', '/*V8H:bbkaydet*/', ARRAY[
 $o$            'oku',
            0,
            NULL,
            v_slot
        );$o$,
 $n$            'oku',
            0,
            NULL
        );$n$,
 $o$          AND k.vardiya=p_vardiya
          AND (v_slot IS NULL OR csr_hammadde.v8h_ayni_veri('uretim_kayit', k.veri,
              (SELECT t.veri FROM csr_hammadde.form_taslaklari t
               WHERE t.kullanici_uid=v_uid AND t.form_kodu='uretim_kayit' AND t.uretim_gunu=p_gun
                 AND t.vardiya=p_vardiya AND t.is_emri_id=v_slot)))
          AND k.durum IN ($o$,
 $n$          AND k.vardiya=p_vardiya
          AND k.durum IN ($n$,
 $o$    v_slot := csr_hammadde.v8h_satir_slot(v_uid, p_gun, p_vardiya, p_satir_uid);

    -- Onaya gonderilen formdan yeni kayit acilamaz
$o$,
 $n$    -- Onaya gonderilen formdan yeni kayit acilamaz
$n$,
 $o$    v_seri_no text;
    v_slot bigint; /*V8H:bbkaydet*/
$o$,
 $n$    v_seri_no text;
$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_uretim_aktar_test(bigint,text)', '/*V8H:aktar*/', ARRAY[
 $o$            AND t.vardiya=v_kayit.vardiya

            AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_is_emri)

            AND NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari qb
                            WHERE qb.id=t.bigbag_id AND qb.kaynak='ARA ÜRÜN')

            AND NOT EXISTS ($o$,
 $n$            AND t.vardiya=v_kayit.vardiya

            AND NOT EXISTS ($n$,
 $o$              AND t.vardiya=v_kayit.vardiya

              AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_is_emri) /*V8H:aktar*/

        ) THEN$o$,
 $n$              AND t.vardiya=v_kayit.vardiya

        ) THEN$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.bigbag_form_mutabakat()', '/*V8H:mutabakat*/', ARRAY[
 $o$          AND t.vardiya=NEW.vardiya

          AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_form->>'is_emri_no') /*V8H:mutabakat*/

          AND NOT EXISTS ($o$,
 $n$          AND t.vardiya=NEW.vardiya

          AND NOT EXISTS ($n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_duzeltme_taslak(bigint,text,bigint,jsonb)', '/*V8H:duzeltme*/', ARRAY[
 $o$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya,
        is_emri_id
    )$o$,
 $n$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya
    )$n$,
 $o$        v_kayit.vardiya,
        v_kayit.is_emri_id,
        p_veri,$o$,
 $n$        v_kayit.vardiya,
        p_veri,$n$,
 $o$        vardiya,
        is_emri_id,
        veri,
        surum,
        guncelleme
$o$,
 $n$        vardiya,
        veri,
        surum,
        guncelleme
$n$,
 $o$      AND t.vardiya = v_kayit.vardiya
      AND t.is_emri_id = v_kayit.is_emri_id /*V8H:duzeltme*/
    FOR UPDATE;$o$,
 $n$      AND t.vardiya = v_kayit.vardiya
    FOR UPDATE;$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_duzeltme_yapabilir(bigint)', '/*V8H:yapabilir*/', ARRAY[
 $o$          AND k.vardiya =
              v_kayit.vardiya

          AND csr_hammadde.v8h_ayni_veri(k.form_kodu, k.veri, v_kayit.veri) /*V8H:yapabilir*/

          AND k.durum IN ($o$,
 $n$          AND k.vardiya =
              v_kayit.vardiya

          AND k.durum IN ($n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_yeniden_onaya_gonder(bigint,bigint)', '/*V8H:yeniden*/', ARRAY[
 $o$          AND k.vardiya =
              v_onceki.vardiya

          AND csr_hammadde.v8h_ayni_veri(k.form_kodu, k.veri, v_veri)

          AND k.durum IN ($o$,
 $n$          AND k.vardiya =
              v_onceki.vardiya

          AND k.durum IN ($n$,
 $o$        PERFORM csr_hammadde.csr_15_taslak_test(
            v_onceki.form_kodu,
            v_onceki.uretim_gunu,
            v_onceki.vardiya,
            'oku',
            0,
            NULL,
            v_onceki.is_emri_id
        );$o$,
 $n$        PERFORM csr_hammadde.csr_15_taslak_test(
            v_onceki.form_kodu,
            v_onceki.uretim_gunu,
            v_onceki.vardiya,
            'oku',
            0,
            NULL
        );$n$,
 $o$        v_taslak :=
            csr_hammadde.csr_15_taslak_test(
                v_onceki.form_kodu,
                v_onceki.uretim_gunu,
                v_onceki.vardiya,
                'oku',
                0,
                NULL,
                v_onceki.is_emri_id /*V8H:yeniden*/
            );$o$,
 $n$        v_taslak :=
            csr_hammadde.csr_15_taslak_test(
                v_onceki.form_kodu,
                v_onceki.uretim_gunu,
                v_onceki.vardiya,
                'oku',
                0,
                NULL
            );$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.uretim_nihai_guvenlik_guard()', '/*V8H:nihai*/', ARRAY[
 $o$              AND k.vardiya = NEW.vardiya
              AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri) /*V8H:nihai*/
              AND k.durum = 'ONAYLANDI'$o$,
 $n$              AND k.vardiya = NEW.vardiya
              AND k.durum = 'ONAYLANDI'$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_onay_zincir_kontrol()', '/*V8H:zincir*/', ARRAY[
 $o$       OR NEW.vardiya
          IS DISTINCT FROM v_onceki.vardiya

       OR NOT csr_hammadde.v8h_ayni_veri(NEW.form_kodu, v_onceki.veri, NEW.veri) /*V8H:zincir*/
$o$,
 $n$       OR NEW.vardiya
          IS DISTINCT FROM v_onceki.vardiya
$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_onay_akis_kontrol()', '/*V8H:akis*/', ARRAY[
 $o$             AND k.vardiya = NEW.vardiya
             AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri)
             AND k.durum = 'DUZELTME_BEKLIYOR'$o$,
 $n$             AND k.vardiya = NEW.vardiya
             AND k.durum = 'DUZELTME_BEKLIYOR'$n$,
 $o$          AND k.vardiya = NEW.vardiya
          AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri)
          AND k.durum = 'ONAY_BEKLIYOR'$o$,
 $n$          AND k.vardiya = NEW.vardiya
          AND k.durum = 'ONAY_BEKLIYOR'$n$,
 $o$          AND k.vardiya = NEW.vardiya
          AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri) /*V8H:akis*/
          AND k.durum = 'ONAYLANDI'$o$,
 $n$          AND k.vardiya = NEW.vardiya
          AND k.durum = 'ONAYLANDI'$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.form_onaya_gonder(text,date,smallint,bigint,bigint)', '/*V8H:gonder*/', ARRAY[
 $o$          AND k.vardiya = p_vardiya
          AND csr_hammadde.v8h_ayni_veri(p_form, k.veri, v_veri)
          AND k.durum = 'ONAY_BEKLIYOR'$o$,
 $n$          AND k.vardiya = p_vardiya
          AND k.durum = 'ONAY_BEKLIYOR'$n$,
 $o$      AND k.taslak_surumu = p_surum
      AND k.is_emri_id = v_slot;$o$,
 $n$      AND k.taslak_surumu = p_surum;$n$,
 $o$    v_veri := v_taslak->'veri';
    v_slot := csr_hammadde.d_form_emir(p_form, v_veri);
$o$,
 $n$    v_veri := v_taslak->'veri';
$n$,
 $o$        'oku',
        0,
        NULL,
        p_is_emri_id
    );$o$,
 $n$        'oku',
        0,
        NULL
    );$n$,
 $o$    v_durum text;
    v_slot bigint; /*V8H:gonder*/
$o$,
 $n$    v_durum text;
$n$,
 $o$p_surum bigint, p_is_emri_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb$o$,
 $n$p_surum bigint)
 RETURNS jsonb$n$], 'csr_hammadde.form_onaya_gonder(text,date,smallint,bigint)');
SELECT pg_temp.v8h_geri('public.csr_15_taslak(text,date,smallint,text,bigint,jsonb)', '/*V8H:slot0*/', ARRAY[
 $o$ON CONFLICT(kullanici_uid,form_kodu,uretim_gunu,vardiya,is_emri_id)$o$,
 $n$ON CONFLICT(kullanici_uid,form_kodu,uretim_gunu,vardiya)$n$,
 $o$WHERE kullanici_uid=uid AND form_kodu=p_form AND uretim_gunu=p_gun AND vardiya=p_vardiya AND is_emri_id=0 /*V8H:slot0*/;$o$,
 $n$WHERE kullanici_uid=uid AND form_kodu=p_form AND uretim_gunu=p_gun AND vardiya=p_vardiya;$n$], NULL);
SELECT pg_temp.v8h_geri('csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb,bigint)', '/*V8H:taslak*/', ARRAY[
 $o$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya,
        is_emri_id
    )$o$,
 $n$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya
    )$n$,
 $o$        vardiya,
        is_emri_id,
        veri,
        surum
    )
    VALUES (
        v_uid,
        p_form,
        p_gun,
        p_vardiya,
        v_slot,
        p_veri,$o$,
 $n$        vardiya,
        veri,
        surum
    )
    VALUES (
        v_uid,
        p_form,
        p_gun,
        p_vardiya,
        p_veri,$n$,
 $o$    -- V8H: taslak is emri slotu
    v_slot := CASE WHEN p_form IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
                   THEN coalesce(p_is_emri_id, r.is_emri_id, csr_hammadde.d_form_emir(p_form, p_veri), 0)
                   ELSE 0 END;
    IF p_islem = 'yaz' AND v_slot <> 0
       AND csr_hammadde.d_form_emir(p_form, p_veri) <> v_slot THEN
        RAISE EXCEPTION 'Taslak is emri ile form is emri uyusmuyor' USING ERRCODE = '22023';
    END IF;

    -- Taslak kaydetme
$o$,
 $n$    -- Taslak kaydetme
$n$,
 $o$    IF p_is_emri_id < 0 THEN
        RAISE EXCEPTION 'Gecersiz is emri' USING ERRCODE = '22023'; /*V8H:emir*/
    END IF;

    IF p_gun IS NULL
       OR p_vardiya IS NULL$o$,
 $n$    IF p_gun IS NULL
       OR p_vardiya IS NULL$n$,
 $o$    WHERE t.kullanici_uid = v_uid
      AND t.form_kodu = p_form
      AND t.uretim_gunu = p_gun
      AND t.vardiya = p_vardiya
      AND t.is_emri_id = CASE WHEN p_form IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
                              THEN coalesce(p_is_emri_id, t.is_emri_id) ELSE 0 END
    ORDER BY (t.veri = '{}'::jsonb), t.guncelleme DESC
    LIMIT 1; /*V8H:oku*/$o$,
 $n$    WHERE t.kullanici_uid = v_uid
      AND t.form_kodu = p_form
      AND t.uretim_gunu = p_gun
      AND t.vardiya = p_vardiya;$n$,
 $o$    v_izin boolean := false;
    v_slot bigint; /*V8H:taslak*/
$o$,
 $n$    v_izin boolean := false;
$n$,
 $o$p_veri jsonb DEFAULT NULL::jsonb, p_is_emri_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb$o$,
 $n$p_veri jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb$n$], 'csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb)');

-- 2. Kisit ve indeksleri eski haline getir
DO $k$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'csr_hammadde' AND table_name = 'form_onay_kayitlari' AND column_name = 'is_emri_id') THEN
    ALTER TABLE csr_hammadde.form_onay_kayitlari DROP CONSTRAINT form_onay_surumu_unique,
      ADD CONSTRAINT form_onay_surumu_unique UNIQUE (kullanici_uid, form_kodu, uretim_gunu, vardiya, taslak_surumu);
    DROP INDEX csr_hammadde.csr_form_bekleyen_onay_unique;
    CREATE UNIQUE INDEX csr_form_bekleyen_onay_unique ON csr_hammadde.form_onay_kayitlari
      USING btree (kullanici_uid, form_kodu, uretim_gunu, vardiya) WHERE (durum = 'ONAY_BEKLIYOR'::text);
    ALTER TABLE csr_hammadde.form_onay_kayitlari DROP COLUMN is_emri_id;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'csr_hammadde' AND table_name = 'form_taslaklari' AND column_name = 'is_emri_id') THEN
    ALTER TABLE csr_hammadde.form_taslaklari DROP CONSTRAINT form_taslaklari_pkey,
      ADD CONSTRAINT form_taslaklari_pkey PRIMARY KEY (kullanici_uid, form_kodu, uretim_gunu, vardiya);
    ALTER TABLE csr_hammadde.form_taslaklari DROP COLUMN is_emri_id;  -- form_taslaklari_is_emri_check da kalkar
  END IF;
END $k$;

-- 3. Yardimci fonksiyonlari kaldir
DROP FUNCTION IF EXISTS csr_hammadde.v8h_satir_slot(uuid,date,smallint,uuid);
DROP FUNCTION IF EXISTS csr_hammadde.v8h_ayni_no(text,text);
DROP FUNCTION IF EXISTS csr_hammadde.v8h_ayni_veri(text,jsonb,jsonb);
DROP FUNCTION IF EXISTS csr_hammadde.d_form_emir(text,jsonb);

-- 4. Dogrulama
DO $d$
BEGIN
  IF to_regprocedure('csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb)') IS NULL
     OR to_regprocedure('csr_hammadde.form_onaya_gonder(text,date,smallint,bigint)') IS NULL THEN
    RAISE EXCEPTION 'V8H geri alma dogrulama: eski fonksiyonlar yok';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE prosrc LIKE '%/*V8H%') THEN
    RAISE EXCEPTION 'V8H geri alma dogrulama: V8H isareti kalmis';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8H_GERI_ALINDI' AS sonuc;
