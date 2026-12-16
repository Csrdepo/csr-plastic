-- V8L: BigBag detayina laboratuvar analiz gorseli (numuneden ayri). Yalniz laboratuvar ekler, herkes gorur.
\set ON_ERROR_STOP 1
RESET ROLE;
-- Yerel stub: Supabase storage.objects (yalniz bu test icin)
CREATE SCHEMA IF NOT EXISTS storage;
CREATE TABLE IF NOT EXISTS storage.objects(bucket_id text, name text, metadata jsonb);
SET session_replication_role = replica;
INSERT INTO auth.users(id, email) VALUES ('6b295e4d-585c-441f-acfb-d9f6b4484375', 'lab@test') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid, gorunen_isim, rol) VALUES ('6b295e4d-585c-441f-acfb-d9f6b4484375', 'Lab Ebrar', 'kalite') ON CONFLICT DO NOTHING;
UPDATE csr_yetki_plan.plan_v1 SET icerik = jsonb_set(icerik, '{profiller}', (icerik->'profiller') || '[{"uid":"6b295e4d-585c-441f-acfb-d9f6b4484375"}]'::jsonb)
 WHERE surum = '20261128_v1' AND NOT (icerik->'profiller') @> '[{"uid":"6b295e4d-585c-441f-acfb-d9f6b4484375"}]'::jsonb;
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid, baslangic, bitis, gerekce, yapan_uid)
  SELECT u, clock_timestamp() - interval '1 hour', s.bitis, 'V8L test', u
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s,
       (VALUES ('6b295e4d-585c-441f-acfb-d9f6b4484375'::uuid), ('46b96ea8-e258-46eb-afcf-3e9a69bf3a49'::uuid)) x(u)
 WHERE NOT EXISTS (SELECT 1 FROM csr_hammadde.vardiya_fazla_mesai f WHERE f.personel_uid = x.u AND f.bitis >= clock_timestamp());
INSERT INTO public.bigbag_kayitlari(seri_no, bigbag_no, uretim_tarihi, miktar, urun_kodu, kaynak, durum, bigbag_bolgesi, numune_gorsel)
VALUES ('V8L-1', 9201, current_date - 2, 1000, 'r-LDPE 3000', '1.EXTRUDER', 'DEPO SEVK', 'S-1', 'csr-file:46b96ea8-e258-46eb-afcf-3e9a69bf3a49/11111111-1111-4111-8111-111111111111.jpg');
INSERT INTO storage.objects(bucket_id, name, metadata) VALUES
 ('csr-bigbag-numune-v8d', '6b295e4d-585c-441f-acfb-d9f6b4484375/22222222-2222-4222-8222-222222222222.jpg', '{"size":"150000","mimetype":"image/jpeg"}'),
 ('csr-bigbag-numune-v8d', '6b295e4d-585c-441f-acfb-d9f6b4484375/33333333-3333-4333-8333-333333333333.jpg', '{"size":"9000000","mimetype":"image/jpeg"}'),
 ('csr-bigbag-numune-v8d', '46b96ea8-e258-46eb-afcf-3e9a69bf3a49/44444444-4444-4444-8444-444444444444.jpg', '{"size":"150000","mimetype":"image/jpeg"}');
SET session_replication_role = origin;

SELECT test_yardim.kimx('6b295e4d-585c-441f-acfb-d9f6b4484375');
SELECT test_yardim.hata('V8L: baskasinin dosyasi eklenemez',
  $$UPDATE public.bigbag_kayitlari SET analiz_gorsel = 'csr-file:46b96ea8-e258-46eb-afcf-3e9a69bf3a49/44444444-4444-4444-8444-444444444444.jpg' WHERE seri_no = 'V8L-1'$$, 'oturuma ait degil');
SELECT test_yardim.hata('V8L: kamera dosyasi olmayan deger reddedilir',
  $$UPDATE public.bigbag_kayitlari SET analiz_gorsel = 'data:image/png;base64,AAAA' WHERE seri_no = 'V8L-1'$$, 'kamera ile');
