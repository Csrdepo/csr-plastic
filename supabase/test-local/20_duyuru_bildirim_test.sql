-- SQL 20 yerel test (SQL 13 kurulu; 19+20 bu işlemde; ROLLBACK ile biter). Yerelde telefon trigger'ı/ağ yok; yalnız zil satırları sayılır.
BEGIN;
\i /var/tmp/t13/19.sql
\i /var/tmp/t13/20.sql
ALTER TABLE public.csr_bildirimler DISABLE TRIGGER USER;
INSERT INTO auth.users(id) SELECT x::uuid FROM unnest(ARRAY['00000000-0000-0000-0000-0000000000b7','00000000-0000-0000-0000-0000000000b8','00000000-0000-0000-0000-0000000000b9']) x;
INSERT INTO csr_yetki.roller(kod,ad,izinler) SELECT x,x,'{}' FROM unnest(ARRAY['insan_kaynaklari','forklift_operatoru']) x ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-0000000000b7','Gulcan','insan_kaynaklari'),('00000000-0000-0000-0000-0000000000b8','F1','forklift_operatoru'),('00000000-0000-0000-0000-0000000000b9','F2','forklift_operatoru');
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b7',true);
SELECT '1 yayinla', public.csr_duyuru_yayinla('{"baslik":"Deneme duyuru","metin":"Metin"}')->>'belge_no';
RESET ROLE;
SELECT '2 zil satiri (yapan haric)', count(*), count(*) FILTER (WHERE alici='00000000-0000-0000-0000-0000000000b7') AS yapana, min(baslik)
  FROM public.csr_bildirimler WHERE olay='duyuru';
ROLLBACK;
