-- V8H: Uretim formlari is emri basina. Ayni vardiyada art arda iki is emri (ayni hat),
-- BigBag mutabakati, onay, duzeltme zinciri, eski ekran uyumu ve Ayristirma taslagi.
\set ON_ERROR_STOP 1
RESET ROLE;
-- Test kullanicilarinin fazla mesaisi aktif vardiya icinde bitsin (taslak donem kontrolu).
SET session_replication_role = replica;
UPDATE csr_hammadde.vardiya_fazla_mesai f
   SET baslangic = greatest(s.baslangic, clock_timestamp() - interval '1 hour'), bitis = s.bitis
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
 WHERE f.personel_uid IN ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000d');
UPDATE public.is_emirleri SET uretim_aktif=false WHERE is_emri_no LIKE 'TEST-%';
-- Ayni gun, ayni hatta art arda iki is emri: once 1. aktif. D: ayni anda farkli hatta.
INSERT INTO public.is_emirleri(is_emri_no,tarih,uretim_aktif,urun_kodu,extruder_hatti,yikama_hatti,uretim_lot_no,dolum_tipi,lazer_filtre_elek_tipi,mesh_filtre_elek_tipi)
 SELECT x.no, s.uretim_gunu, x.aktif, 'r-LDPE 2000', x.h||'.EXTRUDER', x.h||'.YIKAMA', x.lot, 'Big Bag', 'L1', 'M1'
 FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s,
  (VALUES ('V8H-1','LOT-V8H-1',true,'1'),('V8H-2','LOT-V8H-2',false,'1'),('V8H-D','LOT-V8H-D',true,'2')) x(no,lot,aktif,h);
SET session_replication_role = origin;

CREATE TABLE IF NOT EXISTS public.t_v8h(ad text PRIMARY KEY, deger text);
GRANT ALL ON public.t_v8h TO authenticated;
INSERT INTO public.t_v8h SELECT 'gun', uretim_gunu::text FROM csr_hammadde.vardiya_saatleri(clock_timestamp());
INSERT INTO public.t_v8h SELECT 'vardiya', vardiya::text FROM csr_hammadde.vardiya_saatleri(clock_timestamp());
INSERT INTO public.t_v8h SELECT 'e1', id::text FROM public.is_emirleri WHERE is_emri_no='V8H-1';
INSERT INTO public.t_v8h SELECT 'e2', id::text FROM public.is_emirleri WHERE is_emri_no='V8H-2';
INSERT INTO public.t_v8h SELECT 'ed', id::text FROM public.is_emirleri WHERE is_emri_no='V8H-D';
INSERT INTO public.t_v8h VALUES ('u1', gen_random_uuid()::text), ('u2', gen_random_uuid()::text), ('ud', gen_random_uuid()::text);

-- Yardimcilar: parametre ve uretim formu verisi
CREATE FUNCTION test_yardim.v(ad text) RETURNS text LANGUAGE sql AS $$ SELECT deger FROM public.t_v8h WHERE t_v8h.ad=v.ad $$;
CREATE FUNCTION test_yardim.p(e text, extra jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('form','uretim_kayit','gun',test_yardim.v('gun'),'vardiya',test_yardim.v('vardiya')::int)
         || CASE WHEN e IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('is_emri_id',test_yardim.v(e)) END || extra $$;
CREATE FUNCTION test_yardim.f(e text, no text, lot text, uid text, kg numeric, h text DEFAULT '1') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('f', jsonb_build_object(
    'is_emri_id', test_yardim.v(e)::bigint, 'is_emri_no', no, 'hammadde_lot_no', lot,
    'tarih', test_yardim.v('gun'), 'vardiya', CASE WHEN test_yardim.v('vardiya')='2' THEN 'GECE' ELSE 'SABAH' END,
    'uretilen_urun','r-LDPE 2000','hat_kombinasyonu',h||'.EXTRUDER / '||h||'.YIKAMA','dolum_tipi','Big Bag',
    'uretilen_kg', kg::text, 'silo_kg', '',
    'bigbag_listesi', jsonb_build_array(jsonb_build_object('no',1,'kg',kg::text,'form_satir_uid',test_yardim.v(uid),'is_emri_listesi',jsonb_build_array(no)))))
$$;
CREATE FUNCTION test_yardim.api(i text, p jsonb) RETURNS jsonb LANGUAGE sql AS $$ SELECT public.csr_uretim_api(i, p) $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;

-- 1. Iki is emri icin iki ayri taslak
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8H: 1. is emri taslagi',
  (test_yardim.api('taslak_yaz', test_yardim.p('e1', jsonb_build_object('surum',0,'veri',test_yardim.f('e1','V8H-1','LOT-V8H-1','u1',500))))->>'surum')='1');
