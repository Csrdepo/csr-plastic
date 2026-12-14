-- V8G4: silo + dolum istasyonu BigBag formları ve onayı (YALNIZ YEREL).
\set ON_ERROR_STOP 1
RESET ROLE;
INSERT INTO auth.users(id,email) VALUES('46b96ea8-e258-46eb-afcf-3e9a69bf3a49','depo@test'),('00000000-0000-0000-0000-000000000005','silo@test') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES('depo_sefi','Depo sefi','{depo_yaz}') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES('46b96ea8-e258-46eb-afcf-3e9a69bf3a49','Depo Sefi','depo_sefi'),('00000000-0000-0000-0000-000000000005','Silo Op','depo_operatoru') ON CONFLICT DO NOTHING;
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"46b96ea8-e258-46eb-afcf-3e9a69bf3a49"},{"uid":"00000000-0000-0000-0000-000000000005"}]'::jsonb);
-- Test verisi: 2 silo BigBag (vardiya 1 ve 2, aynı gün) + 2 hat BigBag (vardiya 1) + 1 iptal; tetikleyiciler kapalı.
SET session_replication_role = replica;
INSERT INTO public.bigbag_kayitlari(id,seri_no,bigbag_no,miktar,urun_kodu,is_emri,kaynak,durum,uretim_tarihi) VALUES
 (900001,'TSILO1',1,1031,'LDPE-3000','L-055-2026','HOMOJENİZASYON SİLOSU','DEPO SEVK','2026-03-25'),
 (900002,'TSILO2',2,1034,'LDPE-3000','L-055-2026','HOMOJENİZASYON SİLOSU','DEPO SEVK','2026-03-25'),
 (900003,'THAT1',1,1017,'LDPE-2000','C-005-2026','1.EXTRUDER','DEPO SEVK','2026-03-25'),
 (900004,'THAT2',2,968,'LDPE-2000','C-005-2026','1.EXTRUDER','DEPO SEVK','2026-03-25'),
 (900005,'THAT3',3,905,'LDPE-2000','C-005-2026','1.EXTRUDER','IPTAL EDILDI','2026-03-25');
