-- V8M: yurt ici mal kabulde siparis no otomatik (1, 2, ...), yurt disinda elle ve zorunlu.
\set ON_ERROR_STOP 1
RESET ROLE;
SET session_replication_role = origin;
ALTER TABLE csr_hammadde.mal_kabulleri DISABLE TRIGGER USER;
ALTER TABLE csr_hammadde.mal_kabulleri ENABLE TRIGGER csr_v8m_siparis_no;
CREATE TEMP TABLE t8m(ad text PRIMARY KEY, id bigint);
CREATE FUNCTION pg_temp.mk(p_fis text, p_yd boolean, p_sip text) RETURNS bigint LANGUAGE sql AS $$
  INSERT INTO csr_hammadde.mal_kabulleri(tedarikci_id,firma_kisaltma,giris_tarihi,kantar_fis_no,yurtdisi,konteyner_no,lot_no,hammadde_cinsi,oran,net_kg,karar,durum,siparis_no,olusturan_uid)
  SELECT id,'TSTF','2026-12-16',p_fis,p_yd,CASE WHEN p_yd THEN 'KONT1' END,'LOT-'||p_fis,'HDPE','99-1',1000,'KABUL','BEKLİYOR',p_sip,'00000000-0000-0000-0000-00000000000b'
  FROM csr_hammadde.tedarikciler WHERE kisaltma='TSTF' RETURNING id $$;
INSERT INTO t8m VALUES ('a', pg_temp.mk('V8M-1', false, 'ELLE-99')), ('b', pg_temp.mk('V8M-2', false, NULL)), ('d', pg_temp.mk('V8M-3', true, ' IMP-2026-7 '));
SELECT test_yardim.bekle('V8M: yurt ici ilk kayit 1 alir (elle yazilan yok sayilir)',
  (SELECT siparis_no = '1' AND siparis_no_otomatik FROM csr_hammadde.mal_kabulleri WHERE id = (SELECT id FROM t8m WHERE ad='a')));
SELECT test_yardim.bekle('V8M: sonraki yurt ici kayit +1 (2)',
  (SELECT siparis_no = '2' FROM csr_hammadde.mal_kabulleri WHERE id = (SELECT id FROM t8m WHERE ad='b')));
SELECT test_yardim.bekle('V8M: yurt disi elle girilen numarayi alir (bosluklar temizlenir), numara sayacini ilerletmez',
  (SELECT siparis_no = 'IMP-2026-7' AND NOT siparis_no_otomatik FROM csr_hammadde.mal_kabulleri WHERE id = (SELECT id FROM t8m WHERE ad='d'))
  AND (SELECT last_value = 2 FROM csr_hammadde.mal_kabul_siparis_seq));
SELECT test_yardim.hata('V8M: yurt disinda siparis no zorunlu', $$SELECT pg_temp.mk('V8M-4', true, '  ')$$, 'zorunludur');
SELECT test_yardim.hata('V8M: otomatik numara degistirilemez',
  $$UPDATE csr_hammadde.mal_kabulleri SET siparis_no = '77' WHERE id = (SELECT id FROM t8m WHERE ad='a')$$, 'degistirilemez');
UPDATE csr_hammadde.mal_kabulleri SET siparis_no = 'IMP-2026-8' WHERE id = (SELECT id FROM t8m WHERE ad='d');
SELECT test_yardim.bekle('V8M: yurt disi numarasi duzeltilebilir',
  (SELECT siparis_no = 'IMP-2026-8' FROM csr_hammadde.mal_kabulleri WHERE id = (SELECT id FROM t8m WHERE ad='d')));
SELECT test_yardim.bekle('V8M: eski kayitlar degismedi', (SELECT count(*) = 0 FROM csr_hammadde.mal_kabulleri WHERE siparis_no_otomatik AND kantar_fis_no NOT LIKE 'V8M-%'));
SET session_replication_role = replica;
DELETE FROM csr_hammadde.mal_kabulleri WHERE kantar_fis_no LIKE 'V8M-%';
SET session_replication_role = origin;
ALTER TABLE csr_hammadde.mal_kabulleri ENABLE TRIGGER USER;
SELECT 'SENARYO V8M BITTI';
