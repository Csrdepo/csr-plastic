-- V8F1 forklift vardiya kontrol formu senaryosu (YALNIZ YEREL). 10_ dosyasindaki test_yardim fonksiyonlarini kullanir.
\set ON_ERROR_STOP 1
RESET ROLE;
-- e = forklift operatoru (aktif vardiyada), f = vardiyasi olmayan forklift operatoru
INSERT INTO auth.users(id,email) VALUES('00000000-0000-0000-0000-00000000000e','Fk@Test'),('00000000-0000-0000-0000-00000000000f','fk2@test');
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES('forklift_operatoru','Forklift operatoru','{}') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES('00000000-0000-0000-0000-00000000000e','Fk E','forklift_operatoru'),('00000000-0000-0000-0000-00000000000f','Fk F','forklift_operatoru');
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"00000000-0000-0000-0000-00000000000e"},{"uid":"00000000-0000-0000-0000-00000000000f"}]'::jsonb);
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid,baslangic,bitis,gerekce,yapan_uid) VALUES('00000000-0000-0000-0000-00000000000e',now()-interval '1 hour',now()+interval '20 hours','test','00000000-0000-0000-0000-00000000000e');
INSERT INTO csr_hammadde.personel_vardiyalari(kullanici_uid,uretim_gunu,vardiya) SELECT '00000000-0000-0000-0000-00000000000e',s.uretim_gunu,s.vardiya FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
DELETE FROM csr_hammadde.forkliftler;
INSERT INTO csr_hammadde.forkliftler(arac_adi,enerji_turu,degisebilir_atasman,mevcut_atasman) VALUES
 ('MAZOTLU','MAZOT',true,'BIÇAKLI'),('ELEKTRIKLI BICAKLI','ELEKTRİK',false,'BIÇAKLI'),('ELEKTRIKLI ATASMANLI','ELEKTRİK',false,'ATAŞMANLI');
