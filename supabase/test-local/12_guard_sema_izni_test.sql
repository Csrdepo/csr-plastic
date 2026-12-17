\set ON_ERROR_STOP 0
BEGIN;
CREATE OR REPLACE FUNCTION public.csr_14b6b_bigbag_guard() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $g$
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
        

        IF NOT (genel OR sinirli OR coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, NULL), false) /*V8I:bolge*/)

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
$g$;
SELECT 'canli md5', md5(prosrc) FROM pg_proc WHERE oid='public.csr_14b6b_bigbag_guard'::regproc;
ALTER TABLE public.bigbag_kayitlari ADD COLUMN IF NOT EXISTS lazer_filtre_elek text; ALTER TABLE public.bigbag_kayitlari DISABLE TRIGGER csr_15e4_planli_operasyon_guard;
CREATE OR REPLACE FUNCTION public.csr_operasyon_erisebilir() RETURNS boolean LANGUAGE sql AS 'select true';
INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,uretim_tarihi,kaynak,durum,bigbag_bolgesi) VALUES ('TST1',1000,'r-LDPE 1000','2026-10-01','ESKİ STOK (DEVİR)','DEPO SEVK','D1-B1-1-A');
GRANT USAGE ON SCHEMA public, auth TO authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated; GRANT SELECT, UPDATE ON public.bigbag_kayitlari TO authenticated;
\echo ==== ONCE (canli hali)
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','ec343d03-cdb8-4bbd-b669-9bcc83ddbc02',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'alperen numune: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','ec343d03-cdb8-4bbd-b669-9bcc83ddbc02',true);
UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='D1-B1-2-A' WHERE seri_no='TST1'; SELECT 'alperen bolge: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','6b295e4d-585c-441f-acfb-d9f6b4484375',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'ebrar numune: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','6b295e4d-585c-441f-acfb-d9f6b4484375',true);
UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='D1-B1-2-A' WHERE seri_no='TST1'; SELECT 'ebrar bolge (red beklenir): OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','be7c1bad-89b8-4db1-a4c0-c79940c4ed05',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'forklift numune (red beklenir): OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET miktar=999, bigbag_bolgesi='D1-B1-3-A' WHERE seri_no='TST1'; SELECT 'genel kg+bolge: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET durum='SATILDI', musteri='TEST', satis_tarihi=current_date WHERE seri_no='TST1'; SELECT 'genel durum SATILDI: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET durum='AGROMELDEN BESLEME' WHERE seri_no='TST1'; SELECT 'genel AGROMEL: OK'; RESET ROLE; ROLLBACK TO s;

-- CSR 12: BigBag guard'larında "permission denied for schema csr_hammadde" düzeltmesi.
-- Sebep: SECURITY INVOKER trigger fonksiyonları IF ifadesinin TAMAMINI planlar; ifadede
-- csr_hammadde.* geçince authenticated rolü (şemaya USAGE yok) hata alır — kısa devre fark etmez.
-- V8I (16.12) sonrası: Depo kartında foto/konum/kg/ürün değişikliği, KARANTINA dışı durum değişikliği
-- ve AGROMELDEN BESLEME geçişi herkes için bu hatayı veriyordu.
-- Düzeltme: csr_hammadde çağrıları iç içe IF'e alındı; yalnız gerçekten gerektiğinde (SECURITY DEFINER
-- bağlamı, current_user = postgres) değerlendirilir. Yetki kuralları AYNI.

DO $kontrol$
BEGIN
  IF (SELECT md5(replace(prosrc, E'\r', '')) FROM pg_proc WHERE oid = 'public.csr_14b6b_bigbag_guard'::regproc)
     IS DISTINCT FROM '6dfb37b6489de97c51779d521a4cca91' THEN
    RAISE EXCEPTION 'csr_14b6b_bigbag_guard beklenen sürüm değil; hiçbir şey değişmedi.';
  END IF;
END
$kontrol$;

CREATE OR REPLACE FUNCTION public.csr_14b6b_bigbag_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $g$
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
        

        -- CSR 12: csr_hammadde yalnız gerektiğinde (SECURITY DEFINER bağlamında) değerlendirilir.
        IF NOT (genel OR sinirli) THEN
        IF current_user <> 'postgres' THEN
            RAISE EXCEPTION 'Kilo, ürün veya bölge düzenleme yetkiniz yok.'
            USING ERRCODE = '42501';
        ELSIF NOT coalesce(csr_hammadde.v8i_iade_izinli(OLD.id, NULL), false) /*V8I:bolge*/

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
        -- CSR 12: foto yetkilisi csr_hammadde'ye hiç dokunmaz.
        IF NOT foto THEN
            IF current_user <> 'postgres' THEN
                RAISE EXCEPTION 'Numune fotoğrafı düzenleme yetkiniz yok.'
                USING ERRCODE = '42501';
            ELSIF NOT coalesce(csr_hammadde.bigbag_numune_izinli(OLD.id, NEW.numune_gorsel),false) THEN
                RAISE EXCEPTION 'Numune fotoğrafı düzenleme yetkiniz yok.'
                USING ERRCODE = '42501';
            END IF;
        END IF;
    END IF;

    RETURN NEW;

