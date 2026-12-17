-- SQL 22 yerel test (SQL 13 kurulu; 14-18 + 21 bu işlemde; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
\i /var/tmp/t13/18.sql
\i /var/tmp/t13/21.sql
\i /var/tmp/t13/22.sql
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
SELECT '1 Operator ramak kala', pg_temp.dene(:ope,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"Forklift az kalsın çarpıyordu","bolum":"Depo","olay_tarihi":"2026-12-17"}')->'durum'$q$);
SELECT '2 Aciklama eksik (red)', pg_temp.dene(:ope,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"","bolum":"Depo","olay_tarihi":"2026-12-17"}')$q$);
SELECT '3 Operator tumu (red)', pg_temp.dene(:ope,$q$select public.csr_kys_form_listesi('İSG.FR.007','TUMU')$q$);
SELECT '4 Gulcan bekleyen (0, amirde)', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')))$q$);
SELECT '5 Gulcan amir asamasinda onay (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','TUMU')->0->>'id')::bigint),1,'ONAYLA','{"risk":"ORTA","arastirma":"EVET"}')$q$);
SELECT '6 Amir bekleyen', pg_temp.dene(:ami,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')))$q$);
SELECT '7 Amir onay', pg_temp.dene(:ami,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),1,'ONAYLA','{"amir_not":"Uygun"}')->'durum'$q$);
SELECT '8 Gulcan profil rk', pg_temp.dene(:gul,$q$select public.csr_kys_form_profil()->'rk_bekleyen'$q$);
SELECT '9 Risk eksik (red)', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),2,'ONAYLA','{"arastirma":"HAYIR"}')$q$);
SELECT '10 Gulcan onay', pg_temp.dene(:gul,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('İSG.FR.007','BEKLEYEN')->0->>'id')::bigint),2,'ONAYLA','{"risk":"ORTA","arastirma":"EVET","acil_faaliyet":"Yaya yolu","aksiyonlar":[{"aksiyon":"Ayna tak"}]}')->'degerlendirme'$q$);
SELECT '11 Amir kendi formu -> ISG', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İSG.FR.007','{"aciklama":"Kaygan zemin","bolum":"Ayrıştırma","olay_tarihi":"2026-12-17"}')->'durum'$q$);
SELECT '12 Operator kendi getir', pg_temp.dene(:ope,$q$select public.csr_kys_form_getir((select (public.csr_kys_form_listesi('İSG.FR.007','BENIM')->0->>'id')::bigint))->'durum'$q$);
SELECT '13 Is kazasi hala', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İSG.FR.005','{"sigortali_ad":"Deneme Kişi","tc":"12345678901","kaza_tarihi":"2026-12-17","olay":"xxx"}')->'durum'$q$);
SELECT '14 FR035 hala', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.035','{"tedarikci":"ABC","malzeme":"Tüp","birim":"DEPO","fiziksel":{}}')->'durum'$q$);
RESET ROLE;
ROLLBACK;
