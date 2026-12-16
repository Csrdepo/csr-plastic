-- V8K: yeni is emri -> sisteme kayitli herkese bildirim (acan haric); bildirim hatasi is emrini engellemez.
\set ON_ERROR_STOP 1
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
-- Amir B'ye "Is emri: Olustur + duzenle" yetkisi (canlida vardiya amirlerinde var)
UPDATE csr_yetki_plan.plan_v1 SET icerik = jsonb_set(icerik, '{profiller}', (
  SELECT jsonb_agg(CASE WHEN x->>'uid' = '00000000-0000-0000-0000-00000000000b'
    THEN jsonb_set(x, '{ozet}', coalesce(x->'ozet', '{}'::jsonb) || '{"İş emri":"Oluştur + düzenle"}'::jsonb) ELSE x END)
  FROM jsonb_array_elements(icerik->'profiller') x)) WHERE surum = '20261128_v1';
-- Stok secimi vb. korumalar ayri testlerde; burada yalniz numara + V8K tetikleyicisi acik.
SET session_replication_role = origin;
ALTER TABLE public.is_emirleri DISABLE TRIGGER USER;
ALTER TABLE public.is_emirleri ENABLE TRIGGER csr_00_is_emri_otomatik_numara;
ALTER TABLE public.is_emirleri ENABLE TRIGGER csr_v8k_is_emri_bildirim;
DO $$
DECLARE v_id bigint; v_no text; n int; acan int; toplam int;
BEGIN
  SELECT count(*) INTO toplam FROM csr_yetki.atamalar a JOIN auth.users u ON u.id = a.kullanici_uid;
  INSERT INTO public.is_emirleri(tarih, urun_kodu, extruder_hatti, uretim_aktif)
  SELECT s.uretim_gunu, 'r-LDPE 2000', '9.EXTRUDER', false FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
  RETURNING id, is_emri_no INTO v_id, v_no;
  SELECT count(*) INTO n FROM public.csr_bildirimler WHERE olay = 'is_emri' AND ariza_id = v_id::text;
  SELECT count(*) INTO acan FROM public.csr_bildirimler WHERE olay = 'is_emri' AND ariza_id = v_id::text AND alici = '00000000-0000-0000-0000-00000000000b';
  PERFORM test_yardim.bekle('V8K: is emri kaydedildi ve numara aldi ('||coalesce(v_no,'-')||')', v_no LIKE 'L-%');
  PERFORM test_yardim.bekle('V8K: herkese bildirim (acan haric) '||n||'/'||(toplam-1), n = toplam - 1 AND n > 0);
  PERFORM test_yardim.bekle('V8K: acan amire bildirim gitmez', acan = 0);
  PERFORM test_yardim.bekle('V8K: baslikta numara ve urun var',
    (SELECT bool_and(baslik LIKE 'Yeni iş emri: '||v_no||' · r-LDPE 2000 · 9.EXTRUDER%') FROM public.csr_bildirimler WHERE olay='is_emri' AND ariza_id = v_id::text));
END $$;
-- Bildirim yazilamasa da is emri kaydedilir
ALTER TABLE public.csr_bildirimler ADD CONSTRAINT t_v8k_engel CHECK (olay <> 'is_emri') NOT VALID;
DO $$
DECLARE v_id bigint;
BEGIN
  INSERT INTO public.is_emirleri(tarih, urun_kodu, extruder_hatti, uretim_aktif)
  SELECT s.uretim_gunu, 'r-LDPE 2000', '9.EXTRUDER', false FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s RETURNING id INTO v_id;
  PERFORM test_yardim.bekle('V8K: bildirim hatasinda is emri yine kaydedilir', v_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.csr_bildirimler WHERE olay='is_emri' AND ariza_id = v_id::text));
END $$;
ALTER TABLE public.csr_bildirimler DROP CONSTRAINT t_v8k_engel;
ALTER TABLE public.is_emirleri ENABLE TRIGGER USER;
-- Alici kendi bildirimini gorur, baskasininkini goremez
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8K: operator kendi is emri bildirimini gorur', (SELECT count(*) FROM public.csr_bildirimler WHERE olay='is_emri') >= 1
  AND (SELECT bool_and(alici = auth.uid()) FROM public.csr_bildirimler));
RESET ROLE;
SET session_replication_role = replica;
DELETE FROM public.is_emirleri WHERE extruder_hatti = '9.EXTRUDER';
SET session_replication_role = origin;
SELECT 'SENARYO V8K BITTI';
