-- SQL 25 yerel test (SQL 13 kurulu; 14-18 + 21 bu işlemde; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
\i /var/tmp/t13/18.sql
\i /var/tmp/t13/21.sql
\i /var/tmp/t13/22.sql
\i /var/tmp/t13/23.sql
\i /var/tmp/t13/24.sql
\i /var/tmp/t13/25.sql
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
SELECT '1 Op ramak A', pg_temp.dene(:ope,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"Mukerrer","bolum":"Depo","olay_tarihi":"2026-12-17"}')->'durum'$q$);
SELECT '2 Op geri ceker', pg_temp.dene(:ope,$q$select public.csr_kys_form_iptal((select (public.csr_kys_form_listesi('İSG.FR.007','BENIM')->0->>'id')::bigint),1,'Yanlislikla acildi')->'degerlendirme'->'iptal_tur'$q$);
SELECT '3 Gerekcesiz (red)', pg_temp.dene(:ope,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"Ikinci","bolum":"Depo","olay_tarihi":"2026-12-17"}')->'durum'$q$);
SELECT '3b', pg_temp.dene(:ope,$q$select public.csr_kys_form_iptal((select (public.csr_kys_form_listesi('İSG.FR.007','BENIM')->0->>'id')::bigint),1,'')$q$);
SELECT '4 Amir duzeltme ister', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),1,'DUZELTME','{"gerekce":"Bolumu yaz"}')->'durum'$q$);
SELECT '5 Gulcan duzeltmedeki formu reddeder', pg_temp.dene(:gul,$q$select public.csr_kys_form_iptal((select (public.csr_kys_form_listesi('İSG.FR.007','TUMU')->0->>'id')::bigint),2,'Dolduran duzeltmedi')->'degerlendirme'->'iptal_tur'$q$);
SELECT '6 Sonuclanmis tekrar (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_iptal((select (public.csr_kys_form_listesi('İSG.FR.007','TUMU')->0->>'id')::bigint),3,'tekrar')$q$);
SELECT '7 Arsivde 2 iptal', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_arsiv('İSG.FR.007',current_date-5,current_date)))$q$);
SELECT '8 Is kazasi: amir baskasinin formunu iptal (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_kaydet('İSG.FR.005','{"sigortali_ad":"Deneme Kişi","tc":"12345678901","kaza_tarihi":"2026-12-17","olay":"xxx"}')->'durum'$q$);
RESET ROLE;
SELECT id AS kz FROM csr_kys.kys_formlar WHERE form_no='İSG.FR.005' ORDER BY id DESC LIMIT 1 \gset
SET ROLE authenticated;
SELECT '8b amir baskasinin is kazasini iptal (red)', pg_temp.dene(:ami,'select public.csr_kys_form_iptal('||:kz||',1,''deneme'')');
SELECT '9 Uyg op kaydet', pg_temp.dene(:ope,$q$select public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-17","surecler":["URETIM"],"tanim":"Mukerrer kayit"}')->'durum'$q$);
SELECT '10 Uyg amir iptal', pg_temp.dene(:ami,$q$select public.csr_uyg_iptal((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,1,'Mukerrer')->'durum'$q$);
SELECT '11 Uyg op listede IPTAL', pg_temp.dene(:ope,$q$select public.csr_uyg_listesi('BENIM')->0->'iptal_eden'$q$);
SELECT '12 Izin baskasinin (red)', pg_temp.dene(:ope,$q$select public.csr_izin_geri_cek(999999,1,'deneme')$q$);
RESET ROLE;
ROLLBACK;
