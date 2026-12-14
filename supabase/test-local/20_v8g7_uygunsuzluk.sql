-- V8G7: Uygunsuzluk formu KYS.FR.010 (YALNIZ YEREL). 18 numaralı testin kullanıcılarını ve t_id tablosunu kullanır.
\set ON_ERROR_STOP 1
RESET ROLE;
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES ('kalite','Kalite sorumlusu','{}') ON CONFLICT DO NOTHING;
INSERT INTO auth.users(id,email) VALUES ('00000000-0000-0000-0000-000000000017','kalite@test') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES ('00000000-0000-0000-0000-000000000017','Kalite Y','kalite') ON CONFLICT DO NOTHING;
\set form '{"uygunsuzluk_tarihi":"2026-12-10","surecler":["URETIM","ISG"],"tanim":"Hat 2 koruma kapagi acik","duzeltici_faaliyet":"kapak kapatildi"}'

SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G7: profil', (SELECT p->>'amir'='false' AND p->>'tumu'='false' AND p->'kalite'='false' FROM public.csr_uyg_profilim() p));
INSERT INTO t_id SELECT 'uyg', (public.csr_uyg_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.bekle('V8G7: rapor no AAYYYY-n ve AMIR_ONAYI',
  (SELECT u->>'rapor_no' ~ '^\d{6}-\d+$' AND u->>'durum'='AMIR_ONAYI' AND u->>'tespit_eden'='Op A' FROM jsonb_array_elements(public.csr_uyg_listesi('BENIM')) u LIMIT 1));
SELECT test_yardim.hata('V8G7: surec secmeden olmaz', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-10","surecler":[],"tanim":"xxxx"}')$$, 'süreci');
SELECT test_yardim.hata('V8G7: gecersiz surec olmaz', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-10","surecler":["UYDURMA"],"tanim":"xxxx"}')$$, 'Geçersiz süreç');
SELECT test_yardim.hata('V8G7: ileri tarih olmaz', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2099-01-01","surecler":["ISG"],"tanim":"xxxx"}')$$, 'ileri');
SELECT test_yardim.hata('V8G7: tanimsiz olmaz', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-10","surecler":["ISG"],"tanim":" "}')$$, 'tanım');
SELECT test_yardim.hata('V8G7: personel tumunu goremez', $$SELECT public.csr_uyg_listesi('TUMU','2026-12-01','2026-12-31')$$, 'Yetkisiz');
SELECT test_yardim.bekle('V8G7: personelin bekleyeni bos', jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN'))=0);
SELECT test_yardim.hata('V8G7: personel amir karari veremez', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),1,'ONAYLA')$$, 'Yetkisiz');
SELECT test_yardim.hata('V8G7: AMIR_ONAYI durumunda duzeltme kaydi olmaz', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-10","surecler":["ISG"],"tanim":"xxxx"}',(SELECT id FROM t_id WHERE ad='uyg'),1)$$, 'Yalnız');

SELECT test_yardim.kimu('17'); -- kalite amir onayından önce değerlendiremez
SELECT test_yardim.bekle('V8G7: kalite bekleyeni once bos', jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN'))=0);
SELECT test_yardim.hata('V8G7: kalite amirden once degerlendiremez', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),1,'x','KABUL','GEREKSIZ')$$, 'beklemiyor');

SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G7: amir bekleyende 1', jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN'))=1);
SELECT test_yardim.hata('V8G7: amir reddedemez', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),1,'REDDET','x')$$, 'Geçersiz karar');
SELECT test_yardim.hata('V8G7: duzeltme gerekcesiz olmaz', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),1,'DUZELTME')$$, 'gerekçe');
SELECT test_yardim.hata('V8G7: eski surum olmaz', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),7,'ONAYLA')$$, 'değişti');
SELECT test_yardim.bekle('V8G7: amir duzeltme ister', public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),1,'DUZELTME','tarih yanlis')->>'durum'='DUZELTME');
SELECT test_yardim.kim('d');
SELECT test_yardim.hata('V8G7: baskasi duzeltemez', $$SELECT public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-10","surecler":["ISG"],"tanim":"xxxx"}',(SELECT id FROM t_id WHERE ad='uyg'),2)$$, 'bulunamadı');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G7: personel duzeltip yeniden gonderir', public.csr_uyg_kaydet(:'form'::jsonb,(SELECT id FROM t_id WHERE ad='uyg'),2)->>'durum'='AMIR_ONAYI');
SELECT test_yardim.kimu('16');
SELECT test_yardim.bekle('V8G7: diger amir onaylar -> KALITE', public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),3,'ONAYLA')->>'durum'='KALITE');
SELECT test_yardim.hata('V8G7: amir iki kez karar veremez', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='uyg'),4,'ONAYLA')$$, 'beklemiyor');
SELECT test_yardim.hata('V8G7: amir degerlendiremez', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),4,'x','KABUL','GEREKSIZ')$$, 'Yetkisiz');

SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8G7: kalite bekleyende 1', jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN'))=1);
SELECT test_yardim.hata('V8G7: DOF gerekli ise no zorunlu', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),4,'incelendi','KABUL','GEREKLI','')$$, 'DÖF No');
SELECT test_yardim.hata('V8G7: sonuc zorunlu', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),4,'incelendi',NULL,'GEREKSIZ')$$, 'Sonucu');
SELECT test_yardim.hata('V8G7: degerlendirme yazisi zorunlu', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),4,' ','KABUL','GEREKSIZ')$$, 'Değerlendirmeyi');
SELECT test_yardim.bekle('V8G7: kalite degerlendirir -> KAPANDI, gecmis 5, adlar',
  (SELECT r->>'durum'='KAPANDI' AND r->>'dof_no'='DOF-12' AND r->>'amir_onaylayan'='Amir 2' AND r->>'degerlendiren'='Kalite Y' AND jsonb_array_length(r->'gecmis')=5
     FROM public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),4,'incelendi','SARTLI_KABUL','GEREKLI','DOF-12') r));
SELECT test_yardim.hata('V8G7: kapanan form tekrar degerlendirilmez', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='uyg'),5,'x','KABUL','GEREKSIZ')$$, 'beklemiyor');
SELECT test_yardim.bekle('V8G7: kalite tumunu gorur', jsonb_array_length(public.csr_uyg_listesi('TUMU','2026-12-01','2026-12-31'))=1);
-- Kalite kendi formunu değerlendiremez; amir kendi formunu onaylayamaz
INSERT INTO t_id SELECT 'kal', (public.csr_uyg_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.kim('b');
INSERT INTO t_id SELECT 'amr', (public.csr_uyg_kaydet(:'form'::jsonb)->>'id')::bigint;
SELECT test_yardim.hata('V8G7: amir kendi formunu onaylayamaz', $$SELECT public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='amr'),1,'ONAYLA')$$, 'Kendi');
SELECT test_yardim.bekle('V8G7: amir bekleyende kendi formu yok', jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN'))=1);
SELECT test_yardim.bekle('V8G7: amir kalitenin formunu onaylar', public.csr_uyg_amir_karar((SELECT id FROM t_id WHERE ad='kal'),1,'ONAYLA')->>'durum'='KALITE');
SELECT test_yardim.kimu('17');
SELECT test_yardim.hata('V8G7: kalite kendi formunu degerlendiremez', $$SELECT public.csr_uyg_degerlendir((SELECT id FROM t_id WHERE ad='kal'),2,'x','KABUL','GEREKSIZ')$$, 'Kendi');
SELECT test_yardim.kimu('14');
SELECT test_yardim.bekle('V8G7: ust yonetim tumunu gorur', jsonb_array_length(public.csr_uyg_listesi('TUMU','2026-12-01','2026-12-31'))=3);
-- Doğrudan tablo erişimi yok
SELECT test_yardim.hata('V8G7: tabloya dogrudan erisim yok', $$SELECT count(*) FROM csr_kys.uygunsuzluklar$$, 'permission');
RESET ROLE;
SELECT test_yardim.bekle('V8G7: anon RPC cagiramaz', NOT has_function_privilege('anon','public.csr_uyg_listesi(text,date,date)','EXECUTE'));
SELECT 'SENARYO V8G7 BITTI' AS s;