SELECT test_yardim.hata('V8L: buyuk dosya reddedilir',
  $$UPDATE public.bigbag_kayitlari SET analiz_gorsel = 'csr-file:6b295e4d-585c-441f-acfb-d9f6b4484375/33333333-3333-4333-8333-333333333333.jpg' WHERE seri_no = 'V8L-1'$$, 'boyutu gecersiz');
SELECT test_yardim.hata('V8L: depoda olmayan dosya reddedilir',
  $$UPDATE public.bigbag_kayitlari SET analiz_gorsel = 'csr-file:6b295e4d-585c-441f-acfb-d9f6b4484375/55555555-5555-4555-8555-555555555555.jpg' WHERE seri_no = 'V8L-1'$$, 'bulunamadi');
UPDATE public.bigbag_kayitlari SET analiz_gorsel = 'csr-file:6b295e4d-585c-441f-acfb-d9f6b4484375/22222222-2222-4222-8222-222222222222.jpg',
  melt_flow_index = '3,2' WHERE seri_no = 'V8L-1';
RESET ROLE;
SELECT test_yardim.bekle('V8L: laboratuvar analiz gorselini MFI ile birlikte ekler, numune fotografi degismez',
  (SELECT analiz_gorsel LIKE 'csr-file:6b295e4d%' AND melt_flow_index = '3,2' AND numune_gorsel LIKE 'csr-file:46b96ea8%' FROM public.bigbag_kayitlari WHERE seri_no = 'V8L-1'));
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.bekle('V8L: depo sefi analiz gorselini gorebilir (dosya okuma izni)',
  public.csr_v8d_numune_okuma_izinli('6b295e4d-585c-441f-acfb-d9f6b4484375/22222222-2222-4222-8222-222222222222.jpg'));
SELECT test_yardim.bekle('V8L: numune fotografi okuma izni bozulmadi',
  public.csr_v8d_numune_okuma_izinli('46b96ea8-e258-46eb-afcf-3e9a69bf3a49/11111111-1111-4111-8111-111111111111.jpg'));
SELECT test_yardim.bekle('V8L: bagli olmayan dosya okunamaz',
  NOT public.csr_v8d_numune_okuma_izinli('6b295e4d-585c-441f-acfb-d9f6b4484375/33333333-3333-4333-8333-333333333333.jpg'));
SELECT test_yardim.hata('V8L: depo sefi analiz gorseli degistiremez',
  $$UPDATE public.bigbag_kayitlari SET analiz_gorsel = NULL WHERE seri_no = 'V8L-1'$$, 'yalniz laboratuvar');
SELECT test_yardim.hata('V8L: depo sefi koku giremez',
  $$UPDATE public.bigbag_kayitlari SET koku = 'VAR' WHERE seri_no = 'V8L-1'$$, 'yalniz laboratuvar');
SELECT test_yardim.kimx('6b295e4d-585c-441f-acfb-d9f6b4484375');
UPDATE public.bigbag_kayitlari SET koku = 'HAFIF', gaz = 'YOK' WHERE seri_no = 'V8L-1';
SELECT test_yardim.hata('V8L: koku yalniz YOK / HAFIF / VAR',
  $$UPDATE public.bigbag_kayitlari SET koku = 'COK' WHERE seri_no = 'V8L-1'$$, 'koku_gaz_check');
UPDATE public.bigbag_kayitlari SET analiz_gorsel = NULL WHERE seri_no = 'V8L-1';
RESET ROLE;
SELECT test_yardim.bekle('V8L: laboratuvar analiz gorselini kaldirabilir', (SELECT analiz_gorsel IS NULL FROM public.bigbag_kayitlari WHERE seri_no = 'V8L-1'));
SELECT test_yardim.bekle('V8L: laboratuvar koku HAFIF / gaz YOK girer', (SELECT koku = 'HAFIF' AND gaz = 'YOK' FROM public.bigbag_kayitlari WHERE seri_no = 'V8L-1'));
SET session_replication_role = replica;
DELETE FROM public.bigbag_kayitlari WHERE seri_no = 'V8L-1';
DELETE FROM storage.objects WHERE name LIKE '6b295e4d%' OR name LIKE '46b96ea8%/4444%';
SET session_replication_role = origin;
SELECT 'SENARYO V8L BITTI';
