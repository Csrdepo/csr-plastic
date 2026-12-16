-- V8H - Uretim formlari is emri basina (ayni vardiyada 2. is emri)
--
-- Sorun: Uretim formlari (Uretim FR.001, Makine FR.003, Hat kontrol FR.002) her yerde
-- (operator, form, gun, vardiya) ile TEK form sayiliyordu. Ayni vardiyada 1. is emri
-- kapatilip 2. is emri acildiginda form hep 1. is emriyle aciliyordu.
--
-- Cozum: taslak ve onay kayitlari artik is emrine gore de ayrilir.
--  * form_taslaklari.is_emri_id (Uretim disi formlar ve eski taslaklar icin 0)
--  * form_onay_kayitlari.is_emri_id: veriden hesaplanir (GENERATED, tetikleyici calistirmaz)
--  * Vardiya geneli kontroller (onayli/bekleyen/duzeltme, BigBag mutabakati) ayni is emri icinde.
--  * Ayristirma ve Bakim formlari degismez: hep 0 slotunu kullanir.
--  * Eski ekran (is emri gondermeyen) eskisi gibi calisir: tek taslak okunur.
--  * d_bakiye / d_ara_dogrula'ya dokunulmaz.
--
-- Mevcut fonksiyonlarda yalniz isaretli parcalar (/*V8H...*/) degistirilir.
-- Beklenen metin tam 1 kez bulunmazsa hicbir sey degistirilmez, hata verilir.
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261216100000_csr_v8h_geri_al.sql
BEGIN;

DO $on$
BEGIN
  IF to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NULL THEN
    RAISE EXCEPTION 'V8H: once V8G8 uygulanmis olmali';
  END IF;
END $on$;

-- ---------------------------------------------------------------------------
-- 1. Yardimci fonksiyonlar
-- ---------------------------------------------------------------------------
-- Formun is emri kimligi: yalniz Uretim formlarinda, veri.f.is_emri_id sayisal ise; aksi 0.
CREATE OR REPLACE FUNCTION csr_hammadde.d_form_emir(p_form text, p_veri jsonb) RETURNS bigint
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO '' AS $$
  SELECT CASE WHEN p_form IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
               AND jsonb_typeof(p_veri->'f') = 'object'
               AND (p_veri->'f'->>'is_emri_id') ~ '^[0-9]{1,18}$'
              THEN (p_veri->'f'->>'is_emri_id')::bigint ELSE 0 END
$$;

-- Ayni is emri numarasi mi? Bos numara her seyle ayni sayilir: temkinli.
CREATE OR REPLACE FUNCTION csr_hammadde.v8h_ayni_no(a text, b text) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO '' AS $$
  SELECT nullif(btrim(coalesce(a,'')),'') IS NULL
      OR nullif(btrim(coalesce(b,'')),'') IS NULL
      OR btrim(a) = btrim(b)
$$;

-- Iki form ayni is emrine mi ait? Uretim disi formlar her zaman ayni (davranis degismez).
-- Iki tarafta da is emri kimligi varsa kimlik, yoksa (eski kayit) is emri numarasi karsilastirilir.
CREATE OR REPLACE FUNCTION csr_hammadde.v8h_ayni_veri(p_form text, a jsonb, b jsonb) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO '' AS $$
  SELECT CASE
    WHEN p_form IS NULL OR p_form NOT IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol') THEN true
    WHEN csr_hammadde.d_form_emir(p_form, a) <> 0 AND csr_hammadde.d_form_emir(p_form, b) <> 0
      THEN csr_hammadde.d_form_emir(p_form, a) = csr_hammadde.d_form_emir(p_form, b)
    ELSE csr_hammadde.v8h_ayni_no(a->'f'->>'is_emri_no', b->'f'->>'is_emri_no') END
$$;

-- ---------------------------------------------------------------------------
-- 2. Tablolar
-- ---------------------------------------------------------------------------
ALTER TABLE csr_hammadde.form_taslaklari ADD COLUMN IF NOT EXISTS is_emri_id bigint NOT NULL DEFAULT 0;

