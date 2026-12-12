-- YALNIZ YEREL TEST verisi. Gercek Supabase projesinde CALISTIRMAYIN.
-- Test kullanicilari: a=operator, b=vardiya amiri, c=depo operatoru, d=ikinci operator
INSERT INTO auth.users(id,email) VALUES
 ('00000000-0000-0000-0000-00000000000a','op@test'),('00000000-0000-0000-0000-00000000000b','amir@test'),
 ('00000000-0000-0000-0000-00000000000c','depo@test'),('00000000-0000-0000-0000-00000000000d','op2@test');
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES
 ('uretim_operatoru','Uretim operatoru','{uretim_yaz}'),('vardiya_amiri','Vardiya amiri','{operasyon_duzelt,uretim_yaz}'),
 ('depo_operatoru','Depo operatoru','{depo_yaz}');
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-00000000000a','Op A','uretim_operatoru'),('00000000-0000-0000-0000-00000000000b','Amir B','vardiya_amiri'),
 ('00000000-0000-0000-0000-00000000000c','Depo C','depo_operatoru'),('00000000-0000-0000-0000-00000000000d','Op D','uretim_operatoru');
INSERT INTO csr_yetki_plan.plan_v1(surum,icerik) VALUES('20261128_v1',jsonb_build_object('profiller',
 jsonb_build_array(jsonb_build_object('uid','00000000-0000-0000-0000-00000000000a'),jsonb_build_object('uid','00000000-0000-0000-0000-00000000000b'),
 jsonb_build_object('uid','00000000-0000-0000-0000-00000000000c'),jsonb_build_object('uid','00000000-0000-0000-0000-00000000000d'))));
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid,baslangic,bitis,gerekce,yapan_uid)
 SELECT u, now()-interval '1 hour', now()+interval '20 hours','test',u FROM unnest(ARRAY['00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000d']::uuid[]) u;
INSERT INTO csr_hammadde.personel_vardiyalari(kullanici_uid,uretim_gunu,vardiya)
 SELECT u, s.uretim_gunu, s.vardiya FROM unnest(ARRAY['00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000d']::uuid[]) u, csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
INSERT INTO csr_hammadde.bigbag_teslim_yetkileri(kullanici_uid) VALUES('00000000-0000-0000-0000-00000000000c');
INSERT INTO csr_hammadde.bigbag_uretim_ayar(id,aktif) VALUES(1,true) ON CONFLICT (id) DO UPDATE SET aktif=true;
INSERT INTO csr_hammadde.d_urun_kodlari(kod,ara) VALUES('ARA-GAZ',true),('ARA-RENK',true),('CSR-100',false);
-- Depo genel kullanicisi: csr_14b6b_bigbag_guard bolge yazmayi sabit UUID listesiyle sinirliyor.
INSERT INTO auth.users(id,email) VALUES('f64098e8-ab1a-4500-9b50-e867b80567ea','depo-genel@test');
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES('f64098e8-ab1a-4500-9b50-e867b80567ea','Depo Genel','depo_operatoru');
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"f64098e8-ab1a-4500-9b50-e867b80567ea"}]'::jsonb);
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid,baslangic,bitis,gerekce,yapan_uid) VALUES('f64098e8-ab1a-4500-9b50-e867b80567ea',now()-interval '1 hour',now()+interval '20 hours','test','f64098e8-ab1a-4500-9b50-e867b80567ea');
INSERT INTO csr_hammadde.bigbag_teslim_yetkileri(kullanici_uid) VALUES('f64098e8-ab1a-4500-9b50-e867b80567ea');

-- V8E4: aktif vardiya gunu icin iki uretim is emri (yalniz yerel test; tetikleyiciler atlanir)
SET session_replication_role = replica;
INSERT INTO public.is_emirleri(is_emri_no,tarih,uretim_aktif,urun_kodu,extruder_hatti)
 SELECT x.no, s.uretim_gunu, true, 'CSR-100', x.hat FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s,
  (VALUES ('TEST-1','1.EXTRUDER'),('TEST-2','2.EXTRUDER')) x(no,hat);
SET session_replication_role = origin;
