-- SQL 17 yerel test (SQL 13 kurulu; 14-17 bu işlemde uygulanır; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/14.sql
\i /var/tmp/t13/15.sql
\i /var/tmp/t13/16.sql
\i /var/tmp/t13/17.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000e3']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['kalite','vardiya_sevkiyat','vardiya_amiri']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000e1','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000e2','Ulas','vardiya_sevkiyat'),('00000000-0000-0000-0000-0000000000e3','Amir','vardiya_amiri');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),140);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set yil '''00000000-0000-0000-0000-0000000000e1'''
\set ula '''00000000-0000-0000-0000-0000000000e2'''
\set ami '''00000000-0000-0000-0000-0000000000e3'''
SELECT '1 Yildiz FR020', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.020','{"klasor":"ÜRETİM ve AYRIŞTIRMA FORMLARI","ay":"2026-12","kontroller":["EKSIK"],"sonuc":"UYGUN","hatalar":[{"tarih":"2026-12-04","is_emri":"L-201","not":"Üst bilgi eksik"}]}')->'durum'$q$);
SELECT '2 ayni ay (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.020','{"klasor":"ÜRETİM ve AYRIŞTIRMA FORMLARI","ay":"2026-12","kontroller":[],"sonuc":"UYGUN"}')$q$);
SELECT '3 sonucsuz (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_kaydet('KYS.FR.020','{"klasor":"X klasör","ay":"2026-11","kontroller":[]}')$q$);
SELECT '4 Amir doldur (red)', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('KYS.FR.020','{"klasor":"X klasör","ay":"2026-11","kontroller":[],"sonuc":"UYGUN"}')$q$);
SELECT '5 Yildiz kendi onay (red)', pg_temp.dene(:yil,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.020','BENIM')->0->>'id')::bigint),1,'ONAYLA')$q$);
SELECT '6 Ulas bekleyen', pg_temp.dene(:ula,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.020','BEKLEYEN')))$q$);
SELECT '7 Ulas onay', pg_temp.dene(:ula,$q$select public.csr_kys_form_karar((select (public.csr_kys_form_listesi('KYS.FR.020','TUMU')->0->>'id')::bigint),1,'ONAYLA')->'durum'$q$);
SELECT '8 Amir tumu gorur', pg_temp.dene(:ami,$q$select to_jsonb(jsonb_array_length(public.csr_kys_form_listesi('KYS.FR.020','TUMU')))$q$);
SELECT '9 sikayet hala calisiyor', pg_temp.dene(:ami,$q$select public.csr_kys_form_kaydet('İK.FR.048','{"konu":"Deneme şikayet"}')->'durum'$q$);
RESET ROLE;
ROLLBACK;
