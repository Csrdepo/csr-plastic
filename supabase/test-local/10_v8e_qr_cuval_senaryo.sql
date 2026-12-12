-- V8E QR cuval akisi senaryosu. Her adim beklenen sonucu dogrular; hata olursa durur.
\set ON_ERROR_STOP 1
CREATE SCHEMA test_yardim;
CREATE FUNCTION test_yardim.kim(h text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', CASE h WHEN 'genel' THEN 'f64098e8-ab1a-4500-9b50-e867b80567ea' ELSE '00000000-0000-0000-0000-00000000000'||h END, false);
  PERFORM set_config('request.jwt.claim.role','authenticated',false);
  SET ROLE authenticated;
END $$;
CREATE FUNCTION test_yardim.bekle(ad text, kosul boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF kosul IS DISTINCT FROM true THEN RAISE EXCEPTION 'BASARISIZ: %', ad; END IF; RAISE NOTICE 'tamam: %', ad; END $$;
CREATE FUNCTION test_yardim.hata(ad text, sql text, parca text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE sql; EXCEPTION WHEN OTHERS THEN
    IF strpos(SQLERRM, parca) > 0 THEN RAISE NOTICE 'tamam: % (%)', ad, SQLERRM; RETURN; END IF;
    RAISE EXCEPTION 'BASARISIZ: % beklenmeyen hata: %', ad, SQLERRM;
  END;
  RAISE EXCEPTION 'BASARISIZ: % hata vermedi', ad;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;
GRANT USAGE ON SCHEMA test_yardim TO authenticated;
-- a=operator, d=operator2, b=amir, c=depo, genel=bolge yazabilen depo
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('amir 100 QR uretir', (public.csr_qr_cuval_olustur(100)->>'olusturulan_adet')::int=100);
SELECT test_yardim.bekle('amir tek QR uretir (V8E2)', (public.csr_qr_cuval_olustur(1)->>'olusturulan_adet')::int=1);
SELECT test_yardim.kim('c');
SELECT test_yardim.bekle('eski usul acik ara urun 40 kg', (public.csr_d_acilis('ARA','ARA-GAZ',40)->>'basarili')::boolean);
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('operator 120 kg', public.csr_qr_kg_ekle('aru000001','ARA-GAZ','gaz',120)->>'durum'='BEKLIYOR');
SELECT test_yardim.bekle('operator 80 kg', public.csr_qr_kg_ekle('ARU000001','ARA-GAZ','gaz',80)->>'durum'='BEKLIYOR');
SELECT test_yardim.hata('operator onaylayamaz', $$SELECT public.csr_qr_hareket_onayla(1,'ONAYLANDI')$$, 'onay yetkiniz yok');
SELECT test_yardim.hata('farkli urun kodu', $$SELECT public.csr_qr_kg_ekle('ARU000001','ARA-RENK','gaz',5)$$, 'farklı bir ürün');
SELECT test_yardim.kim('d');
SELECT test_yardim.bekle('ikinci operator 50 kg', public.csr_qr_kg_ekle('ARU000001','ARA-GAZ','gaz',50)->>'durum'='BEKLIYOR');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('amir 1 onaylar', public.csr_qr_hareket_onayla(1,'ONAYLANDI')->>'durum'='ONAYLANDI');
SELECT test_yardim.bekle('amir 2 onaylar', public.csr_qr_hareket_onayla(2,'ONAYLANDI')->>'durum'='ONAYLANDI');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('DOLDU, 1 bekleyen oldugu icin BigBag yok',
  (SELECT r->>'cuval_durum'='DOLDU' AND (r->>'bigbag_olustu')::boolean=false FROM public.csr_qr_cuval_doldu('ARU000001') r));
SELECT test_yardim.hata('DOLDU cuvala kg eklenmez', $$SELECT public.csr_qr_kg_ekle('ARU000001','ARA-GAZ','gaz',5)$$, 'doldu olarak');
SELECT test_yardim.kim('c');
SELECT test_yardim.bekle('depo ozeti: eski 40, QR 200, toplam 240',
  (SELECT x->>'kg'='40' AND x->>'qr_acik_kg'='200' AND x->>'toplam_kg'='240' FROM jsonb_array_elements(public.csr_d_depo_oku()->'ara') x WHERE x->>'kod'='ARA-GAZ'));
SELECT test_yardim.hata('eski toplu kapatma QR kg kapsamaz', $$SELECT public.csr_d_ara_kapat(gen_random_uuid(),'ARA-GAZ',240,240,'B-1')$$, 'Cuval miktari degisti');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('son onay -> otomatik BigBag 250 kg',
  (SELECT (r->'cuval'->>'bigbag_olustu')::boolean AND r->'cuval'->>'kg'='250' FROM public.csr_qr_hareket_onayla(3,'ONAYLANDI') r));
SELECT test_yardim.kim('c');
SELECT test_yardim.bekle('depo teslim listesinde 250 kg', (public.csr_bigbag_teslim_bekleyenler()->>'teslim_bekleyen_kg')::numeric=250);
SELECT test_yardim.bekle('eski toplu kapatma 40 kg ile calisir', public.csr_d_ara_kapat(gen_random_uuid(),'ARA-GAZ',40,40,'B-1')->>'kg'='40');
SELECT test_yardim.kim('genel');
SELECT test_yardim.bekle('depo bolge vererek teslim alir',
  public.csr_bigbag_teslim_al((SELECT (public.csr_qr_cuval_oku('ARU000001')->'bigbag'->>'bigbag_id')::bigint),1,'ARA-RAF-3')->>'teslim_durumu'='TESLIM_ALINDI');
SELECT test_yardim.bekle('cuval KAPANDI, BigBag bolgede',
  (SELECT r->>'durum'='KAPANDI' AND r->'bigbag'->>'bigbag_bolgesi'='ARA-RAF-3' FROM public.csr_qr_cuval_oku('ARU000001') r));
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('kapanmis cuval tekrar kullanilmaz', $$SELECT public.csr_qr_kg_ekle('ARU000001','ARA-GAZ','gaz',5)$$, 'kapatılmış');
SELECT test_yardim.hata('bos cuval DOLDU olmaz', $$SELECT public.csr_qr_cuval_doldu('ARU000050')$$, 'Boş çuval');
-- Operator, bekleyen yokken DOLDU der: BigBag'i operator olusturur (kimlik kontrolu).
SELECT test_yardim.bekle('operator 300 kg renk', public.csr_qr_kg_ekle('ARU000002','ARA-RENK','renk',300)->>'durum'='BEKLIYOR');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('amir onaylar', public.csr_qr_hareket_onayla(4,'ONAYLANDI')->>'durum'='ONAYLANDI');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('operator DOLDU -> hemen BigBag', (public.csr_qr_cuval_doldu('ARU000002')->>'bigbag_olustu')::boolean);
-- Tum kg reddedilirse cuval tekrar acilir.
SELECT test_yardim.kim('d');
SELECT test_yardim.bekle('operator2 70 kg', public.csr_qr_kg_ekle('ARU000003','ARA-GAZ','koku',70)->>'durum'='BEKLIYOR');
SELECT test_yardim.bekle('operator2 DOLDU', public.csr_qr_cuval_doldu('ARU000003')->>'cuval_durum'='DOLDU');
SELECT test_yardim.kim('b');
SELECT test_yardim.hata('ret gerekcesiz olmaz', $$SELECT public.csr_qr_hareket_onayla(5,'REDDEDILDI')$$, 'gerekçe zorunlu');
SELECT test_yardim.bekle('ret -> cuval tekrar ACIK', (public.csr_qr_hareket_onayla(5,'REDDEDILDI','yanlis tartim')->'cuval'->>'geri_acildi')::boolean);
-- Guvenlik
SELECT test_yardim.kim('c');
SELECT test_yardim.hata('izinsiz ARA URUN BigBag eklenemez',
  $$INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,kaynak,durum,bigbag_bolgesi) VALUES('CSR999999',10,'ARA-GAZ','ARA ÜRÜN','DEPO SEVK','X')$$, 'row-level security');
RESET ROLE;
SELECT test_yardim.bekle('anon hicbir QR RPC cagiramaz',
  NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname LIKE 'csr_qr_%' AND has_function_privilege('anon',oid,'EXECUTE')));
SELECT test_yardim.bekle('ic fonksiyonlar oturumlu kullaniciya kapali',
  NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname IN ('d_qr_bigbag_aktar','d_qr_bigbag_olustur_dene','d_qr_cuval_doldu') AND has_function_privilege('authenticated',oid,'EXECUTE')));
