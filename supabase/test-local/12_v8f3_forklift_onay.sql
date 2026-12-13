-- V8F3 forklift formu amir onayi + arsiv senaryosu (YALNIZ YEREL). 11_ dosyasindan sonra calisir.
\set ON_ERROR_STOP 1
RESET ROLE;
-- 1 = vardiyada olmayan ikinci amir, 2 = bakim sefi (arsiv okur)
INSERT INTO auth.users(id,email) VALUES('00000000-0000-0000-0000-000000000001','amir2@test'),('00000000-0000-0000-0000-000000000002','bakimsef@test');
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES('bakim_sefi','Bakim sefi','{}') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES('00000000-0000-0000-0000-000000000001','Amir 2','vardiya_amiri'),('00000000-0000-0000-0000-000000000002','Bakim Sef','bakim_sefi');
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"00000000-0000-0000-0000-000000000001"},{"uid":"00000000-0000-0000-0000-000000000002"}]'::jsonb);
CREATE TABLE test_yardim.form AS
 SELECT k.id, f.arac_adi, k.atasman, k.uretim_gunu=s.uretim_gunu AS bugun FROM csr_hammadde.forklift_form_kayitlari k JOIN csr_hammadde.forkliftler f ON f.id=k.forklift_id, csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
GRANT SELECT ON test_yardim.form TO authenticated;
CREATE FUNCTION test_yardim.fid(p_arac text, p_at text, p_bugun boolean DEFAULT true) RETURNS bigint LANGUAGE sql AS $$ SELECT id FROM test_yardim.form WHERE arac_adi=p_arac AND atasman=p_at AND bugun=p_bugun $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;

SELECT test_yardim.bekle('V8F3: 3 form, hepsi BEKLIYOR', (SELECT count(*)=3 AND bool_and(onay_durumu='BEKLIYOR') FROM csr_hammadde.forklift_form_kayitlari));
SELECT test_yardim.bekle('V8F3: anon onay/liste cagiramaz', NOT has_function_privilege('anon','public.csr_15_forklift_kontrol_onay(uuid,bigint,boolean,text)','EXECUTE') AND NOT has_function_privilege('anon','public.csr_15_forklift_kontrol_listesi(text,date,date,bigint,integer,bigint)','EXECUTE'));

SELECT test_yardim.kim('e');
SELECT test_yardim.bekle('operator kendi vardiya formlarini gorur (2) ve sorulari', (SELECT count(*)=2 AND bool_and(x->>'onay_durumu'='BEKLIYOR') AND sum(jsonb_array_length(x->'maddeler'))=19+18 FROM jsonb_array_elements(public.csr_15_forklift_kontrol_listesi('BENIM')) x));
SELECT test_yardim.hata('operator onaylayamaz', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('ELEKTRIKLI BICAKLI','BIÇAKLI'),true,null)$$, 'Yetkisiz');
SELECT test_yardim.hata('operator onay listesi goremez', $$SELECT public.csr_15_forklift_kontrol_listesi('ONAY')$$, 'Yetkisiz');
SELECT test_yardim.hata('operator arsiv goremez', $$SELECT public.csr_15_forklift_kontrol_listesi('ARSIV',current_date-1,current_date+1)$$, 'Yetkisiz');

SELECT test_yardim.kim('1');
SELECT test_yardim.bekle('vardiyada olmayan amir bekleyen gormez', jsonb_array_length(public.csr_15_forklift_kontrol_listesi('ONAY'))=0);
SELECT test_yardim.hata('vardiyada olmayan amir onaylayamaz', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('ELEKTRIKLI BICAKLI','BIÇAKLI'),true,null)$$, 'yalnız o vardiyanın amiri');

SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('vardiya amiri bugunun 2 bekleyenini gorur (dunku yok)', (SELECT count(*)=2 FROM jsonb_array_elements(public.csr_15_forklift_kontrol_listesi('ONAY')) x));
SELECT test_yardim.hata('dunku vardiyanin formunu onaylayamaz', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('MAZOTLU','ATAŞMANLI',false),true,null)$$, 'yalnız o vardiyanın amiri');
SELECT test_yardim.bekle('amir elektrikliyi onaylar', public.csr_15_forklift_kontrol_onay('22222222-2222-2222-2222-222222222222',test_yardim.fid('ELEKTRIKLI BICAKLI','BIÇAKLI'),true,null)->>'durum'='ONAYLANDI');
SELECT test_yardim.bekle('ayni onay tekrar ayni sonuc', public.csr_15_forklift_kontrol_onay('22222222-2222-2222-2222-222222222222',test_yardim.fid('ELEKTRIKLI BICAKLI','BIÇAKLI'),true,null)->>'durum'='ONAYLANDI');
SELECT test_yardim.hata('onayli form geri gonderilemez', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('ELEKTRIKLI BICAKLI','BIÇAKLI'),false,'yanlis')$$, 'zaten onaylanmış');
SELECT test_yardim.hata('gerekcesiz geri gonderilemez', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('MAZOTLU','BIÇAKLI'),false,'  ')$$, 'gerekçesi zorunludur');
SELECT test_yardim.bekle('amir mazotluyu gerekceyle geri gonderir', public.csr_15_forklift_kontrol_onay('33333333-3333-3333-3333-333333333333',test_yardim.fid('MAZOTLU','BIÇAKLI'),false,'Saat sayacı yanlış yazılmış')->>'durum'='GERI_GONDERILDI');
SELECT test_yardim.bekle('ayni geri gonderme tekrar ayni sonuc', public.csr_15_forklift_kontrol_onay('33333333-3333-3333-3333-333333333333',test_yardim.fid('MAZOTLU','BIÇAKLI'),false,'Saat sayacı yanlış yazılmış')->>'durum'='GERI_GONDERILDI');
SELECT test_yardim.hata('geri gonderilen onaylanamaz', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('MAZOTLU','BIÇAKLI'),true,null)$$, 'geri gönderilmiş');
SELECT test_yardim.bekle('onay listesi bosaldi', jsonb_array_length(public.csr_15_forklift_kontrol_listesi('ONAY'))=0);

SELECT test_yardim.kim('e');
SELECT test_yardim.bekle('operator geri gonderilen gerekceyi gorur', (SELECT count(*)=1 FROM jsonb_array_elements(public.csr_15_forklift_kontrol_listesi('BENIM')) x WHERE x->>'iptal_gerekcesi'='Saat sayacı yanlış yazılmış' AND x->>'iptal_eden'='Amir B'));
SELECT test_yardim.bekle('geri gonderilen arac yeniden doldurulabilir', (SELECT NOT (x->>'vardiya_kontrolu_var')::boolean FROM jsonb_array_elements(public.csr_15_forklift_durumlari()) x WHERE x->>'arac_adi'='MAZOTLU'));
SELECT test_yardim.bekle('operator formu yeniden doldurur', public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI'),1252,null)->>'sonuc'='UYGUN');

SELECT test_yardim.kim('2');
SELECT test_yardim.bekle('bakim sefi arsivde yalniz onaylilari gorur', (SELECT count(*)=1 AND bool_and(x->>'arac_adi'='ELEKTRIKLI BICAKLI' AND x->>'onaylayan'='Amir B' AND x->>'sonuc'='UYGUN_DEGIL' AND jsonb_array_length(x->'maddeler')=18) FROM jsonb_array_elements(public.csr_15_forklift_kontrol_listesi('ARSIV',current_date-3,current_date+3)) x));
SELECT test_yardim.hata('arsiv tarih araligi zorunlu', $$SELECT public.csr_15_forklift_kontrol_listesi('ARSIV')$$, 'tarih aralığı');
SELECT test_yardim.hata('arsiv en fazla 1 yil', $$SELECT public.csr_15_forklift_kontrol_listesi('ARSIV',current_date-400,current_date)$$, 'tarih aralığı');
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('uretim operatoru arsiv goremez', $$SELECT public.csr_15_forklift_kontrol_listesi('ARSIV',current_date-3,current_date+3)$$, 'Yetkisiz');
RESET ROLE;
SELECT test_yardim.bekle('kayit tutarli: 1 onayli, 1 geri gonderilen, 2 bekleyen', (SELECT count(*) FILTER (WHERE onay_durumu='ONAYLANDI')=1 AND count(*) FILTER (WHERE iptal_zamani IS NOT NULL)=1 AND count(*) FILTER (WHERE onay_durumu='BEKLIYOR' AND iptal_zamani IS NULL)=2 FROM csr_hammadde.forklift_form_kayitlari));
SELECT 'V8F3_FORKLIFT_ONAY_SENARYO_TAMAM';