INSERT INTO csr_hammadde.bigbag_uretim_teslimleri(bigbag_id,kayit_istek_id,form_satir_uid,operator_uid,uretim_gunu,vardiya,teslim_durumu,is_emri_no,teslim_alan_uid,teslim_zamani) VALUES
 (900001,gen_random_uuid(),gen_random_uuid(),'00000000-0000-0000-0000-000000000005','2026-03-25',1,'TESLIM_ALINDI','L-055-2026','00000000-0000-0000-0000-000000000005',now()),
 (900002,gen_random_uuid(),gen_random_uuid(),'00000000-0000-0000-0000-000000000005','2026-03-25',2,'TESLIM_ALINDI','L-055-2026','00000000-0000-0000-0000-000000000005',now()),
 (900003,gen_random_uuid(),gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','2026-03-25',1,'TESLIM_BEKLIYOR','C-005-2026',NULL,NULL),
 (900004,gen_random_uuid(),gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','2026-03-25',1,'TESLIM_BEKLIYOR','C-005-2026',NULL,NULL),
 (900005,gen_random_uuid(),gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','2026-03-25',1,'TESLIM_BEKLIYOR','C-005-2026',NULL,NULL);
SET session_replication_role = origin;

SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8G4: uretim operatoru listeyi goremez', $$SELECT public.csr_bbf_liste('2026-03-25','2026-03-25')$$, 'Yetkisiz');
SELECT test_yardim.hata('V8G4: yardimci fonksiyon kapali', $$SELECT csr_hammadde.d_bbf_satirlar('SILO','2026-03-25',0::smallint)$$, 'permission denied');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G4: liste 2 form (silo gunluk + dolum v1)', jsonb_array_length(public.csr_bbf_liste('2026-03-25','2026-03-25'))=2);
SELECT test_yardim.bekle('V8G4: silo formu gunluk 2 satir 2065 kg BEKLIYOR',
  (SELECT d->>'satir_sayisi'='2' AND (d->>'toplam_kg')::numeric=2065 AND d->>'durum'='BEKLIYOR' AND d->'satirlar'->0->>'operator'='Silo Op'
     FROM public.csr_bbf_detay('SILO','2026-03-25',0::smallint) d));
SELECT test_yardim.bekle('V8G4: dolum formu iptal haric 2 satir 1985 kg',
  (SELECT d->>'satir_sayisi'='2' AND (d->>'toplam_kg')::numeric=1985 FROM public.csr_bbf_detay('DOLUM','2026-03-25',1::smallint) d));
SELECT test_yardim.hata('V8G4: eski imza ile onaylanamaz', $$SELECT public.csr_bbf_onayla('SILO','2026-03-25',0::smallint,'yanlis')$$, 'değişti');
SELECT test_yardim.bekle('V8G4: amir silo formunu onaylar',
  public.csr_bbf_onayla('SILO','2026-03-25',0::smallint,(public.csr_bbf_detay('SILO','2026-03-25',0::smallint))->>'imza')->>'durum'='ONAYLANDI');
SELECT test_yardim.bekle('V8G4: ikinci onay tekrar kayit acmaz (idempotent)',
  public.csr_bbf_onayla('SILO','2026-03-25',0::smallint,(public.csr_bbf_detay('SILO','2026-03-25',0::smallint))->>'imza')->>'durum'='ONAYLANDI');
RESET ROLE;
SELECT test_yardim.bekle('V8G4: tek onay kaydi', (SELECT count(*) FROM csr_hammadde.bigbag_dolum_onaylari)=1);
SELECT test_yardim.kim('genel');
SELECT test_yardim.hata('V8G4: tanimsiz kullanici onaylayamaz', $$SELECT public.csr_bbf_liste('2026-03-25','2026-03-25')$$, 'Yetkisiz');
-- Depo şefi (yetkili kişi) dolum formunu onaylar
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','46b96ea8-e258-46eb-afcf-3e9a69bf3a49',false), set_config('request.jwt.claim.role','authenticated',false);
SET ROLE authenticated;
SELECT test_yardim.bekle('V8G4: yetkili depo sefi dolum formunu onaylar',
  public.csr_bbf_onayla('DOLUM','2026-03-25',1::smallint,(public.csr_bbf_detay('DOLUM','2026-03-25',1::smallint))->>'imza')->>'durum'='ONAYLANDI');
-- Onaydan sonra satır değişirse DEGISTI
RESET ROLE;
SET session_replication_role = replica;
UPDATE public.bigbag_kayitlari SET miktar=1020 WHERE id=900003;
SET session_replication_role = origin;
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G4: kg degisince DEGISTI + onayli satirlar gosterilir',
  (SELECT d->>'durum'='DEGISTI' AND jsonb_array_length(d->'onayli_satirlar')=2 FROM public.csr_bbf_detay('DOLUM','2026-03-25',1::smallint) d));
SELECT test_yardim.bekle('V8G4: amir yeniden onaylar',
  public.csr_bbf_onayla('DOLUM','2026-03-25',1::smallint,(public.csr_bbf_detay('DOLUM','2026-03-25',1::smallint))->>'imza')->>'durum'='ONAYLANDI');
-- Kendi doldurduğu formu onaylayamaz: silo operatörünü geçici amir yap
RESET ROLE;
UPDATE csr_yetki.atamalar SET rol='vardiya_amiri' WHERE kullanici_uid='00000000-0000-0000-0000-000000000005';
SET session_replication_role = replica;
UPDATE public.bigbag_kayitlari SET miktar=1032 WHERE id=900001;
SET session_replication_role = origin;
SELECT test_yardim.kim('5');
SELECT test_yardim.hata('V8G4: kendi BigBag formunu onaylayamaz',
  $$SELECT public.csr_bbf_onayla('SILO','2026-03-25',0::smallint,(public.csr_bbf_detay('SILO','2026-03-25',0::smallint))->>'imza')$$, 'Kendi');
RESET ROLE;
UPDATE csr_yetki.atamalar SET rol='depo_operatoru' WHERE kullanici_uid='00000000-0000-0000-0000-000000000005';
SELECT test_yardim.bekle('V8G4: onay tablosuna dogrudan erisim yok', NOT has_table_privilege('authenticated','csr_hammadde.bigbag_dolum_onaylari','SELECT'));
SELECT 'V8G4_BIGBAG_DOLUM_SENARYO_TAMAM';
