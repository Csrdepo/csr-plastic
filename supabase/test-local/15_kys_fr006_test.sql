-- SQL 15 yerel test (SQL 13 kurulu; 14+15 bu işlemde uygulanır; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-0000000000c4']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['ayristirma_sefi','kalite','vardiya_izleme','forklift_operatoru']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000c1','Yakup','ayristirma_sefi'),('00000000-0000-0000-0000-0000000000c2','Yildiz','kalite'),
 ('00000000-0000-0000-0000-0000000000c3','Secil','vardiya_izleme'),('00000000-0000-0000-0000-0000000000c4','Forklift','forklift_operatoru');
GRANT USAGE ON SCHEMA csr_kys TO authenticated; GRANT SELECT ON csr_kys.kys_formlar TO authenticated;
CREATE POLICY test_oku ON csr_kys.kys_formlar FOR SELECT TO authenticated USING (true);
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),140);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set yak '''00000000-0000-0000-0000-0000000000c1'''
\set yil '''00000000-0000-0000-0000-0000000000c2'''
\set sec '''00000000-0000-0000-0000-0000000000c3'''
\set frk '''00000000-0000-0000-0000-0000000000c4'''
SELECT '1 Yakup FR006', pg_temp.dene(:yak,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"lot":"L1","urun_kodu":"r-LDPE","tanim":"Renkli parça","bolumler":["AYRISTIRMA"]}')->'belge_no'$q$);
SELECT '2 Yakup ikinci', pg_temp.dene(:yak,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Nemli","bolumler":["KURUTMA"]}')->'belge_no'$q$);
SELECT '3 bolumsuz (red)', pg_temp.dene(:yak,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Nemli","bolumler":[]}')$q$);
SELECT '4 Secil doldur (red)', pg_temp.dene(:sec,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Nemli","bolumler":["URETIM"]}')$q$);
SELECT '5 Forklift (red)', pg_temp.dene(:frk,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Nemli","bolumler":["URETIM"]}')$q$);
SELECT '6 Yildiz kararsiz (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select min(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{}')$q$);
SELECT '7 sartli tursuz (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select min(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{"karar":"SARTLI"}')$q$);
SELECT '8 kod degisikligi kodsuz (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select min(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{"karar":"SARTLI","sartli_tur":"URUN_KODU"}')$q$);
SELECT '9 Yildiz sartli kod degisikligi', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select min(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{"karar":"SARTLI","sartli_tur":"URUN_KODU","yeni_urun_kodu":"r-LDPE 3000"}')->'degerlendirme'$q$);
SELECT '10 Secil onay (red)', pg_temp.dene(:sec,$q$select public.csr_kys_form_karar((select max(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{"karar":"RED"}')$q$);
SELECT '11 Yildiz kendi formu', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Toz","bolumler":["SON_KONTROL"]}')->'belge_no'$q$);
SELECT '12 Yildiz kendi formuna karar', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select max(id) from csr_kys.kys_formlar where form_no='KYS.FR.006'),1,'ONAYLA','{"karar":"RED"}')->'degerlendirme'->'karar'$q$);
SELECT '12b Yildiz bekleyen (kendi formu dahil)', pg_temp.dene(:yil,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.006','BEKLEYEN')))$q$);
SELECT '13 Yildiz profil fr006', pg_temp.dene(:yil,$q$select jsonb_build_object('o',p->'fr006_onay','b',p->'fr006_bekleyen') from public.csr_kys_form_profil() p$q$);
SELECT '14 Secil tumu', pg_temp.dene(:sec,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.006','TUMU')))$q$);
RESET ROLE;
ROLLBACK;