-- BigBag satirinin bulundugu Uretim taslaginin is emri slotu (tek taslakta ise), yoksa NULL.
CREATE OR REPLACE FUNCTION csr_hammadde.v8h_satir_slot(p_uid uuid, p_gun date, p_vardiya smallint, p_satir uuid) RETURNS bigint
  LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT CASE WHEN count(*) = 1 THEN min(t.is_emri_id) END
  FROM csr_hammadde.form_taslaklari t
  WHERE t.kullanici_uid = p_uid AND t.form_kodu = 'uretim_kayit'
    AND t.uretim_gunu = p_gun AND t.vardiya = p_vardiya AND p_satir IS NOT NULL
    AND jsonb_typeof(t.veri->'f'->'bigbag_listesi') = 'array'
    AND t.veri->'f'->'bigbag_listesi' @> jsonb_build_array(jsonb_build_object('form_satir_uid', p_satir::text))
$$;


-- Mevcut Uretim taslaklari kendi is emri slotuna (veri degismez, taslak_baslangic korunur).
UPDATE csr_hammadde.form_taslaklari
   SET is_emri_id = csr_hammadde.d_form_emir(form_kodu, veri)
 WHERE is_emri_id = 0 AND csr_hammadde.d_form_emir(form_kodu, veri) <> 0;

DO $t$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'form_taslaklari_is_emri_check'
                   AND conrelid = 'csr_hammadde.form_taslaklari'::regclass) THEN
    ALTER TABLE csr_hammadde.form_taslaklari ADD CONSTRAINT form_taslaklari_is_emri_check CHECK (
      is_emri_id >= 0 AND (is_emri_id = 0 OR (form_kodu IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
        AND (veri = '{}'::jsonb OR is_emri_id = csr_hammadde.d_form_emir(form_kodu, veri)))));
  END IF;
  IF pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'form_taslaklari_pkey'
                             AND conrelid = 'csr_hammadde.form_taslaklari'::regclass))
     = 'PRIMARY KEY (kullanici_uid, form_kodu, uretim_gunu, vardiya)' THEN
    ALTER TABLE csr_hammadde.form_taslaklari DROP CONSTRAINT form_taslaklari_pkey,
      ADD CONSTRAINT form_taslaklari_pkey PRIMARY KEY (kullanici_uid, form_kodu, uretim_gunu, vardiya, is_emri_id);
  END IF;
END $t$;

ALTER TABLE csr_hammadde.form_onay_kayitlari ADD COLUMN IF NOT EXISTS is_emri_id bigint
  GENERATED ALWAYS AS (csr_hammadde.d_form_emir(form_kodu, veri)) STORED;

DO $k$
BEGIN
  IF pg_get_indexdef('csr_hammadde.csr_form_bekleyen_onay_unique'::regclass) NOT LIKE '%is_emri_id%' THEN
    DROP INDEX csr_hammadde.csr_form_bekleyen_onay_unique;
    CREATE UNIQUE INDEX csr_form_bekleyen_onay_unique ON csr_hammadde.form_onay_kayitlari
      USING btree (kullanici_uid, form_kodu, uretim_gunu, vardiya, is_emri_id) WHERE (durum = 'ONAY_BEKLIYOR'::text);
  END IF;
  IF pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'form_onay_surumu_unique'
                             AND conrelid = 'csr_hammadde.form_onay_kayitlari'::regclass)) NOT LIKE '%is_emri_id%' THEN
    ALTER TABLE csr_hammadde.form_onay_kayitlari DROP CONSTRAINT form_onay_surumu_unique,
      ADD CONSTRAINT form_onay_surumu_unique UNIQUE (kullanici_uid, form_kodu, uretim_gunu, vardiya, is_emri_id, taslak_surumu);
  END IF;
END $k$;