CREATE TABLE test_yardim.fk AS SELECT id, arac_adi FROM csr_hammadde.forkliftler;
GRANT SELECT ON test_yardim.fk TO authenticated;
-- Verilen aracin sorulari icin cevap olusturur: hepsi sorunsuz, istenirse bir kod ters cevaplanir.
CREATE FUNCTION test_yardim.cevap(p_arac text, p_at text, p_ters text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
 SELECT jsonb_object_agg(m->>'kod', CASE WHEN m->>'kod'=p_ters THEN NOT (m->>'dogru')::boolean ELSE (m->>'dogru')::boolean END)
 FROM csr_hammadde.forklift_form_sablonlari t, jsonb_array_elements(t.maddeler) m, csr_hammadde.forkliftler f
 WHERE t.aktif AND t.tur='VARDIYA_KONTROL' AND f.arac_adi=p_arac AND (m->>'enerji' IS NULL OR m->>'enerji'=f.enerji_turu) AND (m->>'atasman' IS NULL OR m->>'atasman'=p_at) $$;
CREATE FUNCTION test_yardim.id(p text) RETURNS bigint LANGUAGE sql AS $$ SELECT id FROM test_yardim.fk WHERE arac_adi=p $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;

SELECT test_yardim.bekle('tek aktif sablon, 23 madde', (SELECT count(*)=1 AND max(jsonb_array_length(maddeler))=23 FROM csr_hammadde.forklift_form_sablonlari WHERE aktif AND tur='VARDIYA_KONTROL'));
SELECT test_yardim.bekle('mazotlu bicakli 19 soru', (SELECT count(*)=19 FROM jsonb_object_keys(test_yardim.cevap('MAZOTLU','BIÇAKLI'))));
SELECT test_yardim.bekle('elektrikli bicakli 18 soru', (SELECT count(*)=18 FROM jsonb_object_keys(test_yardim.cevap('ELEKTRIKLI BICAKLI','BIÇAKLI'))));
SELECT test_yardim.bekle('elektrikli atasmanli 18 soru, catal yok', (SELECT count(*)=18 AND NOT bool_or(k='catal_durumu') AND bool_or(k='atasman_sorun') FROM jsonb_object_keys(test_yardim.cevap('ELEKTRIKLI ATASMANLI','ATAŞMANLI')) k));
SELECT test_yardim.bekle('authenticated kaydet calistirabilir', has_function_privilege('authenticated','public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text)','EXECUTE'));
SELECT test_yardim.bekle('anon calistiramaz', NOT has_function_privilege('anon','public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text)','EXECUTE'));
SELECT test_yardim.bekle('eski form_kaydet kapali kaldi', NOT has_function_privilege('authenticated','public.csr_15_forklift_form_kaydet(uuid,bigint,bigint,jsonb,numeric)','EXECUTE'));

-- Yetki ve vardiya
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('uretim operatoru yazamaz', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI'),10,null)$$, 'Yetkisiz');
SELECT test_yardim.kim('f');
SELECT test_yardim.hata('vardiyasiz operator yazamaz', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI'),10,null)$$, 'Aktif vardiya');
SELECT test_yardim.kim('e');
SELECT test_yardim.bekle('operator sablonu okur', jsonb_array_length(public.csr_15_forklift_sablonlari_oku())=1);
SELECT test_yardim.hata('mazotluda kafa secilmeli', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),null,test_yardim.cevap('MAZOTLU','BIÇAKLI'),10,null)$$, 'kafa seçilmelidir');
SELECT test_yardim.hata('eksik cevap', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI')-'korna_isik',10,null)$$, 'Evet / Hayır');
SELECT test_yardim.hata('baska kafanin sorusu fazladan', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI')||'{"atasman_sorun":false}',10,null)$$, 'Evet / Hayır');
SELECT test_yardim.hata('saat sayaci zorunlu', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI'),null,null)$$, 'saat sayacı');
SELECT test_yardim.hata('sabit kafa degistirilemez', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('ELEKTRIKLI BICAKLI'),'ATAŞMANLI',test_yardim.cevap('ELEKTRIKLI BICAKLI','ATAŞMANLI'),10,null)$$, 'değiştirilemez');

-- Mazotlu: ATASMANLI secilir, hepsi sorunsuz -> UYGUN, arac kafasi guncellenir, ariza yok
SELECT test_yardim.bekle('mazotlu ataşmanlı UYGUN', public.csr_15_forklift_kontrol_kaydet('11111111-1111-1111-1111-111111111111',test_yardim.id('MAZOTLU'),'ATAŞMANLI',test_yardim.cevap('MAZOTLU','ATAŞMANLI'),1250.5,'  ')->>'sonuc'='UYGUN');
SELECT test_yardim.bekle('ayni istek tekrar ayni sonucu verir', public.csr_15_forklift_kontrol_kaydet('11111111-1111-1111-1111-111111111111',test_yardim.id('MAZOTLU'),'ATAŞMANLI',test_yardim.cevap('MAZOTLU','ATAŞMANLI'),1250.5,null)->>'sonuc'='UYGUN');
SELECT test_yardim.hata('ayni vardiya ikinci form', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'ATAŞMANLI',test_yardim.cevap('MAZOTLU','ATAŞMANLI'),1260,null)$$, 'zaten doldurulmuş');
-- Elektrikli bicakli: lastik deformasyon EVET -> UYGUN_DEGIL + ariza
SELECT test_yardim.bekle('V8F2: elektrikli UYGUN DEĞİL, arıza açılmaz', (SELECT x->>'sonuc'='UYGUN_DEGIL' AND x->>'ariza_id' IS NULL FROM (SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('ELEKTRIKLI BICAKLI'),null,test_yardim.cevap('ELEKTRIKLI BICAKLI','BIÇAKLI','lastik_deformasyon'),300,'Sol ön lastik yarık') x) q));
SELECT test_yardim.bekle('durum ekrani kontrol var gosterir', (SELECT bool_and((x->>'kontrol_sablonu_var')::boolean) AND count(*) FILTER (WHERE (x->>'vardiya_kontrolu_var')::boolean)=2 FROM jsonb_array_elements(public.csr_15_forklift_durumlari()) x));

RESET ROLE;
SELECT test_yardim.bekle('mazotlu kafa ATASMANLI oldu + olay', (SELECT mevcut_atasman='ATAŞMANLI' FROM csr_hammadde.forkliftler WHERE arac_adi='MAZOTLU') AND (SELECT count(*)=1 FROM csr_hammadde.forklift_olaylari WHERE tur='ATASMAN'));
SELECT test_yardim.bekle('uygun formda ariza yok, not bos', (SELECT ariza_id IS NULL AND notlar IS NULL AND atasman='ATAŞMANLI' AND saat_sayaci=1250.5 FROM csr_hammadde.forklift_form_kayitlari WHERE istek_id='11111111-1111-1111-1111-111111111111'));
SELECT test_yardim.bekle('V8F2: bakim ariza tablosuna kayit yok', (SELECT count(*)=0 FROM public.bakim_ariza_kayitlari));
SELECT test_yardim.bekle('V8F2: uygun degil form not ve sonucla kayitli', (SELECT count(*)=1 FROM csr_hammadde.forklift_form_kayitlari WHERE sonuc='UYGUN_DEGIL' AND ariza_id IS NULL AND notlar='Sol ön lastik yarık'));
-- Saat sayaci geri gidemez: mazotlu icin onceki form 1250.5; formu iptal etmeden baska vardiya taklidi
INSERT INTO csr_hammadde.personel_vardiyalari(kullanici_uid,uretim_gunu,vardiya) SELECT '00000000-0000-0000-0000-00000000000e',s.uretim_gunu-1,s.vardiya FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
UPDATE csr_hammadde.forklift_form_kayitlari SET uretim_gunu=uretim_gunu-1 WHERE istek_id='11111111-1111-1111-1111-111111111111';
SELECT test_yardim.kim('e');
SELECT test_yardim.hata('sayac onceki olcumden dusuk olamaz', $$SELECT public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'ATAŞMANLI',test_yardim.cevap('MAZOTLU','ATAŞMANLI'),1200,null)$$, 'düşük olamaz');
SELECT test_yardim.bekle('mazotlu bicakli 2. form UYGUN, kafa geri doner', public.csr_15_forklift_kontrol_kaydet(gen_random_uuid(),test_yardim.id('MAZOTLU'),'BIÇAKLI',test_yardim.cevap('MAZOTLU','BIÇAKLI'),1251,null)->>'sonuc'='UYGUN');
RESET ROLE;
SELECT test_yardim.bekle('kafa tekrar BICAKLI, 2 olay', (SELECT mevcut_atasman='BIÇAKLI' FROM csr_hammadde.forkliftler WHERE arac_adi='MAZOTLU') AND (SELECT count(*)=2 FROM csr_hammadde.forklift_olaylari WHERE tur='ATASMAN'));
SELECT 'V8F1_FORKLIFT_SENARYO_TAMAM';