SELECT test_yardim.bekle('V8H: 2. is emri ayri taslak (1. ezilmez)',
  (SELECT NOT (r ? 'cakisma') AND r->>'surum'='1'
   FROM test_yardim.api('taslak_yaz', test_yardim.p('e2', jsonb_build_object('surum',0,'veri',test_yardim.f('e2','V8H-2','LOT-V8H-2','u2',300)))) r));
SELECT test_yardim.bekle('V8H: taslaklar listesinde 2 is emri',
  jsonb_array_length(test_yardim.api('taslaklar', test_yardim.p(NULL)))=2);
SELECT test_yardim.bekle('V8H: 1. is emri taslagi kendi verisiyle okunur',
  test_yardim.api('taslak_oku', test_yardim.p('e1'))->'veri'->'f'->>'is_emri_no'='V8H-1');
SELECT test_yardim.bekle('V8H: 2. is emri taslagi kendi verisiyle okunur',
  test_yardim.api('taslak_oku', test_yardim.p('e2'))->'veri'->'f'->>'is_emri_no'='V8H-2');
SELECT test_yardim.bekle('V8H: eski ekran (is emri yok) son taslagi okur',
  test_yardim.api('taslak_oku', test_yardim.p(NULL))->'veri'->'f'->>'is_emri_no'='V8H-2');
SELECT test_yardim.hata('V8H: taslak is emri ile veri is emri uyusmali',
  $$SELECT test_yardim.api('taslak_yaz', test_yardim.p('e1', jsonb_build_object('surum',1,'veri',test_yardim.f('e2','V8H-2','LOT-V8H-2','u2',300))))$$,
  'uyusmuyor');
SELECT test_yardim.hata('V8H: is emri sayisal olmali',
  $$SELECT test_yardim.api('taslak_oku', test_yardim.p(NULL, '{"is_emri_id":"abc"}'))$$, 'Gecersiz is emri');

-- 2. BigBag: 1. is emri aktifken 1. is emri BigBag'i, sonra 2. is emri
SELECT test_yardim.bekle('V8H: 1. is emri BigBag stoga',
  (public.csr_bigbag_uretim_kaydet(test_yardim.v('u1')::uuid, test_yardim.v('u1')::uuid, test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint, 1)->>'basarili')::boolean);
RESET ROLE;
SET session_replication_role = replica;  -- 1. is emri kapatilir, 2. acilir (aktiflik normalde otomatik)
UPDATE public.is_emirleri SET uretim_aktif = (is_emri_no <> 'V8H-1') WHERE is_emri_no IN ('V8H-1','V8H-2');
SET session_replication_role = origin;
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8H: 2. is emri BigBag stoga (taslagi BigBag satirindan bulunur)',
  (public.csr_bigbag_uretim_kaydet(test_yardim.v('u2')::uuid, test_yardim.v('u2')::uuid, test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint, 1)->>'basarili')::boolean);
SELECT test_yardim.bekle('V8H: BigBag teslim kayitlari dogru is emrinde',
  (SELECT count(*) FROM jsonb_array_elements(public.csr_bigbag_operator_satirlari(test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint)->'bigbagler') x
    WHERE (x->>'form_satir_uid'=test_yardim.v('u1') AND x->>'is_emri_no'='V8H-1') OR (x->>'form_satir_uid'=test_yardim.v('u2') AND x->>'is_emri_no'='V8H-2'))=2);

-- 3. Iki form da onaya gider (BigBag mutabakati yalniz kendi is emri)
SELECT test_yardim.bekle('V8H: 1. is emri formu onaya gider (2. is emri BigBag''i eksik sayilmaz)',
  test_yardim.api('onaya_gonder', test_yardim.p('e1', '{"surum":1}'))->>'durum'='ONAY_BEKLIYOR');
