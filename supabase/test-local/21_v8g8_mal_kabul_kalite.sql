-- V8G8: Mal kabul son onayından sonra ek Kalite onayı (YALNIZ YEREL). 18 ve 20 numaralı testlerin kullanıcılarını kullanır (17 = kalite).
\set ON_ERROR_STOP 1
RESET ROLE;
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||'[{"uid":"00000000-0000-0000-0000-000000000016"},{"uid":"00000000-0000-0000-0000-000000000017"}]'::jsonb);
SET session_replication_role = replica;  -- test verisi: mal kabul tetikleyicilerini (plan/LOT koruması) atla
INSERT INTO csr_hammadde.tedarikciler(firma_adi,kisaltma) SELECT 'Test Firma','TSTF' WHERE NOT EXISTS (SELECT 1 FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF');
-- eski (migration'dan önce son onaylı) kayıt: bekleyene düşmemeli
INSERT INTO csr_hammadde.mal_kabulleri(tedarikci_id,firma_kisaltma,giris_tarihi,kantar_fis_no,yurtdisi,lot_no,hammadde_cinsi,oran,net_kg,karar,durum,olusturan_uid,onaylayan_uid,onay_zamani)
 SELECT id,'TSTF','2026-12-01','K-ESKI',false,'LOT-ESKI','HDPE','99-1',1000,'KABUL','TAMAMLANDI','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000b','2020-01-01' FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF';
-- yeni: son onaylı KABUL, RET (son onaylı), henüz İNDİRİLDİ (son onay yok)
INSERT INTO csr_hammadde.mal_kabulleri(tedarikci_id,firma_kisaltma,giris_tarihi,kantar_fis_no,yurtdisi,lot_no,hammadde_cinsi,oran,net_kg,karar,aciklama,durum,olusturan_uid,onaylayan_uid,onay_zamani)
 SELECT id,'TSTF','2026-12-14','K-1',false,'LOT-T1','HDPE','99-1',1200,'KABUL',NULL,'TAMAMLANDI','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-000000000016',clock_timestamp()+interval '1 minute' FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF';
INSERT INTO csr_hammadde.mal_kabulleri(tedarikci_id,firma_kisaltma,giris_tarihi,kantar_fis_no,yurtdisi,lot_no,hammadde_cinsi,oran,net_kg,karar,aciklama,durum,olusturan_uid,onaylayan_uid,onay_zamani)
 SELECT id,'TSTF','2026-12-14','K-2',false,'LOT-T2','PP','95-5',800,'RET','nem yuksek','REDDEDİLDİ','00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-000000000016',clock_timestamp()+interval '1 minute' FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF';
INSERT INTO csr_hammadde.mal_kabulleri(tedarikci_id,firma_kisaltma,giris_tarihi,kantar_fis_no,yurtdisi,lot_no,hammadde_cinsi,oran,net_kg,karar,aciklama,durum,olusturan_uid,onaylayan_uid,onay_zamani)
 SELECT id,'TSTF','2026-12-14','K-3',false,'LOT-T3','LDPE','90-10',900,'KABUL',NULL,'İNDİRİLDİ','00000000-0000-0000-0000-00000000000b',NULL,NULL FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF';
SET session_replication_role = origin;
INSERT INTO t_id SELECT lot_no, id FROM csr_hammadde.mal_kabulleri WHERE lot_no IN ('LOT-ESKI','LOT-T1','LOT-T2','LOT-T3') ON CONFLICT (ad) DO UPDATE SET id=EXCLUDED.id;

SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8G8: kalite bekleyende 2 (eski ve indirilmemis yok)',
  (SELECT jsonb_array_length(l)=2 AND l->0->>'lot_no'='LOT-T1' AND l->0->>'onaylayan'='Amir 2' AND l->0->>'firma_adi'='Test Firma' FROM public.csr_mkk_liste('BEKLEYEN') l));
SELECT test_yardim.hata('V8G8: son onaysiz kayit onaylanamaz', $$SELECT public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-T3'))$$, 'beklemiyor');
SELECT test_yardim.hata('V8G8: eski kayit onaylanamaz', $$SELECT public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-ESKI'))$$, 'beklemiyor');
SELECT test_yardim.bekle('V8G8: kalite onaylar', (SELECT r->>'kalite_onaylayan'='Kalite Y' AND r->>'kalite_notu'='uygun' AND (r->>'kalite_bekliyor')::boolean=false
  FROM public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-T1'),' uygun ') r));
SELECT test_yardim.bekle('V8G8: ikinci onay ayni kaydi dondurur (cift kayit yok)', public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-T1'))->>'kalite_notu'='uygun');
SELECT test_yardim.bekle('V8G8: RET kaydi da kalite onayina duser ve onaylanir', public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-T2'))->>'kalite_onaylayan'='Kalite Y');
SELECT test_yardim.bekle('V8G8: bekleyen bos', jsonb_array_length(public.csr_mkk_liste('BEKLEYEN'))=0);
SELECT test_yardim.bekle('V8G8: kalite tumunu gorur (4 kayit)', jsonb_array_length(public.csr_mkk_liste('TUMU','2026-12-01','2026-12-31'))=4);
SELECT test_yardim.hata('V8G8: 92 gunden uzun aralik olmaz', $$SELECT public.csr_mkk_liste('TUMU','2026-01-01','2026-12-31')$$, 'aralığı');

SELECT test_yardim.kim('b');
SELECT test_yardim.hata('V8G8: amir kalite onayi veremez', $$SELECT public.csr_mkk_onayla((SELECT id FROM t_id WHERE ad='LOT-T1'))$$, 'Yetkisiz');
SELECT test_yardim.hata('V8G8: amir bekleyen listesini alamaz', $$SELECT public.csr_mkk_liste('BEKLEYEN')$$, 'Yetkisiz');
SELECT test_yardim.bekle('V8G8: amir tumunde kalite onayini gorur',
  (SELECT bool_or(x->>'lot_no'='LOT-T1' AND x->>'kalite_onaylayan'='Kalite Y') FROM jsonb_array_elements(public.csr_mkk_liste('TUMU','2026-12-01','2026-12-31')) x));
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8G8: operator tumunu goremez', $$SELECT public.csr_mkk_liste('TUMU','2026-12-01','2026-12-31')$$, 'Yetkisiz');
SELECT test_yardim.hata('V8G8: tabloya dogrudan erisim yok', $$SELECT count(*) FROM csr_hammadde.mal_kabul_kalite_onaylari$$, 'permission');
RESET ROLE;
SELECT test_yardim.bekle('V8G8: mevcut mal kabul kaydi degismedi', (SELECT durum='TAMAMLANDI' AND onaylayan_uid='00000000-0000-0000-0000-000000000016' FROM csr_hammadde.mal_kabulleri WHERE lot_no='LOT-T1'));
SELECT 'SENARYO V8G8 BITTI' AS s;