END;
$g$;

CREATE FUNCTION pg_temp.csr12_yama(p_fn text, p_eski text, p_yeni text) RETURNS void LANGUAGE plpgsql AS $y$
DECLARE f oid := p_fn::regprocedure; d text; n int; acl text;
BEGIN
  SELECT pg_get_functiondef(f), coalesce(proacl::text, 'NULL') INTO d, acl FROM pg_proc WHERE oid = f;
  n := (length(d) - length(replace(d, p_eski, ''))) / length(p_eski);
  IF n <> 1 THEN
    RAISE EXCEPTION 'CSR 12: % içinde beklenen metin % kez bulundu; hiçbir şey değişmedi.', p_fn, n;
  END IF;
  EXECUTE replace(d, p_eski, p_yeni);
  IF (SELECT coalesce(proacl::text, 'NULL') FROM pg_proc WHERE oid = f) IS DISTINCT FROM acl THEN
    RAISE EXCEPTION 'CSR 12: % yetkileri değişti; geri alındı.', p_fn;
  END IF;
END
$y$;

-- Satış guard: KARANTINA kontrolü yalnız KARANTINA geçişinde planlanır.
SELECT pg_temp.csr12_yama('public.csr_03c3b_satis_guard()',
  $o$IF (NEW.durum = 'KARANTINA' OR OLD.durum = 'KARANTINA') AND NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, NULL), false) THEN RAISE EXCEPTION 'Karantina durumu yalniz iade islemiyle degisir.' USING ERRCODE = '42501'; END IF;$o$,
  $n$IF (NEW.durum = 'KARANTINA' OR OLD.durum = 'KARANTINA') THEN /*CSR12*/ IF NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, NULL), false) THEN RAISE EXCEPTION 'Karantina durumu yalniz iade islemiyle degisir.' USING ERRCODE = '42501'; END IF; END IF;$n$);

-- Agromel guard: iade izni yalnız listede olmayan kullanıcıda kontrol edilir.
SELECT pg_temp.csr12_yama('public.csr_03c3a_agro_guard()',
  $o$ELSIF NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, 'KARAR'), false) /*V8I:agro*/ AND auth.uid() NOT IN ($o$,
  $n$ELSIF /*V8I:agro*/ /*CSR12*/ auth.uid() NOT IN ($n$);
SELECT pg_temp.csr12_yama('public.csr_03c3a_agro_guard()',
  $o$::uuid) THEN RAISE EXCEPTION 'Agromelden Besleme yetkiniz yok' USING ERRCODE='42501';$o$,
  $n$::uuid) THEN IF current_user <> 'postgres' OR NOT coalesce(csr_hammadde.v8i_iade_izinli(NEW.id, 'KARAR'), false) THEN RAISE EXCEPTION 'Agromelden Besleme yetkiniz yok' USING ERRCODE='42501'; END IF;$n$);

SELECT 'CSR_12_OK' AS sonuc,
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.csr_14b6b_bigbag_guard'::regproc) AS guard_definer,
  (SELECT count(*) FROM pg_proc WHERE oid IN ('public.csr_03c3b_satis_guard'::regproc, 'public.csr_03c3a_agro_guard'::regproc)
     AND prosrc LIKE '%CSR12%') AS yamali_guard;


\echo ==== SONRA (CSR 12)
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','ec343d03-cdb8-4bbd-b669-9bcc83ddbc02',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'alperen numune: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','ec343d03-cdb8-4bbd-b669-9bcc83ddbc02',true);
UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='D1-B1-2-A' WHERE seri_no='TST1'; SELECT 'alperen bolge: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','6b295e4d-585c-441f-acfb-d9f6b4484375',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'ebrar numune: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','6b295e4d-585c-441f-acfb-d9f6b4484375',true);
UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='D1-B1-2-A' WHERE seri_no='TST1'; SELECT 'ebrar bolge (red beklenir): OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','be7c1bad-89b8-4db1-a4c0-c79940c4ed05',true);
UPDATE public.bigbag_kayitlari SET numune_gorsel='numune/yeni.jpg' WHERE seri_no='TST1'; SELECT 'forklift numune (red beklenir): OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET miktar=999, bigbag_bolgesi='D1-B1-3-A' WHERE seri_no='TST1'; SELECT 'genel kg+bolge: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET durum='SATILDI', musteri='TEST', satis_tarihi=current_date WHERE seri_no='TST1'; SELECT 'genel durum SATILDI: OK'; RESET ROLE; ROLLBACK TO s;
SAVEPOINT s; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','f64098e8-ab1a-4500-9b50-e867b80567ea',true);
UPDATE public.bigbag_kayitlari SET durum='AGROMELDEN BESLEME' WHERE seri_no='TST1'; SELECT 'genel AGROMEL: OK'; RESET ROLE; ROLLBACK TO s;

ROLLBACK;