-- ---------------------------------------------------------------------------
-- 3. Fonksiyon yamalari
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.v8h_yama(p_fn text, p_isaret text, p_degisim text[], p_yeni_imza text DEFAULT NULL) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE f regprocedure := to_regprocedure(p_fn); d text; i integer; n integer; acl text; r text; o text; y text;
BEGIN
  IF p_yeni_imza IS NOT NULL AND to_regprocedure(p_yeni_imza) IS NOT NULL THEN
    IF f IS NULL AND strpos(replace(pg_get_functiondef(to_regprocedure(p_yeni_imza)), E'\r', ''), p_isaret) > 0 THEN
      RETURN;  -- zaten uygulanmis
    END IF;
    RAISE EXCEPTION 'V8H: % beklenmeyen durumda; degisiklik yapilmadi', p_yeni_imza;
  END IF;
  IF f IS NULL THEN RAISE EXCEPTION 'V8H: % bulunamadi', p_fn; END IF;
  d := pg_get_functiondef(f);
  IF strpos(d, p_isaret) > 0 THEN RETURN; END IF;  -- zaten uygulanmis
  FOR i IN 1 .. array_length(p_degisim, 1) / 2 LOOP
    -- Yapistirmada satir sonlari CRLF olabilir: once LF'e indir, govde CRLF ise ona cevir.
    o := replace(p_degisim[2*i-1], chr(13), ''); y := replace(p_degisim[2*i], chr(13), '');
    n := (length(d) - length(replace(d, o, ''))) / length(o);
    IF n = 0 AND strpos(o, chr(10)) > 0 THEN
      o := replace(o, chr(10), chr(13) || chr(10)); y := replace(y, chr(10), chr(13) || chr(10));
      n := (length(d) - length(replace(d, o, ''))) / length(o);
    END IF;
    IF n <> 1 THEN
      RAISE EXCEPTION 'V8H: % icinde %. beklenen metin % kez bulundu; degisiklik yapilmadi', p_fn, i, n;
    END IF;
    d := replace(d, o, y);
  END LOOP;
  SELECT coalesce(proacl::text, 'NULL') INTO acl FROM pg_proc WHERE oid = f;
  EXECUTE d;
  IF p_yeni_imza IS NOT NULL THEN
    EXECUTE format('DROP FUNCTION %s', f::text);
    f := to_regprocedure(p_yeni_imza);
    IF f IS NULL THEN RAISE EXCEPTION 'V8H: % olusmadi', p_yeni_imza; END IF;
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f::text);
    FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f::text, r);
      END IF;
    END LOOP;
    IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
      RAISE EXCEPTION 'V8H: % yetkileri eskisiyle ayni degil (%)', p_yeni_imza, acl;
    END IF;
  END IF;
  IF strpos(replace(pg_get_functiondef(f), E'\r', ''), p_isaret) = 0 THEN
    RAISE EXCEPTION 'V8H: % dogrulamasi basarisiz', p_fn;
  END IF;
END $$;
SELECT pg_temp.v8h_yama('csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb)', '/*V8H:taslak*/', ARRAY[
 $o$p_veri jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb$o$,
 $n$p_veri jsonb DEFAULT NULL::jsonb, p_is_emri_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb$n$,
 $o$    v_izin boolean := false;
$o$,
 $n$    v_izin boolean := false;
    v_slot bigint; /*V8H:taslak*/
$n$,
 $o$    WHERE t.kullanici_uid = v_uid
      AND t.form_kodu = p_form
      AND t.uretim_gunu = p_gun
      AND t.vardiya = p_vardiya;$o$,
 $n$    WHERE t.kullanici_uid = v_uid
      AND t.form_kodu = p_form
      AND t.uretim_gunu = p_gun
      AND t.vardiya = p_vardiya
      AND t.is_emri_id = CASE WHEN p_form IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
                              THEN coalesce(p_is_emri_id, t.is_emri_id) ELSE 0 END
    ORDER BY (t.veri = '{}'::jsonb), t.guncelleme DESC
    LIMIT 1; /*V8H:oku*/$n$,
 $o$    IF p_gun IS NULL
       OR p_vardiya IS NULL$o$,
 $n$    IF p_is_emri_id < 0 THEN
        RAISE EXCEPTION 'Gecersiz is emri' USING ERRCODE = '22023'; /*V8H:emir*/
    END IF;

    IF p_gun IS NULL
       OR p_vardiya IS NULL$n$,
 $o$    -- Taslak kaydetme
$o$,
 $n$    -- V8H: taslak is emri slotu
    v_slot := CASE WHEN p_form IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol')
                   THEN coalesce(p_is_emri_id, r.is_emri_id, csr_hammadde.d_form_emir(p_form, p_veri), 0)
                   ELSE 0 END;
    IF p_islem = 'yaz' AND v_slot <> 0
       AND csr_hammadde.d_form_emir(p_form, p_veri) <> v_slot THEN
        RAISE EXCEPTION 'Taslak is emri ile form is emri uyusmuyor' USING ERRCODE = '22023';
    END IF;

    -- Taslak kaydetme
$n$,
 $o$        vardiya,
        veri,
        surum
    )
    VALUES (
        v_uid,
        p_form,
        p_gun,
        p_vardiya,
        p_veri,$o$,
 $n$        vardiya,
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
        p_veri,$n$,
 $o$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya
    )$o$,
 $n$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya,
        is_emri_id
    )$n$], 'csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb,bigint)');