SELECT test_yardim.bekle('V8H: ayni surum tekrar gonderilince ayni kayit',
  (test_yardim.api('onaya_gonder', test_yardim.p('e1', '{"surum":1}'))->>'tekrar')::boolean);
SELECT test_yardim.bekle('V8H: 2. is emri formu da onaya gider',
  test_yardim.api('onaya_gonder', test_yardim.p('e2', '{"surum":1}'))->>'durum'='ONAY_BEKLIYOR');
SELECT test_yardim.bekle('V8H: listede iki form, is emri numarasiyla',
  (SELECT count(*) FROM jsonb_array_elements(test_yardim.api('liste','{}')) x
    WHERE x->>'durum'='ONAY_BEKLIYOR' AND x->>'is_emri_no' IN ('V8H-1','V8H-2') AND (x->>'is_emri_id')::bigint<>0)=2);
INSERT INTO public.t_v8h SELECT 'o1', (x->>'id') FROM jsonb_array_elements(test_yardim.api('liste','{}')) x WHERE x->>'is_emri_no'='V8H-1' AND x->>'durum'='ONAY_BEKLIYOR';
INSERT INTO public.t_v8h SELECT 'o2', (x->>'id') FROM jsonb_array_elements(test_yardim.api('liste','{}')) x WHERE x->>'is_emri_no'='V8H-2' AND x->>'durum'='ONAY_BEKLIYOR';

-- 4. Amir: 1. formu onaylar, 2. formdan duzeltme ister
--    (Vardiyada operatorun QR ara urun BigBag'i de var: onayi engellememeli.)
RESET ROLE;
SELECT test_yardim.bekle('V8H: vardiyada operatorun QR ara urun BigBag''i var',
  EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id=t.bigbag_id
          WHERE t.operator_uid='00000000-0000-0000-0000-00000000000a' AND t.uretim_gunu=test_yardim.v('gun')::date
            AND t.vardiya=test_yardim.v('vardiya')::smallint AND b.kaynak='ARA ÜRÜN'));
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8H: amir 1. is emri formunu onaylar (nihai aktarim)',
  (test_yardim.api('karar', jsonb_build_object('id',test_yardim.v('o1'),'karar','ONAYLA','aciklama',''))->>'basarili')::boolean);
SELECT test_yardim.bekle('V8H: amir 2. is emri formundan duzeltme ister',
  (test_yardim.api('karar', jsonb_build_object('id',test_yardim.v('o2'),'karar','DUZELTME_ISTE','aciklama','kg kontrol'))->>'basarili')::boolean);

-- 5. Operator 2. formu duzeltir; 1. form onayli kalir
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8H: duzeltme 2. is emri verisiyle acilir',
  test_yardim.api('duzeltme_oku', jsonb_build_object('id',test_yardim.v('o2')))->'veri'->'f'->>'is_emri_no'='V8H-2');
SELECT test_yardim.bekle('V8H: duzeltme yazilir',
  (test_yardim.api('duzeltme_yaz', jsonb_build_object('id',test_yardim.v('o2'),'surum',1,
     'veri', jsonb_set(test_yardim.f('e2','V8H-2','LOT-V8H-2','u2',300), '{f,aciklama}', '"duzeltildi"'))) ->>'surum')='2');
SELECT test_yardim.bekle('V8H: duzeltilen 2. form yeniden onaya gider (1. onayli form engellemez)',
  test_yardim.api('yeniden_gonder', jsonb_build_object('id',test_yardim.v('o2'),'surum',2))->>'durum'='ONAY_BEKLIYOR');
INSERT INTO public.t_v8h SELECT 'o3', (x->>'id') FROM jsonb_array_elements(test_yardim.api('liste','{}')) x WHERE x->>'is_emri_no'='V8H-2' AND x->>'durum'='ONAY_BEKLIYOR';
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8H: amir 2. is emri formunu da onaylar (vardiyada ikinci onay)',
  (test_yardim.api('karar', jsonb_build_object('id',test_yardim.v('o3'),'karar','ONAYLA','aciklama',''))->>'basarili')::boolean);
RESET ROLE;
SELECT test_yardim.bekle('V8H: iki nihai uretim kaydi, iki is emri',
  (SELECT count(DISTINCT is_emri_no) FROM public.uretim_kayit_formlari WHERE is_emri_no IN ('V8H-1','V8H-2'))=2);
