-- SQL 13 yerel test (ROLLBACK ile biter)
BEGIN;
\i /var/tmp/t13/13.sql
INSERT INTO auth.users(id) SELECT ("x")::uuid FROM (VALUES (1)) v(n), LATERAL (SELECT unnest(ARRAY['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4','00000000-0000-0000-0000-0000000000a5']) AS "x") z;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['depo_operatoru','kalite','forklift_operatoru','vardiya_amiri','insan_kaynaklari']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000a1','Depocu','depo_operatoru'),
 ('00000000-0000-0000-0000-0000000000a2','Kaliteci','kalite'),
 ('00000000-0000-0000-0000-0000000000a3','Forkliftci','forklift_operatoru'),
 ('00000000-0000-0000-0000-0000000000a4','Vardiya','vardiya_amiri'),
 ('00000000-0000-0000-0000-0000000000a5','IK','insan_kaynaklari');
SET ROLE authenticated;
CREATE TEMP TABLE IF NOT EXISTS r(ad text, sonuc text);
CREATE OR REPLACE FUNCTION pg_temp.dene(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE x jsonb; BEGIN PERFORM set_config('request.jwt.claim.sub',u,true); EXECUTE q INTO x; RETURN 'OK '||left(coalesce(x::text,''),160);
EXCEPTION WHEN others THEN RETURN 'HATA '||SQLERRM; END $$;
\set d '''00000000-0000-0000-0000-0000000000a1'''
\set k '''00000000-0000-0000-0000-0000000000a2'''
\set f '''00000000-0000-0000-0000-0000000000a3'''
\set v '''00000000-0000-0000-0000-0000000000a4'''
\set i '''00000000-0000-0000-0000-0000000000a5'''
SELECT '1 depo profil', pg_temp.dene(:d,'select public.csr_kys_form_profil()');
SELECT '2 depo FR014', pg_temp.dene(:d,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC Ltd","kalemler":[{"urun":"r-LDPE","bigbag_no":"CSR000005"}],"fotograflar":["data:image/jpeg;base64,AAAA"]}')$q$);
SELECT '3 forklift FR014 (red)', pg_temp.dene(:f,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[{"urun":"x"}]}')$q$);
SELECT '4 bos kalem (red)', pg_temp.dene(:d,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[]}')$q$);
SELECT '5 kotu foto (red)', pg_temp.dene(:d,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC","kalemler":[{"urun":"x"}],"fotograflar":["javascript:1"]}')$q$);
SELECT '6 depo duzeltme kendine (red)', pg_temp.dene(:d,'select public.csr_kys_form_karar(1,1,''ONAYLA'')');
SELECT '7 kalite bekleyen', pg_temp.dene(:k,'select public.csr_kys_form_listesi(''KYS.FR.014'',''BEKLEYEN'')');
SELECT '8 kalite duzeltme gerekcesiz (red)', pg_temp.dene(:k,'select public.csr_kys_form_karar(1,1,''DUZELTME'')');
SELECT '9 kalite duzeltme', pg_temp.dene(:k,$q$select public.csr_kys_form_karar(1,1,'DUZELTME','{"gerekce":"Foto eksik"}')$q$);
SELECT '10 depo yeniden gonder', pg_temp.dene(:d,$q$select public.csr_kys_form_kaydet('KYS.FR.014','{"firma":"ABC Ltd","kalemler":[{"urun":"r-LDPE"}]}',1,2)$q$);
SELECT '11 kalite onay eski surum (red)', pg_temp.dene(:k,'select public.csr_kys_form_karar(1,2,''ONAYLA'')');
SELECT '12 kalite onay', pg_temp.dene(:k,'select public.csr_kys_form_karar(1,3,''ONAYLA'')');
SELECT '13 forklift getir (red)', pg_temp.dene(:f,'select public.csr_kys_form_getir(1)');
SELECT '14 depo getir', pg_temp.dene(:d,'select public.csr_kys_form_getir(1)->''gecmis''');
SELECT '15 vardiya FR036', pg_temp.dene(:v,$q$select public.csr_kys_form_kaydet('KYS.FR.036','{"ilgili_personel":"Ali Veli","konular":["KKD"],"birimler":["ISG"],"oncelik":"ACIL","gozlem":"Baret takmıyor"}')$q$);
SELECT '16 depo FR036 (red)', pg_temp.dene(:d,$q$select public.csr_kys_form_kaydet('KYS.FR.036','{"ilgili_personel":"Ali","konular":["KKD"],"birimler":["ISG"],"oncelik":"ACIL","gozlem":"xxx"}')$q$);
SELECT '17 vardiya degerlendir (red)', pg_temp.dene(:v,$q$select public.csr_kys_form_karar(2,1,'DEGERLENDIR','{"sonuc":"x","durum":"ACIK"}')$q$);
SELECT '18 IK degerlendir acik', pg_temp.dene(:i,$q$select public.csr_kys_form_karar(2,1,'DEGERLENDIR','{"sonuc":"Eğitim verilecek","sorumlu":"İSG","hedef_tarih":"2026-12-30","durum":"ACIK"}')$q$);
SELECT '19 IK tamamla', pg_temp.dene(:i,$q$select public.csr_kys_form_karar(2,2,'DEGERLENDIR','{"sonuc":"Eğitim verildi","durum":"TAMAMLANDI"}')$q$);
SELECT '20 vardiya tumu', pg_temp.dene(:v,'select jsonb_array_length(public.csr_kys_form_listesi(''KYS.FR.036'',''TUMU''))');
SELECT '21 depo tumu (red)', pg_temp.dene(:d,'select public.csr_kys_form_listesi(''KYS.FR.014'',''TUMU'')');
SELECT '22 liste fotosuz', pg_temp.dene(:k,'select public.csr_kys_form_listesi(''KYS.FR.014'',''TUMU'')->0->''veri''');
SELECT '23 tablo dogrudan (red)', pg_temp.dene(:k,'select to_jsonb(count(*)) from csr_kys.kys_formlar');
SELECT '24 kalite profil', pg_temp.dene(:k,'select public.csr_kys_form_profil()');
RESET ROLE;
ROLLBACK;
