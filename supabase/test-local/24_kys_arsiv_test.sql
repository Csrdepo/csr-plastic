-- SQL 24 yerel test (SQL 13 kurulu; 14-18 + 21 bu işlemde; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
\i /var/tmp/t13/18.sql
\i /var/tmp/t13/21.sql
\i /var/tmp/t13/22.sql
\i /var/tmp/t13/24.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000c7','00000000-0000-0000-0000-0000000000c8','00000000-0000-0000-0000-0000000000c9','00000000-0000-0000-0000-0000000000ca','00000000-0000-0000-0000-0000000000cb']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['vardiya_amiri','insan_kaynaklari','kalite','vardiya_izleme','depo_operatoru']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000c7','Amir','vardiya_amiri'),('00000000-0000-0000-0000-0000000000c8','Gulcan','insan_kaynaklari'),
 ('00000000-0000-0000-0000-0000000000c9','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000ca','Secil','vardiya_izleme'),('00000000-0000-0000-0000-0000000000cb','Op','depo_operatoru');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),150);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set ami '''00000000-0000-0000-0000-0000000000c7'''
\set gul '''00000000-0000-0000-0000-0000000000c8'''
\set yil '''00000000-0000-0000-0000-0000000000c9'''
\set ope '''00000000-0000-0000-0000-0000000000cb'''
\set sec '''00000000-0000-0000-0000-0000000000ca'''
SELECT '1 Op ramak', pg_temp.dene(:ope,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"Kaygan zemin","bolum":"Depo","olay_tarihi":"2026-12-17"}')->'durum'$q$);
SELECT '2 Amir onay', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),1,'ONAYLA','{}')->'durum'$q$);
SELECT '3 Arsiv once (0)', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-30,current_date)))$q$);
SELECT '4 Gulcan onay', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),2,'ONAYLA','{"risk":"DUSUK","arastirma":"HAYIR"}')->'durum'$q$);
SELECT '5 Gulcan arsiv (1)', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-30,current_date)))$q$);
SELECT '6 Op kendi arsivi (1)', pg_temp.dene(:ope,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-30,current_date)))$q$);
SELECT '7 Yildiz (rk_karar) arsiv (1)', pg_temp.dene(:yil,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-30,current_date)))$q$);
SELECT '8 Gecmis aralik (0)', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-300,current_date-200)))$q$);
SELECT '9 Uzun aralik (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_arsiv('İSG.FR.007',current_date-500,current_date)$q$);
SELECT '10 Gecersiz form (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_arsiv('XX',current_date-5,current_date)$q$);
SELECT '11 Is kazasi: amir kendi yok (0)', pg_temp.dene(:ami,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.005',current_date-5,current_date)))$q$);
RESET ROLE;
ROLLBACK;