SELECT test_yardim.bekle('V8H: BigBag''ler kendi onayina bagli',
  (SELECT count(*) FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN csr_hammadde.form_onay_kayitlari k ON k.id=t.uretim_onay_id
    WHERE t.form_satir_uid IN (test_yardim.v('u1')::uuid, test_yardim.v('u2')::uuid) AND k.veri->'f'->>'is_emri_no'=t.is_emri_no)=2);

-- 6. Ayni is emri ikinci kez onaylanamaz
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8H: ayni is emri icin yeni taslak yazilabilir',
  (test_yardim.api('taslak_yaz', test_yardim.p('e1', jsonb_build_object('surum',1,'veri',test_yardim.f('e1','V8H-1','LOT-V8H-1','u1',500))))->>'surum')='2');
SELECT test_yardim.hata('V8H: ayni is emri formu ikinci kez onaya gidemez',
  $$SELECT test_yardim.api('onaya_gonder', test_yardim.p('e1', '{"surum":2}'))$$, 'onaylanmis');

-- 7. Eski ekran: is emri gondermeden tek is emri akisi aynen calisir (operator D, 2. hat)
SELECT test_yardim.kim('d');
SELECT test_yardim.bekle('V8H: eski ekran taslak yazar',
  (test_yardim.api('taslak_yaz', test_yardim.p(NULL, jsonb_build_object('surum',0,'veri',test_yardim.f('ed','V8H-D','LOT-V8H-D','ud',200,'2'))))->>'surum')='1');
SELECT test_yardim.bekle('V8H: eski ekran BigBag kaydeder',
  (public.csr_bigbag_uretim_kaydet(test_yardim.v('ud')::uuid, test_yardim.v('ud')::uuid, test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint, 1)->>'basarili')::boolean);
SELECT test_yardim.bekle('V8H: eski ekran onaya gonderir',
  test_yardim.api('onaya_gonder', test_yardim.p(NULL, '{"surum":1}'))->>'durum'='ONAY_BEKLIYOR');
SELECT test_yardim.bekle('V8H: eski ekran taslagi gunceller',
  (test_yardim.api('taslak_yaz', test_yardim.p(NULL, jsonb_build_object('surum',1,'veri',test_yardim.f('ed','V8H-D','LOT-V8H-D','ud',200,'2'))))->>'surum')='2');
SELECT test_yardim.hata('V8H: eski ekran ayni is emrinde ikinci bekleyen gonderemez',
  $$SELECT test_yardim.api('onaya_gonder', test_yardim.p(NULL, '{"surum":2}'))$$, 'bekleyen');

-- 8. Ayristirma taslagi: davranis ayni, hep 0 slotu
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8H: Ayristirma cizelge taslagi yazilir',
  (public.csr_15_taslak('ayristirma_cizelge', test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint, 'yaz', 0, '{"f":{"is_emri_id":"5","x":1}}')->>'surum')='1');
SELECT test_yardim.bekle('V8H: Ayristirma cizelge taslagi okunur',
  public.csr_15_taslak('ayristirma_cizelge', test_yardim.v('gun')::date, test_yardim.v('vardiya')::smallint, 'oku')->'veri'->'f'->>'x'='1');
RESET ROLE;
SELECT test_yardim.bekle('V8H: Ayristirma taslagi 0 slotunda',
  (SELECT is_emri_id FROM csr_hammadde.form_taslaklari WHERE form_kodu='ayristirma_cizelge')=0);
SELECT test_yardim.bekle('V8H: onay kayitlarinda is emri kolonu veriyle ayni',
  NOT EXISTS (SELECT 1 FROM csr_hammadde.form_onay_kayitlari WHERE is_emri_id IS DISTINCT FROM csr_hammadde.d_form_emir(form_kodu, veri)));
SELECT test_yardim.bekle('V8H: istemci yardimci fonksiyonu cagiramaz',
  NOT has_function_privilege('authenticated','csr_hammadde.d_form_emir(text,jsonb)','EXECUTE')
  AND NOT has_function_privilege('authenticated','csr_hammadde.csr_15_taslak_test(text,date,smallint,text,bigint,jsonb,bigint)','EXECUTE'));
SELECT ' SENARYO V8H BITTI';
