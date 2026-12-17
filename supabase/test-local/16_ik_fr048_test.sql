-- SQL 16 yerel test (SQL 13 kurulu; 14+15+16 bu işlemde uygulanır; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-0000000000d5']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['forklift_operatoru','vardiya_amiri','kalite','vardiya_izleme','insan_kaynaklari']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000d1','Forklift','forklift_operatoru'),('00000000-0000-0000-0000-0000000000d2','Amir','vardiya_amiri'),
 ('00000000-0000-0000-0000-0000000000d3','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000d4','Secil','vardiya_izleme'),
 ('00000000-0000-0000-0000-0000000000d5','Gulcan','insan_kaynaklari');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),140);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
CREATE TEMP TABLE id_ (id bigint);
\set frk '''00000000-0000-0000-0000-0000000000d1'''
\set ami '''00000000-0000-0000-0000-0000000000d2'''
\set yil '''00000000-0000-0000-0000-0000000000d3'''
\set sec '''00000000-0000-0000-0000-0000000000d4'''
\set gul '''00000000-0000-0000-0000-0000000000d5'''
SELECT '1 Forklift sikayet', pg_temp.dene(:frk,$q$select public.csr_kys_form_kaydet('İK.FR.048','{"konu":"Mola süresi","olay_yeri":"Depo","neden":"Kısa"}')->'durum'$q$);
SELECT '2 konusuz (red)', pg_temp.dene(:frk,$q$select public.csr_kys_form_kaydet('İK.FR.048','{"konu":""}')$q$);
SELECT '3 Yildiz gorur (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_listesi('İK.FR.048','TUMU')$q$);
SELECT '3b Secil tumu', pg_temp.dene(:sec,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İK.FR.048','TUMU')))$q$);
SELECT '4 Gulcan tumu', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İK.FR.048','TUMU')))$q$);
SELECT '5 Amir bekleyen', pg_temp.dene(:ami,$q$select (public.csr_kys_form_listesi('İK.FR.048','BEKLEYEN')->0->'id')$q$);
SELECT '6 Gulcan once onay (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İK.FR.048','TUMU')->0->>'id')::bigint),1,'ONAYLA','{"sonuc":"Tamam"}')$q$);
SELECT '7 Amir islemsiz (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İK.FR.048','TUMU')->0->>'id')::bigint),1,'ONAYLA','{}')$q$);
SELECT '8 Amir onay', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İK.FR.048','TUMU')->0->>'id')::bigint),1,'ONAYLA','{"yapilacak_islem":"Mola planı gözden geçirilecek"}')->'durum'$q$);
SELECT '9 Secil bekleyen', pg_temp.dene(:sec,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İK.FR.048','BEKLEYEN')))$q$);
SELECT '10 Gulcan onay -> arsiv', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İK.FR.048','TUMU')->0->>'id')::bigint),2,'ONAYLA','{"sonuc":"Mola 15 dk yapıldı"}')->'degerlendirme'$q$);
SELECT '11 Forklift kendi formu', pg_temp.dene(:frk,$q$select public.csr_kys_form_listesi('İK.FR.048','BENIM')->0->'durum'$q$);
SELECT '12 Amir kendi sikayeti', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İK.FR.048','{"konu":"Vardiya yoğunluğu"}')->'durum'$q$);
SELECT '13 Amir kendi onay (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İK.FR.048','BENIM')->0->>'id')::bigint),1,'ONAYLA','{"yapilacak_islem":"xxx"}')$q$);
SELECT '14 Amir duzeltme kendi (red)', pg_temp.dene(:ami,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İK.FR.048','BEKLEYEN')))$q$);
SELECT '15 Forklift profil', pg_temp.dene(:frk,$q$select jsonb_build_object('o',p->'sk_olustur','b',p->'sk_bekleyen') from public.csr_kys_form_profil() p$q$);
SELECT '16 FR006 hala calisiyor', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.006','{"tanim":"Toz","bolumler":["URETIM"]}')->'durum'$q$);
RESET ROLE;
ROLLBACK;
