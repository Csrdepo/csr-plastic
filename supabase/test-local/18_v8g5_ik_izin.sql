-- V8G5: İK izin talepleri ve onay zinciri (YALNIZ YEREL).
\set ON_ERROR_STOP 1
RESET ROLE;
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES ('mekanik_bakim','Mekanik bakım','{}'),('bakim_sefi','Bakım şefi','{}'),('aritma_operatoru','Arıtma operatörü','{}'),
 ('aritma_sefi','Arıtma şefi','{}'),('insan_kaynaklari','İnsan kaynakları','{}'),('vardiya_izleme','Üst Yönetici','{}'),('vardiya_sevkiyat','Üst Yönetici','{}') ON CONFLICT DO NOTHING;
INSERT INTO auth.users(id,email) VALUES
 ('00000000-0000-0000-0000-000000000011','mek@test'),('00000000-0000-0000-0000-000000000012','bsef@test'),('00000000-0000-0000-0000-000000000013','ik@test'),
 ('00000000-0000-0000-0000-000000000014','ust1@test'),('00000000-0000-0000-0000-000000000015','ust2@test'),('00000000-0000-0000-0000-000000000016','amir2@test') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-000000000011','Mekanik','mekanik_bakim'),('00000000-0000-0000-0000-000000000012','Bakim Sefi','bakim_sefi'),
 ('00000000-0000-0000-0000-000000000013','IK','insan_kaynaklari'),('00000000-0000-0000-0000-000000000014','Ust Izleme','vardiya_izleme'),
 ('00000000-0000-0000-0000-000000000015','Ust Sevkiyat','vardiya_sevkiyat'),('00000000-0000-0000-0000-000000000016','Amir 2','vardiya_amiri') ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION test_yardim.kimu(u text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN RESET ROLE; PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000'||u,false);
  PERFORM set_config('request.jwt.claim.role','authenticated',false); SET ROLE authenticated; END $$;
GRANT EXECUTE ON FUNCTION test_yardim.kimu(text) TO authenticated;
CREATE TABLE IF NOT EXISTS public.t_id(ad text PRIMARY KEY, id bigint);  -- 19 numarali test de kullanir
GRANT ALL ON t_id TO authenticated;
\set form '{"izin_turu":"YILLIK","baslangic":"2026-12-20T08:00","bitis":"2026-12-23T08:00","sure_gun":3,"gerekce":"aile","sicil_no":"123","ekler":["RESMI_EVRAK"]}'

-- 1) Üretim operatörü (a) -> vardiya amiri -> İK
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G5: profil yolu amirler', (SELECT p->>'rol'='uretim_operatoru' AND p->'ilk_onay_adlari' ? 'Amir B' AND p->'son_onay_adlari' ? 'IK' FROM public.csr_izin_profilim() p));
INSERT INTO t_id SELECT 'op', (public.csr_izin_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.hata('V8G5: bitis basliangictan once olamaz', $$SELECT public.csr_izin_kaydet('{"izin_turu":"YILLIK","baslangic":"2026-12-20T08:00","bitis":"2026-12-19T08:00","sure_gun":1}')$$, 'Bitiş');
SELECT test_yardim.hata('V8G5: DIGER aciklamasiz olmaz', $$SELECT public.csr_izin_kaydet('{"izin_turu":"DIGER","baslangic":"2026-12-20T08:00","bitis":"2026-12-21T08:00","sure_gun":1}')$$, 'izin_diger_aciklama');
SELECT test_yardim.bekle('V8G5: kendi listesinde ILK_ONAY', (SELECT l->0->>'durum'='ILK_ONAY' FROM public.csr_izin_listesi('BENIM') l));
SELECT test_yardim.hata('V8G5: operator arsiv goremez', $$SELECT public.csr_izin_listesi('ARSIV','2026-12-01','2026-12-31')$$, 'Yetkisiz');
SELECT test_yardim.kimu('13'); -- İK henüz karar veremez (ilk onay bekleniyor)
SELECT test_yardim.bekle('V8G5: IK onay listesinde henuz yok', jsonb_array_length(public.csr_izin_listesi('ONAY'))=0);
SELECT test_yardim.hata('V8G5: IK ilk adimi onaylayamaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),1,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.kimu('12'); -- bakım şefi bu talebin onaycısı değil
SELECT test_yardim.hata('V8G5: bakim sefi uretim talebini onaylayamaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),1,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G5: amir onay listesinde 1', jsonb_array_length(public.csr_izin_listesi('ONAY'))=1);
SELECT test_yardim.hata('V8G5: reddetmek gerekcesiz olmaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),1,'REDDET')$$, 'gerekçe');
SELECT test_yardim.hata('V8G5: eski surumle karar olmaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),9,'ONAYLA')$$, 'değişti');
SELECT test_yardim.bekle('V8G5: amir revize ister', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),1,'REVIZE','tarih yanlis')->>'durum'='REVIZE');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G5: personel duzeltip yeniden gonderir', public.csr_izin_kaydet(:'form'::jsonb,(SELECT id FROM t_id WHERE ad='op'),2)->>'durum'='ILK_ONAY');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G5: amir onaylar -> SON_ONAY', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),3,'ONAYLA')->>'durum'='SON_ONAY');
SELECT test_yardim.kimu('13');
SELECT test_yardim.bekle('V8G5: IK onaylar -> ONAYLANDI + gecmis 4 adim',
  (SELECT r->>'durum'='ONAYLANDI' AND jsonb_array_length(r->'gecmis')=5 AND r->>'ilk_onaylayan'='Amir B' FROM public.csr_izin_karar((SELECT id FROM t_id WHERE ad='op'),4,'ONAYLA') r));