SELECT pg_temp.v8h_yama('public.csr_15_taslak(text,date,smallint,text,bigint,jsonb)', '/*V8H:slot0*/', ARRAY[
 $o$WHERE kullanici_uid=uid AND form_kodu=p_form AND uretim_gunu=p_gun AND vardiya=p_vardiya;$o$,
 $n$WHERE kullanici_uid=uid AND form_kodu=p_form AND uretim_gunu=p_gun AND vardiya=p_vardiya AND is_emri_id=0 /*V8H:slot0*/;$n$,
 $o$ON CONFLICT(kullanici_uid,form_kodu,uretim_gunu,vardiya)$o$,
 $n$ON CONFLICT(kullanici_uid,form_kodu,uretim_gunu,vardiya,is_emri_id)$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_onaya_gonder(text,date,smallint,bigint)', '/*V8H:gonder*/', ARRAY[
 $o$p_surum bigint)
 RETURNS jsonb$o$,
 $n$p_surum bigint, p_is_emri_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb$n$,
 $o$    v_durum text;
$o$,
 $n$    v_durum text;
    v_slot bigint; /*V8H:gonder*/
$n$,
 $o$        'oku',
        0,
        NULL
    );$o$,
 $n$        'oku',
        0,
        NULL,
        p_is_emri_id
    );$n$,
 $o$    v_veri := v_taslak->'veri';
$o$,
 $n$    v_veri := v_taslak->'veri';
    v_slot := csr_hammadde.d_form_emir(p_form, v_veri);
$n$,
 $o$      AND k.taslak_surumu = p_surum;$o$,
 $n$      AND k.taslak_surumu = p_surum
      AND k.is_emri_id = v_slot;$n$,
 $o$          AND k.vardiya = p_vardiya
          AND k.durum = 'ONAY_BEKLIYOR'$o$,
 $n$          AND k.vardiya = p_vardiya
          AND csr_hammadde.v8h_ayni_veri(p_form, k.veri, v_veri)
          AND k.durum = 'ONAY_BEKLIYOR'$n$], 'csr_hammadde.form_onaya_gonder(text,date,smallint,bigint,bigint)');
SELECT pg_temp.v8h_yama('csr_hammadde.form_onay_akis_kontrol()', '/*V8H:akis*/', ARRAY[
 $o$          AND k.vardiya = NEW.vardiya
          AND k.durum = 'ONAYLANDI'$o$,
 $n$          AND k.vardiya = NEW.vardiya
          AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri) /*V8H:akis*/
          AND k.durum = 'ONAYLANDI'$n$,
 $o$          AND k.vardiya = NEW.vardiya
          AND k.durum = 'ONAY_BEKLIYOR'$o$,
 $n$          AND k.vardiya = NEW.vardiya
          AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri)
          AND k.durum = 'ONAY_BEKLIYOR'$n$,
 $o$             AND k.vardiya = NEW.vardiya
             AND k.durum = 'DUZELTME_BEKLIYOR'$o$,
 $n$             AND k.vardiya = NEW.vardiya
             AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri)
             AND k.durum = 'DUZELTME_BEKLIYOR'$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_onay_zincir_kontrol()', '/*V8H:zincir*/', ARRAY[
 $o$       OR NEW.vardiya
          IS DISTINCT FROM v_onceki.vardiya
