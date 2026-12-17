-- SQL 18 yerel test (SQL 13 kurulu; 14-18 bu işlemde uygulanır; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
\i /var/tmp/t13/18.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000f3']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['kalite','aritma_sefi','vardiya_amiri']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000f1','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000f2','Kubilay','aritma_sefi'),('00000000-0000-0000-0000-0000000000f3','Amir','vardiya_amiri');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),140);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set yil '''00000000-0000-0000-0000-0000000000f1'''
\set ari '''00000000-0000-0000-0000-0000000000f2'''
\set ami '''00000000-0000-0000-0000-0000000000f3'''
SELECT '1 Aritmaci FR035', pg_temp.dene(:ari,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"ABC Kimya","malzeme":"Polielektrolit","birim":"ARITMA","fiziksel":{"AMBALAJ":"UYGUN"}}')->'belge_no'$q$);
SELECT '2 malzemesiz (red)', pg_temp.dene(:ari,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"ABC","birim":"ARITMA","fiziksel":{}}')$q$);
SELECT '3 Amir onay (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.035','TUMU')->0->>'id')::bigint),1,'ONAYLA','{"karar":"KABUL"}')$q$);
SELECT '4 Yildiz kararsiz (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.035','TUMU')->0->>'id')::bigint),1,'ONAYLA','{}')$q$);
SELECT '5 Yildiz sartli', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.035','TUMU')->0->>'id')::bigint),1,'ONAYLA','{"karar":"SARTLI","aciklama":"MSDS eksik"}')->'degerlendirme'$q$);
SELECT '6 Yildiz doldur (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"Lab Ltd","malzeme":"Tüp","birim":"LAB","fiziksel":{}}')$q$);
SELECT '6b Amir doldur', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"Lab Ltd","malzeme":"Tüp","birim":"DEPO","fiziksel":{}}')->'belge_no'$q$);
SELECT '7 Yildiz bekleyen', pg_temp.dene(:yil,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.035','BEKLEYEN')))$q$);
SELECT '8 Yildiz onay', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.035','BEKLEYEN')->0->>'id')::bigint),1,'ONAYLA','{"karar":"KABUL"}')->'durum'$q$);
SELECT '9 FR020 hala calisiyor', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.020','{"klasor":"X klasör","ay":"2026-11","kontroller":[],"sonuc":"UYGUN"}')->'durum'$q$);
RESET ROLE;
ROLLBACK;
