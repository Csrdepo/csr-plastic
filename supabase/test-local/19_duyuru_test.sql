-- SQL 19 yerel test (SQL 13 kurulu; ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/19.sql
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000a7','00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000a9']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['insan_kaynaklari','forklift_operatoru','vardiya_amiri']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000a7','Gulcan','insan_kaynaklari'),('00000000-0000-0000-0000-0000000000a8','Forklift','forklift_operatoru'),('00000000-0000-0000-0000-0000000000a9','Amir','vardiya_amiri');
SET ROLE authenticated;
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),150);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set gul '''00000000-0000-0000-0000-0000000000a7'''
\set frk '''00000000-0000-0000-0000-0000000000a8'''
\set ami '''00000000-0000-0000-0000-0000000000a9'''
SELECT '1 Gulcan yayinla', pg_temp.dene(:gul,$q$select public.csr_duyuru_yayinla('{"baslik":"YGG Toplantısı","metin":"05.02.2026 toplantı","toplanti_yeri":"Toplantı Odası","toplanti_saati":"14:00"}')->'belge_no'$q$);
SELECT '2 Forklift yayinla (red)', pg_temp.dene(:frk,$q$select public.csr_duyuru_yayinla('{"baslik":"Deneme","metin":"xxx"}')$q$);
SELECT '3 Forklift okunmamis', pg_temp.dene(:frk,$q$select to_jsonb(jsonb_array_length(public.csr_duyuru_okunmamis()))$q$);
SELECT '4 Gulcan kendi okunmamis 0', pg_temp.dene(:gul,$q$select to_jsonb(jsonb_array_length(public.csr_duyuru_okunmamis()))$q$);
SELECT '5 Forklift okudum', pg_temp.dene(:frk,$q$select to_jsonb(public.csr_duyuru_okudum((public.csr_duyuru_okunmamis()->0->>'id')::bigint))$q$);
SELECT '6 Forklift tekrar 0', pg_temp.dene(:frk,$q$select to_jsonb(jsonb_array_length(public.csr_duyuru_okunmamis()))$q$);
SELECT '7 Gulcan liste okuyan', pg_temp.dene(:gul,$q$select public.csr_duyuru_listesi()->'duyurular'->0->'okuyan_sayisi'$q$);
SELECT '8 Forklift liste sayisiz', pg_temp.dene(:frk,$q$select jsonb_build_object('y',public.csr_duyuru_listesi()->'yapabilir','s',public.csr_duyuru_listesi()->'duyurular'->0->'okuyan_sayisi')$q$);
SELECT '9 eski bitis (red)', pg_temp.dene(:ami,$q$select public.csr_duyuru_yayinla('{"baslik":"Eski","metin":"xxx","yayin_bitis":"2020-01-01"}')$q$);
SELECT '10 Amir yayinla', pg_temp.dene(:ami,$q$select public.csr_duyuru_yayinla('{"baslik":"Vardiya değişikliği","metin":"Pazartesi vardiya 07:00"}')->'belge_no'$q$);
SELECT '11 Forklift kaldir (red)', pg_temp.dene(:frk,$q$select public.csr_duyuru_kaldir((public.csr_duyuru_okunmamis()->0->>'id')::bigint)$q$);
SELECT '12 Amir kaldir', pg_temp.dene(:ami,$q$select public.csr_duyuru_kaldir((public.csr_duyuru_listesi()->'duyurular'->0->>'id')::bigint)->'kaldirildi'$q$);
SELECT '13 Forklift kaldirilan cikmaz', pg_temp.dene(:frk,$q$select to_jsonb(jsonb_array_length(public.csr_duyuru_okunmamis()))$q$);
RESET ROLE;
ROLLBACK;
