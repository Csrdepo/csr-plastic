-- V8F4: amir vardiyasi yayinlanmis haftalik plandan okunur (YALNIZ YEREL). 12_ dosyasindan sonra calisir.
\set ON_ERROR_STOP 1
RESET ROLE;
-- Amir 2 ('1') personel_vardiyalari'nda YOK; bugunun vardiyasi once T (tatil) yayinlanir.
INSERT INTO csr_hammadde.haftalik_vardiya_planlari(hafta,plan,yayinlanan_plan,yayinlayan_uid,yayin_zamani,duzenleyen_uid)
 SELECT s.uretim_gunu-(extract(isodow FROM s.uretim_gunu)::int-1), j, j, '00000000-0000-0000-0000-00000000000b', now(), '00000000-0000-0000-0000-00000000000b'
 FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s, LATERAL (SELECT jsonb_build_array(jsonb_build_object('uid','00000000-0000-0000-0000-000000000001','gun',s.uretim_gunu,'kod','T'))) q(j);
SELECT test_yardim.bekle('V8F4: amir2 vardiya tablosunda yok', NOT EXISTS(SELECT 1 FROM csr_hammadde.personel_vardiyalari WHERE kullanici_uid='00000000-0000-0000-0000-000000000001'));
SELECT test_yardim.kim('1');
SELECT test_yardim.bekle('V8F4: planda T olan amir bekleyen gormez', jsonb_array_length(public.csr_15_forklift_kontrol_listesi('ONAY'))=0);
RESET ROLE;
UPDATE csr_hammadde.haftalik_vardiya_planlari SET yayinlanan_plan=(SELECT jsonb_build_array(jsonb_build_object('uid','00000000-0000-0000-0000-000000000001','gun',s.uretim_gunu,'kod',s.vardiya::text)) FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s);
SELECT test_yardim.kim('1');
SELECT test_yardim.bekle('V8F4: planda bu vardiyada olan amir bekleyeni gorur', jsonb_array_length(public.csr_15_forklift_kontrol_listesi('ONAY'))=1);
SELECT test_yardim.bekle('V8F4: planli amir onaylar', public.csr_15_forklift_kontrol_onay(gen_random_uuid(),(SELECT (x->>'id')::bigint FROM jsonb_array_elements(public.csr_15_forklift_kontrol_listesi('ONAY')) x),true,null)->>'durum'='ONAYLANDI');
SELECT test_yardim.hata('V8F4: dunku vardiyayi (planda yok) onaylayamaz', $$SELECT public.csr_15_forklift_kontrol_onay(gen_random_uuid(),test_yardim.fid('MAZOTLU','ATAŞMANLI',false),true,null)$$, 'yalnız o vardiyanın amiri');
RESET ROLE;
SELECT test_yardim.bekle('V8F4: yardimci fonksiyon oturumlu kullaniciya kapali', NOT has_function_privilege('authenticated','csr_hammadde.forklift_amir_vardiyada(uuid,date,smallint)','EXECUTE'));
SELECT 'V8F4_FORKLIFT_AMIR_PLAN_SENARYO_TAMAM';
