-- SQL 14 yerel test (SQL 13 kurulu varsayılır; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000b5','00000000-0000-0000-0000-0000000000b6']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['depo_lojistik','kalite','vardiya_sevkiyat','vardiya_amiri','depo_sefi','forklift_operatoru']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000b1','Cem','depo_lojistik'),
 ('00000000-0000-0000-0000-0000000000b2','Yildiz','kalite'),
 ('00000000-0000-0000-0000-0000000000b3','Ulas','vardiya_sevkiyat'),
 ('00000000-0000-0000-0000-0000000000b4','Amir','vardiya_amiri'),
 ('00000000-0000-0000-0000-0000000000b5','Melik','depo_sefi'),
 ('00000000-0000-0000-0000-0000000000b6','Forklift','forklift_operatoru');
-- yalnız test: id okumak için geçici izin (ROLLBACK ile geri alınır)
GRANT USAGE ON SCHEMA csr_kys TO authenticated; GRANT SELECT ON csr_kys.kys_formlar TO authenticated;
CREATE POLICY test_oku ON csr_kys.kys_formlar FOR SELECT TO authenticated USING (true);
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),120);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set cem '''00000000-0000-0000-0000-0000000000b1'''
\set yil '''00000000-0000-0000-0000-0000000000b2'''
\set ula '''00000000-0000-0000-0000-0000000000b3'''
\set ami '''00000000-0000-0000-0000-0000000000b4'''
\set mel '''00000000-0000-0000-0000-0000000000b5'''
\set frk '''00000000-0000-0000-0000-0000000000b6'''
SELECT '1 Cem FR014', pg_temp.dene(:cem,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[{"urun":"x"}]}')->'durum'$q$);
SELECT '2 Cem kendi onay (red)', pg_temp.dene(:cem,$q$select public.csr_kys_form_karar((select max(id) from csr_kys.kys_formlar),1,'ONAYLA')$q$);
SELECT '3 Ulas bekleyen sayisi>=1', pg_temp.dene(:ula,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.014','BEKLEYEN')))$q$);
SELECT '4 Ulas onay', pg_temp.dene(:ula,$q$select public.csr_kys_form_karar((select max(id) from csr_kys.kys_formlar),1,'ONAYLA')->'durum'$q$);
SELECT '5 Ulas FR014 doldur (red)', pg_temp.dene(:ula,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[{"urun":"x"}]}')$q$);
SELECT '6 Amir FR014', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[{"urun":"x"}]}')->'durum'$q$);
SELECT '7 Yildiz FR036 (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.036','{"ilgili_personel":"Ali","konular":["KKD"],"birimler":["ISG"],"oncelik":"ACIL","gozlem":"xxx"}')$q$);
SELECT '8 Melik FR036', pg_temp.dene(:mel,$q$select public.csr_kys_form_kaydet('KYS.FR.036','{"ilgili_personel":"Ali","konular":["KKD"],"birimler":["ISG"],"oncelik":"ACIL","gozlem":"xxx"}')->'durum'$q$);
SELECT '9 Melik FR012', pg_temp.dene(:mel,$q$select public.csr_kys_form_kaydet('KYS.FR.012','{"mal_kabul_id":"77","lot":"L1","bolge":"2/A"}')->'belge_no'$q$);
SELECT '10 Amir ayni mal kabul (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.012','{"mal_kabul_id":"77","lot":"L1"}')$q$);
SELECT '11 Forklift FR012 (red)', pg_temp.dene(:frk,$q$select public.csr_kys_form_kaydet('KYS.FR.012','{"mal_kabul_id":"78","lot":"L2"}')$q$);
SELECT '12 Ulas FR012 onay (red)', pg_temp.dene(:ula,$q$select public.csr_kys_form_karar((select id from csr_kys.kys_formlar where form_no='KYS.FR.012'),1,'ONAYLA')$q$);
SELECT '13 Amir FR012 listesi', pg_temp.dene(:ami,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.012','TUMU')))$q$);
SELECT '14 Yildiz duzeltme', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select id from csr_kys.kys_formlar where form_no='KYS.FR.012'),1,'DUZELTME','{"gerekce":"Bölge yanlış"}')->'durum'$q$);
SELECT '15 Amir duzeltip gonder', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.012','{"mal_kabul_id":"77","lot":"L1","bolge":"3/B"}',(select id from csr_kys.kys_formlar where form_no='KYS.FR.012'),2)->'durum'$q$);
SELECT '16 Yildiz onay', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select id from csr_kys.kys_formlar where form_no='KYS.FR.012'),3,'ONAYLA')->'karar_veren'$q$);
SELECT '17 Melik getir', pg_temp.dene(:mel,$q$select public.csr_kys_form_getir((select id from csr_kys.kys_formlar where form_no='KYS.FR.012'))->'durum'$q$);
SELECT '18 Yildiz profil', pg_temp.dene(:yil,'select public.csr_kys_form_profil()');
RESET ROLE;
ROLLBACK;
