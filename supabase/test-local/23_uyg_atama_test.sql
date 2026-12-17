-- SQL 23 yerel test (V8G7 kurulu; 23 bu işlemde; ROLLBACK)
BEGIN;
\i /var/tmp/t13/23.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-0000000000d5']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['vardiya_amiri','kalite','bakim_sefi','depo_operatoru']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000d1','Op','depo_operatoru'),('00000000-0000-0000-0000-0000000000d2','Amir','vardiya_amiri'),
 ('00000000-0000-0000-0000-0000000000d3','Yildiz','kalite'),('00000000-0000-0000-0000-0000000000d4','Furkan','bakim_sefi'),
 ('00000000-0000-0000-0000-0000000000d5','Amir2','vardiya_amiri');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),140);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set op '''00000000-0000-0000-0000-0000000000d1'''
\set ami '''00000000-0000-0000-0000-0000000000d2'''
\set yil '''00000000-0000-0000-0000-0000000000d3'''
\set fur '''00000000-0000-0000-0000-0000000000d4'''
\set am2 '''00000000-0000-0000-0000-0000000000d5'''
SELECT '1 kaydet', pg_temp.dene(:op,$q$select public.csr_uyg_kaydet('{"uygunsuzluk_tarihi":"2026-12-17","surecler":["URETIM"],"tanim":"Etiket eksik"}')->'durum'$q$);
RESET ROLE;
SELECT id AS uid1 FROM csr_kys.uygunsuzluklar ORDER BY id DESC LIMIT 1 \gset
SET ROLE authenticated;
SELECT '2 amir onay', pg_temp.dene(:ami,$q$select public.csr_uyg_amir_karar((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,1,'ONAYLA')->'durum'$q$);
SELECT '3 profil atanacaklar', pg_temp.dene(:yil,$q$select to_jsonb(jsonb_array_length(public.csr_uyg_profilim()->'atanacaklar'))$q$);
SELECT '4 operatore atama (red)', pg_temp.dene(:yil,$q$select public.csr_uyg_ata((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,2,'00000000-0000-0000-0000-0000000000d1',current_date+3)$q$);
SELECT '5 gecmis termin (red)', pg_temp.dene(:yil,$q$select public.csr_uyg_ata((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,2,'00000000-0000-0000-0000-0000000000d4',current_date-1)$q$);
SELECT '6 Furkan a ata', pg_temp.dene(:yil,$q$select public.csr_uyg_ata((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,2,'00000000-0000-0000-0000-0000000000d4',current_date+3,'Etiketleri yenileyin')->'durum'$q$);
SELECT '7 Yildiz bekleyen (0)', pg_temp.dene(:yil,$q$select to_jsonb(jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN')))$q$);
SELECT '8 Furkan bekleyen (1)', pg_temp.dene(:fur,$q$select to_jsonb(jsonb_array_length(public.csr_uyg_listesi('BEKLEYEN')))$q$);
SELECT '9 termin dolmadan kapat (red)', pg_temp.dene(:yil,'select public.csr_uyg_degerlendir('||:uid1||',3,''x'',''KABUL'',''GEREKSIZ'')');
SELECT '10 Furkan bildirim', pg_temp.dene(:fur,$q$select to_jsonb((select count(*) from public.csr_bildirimler where alici='00000000-0000-0000-0000-0000000000d4' and olay='uygunsuzluk'))$q$);
RESET ROLE;
UPDATE csr_kys.uygunsuzluklar SET termin=current_date-1;
SET ROLE authenticated;
SELECT '11 termin doldu: Yildiz bekleyen (1)', pg_temp.dene(:yil,$q$select public.csr_uyg_listesi('BEKLEYEN')->0->'termin_doldu'$q$);
SELECT '12 ek termin amir2', pg_temp.dene(:yil,$q$select public.csr_uyg_ata((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,3,'00000000-0000-0000-0000-0000000000d5',current_date+5)->'ek_termin_sayisi'$q$);
SELECT '13 Furkan tamam (red, artik atanan degil)', pg_temp.dene(:fur,'select public.csr_uyg_sorumlu_tamam('||:uid1||',4,''Yaptim'')');
SELECT '14 amir2 tamam', pg_temp.dene(:am2,$q$select public.csr_uyg_sorumlu_tamam((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,4,'Etiketler yenilendi')->'durum'$q$);
SELECT '15 Yildiz kapat', pg_temp.dene(:yil,$q$select public.csr_uyg_degerlendir((public.csr_uyg_listesi('BEKLEYEN')->0->>'id')::bigint,5,'Uygun','KABUL','GEREKSIZ')->'durum'$q$);
RESET ROLE;
ROLLBACK;