SELECT test_yardim.bekle('defter mutabakati: bakiye = acik giris toplami',
  NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.ara AND csr_hammadde.d_bakiye('ARA',u.kod)
    <> coalesce((SELECT sum(kg) FROM csr_hammadde.d_girisler g WHERE g.tur='ARA' AND g.kod=u.kod AND g.kapatan_bigbag_id IS NULL),0)));
-- V8E3: eski (QR'siz) acik cuvali uretim kapatir
RESET ROLE;
INSERT INTO csr_hammadde.d_girisler(tur,kod,kg,satir_no,yapan_uid) VALUES ('ARA','ARA-RENK',55,0,'00000000-0000-0000-0000-00000000000c');
SELECT test_yardim.kim('c');
SELECT test_yardim.hata('depocu eski cuvali uretim ekranindan kapatamaz', $$SELECT public.csr_qr_eski_cuval_kapat(gen_random_uuid(),'ARA-RENK',55,55)$$, 'yetkiniz yok');
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('operator eski cuvali listede gorur', public.csr_qr_eski_cuvallar() @> '[{"kod":"ARA-RENK","kg":55}]'::jsonb);
SELECT test_yardim.hata('tartim farki gerekcesiz olmaz', $$SELECT public.csr_qr_eski_cuval_kapat(gen_random_uuid(),'ARA-RENK',55,50)$$, 'gerekçe');
SELECT test_yardim.hata('miktar degistiyse kapatmaz', $$SELECT public.csr_qr_eski_cuval_kapat(gen_random_uuid(),'ARA-RENK',60,60)$$, 'değişti');
SELECT test_yardim.bekle('operator eski cuvali kapatir -> BigBag 54 kg',
  public.csr_qr_eski_cuval_kapat('11111111-1111-1111-1111-111111111111','ARA-RENK',55,54,'kantar')->>'kg'='54');
SELECT test_yardim.bekle('ayni istek tekrar -> ayni BigBag',
  (public.csr_qr_eski_cuval_kapat('11111111-1111-1111-1111-111111111111','ARA-RENK',55,54,'kantar')->>'tekrar')::boolean);
SELECT test_yardim.bekle('eski cuval listeden kalkti', NOT public.csr_qr_eski_cuvallar() @> '[{"kod":"ARA-RENK"}]'::jsonb);
RESET ROLE;
SELECT test_yardim.bekle('BigBag depoda teslim bekliyor (bolgesiz)',
  EXISTS (SELECT 1 FROM public.bigbag_kayitlari b JOIN csr_hammadde.bigbag_uretim_teslimleri t ON t.bigbag_id=b.id
          WHERE b.urun_kodu='ARA-RENK' AND b.miktar=54 AND b.bigbag_bolgesi IS NULL AND t.teslim_durumu='TESLIM_BEKLIYOR'));
SELECT test_yardim.bekle('defter mutabakati V8E3 sonrasi',
  NOT EXISTS (SELECT 1 FROM csr_hammadde.d_urun_kodlari u WHERE u.ara AND csr_hammadde.d_bakiye('ARA',u.kod)
    <> coalesce((SELECT sum(kg) FROM csr_hammadde.d_girisler g WHERE g.tur='ARA' AND g.kod=u.kod AND g.kapatan_bigbag_id IS NULL),0)));
SELECT 'V8E_SENARYO_TAMAM' AS sonuc;
