-- SQL 21 yerel test (SQL 13 kurulu; 14-18 + 21 bu işlemde; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
\i /var/tmp/t13/18.sql
\i /var/tmp/t13/21.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000c7','00000000-0000-0000-0000-0000000000c8','00000000-0000-0000-0000-0000000000c9','00000000-0000-0000-0000-0000000000ca']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['vardiya_amiri','insan_kaynaklari','kalite','vardiya_izleme']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000c7','Amir','vardiya_amiri'),('00000000-0000-0000-0000-0000000000c8','Gulcan','insan_kaynaklari'),
 ('00000000-0000-0000-0000-0000000000c9','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000ca','Secil','vardiya_izleme');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),150);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set ami '''00000000-0000-0000-0000-0000000000c7'''
\set gul '''00000000-0000-0000-0000-0000000000c8'''
\set yil '''00000000-0000-0000-0000-0000000000c9'''
\set sec '''00000000-0000-0000-0000-0000000000ca'''
SELECT '1 Amir kaza', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İSG.FR.005','{"sigortali_ad":"Deneme Kişi","tc":"12345678901","kaza_tarihi":"2026-12-17","olay":"Elek değişiminde yanık","sahitler":[{"ad":"X"}]}')->'belge_no'$q$);
SELECT '2 TC hatali (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İSG.FR.005','{"sigortali_ad":"Deneme Kişi","tc":"123","kaza_tarihi":"2026-12-17","olay":"xxx"}')$q$);
SELECT '3 Yildiz doldur', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('İSG.FR.005','{"sigortali_ad":"Deneme Kişi","tc":"12345678901","kaza_tarihi":"2026-12-17","olay":"xxx"}')$q$);
SELECT '4 Yildiz tumu', pg_temp.dene(:yil,$q$select public.csr_kys_form_listesi('İSG.FR.005','TUMU')$q$);
SELECT '5 Secil tumu', pg_temp.dene(:sec,$q$select public.csr_kys_form_listesi('İSG.FR.005','TUMU')$q$);
SELECT '6 Gulcan tumu', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İSG.FR.005','TUMU')))$q$);
SELECT '7 Yildiz getir', pg_temp.dene(:yil,$q$select public.csr_kys_form_getir((select (public.csr_kys_form_listesi('İSG.FR.005','TUMU')->0->>'id')::bigint))$q$);
SELECT '8 Amir onay (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.005','BENIM')->0->>'id')::bigint),1,'ONAYLA')$q$);
SELECT '8b Yildiz kendi formunu onay (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.005','BENIM')->0->>'id')::bigint),1,'ONAYLA')$q$);
SELECT '8c Amir tumu (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_listesi('İSG.FR.005','TUMU')$q$);
SELECT '9 Gulcan onay + SGK', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.005','BEKLEYEN')->-1->>'id')::bigint),1,'ONAYLA','{"sgk_bildirim_tarihi":"2026-12-18","sgk_bildirim_saati":"10:00"}')->'degerlendirme'$q$);
SELECT '10 FR035 hala calisiyor', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"ABC","malzeme":"Tüp","birim":"DEPO","fiziksel":{}}')->'durum'$q$);
RESET ROLE;
ROLLBACK;
