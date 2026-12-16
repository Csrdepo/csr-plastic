-- V8O: canli akis (salt okuma). YALNIZ YEREL. 28_ dosyasindan sonra calisir (51..54 kullanicilari orada).
\set ON_ERROR_STOP 1
RESET ROLE;
SET session_replication_role = replica;
INSERT INTO public.is_emirleri(is_emri_no,tarih,urun_kodu,extruder_hatti,uretim_aktif,created_at)
 VALUES ('V8O-1', current_date, 'r-LDPE 2000', '1.EXTRUDER', false, clock_timestamp() - interval '3 hours');
INSERT INTO csr_hammadde.stok_hareketleri(istek_id,tur,hedef_kullanim_id,forklift_id,malzeme_turu,balya_adedi,kg,yapan_uid,zaman)
 VALUES (gen_random_uuid(),'PRES_GIRIS',910001,(SELECT min(id) FROM csr_hammadde.forkliftler),'ARAŞEFFAF',4,1820,'00000000-0000-0000-0000-00000000000a',clock_timestamp() - interval '2 hours');
INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,son_islem_zamani,islem_gecmisi)
 VALUES ('V8O-0001',1000,'r-LDPE 2000', to_char((clock_timestamp() - interval '1 hour') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  jsonb_build_array(jsonb_build_object('kullanici','EBRAR','zaman',to_char((clock_timestamp() - interval '1 hour') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
   'ozet','Detay güncellendi','detaylar',jsonb_build_array('Melt flow index: — → 2.4')), 'bozuk', jsonb_build_object('zaman','dun')));
INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,son_islem_zamani,islem_gecmisi)
 VALUES ('V8O-0002',900,'r-LDPE 2000','17.12.2026 10:15',
  jsonb_build_array(jsonb_build_object('kullanici','MELİK','zaman',to_char((clock_timestamp() - interval '50 minutes') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'ozet','Sayıldı')));
INSERT INTO public.bakim_ariza_kayitlari(ekipman,konum,aciklama,bildiren,bildiren_email,oncelik,durum,created_at)
 VALUES ('Kırıcı','Ayrıştırma 1','Bıçak sesi','Op A','op@test','Orta','Açık',clock_timestamp() - interval '30 minutes');
INSERT INTO public.is_emirleri(is_emri_no,tarih,urun_kodu,extruder_hatti,uretim_aktif,created_at)
 VALUES ('V8O-ESKI', current_date - 10, 'r-LDPE 2000', '1.EXTRUDER', false, clock_timestamp() - interval '10 days');
SET session_replication_role = origin;

SELECT test_yardim.bekle('V8O: anon cagiramaz', NOT has_function_privilege('anon','public.csr_canli_akis(jsonb)','EXECUTE'));
SELECT test_yardim.bekle('V8O: yardimci fonksiyon istemciye kapali', NOT has_function_privilege('authenticated','csr_hammadde.v8o_ad(uuid)','EXECUTE'));
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8O: operator goremez', $$SELECT public.csr_canli_akis()$$, 'Yetkisiz');
SELECT test_yardim.kimu('54');
CREATE TEMP TABLE IF NOT EXISTS t_akis AS SELECT public.csr_canli_akis() AS a;
SELECT test_yardim.bekle('V8O: is emri akista', EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x WHERE x->>'baslik' = 'İş emri açıldı: V8O-1' AND x->>'kategori'='URETIM'));
SELECT test_yardim.bekle('V8O: forklift presten tasima, kisi ve kg', EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x
  WHERE x->>'baslik' = 'Presten sahaya taşıdı' AND x->>'kisi' = 'Op A' AND x->>'detay' LIKE '4 balya · ara şeffaf · 1.820 kg%'));
SELECT test_yardim.bekle('V8O: laboratuvar girisi KALITE', EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x
  WHERE x->>'kategori'='KALITE' AND x->>'baslik' = 'V8O-0001: Detay güncellendi' AND x->>'kisi'='EBRAR'));
SELECT test_yardim.bekle('V8O: son islem zamani farkli bicimli BigBag de taranir', EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x WHERE x->>'baslik' = 'V8O-0002: Sayıldı'));
SELECT test_yardim.bekle('V8O: ariza akista', EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x WHERE x->>'baslik' = 'Arıza bildirildi: Kırıcı'));
SELECT test_yardim.bekle('V8O: 2 gunden eski olay varsayilan akista yok', NOT EXISTS (SELECT 1 FROM t_akis, jsonb_array_elements(a->'olaylar') x WHERE x->>'baslik' LIKE '%V8O-ESKI%'));
SELECT test_yardim.bekle('V8O: yeniden eskiye sirali', (SELECT bool_and(z1 >= z2) FROM (SELECT (x->>'zaman')::timestamptz z1, lead((x->>'zaman')::timestamptz) OVER (ORDER BY o) z2
  FROM t_akis, jsonb_array_elements(a->'olaylar') WITH ORDINALITY e(x,o)) q WHERE z2 IS NOT NULL));
SELECT test_yardim.bekle('V8O: limit uygulanir', jsonb_array_length(public.csr_canli_akis('{"limit":2}')->'olaylar') = 2);
SELECT test_yardim.bekle('V8O: daha eski sayfa (ust) calisir', EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_canli_akis(jsonb_build_object('ust', clock_timestamp() - interval '90 minutes'))->'olaylar') x
  WHERE x->>'baslik' = 'İş emri açıldı: V8O-1') AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_canli_akis(jsonb_build_object('ust', clock_timestamp() - interval '90 minutes'))->'olaylar') x
  WHERE x->>'baslik' LIKE 'Arıza bildirildi: Kırıcı'));
SELECT test_yardim.bekle('V8O: en fazla 7 gun geriye', (SELECT (a->>'alt')::timestamptz >= clock_timestamp() - interval '7 days 1 minute' FROM (SELECT public.csr_canli_akis('{"alt":"2020-01-01T00:00:00Z"}') a) q));
SELECT test_yardim.kimu('51');
SELECT test_yardim.bekle('V8O: vardiya amiri gorur', jsonb_array_length(public.csr_canli_akis()->'olaylar') > 0);
RESET ROLE;
SET session_replication_role = replica;
DELETE FROM public.is_emirleri WHERE is_emri_no IN ('V8O-1','V8O-ESKI');
DELETE FROM csr_hammadde.stok_hareketleri WHERE hedef_kullanim_id = 910001;
DELETE FROM public.bigbag_kayitlari WHERE seri_no IN ('V8O-0001','V8O-0002');
DELETE FROM public.bakim_ariza_kayitlari WHERE ekipman = 'Kırıcı' AND konum = 'Ayrıştırma 1';
SET session_replication_role = origin;
SELECT 'SENARYO V8O BITTI';
