-- V8I: BigBag musteri iadesi. Tam/yarim iade kabul (depo sefi, vardiya amiri), KARANTINA korumasi,
-- Kalite karari (vardiya disinda da), Agromel karari, tamamlama ve bolge degisimi.
\set ON_ERROR_STOP 1
RESET ROLE;
SET session_replication_role = replica;
-- Depo sefi (Melik) bu vardiyada calisiyor; Kalite (0017) vardiyada DEGIL (karar yine verilebilmeli).
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid, baslangic, bitis, gerekce, yapan_uid)
  SELECT '46b96ea8-e258-46eb-afcf-3e9a69bf3a49', clock_timestamp() - interval '1 hour', s.bitis, 'V8I test', '46b96ea8-e258-46eb-afcf-3e9a69bf3a49'
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s;
UPDATE csr_hammadde.vardiya_fazla_mesai f SET bitis = s.bitis
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
 WHERE f.personel_uid = '00000000-0000-0000-0000-00000000000b' AND f.bitis < s.bitis;
-- Satilmis test BigBag'leri (eski sistem) ve stokta bir BigBag
INSERT INTO public.bigbag_kayitlari(seri_no, bigbag_no, uretim_tarihi, miktar, urun_kodu, kaynak, durum, musteri, satis_tarihi, bigbag_bolgesi)
VALUES ('V8I-T1', 9001, current_date - 5, 1000, 'r-LDPE 2000', '1.EXTRUDER', 'SATILDI', 'KOROPLAST', current_date - 2, 'A-1'),
       ('V8I-T2', 9002, current_date - 5, 1000, 'r-LDPE 2000', '1.EXTRUDER', 'SATILDI', 'KOROZO', current_date - 1, 'A-2'),
       ('V8I-T3', 9003, current_date - 5, 900, 'r-LDPE 2000', '1.EXTRUDER', 'DEPO SEVK', NULL, NULL, 'A-3');
-- Yeni sistemden teslim alinmis bir BigBag satilmis olsun (bolge degisimi kontrollu)
-- Dolum istasyonu BigBag'i varsa teslim alinmis say (uretim kimlik korumasi da denensin)
UPDATE csr_hammadde.bigbag_uretim_teslimleri t SET teslim_durumu = 'TESLIM_ALINDI', teslim_alan_uid = '46b96ea8-e258-46eb-afcf-3e9a69bf3a49', teslim_zamani = clock_timestamp()
 WHERE t.bigbag_id = (SELECT max(b.id) FROM public.bigbag_kayitlari b JOIN csr_hammadde.bigbag_uretim_teslimleri x ON x.bigbag_id = b.id
                       WHERE b.kaynak = 'DOLUM İSTASYONU' AND b.durum = 'DEPO SEVK' AND x.teslim_durumu = 'TESLIM_BEKLIYOR'
                         AND NOT EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id = b.id));
CREATE TABLE IF NOT EXISTS public.t_v8i(ad text PRIMARY KEY, deger text);
GRANT ALL ON public.t_v8i TO authenticated;
INSERT INTO public.t_v8i
  SELECT 'yeni', b.id::text FROM csr_hammadde.bigbag_uretim_teslimleri t JOIN public.bigbag_kayitlari b ON b.id = t.bigbag_id
   WHERE t.teslim_durumu = 'TESLIM_ALINDI' AND b.durum = 'DEPO SEVK'
     AND NOT EXISTS (SELECT 1 FROM csr_hammadde.bigbag_uretim_iptalleri i WHERE i.bigbag_id = b.id)
   ORDER BY (b.kaynak = 'DOLUM İSTASYONU') DESC, b.id DESC LIMIT 1;
UPDATE public.bigbag_kayitlari SET durum = 'SATILDI', musteri = 'SİSAN', satis_tarihi = current_date
 WHERE id = (SELECT deger::bigint FROM public.t_v8i WHERE ad = 'yeni');
SET session_replication_role = origin;