$o$,
 $n$       OR NEW.vardiya
          IS DISTINCT FROM v_onceki.vardiya

       OR NOT csr_hammadde.v8h_ayni_veri(NEW.form_kodu, v_onceki.veri, NEW.veri) /*V8H:zincir*/
$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.uretim_nihai_guvenlik_guard()', '/*V8H:nihai*/', ARRAY[
 $o$              AND k.vardiya = NEW.vardiya
              AND k.durum = 'ONAYLANDI'$o$,
 $n$              AND k.vardiya = NEW.vardiya
              AND csr_hammadde.v8h_ayni_veri(NEW.form_kodu, k.veri, NEW.veri) /*V8H:nihai*/
              AND k.durum = 'ONAYLANDI'$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_yeniden_onaya_gonder(bigint,bigint)', '/*V8H:yeniden*/', ARRAY[
 $o$        v_taslak :=
            csr_hammadde.csr_15_taslak_test(
                v_onceki.form_kodu,
                v_onceki.uretim_gunu,
                v_onceki.vardiya,
                'oku',
                0,
                NULL
            );$o$,
 $n$        v_taslak :=
            csr_hammadde.csr_15_taslak_test(
                v_onceki.form_kodu,
                v_onceki.uretim_gunu,
                v_onceki.vardiya,
                'oku',
                0,
                NULL,
                v_onceki.is_emri_id /*V8H:yeniden*/
            );$n$,
 $o$        PERFORM csr_hammadde.csr_15_taslak_test(
            v_onceki.form_kodu,
            v_onceki.uretim_gunu,
            v_onceki.vardiya,
            'oku',
            0,
            NULL
        );$o$,
 $n$        PERFORM csr_hammadde.csr_15_taslak_test(
            v_onceki.form_kodu,
            v_onceki.uretim_gunu,
            v_onceki.vardiya,
            'oku',
            0,
            NULL,
            v_onceki.is_emri_id
        );$n$,
 $o$          AND k.vardiya =
              v_onceki.vardiya

          AND k.durum IN ($o$,
 $n$          AND k.vardiya =
              v_onceki.vardiya

          AND csr_hammadde.v8h_ayni_veri(k.form_kodu, k.veri, v_veri)

          AND k.durum IN ($n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_duzeltme_yapabilir(bigint)', '/*V8H:yapabilir*/', ARRAY[
 $o$          AND k.vardiya =
              v_kayit.vardiya

          AND k.durum IN ($o$,
 $n$          AND k.vardiya =
              v_kayit.vardiya

          AND csr_hammadde.v8h_ayni_veri(k.form_kodu, k.veri, v_kayit.veri) /*V8H:yapabilir*/

          AND k.durum IN ($n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_duzeltme_taslak(bigint,text,bigint,jsonb)', '/*V8H:duzeltme*/', ARRAY[
 $o$      AND t.vardiya = v_kayit.vardiya
    FOR UPDATE;$o$,
 $n$      AND t.vardiya = v_kayit.vardiya
      AND t.is_emri_id = v_kayit.is_emri_id /*V8H:duzeltme*/
    FOR UPDATE;$n$,
 $o$        vardiya,
        veri,
        surum,
        guncelleme
$o$,
 $n$        vardiya,
        is_emri_id,
        veri,
        surum,
        guncelleme
$n$,
 $o$        v_kayit.vardiya,
        p_veri,$o$,
 $n$        v_kayit.vardiya,
        v_kayit.is_emri_id,
        p_veri,$n$,
 $o$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya
    )$o$,
 $n$    ON CONFLICT (
        kullanici_uid,
        form_kodu,
        uretim_gunu,
        vardiya,
        is_emri_id
    )$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.bigbag_form_mutabakat()', '/*V8H:mutabakat*/', ARRAY[
 $o$          AND t.vardiya=NEW.vardiya

          AND NOT EXISTS ($o$,
 $n$          AND t.vardiya=NEW.vardiya

          AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_form->>'is_emri_no') /*V8H:mutabakat*/

          AND NOT EXISTS ($n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.form_uretim_aktar_test(bigint,text)', '/*V8H:aktar*/', ARRAY[
 $o$              AND t.vardiya=v_kayit.vardiya

        ) THEN$o$,
 $n$              AND t.vardiya=v_kayit.vardiya

              AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_is_emri) /*V8H:aktar*/

        ) THEN$n$,
 $o$            AND t.vardiya=v_kayit.vardiya

            AND NOT EXISTS ($o$,
 $n$            AND t.vardiya=v_kayit.vardiya

            AND csr_hammadde.v8h_ayni_no(t.is_emri_no, v_is_emri)

            AND NOT EXISTS (SELECT 1 FROM public.bigbag_kayitlari qb
                            WHERE qb.id=t.bigbag_id AND qb.kaynak='ARA ÜRÜN')

            AND NOT EXISTS ($n$], NULL);
SELECT pg_temp.v8h_yama('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)', '/*V8H:bbkaydet*/', ARRAY[
 $o$    v_seri_no text;
$o$,
 $n$    v_seri_no text;
    v_slot bigint; /*V8H:bbkaydet*/
$n$,
 $o$    -- Onaya gonderilen formdan yeni kayit acilamaz
$o$,
 $n$    v_slot := csr_hammadde.v8h_satir_slot(v_uid, p_gun, p_vardiya, p_satir_uid);

    -- Onaya gonderilen formdan yeni kayit acilamaz
$n$,
 $o$          AND k.vardiya=p_vardiya
          AND k.durum IN ($o$,
 $n$          AND k.vardiya=p_vardiya
          AND (v_slot IS NULL OR csr_hammadde.v8h_ayni_veri('uretim_kayit', k.veri,
              (SELECT t.veri FROM csr_hammadde.form_taslaklari t
               WHERE t.kullanici_uid=v_uid AND t.form_kodu='uretim_kayit' AND t.uretim_gunu=p_gun
                 AND t.vardiya=p_vardiya AND t.is_emri_id=v_slot)))
          AND k.durum IN ($n$,
 $o$            'oku',
            0,
            NULL
        );$o$,
 $n$            'oku',
            0,
            NULL,
            v_slot
        );$n$], NULL);
SELECT pg_temp.v8h_yama('public.csr_bigbag_uretim_kg_duzelt(bigint,bigint,bigint,text)', '/*V8H:kgduzelt*/', ARRAY[
 $o$    v_yeni_surum bigint;
$o$,
 $n$    v_yeni_surum bigint;

    v_slot bigint; /*V8H:kgduzelt*/
$n$,
 $o$          AND k.vardiya=v_teslim.vardiya

          AND k.durum IN ($o$,
 $n$          AND k.vardiya=v_teslim.vardiya

          AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', v_teslim.is_emri_no)

          AND k.durum IN ($n$,
 $o$    v_taslak :=

        csr_hammadde.csr_15_taslak_test($o$,
 $n$    v_slot := csr_hammadde.v8h_satir_slot(v_uid, v_teslim.uretim_gunu, v_teslim.vardiya, v_teslim.form_satir_uid);

    v_taslak :=

        csr_hammadde.csr_15_taslak_test($n$,
 $o$            'oku',

            0,

            NULL

        );$o$,
 $n$            'oku',

            0,

            NULL,

            v_slot

        );$n$], NULL);
SELECT pg_temp.v8h_yama('public.csr_bigbag_operator_satirlari(date,smallint,bigint)', '/*V8H:satirlar*/', ARRAY[
 $o$'teslim_durumu',t.teslim_durumu,'durum',b.durum,$o$,
 $n$'teslim_durumu',t.teslim_durumu,'durum',b.durum,'is_emri_no',t.is_emri_no /*V8H:satirlar*/,$n$], NULL);
SELECT pg_temp.v8h_yama('csr_hammadde.bigbag_amir_duzeltebilir(bigint)', '/*V8H:amirbb*/', ARRAY[
 $o$          AND k.vardiya = v_teslim.vardiya
          AND k.durum IN ($o$,
 $n$          AND k.vardiya = v_teslim.vardiya
          AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', v_teslim.is_emri_no) /*V8H:amirbb*/
          AND k.durum IN ($n$], NULL);
SELECT pg_temp.v8h_yama('public.csr_b5_numune_kaydet(bigint,bigint,text)', '/*V8H:numune*/', ARRAY[
 $o$AND k.uretim_gunu=t.uretim_gunu AND k.vardiya=t.vardiya AND k.durum IN ('ONAY_BEKLIYOR','ONAYLANDI'))$o$,
 $n$AND k.uretim_gunu=t.uretim_gunu AND k.vardiya=t.vardiya AND csr_hammadde.v8h_ayni_no(k.veri->'f'->>'is_emri_no', t.is_emri_no) /*V8H:numune*/ AND k.durum IN ('ONAY_BEKLIYOR','ONAYLANDI'))$n$], NULL);
SELECT pg_temp.v8h_yama('public.csr_uretim_api(text,jsonb)', '/*V8H:api*/', ARRAY[
 $o$    v_amir boolean;
$o$,
 $n$    v_amir boolean;
    v_emir bigint; /*V8H:api*/
$n$,
 $o$                k.onceki_onay_id

            FROM csr_hammadde.form_onay_kayitlari k$o$,
 $n$                k.onceki_onay_id,
                k.is_emri_id,
                k.veri->'f'->>'is_emri_no' AS is_emri_no

            FROM csr_hammadde.form_onay_kayitlari k$n$,
 $o$    -- Taslak islemleri
$o$,
 $n$    -- V8H: operatorun bu vardiyadaki taslaklari (is emri basina)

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
$n$,
 $o$        v_surum := coalesce(
            (p_parametre->>'surum')::bigint,0
        );

        IF v_form IS NULL$o$,
 $n$        v_surum := coalesce(
            (p_parametre->>'surum')::bigint,0
        );

        IF nullif(p_parametre->>'is_emri_id','') IS NOT NULL
           AND (p_parametre->>'is_emri_id') !~ '^[0-9]{1,18}$'
        THEN
            RAISE EXCEPTION 'Gecersiz is emri'
            USING ERRCODE = '22023';
        END IF;

        v_emir := nullif(p_parametre->>'is_emri_id','')::bigint;

        IF v_form IS NULL$n$,
 $o$                v_form,v_gun,v_vardiya,v_surum
            );$o$,
 $n$                v_form,v_gun,v_vardiya,v_surum,v_emir
            );$n$,
 $o$                WHEN 'taslak_temizle' THEN 'temizle'
            END,

            v_surum,
            p_parametre->'veri'
        );$o$,
 $n$                WHEN 'taslak_temizle' THEN 'temizle'
            END,

            v_surum,
            p_parametre->'veri',
            v_emir
        );$n$], NULL);

