-- V8G2: üretim operatörü vardiya seçmeden, yayınlanmış plandaysa QR iş emirlerini görür ve KG ekler (YALNIZ YEREL).
\set ON_ERROR_STOP 1
RESET ROLE;
-- 3 = planda bu vardiyada olan üretim operatörü (vardiya seçmemiş, fazla mesaisi yok), 4 = planda olmayan
INSERT INTO auth.users(id,email) VALUES('00000000-0000-0000-0000-000000000003','op3@test'),('00000000-0000-0000-0000-000000000004','op4@test');
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES('00000000-0000-0000-0000-000000000003','Op 3','uretim_operatoru'),('00000000-0000-0000-0000-000000000004','Op 4','uretim_operatoru');
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"00000000-0000-0000-0000-000000000003"},{"uid":"00000000-0000-0000-0000-000000000004"}]'::jsonb);
UPDATE csr_hammadde.haftalik_vardiya_planlari h SET yayinlanan_plan=coalesce(h.yayinlanan_plan,'[]'::jsonb)||(
  SELECT jsonb_build_array(jsonb_build_object('uid','00000000-0000-0000-0000-000000000003','gun',s.uretim_gunu,'kod',s.vardiya::text),
                           jsonb_build_object('uid','00000000-0000-0000-0000-000000000004','gun',s.uretim_gunu,'kod','T'))
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s)
 WHERE h.hafta=(SELECT s.uretim_gunu-(extract(isodow FROM s.uretim_gunu)::int-1) FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s);
SET session_replication_role = replica;
INSERT INTO public.is_emirleri(is_emri_no,tarih,uretim_aktif,urun_kodu,extruder_hatti)
 SELECT 'TEST-3', s.uretim_gunu, true, 'CSR-100', '3.EXTRUDER' FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
SET session_replication_role = origin;
SELECT test_yardim.bekle('V8G2: plan satiri yazildi', EXISTS(SELECT 1 FROM csr_hammadde.haftalik_vardiya_planlari WHERE yayinlanan_plan::text LIKE '%000000000003%'));
SELECT test_yardim.bekle('V8G2: op3 vardiya secmemis', NOT EXISTS(SELECT 1 FROM csr_hammadde.personel_vardiyalari WHERE kullanici_uid IN ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000004')));
SELECT test_yardim.kim('3');
SELECT test_yardim.bekle('V8G2: plandaki uretim operatoru is emirlerini gorur', jsonb_array_length(public.csr_qr_is_emirleri())=3);
SELECT test_yardim.bekle('V8G2: plandaki operator QR kg ekler', public.csr_qr_kg_ekle('ARU000050','ARA-GAZ','gaz',10,'TEST-3')->>'durum'='BEKLIYOR');
SELECT test_yardim.kim('4');
SELECT test_yardim.bekle('V8G2: planda olmayan operator bos liste', jsonb_array_length(public.csr_qr_is_emirleri())=0);
SELECT test_yardim.hata('V8G2: planda olmayan kg ekleyemez', $$SELECT public.csr_qr_kg_ekle('ARU000050','ARA-GAZ','gaz',5,'TEST-3')$$, 'Aktif vardiya');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G2: eski usul (vardiya secmis) operator hala gorur', jsonb_array_length(public.csr_qr_is_emirleri())=3);
RESET ROLE;
SELECT 'V8G2_QR_VARDIYA_PLAN_SENARYO_TAMAM';