CREATE FUNCTION test_yardim.kimx(u text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN RESET ROLE; PERFORM set_config('request.jwt.claim.sub', u, false);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', false); SET ROLE authenticated; END $$;
CREATE FUNCTION test_yardim.iade(i text, p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$ SELECT public.csr_iade_api(i, p) $$;
CREATE FUNCTION test_yardim.bb(s text) RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT id FROM public.bigbag_kayitlari WHERE seri_no = s $$;
CREATE FUNCTION test_yardim.bdurum(s text) RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT durum FROM public.bigbag_kayitlari WHERE seri_no = s $$;
CREATE FUNCTION test_yardim.idx(s text) RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  SELECT r.id FROM csr_hammadde.bigbag_iadeleri r JOIN public.bigbag_kayitlari b ON b.id = r.bigbag_id WHERE b.seri_no = s ORDER BY r.id DESC LIMIT 1 $$;
CREATE FUNCTION test_yardim.yeni() RETURNS bigint LANGUAGE sql AS $$ SELECT deger::bigint FROM public.t_v8i WHERE ad = 'yeni' $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;

-- 1. Yetkiler
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.bekle('V8I: depo sefi iade kabul eder, karar veremez',
  (SELECT (r->>'kabul')::boolean AND NOT (r->>'karar')::boolean FROM test_yardim.iade('yetki') r));
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8I: kalite karar verir, kabul edemez',
  (SELECT NOT (r->>'kabul')::boolean AND (r->>'karar')::boolean FROM test_yardim.iade('yetki') r));
SELECT test_yardim.hata('V8I: kalite iade kabul edemez',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T1'), 'tur','TAM','bolge','X','neden','n'))$$, 'kabul yetkiniz yok');
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8I: uretim operatoru iade islemi yapamaz', $$SELECT test_yardim.iade('yetki')$$, 'yetkiniz yok');
SELECT test_yardim.hata('V8I: istemci iade tablosunu okuyamaz', $$SELECT count(*) FROM csr_hammadde.bigbag_iadeleri$$, 'permission denied');
SELECT test_yardim.hata('V8I: istemci iade izni yazamaz',
  $$INSERT INTO csr_hammadde.v8i_iade_izni VALUES (txid_current(), 1, auth.uid(), 'KARAR')$$, 'permission denied');

-- 2. Tam iade
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.bekle('V8I: aday satilmis BigBag iade edilebilir',
  (test_yardim.iade('aday', '{"seri_no":"v8i-t1"}')->>'iade_edilebilir')::boolean);
SELECT test_yardim.hata('V8I: stoktaki BigBag iade alinamaz',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T3'), 'tur','TAM','bolge','X','neden','n'))$$, 'Yalniz satilmis');
SELECT test_yardim.hata('V8I: iade nedeni zorunlu',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T1'), 'tur','TAM','bolge','X','neden',' '))$$, 'nedeni zorunlu');
SELECT test_yardim.bekle('V8I: tam iade kabul',
  test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T1'), 'tur','TAM','bolge','IADE-1','neden','Renk farki'))->>'tur'='TAM');
RESET ROLE;
SELECT test_yardim.bekle('V8I: tam iade BigBag KARANTINA, musteri iade kaydinda',
  (SELECT b.durum='KARANTINA' AND b.musteri IS NULL AND b.satis_tarihi IS NULL AND b.bigbag_bolgesi='IADE-1'
      AND r.musteri='KOROPLAST' AND r.kg=1000 AND r.durum='KARAR_BEKLIYOR' AND r.kabul_eden_isim='Depo Sefi'
          AND b.islem_gecmisi->0->>'ozet' LIKE 'Iade alindi (tam)%'
   FROM public.bigbag_kayitlari b JOIN csr_hammadde.bigbag_iadeleri r ON r.bigbag_id=b.id WHERE b.seri_no='V8I-T1'));
SELECT test_yardim.bekle('V8I: islem izni islem sonunda temizlenir', NOT EXISTS (SELECT 1 FROM csr_hammadde.v8i_iade_izni));

-- 3. KARANTINA korumasi
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.hata('V8I: karantinadaki BigBag elle stoka alinamaz',
  $$UPDATE public.bigbag_kayitlari SET durum='DEPO SEVK' WHERE seri_no='V8I-T1'$$, 'Karantina durumu yalniz iade');
SELECT test_yardim.hata('V8I: karantinadaki BigBag elle satilamaz',
  $$UPDATE public.bigbag_kayitlari SET durum='SATILDI', musteri='KOROZO' WHERE seri_no='V8I-T1'$$, 'Karantina durumu yalniz iade');
SELECT test_yardim.hata('V8I: BigBag elle KARANTINA yapilamaz',
  $$UPDATE public.bigbag_kayitlari SET durum='KARANTINA' WHERE seri_no='V8I-T3'$$, 'Karantina durumu yalniz iade');
SELECT test_yardim.hata('V8I: karantina gerekceli geri alma ile acilamaz',
  $$SELECT public.csr_14b6d_stok_geri_al(test_yardim.bb('V8I-T1'), 'KARANTINA', 'deneme')$$, 'geri almaya uygun degil');
SELECT test_yardim.hata('V8I: karantina BigBag yeni kayit olarak acilamaz',
  $$INSERT INTO public.bigbag_kayitlari(seri_no, miktar, urun_kodu, kaynak, durum, bigbag_bolgesi) VALUES ('V8I-X', 10, 'r-LDPE 2000', '1.EXTRUDER', 'KARANTINA', 'A')$$, 'stok durumu');
UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='A-33' WHERE seri_no='V8I-T3';
SELECT test_yardim.bekle('V8I: stoktaki BigBag elle duzenleme bozulmadi',
  (SELECT bigbag_bolgesi FROM public.bigbag_kayitlari WHERE seri_no='V8I-T3')='A-33');

-- 4. Kalite karari
SELECT test_yardim.hata('V8I: depo sefi karar veremez',
  $$SELECT test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','NORMAL'))$$, 'yalniz Kalite');
SELECT test_yardim.hata('V8I: karar oncesi tamamlanamaz',
  $$SELECT test_yardim.iade('tamamla', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1')))$$, 'Kalite karari bekleniyor');
SELECT test_yardim.kimu('17');
SELECT test_yardim.hata('V8I: vardiya disindaki kalite BigBag''i elle degistiremez (vardiya korumasi duruyor)',
  $$UPDATE public.bigbag_kayitlari SET son_islem_yapan='x' WHERE seri_no='V8I-T3'$$, 'vardiya');
SELECT test_yardim.bekle('V8I: kalite karantinada tutar (vardiya disinda)',
  test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','KARANTINA','not','Analiz bekleniyor'))->>'bigbag_durum'='KARANTINA');
SELECT test_yardim.hata('V8I: zaten karantinada',
  $$SELECT test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','KARANTINA'))$$, 'zaten karantinada');
SELECT test_yardim.hata('V8I: gecersiz karar',
  $$SELECT test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','SAT'))$$, 'Karar NORMAL');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8I: vardiya amiri karantinaya tasidi (bolge)',
  (test_yardim.iade('tamamla', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'bolge','KAR-1'))->>'tamam')::boolean);
SELECT test_yardim.hata('V8I: ikinci kez tamamlanamaz',
  $$SELECT test_yardim.iade('tamamla', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1')))$$, 'zaten tamamlandi');
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8I: kalite sonra normal stoka alir',
  test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','NORMAL'))->>'bigbag_durum'='DEPO SEVK');
SELECT test_yardim.hata('V8I: karar verilmis iade tekrar kararlanamaz',
  $$SELECT test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1'), 'karar','AGROMEL'))$$, 'karar verilmis');
RESET ROLE;
SELECT test_yardim.bekle('V8I: normal stok karari: DEPO SEVK, bolge KAR-1, yeni aksiyon bekliyor, gecmis 2 karar',
  (SELECT b.durum='DEPO SEVK' AND b.bigbag_bolgesi='KAR-1' AND r.durum='NORMAL_STOK' AND NOT r.aksiyon_tamam
      AND jsonb_array_length(r.karar_gecmisi)=2 AND r.karar_veren_isim='Kalite Y'
   FROM public.bigbag_kayitlari b JOIN csr_hammadde.bigbag_iadeleri r ON r.bigbag_id=b.id WHERE b.seri_no='V8I-T1'));
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.bekle('V8I: depo sefi bolgesiz tamamlar',
  (test_yardim.iade('tamamla', jsonb_build_object('iade_id', test_yardim.idx('V8I-T1')))->>'tamam')::boolean);
SELECT test_yardim.bekle('V8I: normal stoka donen BigBag yeniden satilabilir durumda',
  test_yardim.bdurum('V8I-T1')='DEPO SEVK');

-- 5. Yarim iade
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8I: yarim iade yeni BigBag acar',
  test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T2'), 'tur','YARIM','kg','300','bolge','IADE-2','neden','Nem'))->>'seri_no'='V8I-T2-I1');
RESET ROLE;
SELECT test_yardim.bekle('V8I: yarim iade: satilan kayit SATILDI kalir, yeni BigBag 300 kg KARANTINA',
  (SELECT k.durum='SATILDI' AND k.miktar=1000 AND k.musteri='KOROZO' AND y.durum='KARANTINA' AND y.miktar=300
      AND y.kaynak='İADE' AND y.urun_kodu=k.urun_kodu AND y.bigbag_bolgesi='IADE-2' AND y.bigbag_no IS NOT NULL
      AND r.tur='YARIM' AND r.kaynak_bigbag_id=k.id AND r.musteri='KOROZO'
   FROM public.bigbag_kayitlari k, public.bigbag_kayitlari y JOIN csr_hammadde.bigbag_iadeleri r ON r.bigbag_id=y.id
   WHERE k.seri_no='V8I-T2' AND y.seri_no='V8I-T2-I1'));
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8I: aday onceki iade kilosunu gosterir',
  (test_yardim.iade('aday', '{"seri_no":"V8I-T2"}')->>'onceki_iade_kg')::numeric=300);
SELECT test_yardim.hata('V8I: iade kilosu satilani asamaz',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T2'), 'tur','YARIM','kg','800','bolge','X','neden','n'))$$, 'asiyor');
SELECT test_yardim.hata('V8I: yarim iadeden sonra tam iade secilemez',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T2'), 'tur','TAM','bolge','X','neden','n'))$$, 'yarim iade alinmis');
SELECT test_yardim.hata('V8I: kilo gecersiz',
  $$SELECT test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T2'), 'tur','YARIM','kg','-5','bolge','X','neden','n'))$$, 'kilo gecersiz');
SELECT test_yardim.bekle('V8I: kalan 700 kg ikinci yarim iade',
  test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.bb('V8I-T2'), 'tur','YARIM','kg','700','bolge','IADE-2','neden','Nem'))->>'seri_no'='V8I-T2-I2');
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8I: kalite Agromel karari (Agromel listesinde olmasa da)',
  test_yardim.iade('karar', jsonb_build_object('iade_id', test_yardim.idx('V8I-T2-I1'), 'karar','AGROMEL'))->>'bigbag_durum'='AGROMELDEN BESLEME');
SELECT test_yardim.bekle('V8I: Agromel karari BigBag durumunda',
  test_yardim.bdurum('V8I-T2-I1')='AGROMELDEN BESLEME');
SELECT test_yardim.hata('V8I: kalite elle Agromel yapamaz (izin yalniz iade kararinda)',
  $$UPDATE public.bigbag_kayitlari SET durum='AGROMELDEN BESLEME' WHERE seri_no='V8I-T3'$$, 'Agromelden Besleme yetkiniz yok');

-- 6. Yeni sistemden teslim alinmis BigBag: tam iade ile bolge degisir
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.hata('V8I: teslimli BigBag bolgesi elle degismez (koruma duruyor)',
  $$UPDATE public.bigbag_kayitlari SET bigbag_bolgesi='ELLE' WHERE id=test_yardim.yeni()$$, 'kontrollu');
SELECT test_yardim.bekle('V8I: teslimli BigBag tam iade (bolge degisir)',
  test_yardim.iade('kabul', jsonb_build_object('bigbag_id', test_yardim.yeni(), 'tur','TAM','bolge','IADE-3','neden','Kontaminasyon'))->>'tur'='TAM');
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8I: teslimli BigBag normal stoka',
  test_yardim.iade('karar', jsonb_build_object('iade_id', (SELECT max(id) FROM jsonb_to_recordset(test_yardim.iade('liste')) x(id bigint, bigbag_id bigint) WHERE bigbag_id=test_yardim.yeni()), 'karar','NORMAL'))->>'bigbag_durum'='DEPO SEVK');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8I: amir yeni bolgeye tasidi',
  (test_yardim.iade('tamamla', jsonb_build_object('iade_id', (SELECT max(id) FROM jsonb_to_recordset(test_yardim.iade('liste')) x(id bigint, bigbag_id bigint) WHERE bigbag_id=test_yardim.yeni()), 'bolge','B-9'))->>'tamam')::boolean);
RESET ROLE;
SELECT test_yardim.bekle('V8I: teslimli BigBag DEPO SEVK, bolge B-9',
  (SELECT durum='DEPO SEVK' AND bigbag_bolgesi='B-9' FROM public.bigbag_kayitlari WHERE id=test_yardim.yeni()));

-- 7. Liste
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8I: liste 4 iade, acik olanlar once',
  (SELECT jsonb_array_length(l)=4 AND (l->0->>'acik')::boolean FROM test_yardim.iade('liste') l));
SELECT test_yardim.bekle('V8I: karar bekleyen 1 (T2-I2), depo aksiyonu bekleyen 1 (T2-I1 Agromel)',
  (SELECT (r->>'bekleyen')::int=1 AND (r->>'aksiyon')::int=1 FROM test_yardim.iade('yetki') r));
RESET ROLE;
SELECT test_yardim.bekle('V8I: izin tablosu bos', NOT EXISTS (SELECT 1 FROM csr_hammadde.v8i_iade_izni));
SELECT test_yardim.bekle('V8I: anon iade API cagiramaz',
  NOT has_function_privilege('anon','public.csr_iade_api(text,jsonb)','EXECUTE'));
SELECT ' SENARYO V8I BITTI';