SELECT test_yardim.bekle('V8G5: IK arsivde gorur', jsonb_array_length(public.csr_izin_listesi('ARSIV','2026-12-01','2026-12-31'))=1);

-- 2) Mekanik -> bakım şefi (amir değil)
SELECT test_yardim.kimu('11');
INSERT INTO t_id SELECT 'mek', (public.csr_izin_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.kim('b');
SELECT test_yardim.hata('V8G5: amir mekanik talebini onaylayamaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='mek'),1,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.kimu('12');
SELECT test_yardim.bekle('V8G5: bakim sefi mekanik talebini onaylar', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='mek'),1,'ONAYLA')->>'durum'='SON_ONAY');
-- 3) Vardiya amiri kendi izni -> üst yönetim; başka amir onaylayamaz
SELECT test_yardim.kim('b');
INSERT INTO t_id SELECT 'amir', (public.csr_izin_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.hata('V8G5: amir kendi talebine karar veremez', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='amir'),1,'ONAYLA')$$, 'Kendi');
SELECT test_yardim.kimu('16');
SELECT test_yardim.hata('V8G5: baska amir de onaylayamaz (ust yonetim onaylar)', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='amir'),1,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.kimu('15');
SELECT test_yardim.bekle('V8G5: ust yonetim amirin iznini onaylar', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='amir'),1,'ONAYLA')->>'durum'='SON_ONAY');
-- 4) İK kendi izni -> tek adım vardiya_izleme
SELECT test_yardim.kimu('13');
INSERT INTO t_id SELECT 'ik', (public.csr_izin_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.hata('V8G5: IK kendi iznine karar veremez', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='ik'),1,'ONAYLA')$$, 'Kendi');
SELECT test_yardim.kimu('15');
SELECT test_yardim.hata('V8G5: IK iznini vardiya_sevkiyat onaylayamaz', $$SELECT public.csr_izin_karar((SELECT id FROM t_id WHERE ad='ik'),1,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.kimu('14');
SELECT test_yardim.bekle('V8G5: IK iznini vardiya_izleme tek adimda onaylar', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='ik'),1,'ONAYLA')->>'durum'='ONAYLANDI');
-- 5) Üst yönetim kendi izni -> diğer üst yönetim
SELECT test_yardim.kimu('14');
INSERT INTO t_id SELECT 'ust', (public.csr_izin_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.kimu('15');
SELECT test_yardim.bekle('V8G5: diger ust yonetim onaylar', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='ust'),1,'ONAYLA')->>'durum'='SON_ONAY');
-- 6) Başkasının talebini göremez / değiştiremez
SELECT test_yardim.kim('d');
SELECT test_yardim.bekle('V8G5: baska operator kendi listesinde bos', jsonb_array_length(public.csr_izin_listesi('BENIM'))=0);
SELECT test_yardim.hata('V8G5: baskasinin talebini duzeltemez', $$SELECT public.csr_izin_kaydet('{"izin_turu":"YILLIK","baslangic":"2026-12-20T08:00","bitis":"2026-12-21T08:00","sure_gun":1}',(SELECT id FROM t_id WHERE ad='op'),5)$$, 'bulunamadı');
SELECT test_yardim.hata('V8G5: tabloya dogrudan erisim yok', $$SELECT count(*) FROM csr_ik.izin_talepleri$$, 'permission denied');
RESET ROLE;
SELECT 'V8G5_IK_IZIN_SENARYO_TAMAM';