-- ---------------------------------------------------------------------------
-- 4. Yetkiler: yardimci fonksiyonlar istemciye acik degil
-- ---------------------------------------------------------------------------
DO $g$
DECLARE f text; r text;
BEGIN
  FOREACH f IN ARRAY ARRAY['csr_hammadde.d_form_emir(text,jsonb)', 'csr_hammadde.v8h_ayni_veri(text,jsonb,jsonb)', 'csr_hammadde.v8h_ayni_no(text,text)', 'csr_hammadde.v8h_satir_slot(uuid,date,smallint,uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, r); END IF;
    END LOOP;
  END LOOP;
END $g$;

-- ---------------------------------------------------------------------------
-- 5. Dogrulama
-- ---------------------------------------------------------------------------
DO $d$
DECLARE x record;
BEGIN
  FOR x IN SELECT * FROM (VALUES
    ('csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb,bigint)','/*V8H:taslak*/'),
    ('public.csr_15_taslak(text,date,smallint,text,bigint,jsonb)','/*V8H:slot0*/'),
    ('csr_hammadde.form_onaya_gonder(text,date,smallint,bigint,bigint)','/*V8H:gonder*/'),
    ('csr_hammadde.form_onay_akis_kontrol()','/*V8H:akis*/'),
    ('csr_hammadde.form_onay_zincir_kontrol()','/*V8H:zincir*/'),
    ('csr_hammadde.uretim_nihai_guvenlik_guard()','/*V8H:nihai*/'),
    ('csr_hammadde.form_yeniden_onaya_gonder(bigint,bigint)','/*V8H:yeniden*/'),
    ('csr_hammadde.form_duzeltme_yapabilir(bigint)','/*V8H:yapabilir*/'),
    ('csr_hammadde.form_duzeltme_taslak(bigint,text,bigint,jsonb)','/*V8H:duzeltme*/'),
    ('csr_hammadde.bigbag_form_mutabakat()','/*V8H:mutabakat*/'),
    ('csr_hammadde.form_uretim_aktar_test(bigint,text)','/*V8H:aktar*/'),
    ('public.csr_bigbag_uretim_kaydet(uuid,uuid,date,smallint,bigint)','/*V8H:bbkaydet*/'),
    ('public.csr_bigbag_uretim_kg_duzelt(bigint,bigint,bigint,text)','/*V8H:kgduzelt*/'),
    ('public.csr_bigbag_operator_satirlari(date,smallint,bigint)','/*V8H:satirlar*/'),
    ('csr_hammadde.bigbag_amir_duzeltebilir(bigint)','/*V8H:amirbb*/'),
    ('public.csr_b5_numune_kaydet(bigint,bigint,text)','/*V8H:numune*/'),
    ('public.csr_uretim_api(text,jsonb)','/*V8H:api*/')) v(fn, isaret) LOOP
    IF to_regprocedure(x.fn) IS NULL
       OR strpos(pg_get_functiondef(to_regprocedure(x.fn)), x.isaret) = 0 THEN
      RAISE EXCEPTION 'V8H dogrulama: % yamasi yok', x.fn;
    END IF;
  END LOOP;
  IF to_regprocedure('csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb)') IS NOT NULL
     OR to_regprocedure('csr_hammadde.form_onaya_gonder(text,date,smallint,bigint)') IS NOT NULL THEN
    RAISE EXCEPTION 'V8H dogrulama: eski imzali fonksiyon kalmis';
  END IF;
  IF pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'form_taslaklari_pkey'
       AND conrelid = 'csr_hammadde.form_taslaklari'::regclass))
     <> 'PRIMARY KEY (kullanici_uid, form_kodu, uretim_gunu, vardiya, is_emri_id)' THEN
    RAISE EXCEPTION 'V8H dogrulama: taslak anahtari';
  END IF;
  IF pg_get_indexdef('csr_hammadde.csr_form_bekleyen_onay_unique'::regclass) NOT LIKE '%vardiya, is_emri_id)%' THEN
    RAISE EXCEPTION 'V8H dogrulama: bekleyen onay indeksi';
  END IF;
  IF EXISTS (SELECT 1 FROM csr_hammadde.form_onay_kayitlari
             WHERE is_emri_id IS DISTINCT FROM csr_hammadde.d_form_emir(form_kodu, veri)) THEN
    RAISE EXCEPTION 'V8H dogrulama: onay is emri kolonu';
  END IF;
  IF EXISTS (SELECT 1 FROM csr_hammadde.form_taslaklari
             WHERE form_kodu NOT IN ('uretim_kayit','uretim_makina','uretim_hat_kontrol') AND is_emri_id <> 0) THEN
    RAISE EXCEPTION 'V8H dogrulama: Uretim disi taslak 0 slotunda degil';
  END IF;
END $d$;

NOTIFY pgrst, 'reload schema';

COMMIT;
SELECT 'CSR_V8H_IS_EMRI_FORM_OK' AS sonuc,
  (SELECT count(*) FROM csr_hammadde.form_taslaklari WHERE is_emri_id <> 0) AS is_emirli_taslak,
  (SELECT count(*) FROM csr_hammadde.form_onay_kayitlari WHERE is_emri_id <> 0) AS is_emirli_onay;
