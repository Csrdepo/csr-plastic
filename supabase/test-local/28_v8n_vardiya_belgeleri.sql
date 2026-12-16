-- V8N: vardiya belgeleri (amir onayi -> arsiv). YALNIZ YEREL.
\set ON_ERROR_STOP 1
RESET ROLE;
SET session_replication_role = origin;
INSERT INTO csr_yetki.roller(kod,ad,izinler) VALUES ('depo_sefi','Depo sefi','{}'),('kalite','Kalite','{}') ON CONFLICT DO NOTHING;
INSERT INTO auth.users(id,email) VALUES
 ('00000000-0000-0000-0000-000000000051','v8n-amir-e@test'),('00000000-0000-0000-0000-000000000052','v8n-amir-f@test'),
 ('00000000-0000-0000-0000-000000000053','v8n-sef@test'),('00000000-0000-0000-0000-000000000054','v8n-kalite@test') ON CONFLICT DO NOTHING;
INSERT INTO csr_yetki.atamalar(kullanici_uid,gorunen_isim,rol) VALUES
 ('00000000-0000-0000-0000-000000000051','Amir E','vardiya_amiri'),('00000000-0000-0000-0000-000000000052','Amir F','vardiya_amiri'),
 ('00000000-0000-0000-0000-000000000053','Sef M','depo_sefi'),('00000000-0000-0000-0000-000000000054','Kalite Y','kalite');
UPDATE csr_yetki_plan.plan_v1 SET icerik=jsonb_set(icerik,'{profiller}',icerik->'profiller'||
 '[{"uid":"00000000-0000-0000-0000-000000000051"},{"uid":"00000000-0000-0000-0000-000000000052"},{"uid":"00000000-0000-0000-0000-000000000053"},{"uid":"00000000-0000-0000-0000-000000000054"}]'::jsonb)
 WHERE surum='20261128_v1';
-- Onceki (bitmis) vardiya; Amir E o vardiyada
CREATE TABLE public.t_v8n AS SELECT * FROM csr_hammadde.vardiya_saatleri(clock_timestamp() - interval '12 hours');
GRANT SELECT ON public.t_v8n TO authenticated;
INSERT INTO csr_hammadde.personel_vardiyalari(kullanici_uid,uretim_gunu,vardiya)
 SELECT '00000000-0000-0000-0000-000000000051', uretim_gunu, vardiya FROM public.t_v8n;
UPDATE csr_hammadde.vardiya_belge_ayar SET baslangic = (SELECT uretim_gunu FROM public.t_v8n) - 3;
-- Onceki vardiyaya 2 forklift hareketi + 1 BigBag kaydi (koruma tetikleyicileri bu kurulumda atlanir)
SET session_replication_role = replica;
INSERT INTO csr_hammadde.forkliftler(arac_adi,enerji_turu) SELECT 'V8N-FK','MAZOT' WHERE NOT EXISTS (SELECT 1 FROM csr_hammadde.forkliftler);
INSERT INTO csr_hammadde.stok_hareketleri(istek_id,tur,hedef_kullanim_id,forklift_id,malzeme_turu,balya_adedi,yapan_uid,zaman)
 SELECT gen_random_uuid(),'TIR_INDIRME',900000+g,(SELECT min(id) FROM csr_hammadde.forkliftler),'HAM',5,'00000000-0000-0000-0000-00000000000a',t.baslangic + g * interval '1 hour'
 FROM public.t_v8n t, generate_series(1,2) g;
INSERT INTO public.bigbag_kayitlari(seri_no,miktar,urun_kodu,created_at)
 SELECT 'V8N-0001', 1000, 'r-LDPE 2000', t.baslangic + interval '2 hours' FROM public.t_v8n t;
SET session_replication_role = origin;

SELECT test_yardim.bekle('V8N: anon cagiramaz', NOT has_function_privilege('anon','public.csr_vardiya_belge_api(text,jsonb)','EXECUTE'));
SELECT test_yardim.bekle('V8N: tablo istemciye kapali', NOT has_table_privilege('authenticated','csr_hammadde.vardiya_belgeleri','SELECT'));

-- Yetkisiz: operator
SELECT test_yardim.kim('a');
SELECT test_yardim.hata('V8N: operator goremez', $$SELECT public.csr_vardiya_belge_api('bekleyenler')$$, 'Yetkisiz');
SELECT test_yardim.hata('V8N: tabloyu dogrudan okuyamaz', $$SELECT * FROM csr_hammadde.vardiya_belgeleri$$, 'permission denied');

-- Amir E: kendi vardiyasi bekliyor
SELECT test_yardim.kimu('51');
SELECT test_yardim.bekle('V8N: amir onay turleri forklift+teslim',
  public.csr_vardiya_belge_api('yetki')->'onay_turleri' = '["FORKLIFT_TASIMA","BIGBAG_TESLIM"]'::jsonb);
SELECT test_yardim.bekle('V8N: forklift formu YENI, 2 satir', EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x
  WHERE x->>'tur'='FORKLIFT_TASIMA' AND x->>'durum'='YENI' AND (x->>'satir_sayisi')::int=2 AND (x->>'devam_ediyor')::boolean = false));
SELECT test_yardim.bekle('V8N: amir depo stok formunu bekleyenlerde gormez', NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x WHERE x->>'tur'='DEPO_STOK' AND (x->>'uretim_gunu')::date=(SELECT uretim_gunu FROM public.t_v8n) AND (x->>'vardiya')::int=(SELECT vardiya FROM public.t_v8n)));
SELECT test_yardim.hata('V8N: eski gorunumle onay olmaz', $$SELECT public.csr_vardiya_belge_api('onayla', (SELECT jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya,'ozet','x') FROM public.t_v8n))$$, 'siz bakarken değişti');
SELECT test_yardim.hata('V8N: amir depo stok onaylayamaz', $$SELECT public.csr_vardiya_belge_api('onayla', (SELECT jsonb_build_object('tur','DEPO_STOK','uretim_gunu',uretim_gunu,'vardiya',vardiya,'ozet','x') FROM public.t_v8n))$$, 'yalnız depo şefi');
SELECT test_yardim.hata('V8N: baslamamis vardiya onaylanmaz', $$SELECT public.csr_vardiya_belge_api('onayla', jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',current_date+5,'vardiya',1,'ozet','x'))$$, 'amiri');
SELECT test_yardim.bekle('V8N: onay rev 00', (SELECT (public.csr_vardiya_belge_api('onayla', c || jsonb_build_object('ozet', c->'ozet'))->>'revizyon')::int = 0
  FROM (SELECT public.csr_vardiya_belge_api('canli', jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya)) c FROM public.t_v8n) q));
SELECT test_yardim.bekle('V8N: onaylanan bekleyenlerden duser', NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x WHERE x->>'tur'='FORKLIFT_TASIMA' AND (x->>'uretim_gunu')::date=(SELECT uretim_gunu FROM public.t_v8n) AND (x->>'vardiya')::int=(SELECT vardiya FROM public.t_v8n)));
SELECT test_yardim.bekle('V8N: canli gorunum guncel', (SELECT (public.csr_vardiya_belge_api('canli', jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya))->>'guncel')::boolean FROM public.t_v8n));
SELECT test_yardim.hata('V8N: ikinci kez onay olmaz', $$SELECT public.csr_vardiya_belge_api('onayla', c) FROM (SELECT public.csr_vardiya_belge_api('canli', jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya)) c FROM public.t_v8n) q$$, 'zaten onaylı');

-- Onaydan sonra kayit eklenir -> DEGISTI -> rev 01
RESET ROLE;
SET session_replication_role = replica;
INSERT INTO csr_hammadde.stok_hareketleri(istek_id,tur,hedef_kullanim_id,forklift_id,malzeme_turu,balya_adedi,yapan_uid,zaman)
 SELECT gen_random_uuid(),'TIR_INDIRME',900009,(SELECT min(id) FROM csr_hammadde.forkliftler),'HAM',3,'00000000-0000-0000-0000-00000000000a',t.baslangic + interval '5 hours' FROM public.t_v8n t;
SET session_replication_role = origin;
SELECT test_yardim.kimu('51');
SELECT test_yardim.bekle('V8N: degisen form yeniden onaya duser (DEGISTI, rev 00 sonrasi)', EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x
  WHERE x->>'tur'='FORKLIFT_TASIMA' AND x->>'durum'='DEGISTI' AND (x->>'son_revizyon')::int=0 AND (x->>'satir_sayisi')::int=3));
SELECT test_yardim.bekle('V8N: yeniden onay rev 01', (SELECT (public.csr_vardiya_belge_api('onayla', c)->>'revizyon')::int = 1
  FROM (SELECT public.csr_vardiya_belge_api('canli', jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya)) c FROM public.t_v8n) q));

-- Baska vardiyanin amiri onaylayamaz
SELECT test_yardim.kimu('52');
SELECT test_yardim.bekle('V8N: baska amir bu vardiyayi bekleyenlerde gormez', NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x WHERE x->>'tur'='BIGBAG_TESLIM' OR x->>'tur'='FORKLIFT_TASIMA'));
SELECT test_yardim.hata('V8N: baska amir onaylayamaz', $$SELECT public.csr_vardiya_belge_api('onayla', (SELECT jsonb_build_object('tur','BIGBAG_TESLIM','uretim_gunu',uretim_gunu,'vardiya',vardiya,'ozet','x') FROM public.t_v8n))$$, 'yalnız o vardiyanın amiri');

-- Depo sefi: depo stok formu
SELECT test_yardim.kimu('53');
SELECT test_yardim.bekle('V8N: sef onay turu depo stok', public.csr_vardiya_belge_api('yetki')->'onay_turleri' = '["DEPO_STOK"]'::jsonb);
SELECT test_yardim.bekle('V8N: depo stok formu bekliyor (1 BigBag)', EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x
  WHERE x->>'tur'='DEPO_STOK' AND (x->>'satir_sayisi')::int=1));
SELECT test_yardim.hata('V8N: sef forklift onaylayamaz', $$SELECT public.csr_vardiya_belge_api('onayla', (SELECT jsonb_build_object('tur','FORKLIFT_TASIMA','uretim_gunu',uretim_gunu,'vardiya',vardiya,'ozet','x') FROM public.t_v8n))$$, 'yalnız o vardiyanın amiri');
SELECT test_yardim.bekle('V8N: sef depo stok onaylar', (SELECT public.csr_vardiya_belge_api('onayla', c) ? 'id'
  FROM (SELECT public.csr_vardiya_belge_api('canli', jsonb_build_object('tur','DEPO_STOK','uretim_gunu',uretim_gunu,'vardiya',vardiya)) c FROM public.t_v8n) q));
-- Satis (durum) degisikligi depo stok formunu yeniden acmaz; kg duzeltmesi acar
RESET ROLE;
SET session_replication_role = replica;
UPDATE public.bigbag_kayitlari SET durum='SATILDI', musteri='X', satis_tarihi=current_date, melt_flow_index='2.1' WHERE seri_no='V8N-0001';
SET session_replication_role = origin;
SELECT test_yardim.kimu('53');
SELECT test_yardim.bekle('V8N: satis/lab degisikligi formu yeniden acmaz', NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x WHERE x->>'tur'='DEPO_STOK' AND (x->>'uretim_gunu')::date=(SELECT uretim_gunu FROM public.t_v8n) AND (x->>'vardiya')::int=(SELECT vardiya FROM public.t_v8n)));
RESET ROLE;
SET session_replication_role = replica;
UPDATE public.bigbag_kayitlari SET miktar=950 WHERE seri_no='V8N-0001';
SET session_replication_role = origin;
SELECT test_yardim.kimu('53');
SELECT test_yardim.bekle('V8N: kg duzeltmesi formu yeniden acar', EXISTS (SELECT 1 FROM jsonb_array_elements(public.csr_vardiya_belge_api('bekleyenler')) x WHERE x->>'tur'='DEPO_STOK' AND x->>'durum'='DEGISTI' AND (x->>'uretim_gunu')::date=(SELECT uretim_gunu FROM public.t_v8n) AND (x->>'vardiya')::int=(SELECT vardiya FROM public.t_v8n)));

-- Kalite: arsivi okur, onaylayamaz
SELECT test_yardim.kimu('54');
SELECT test_yardim.bekle('V8N: kalite onay turu yok', public.csr_vardiya_belge_api('yetki')->'onay_turleri' = '[]'::jsonb);
SELECT test_yardim.bekle('V8N: arsivde 3 belge, forklift rev 01 guncel, rev 00 eski', (SELECT jsonb_array_length(a) = 3
   AND EXISTS (SELECT 1 FROM jsonb_array_elements(a) x WHERE x->>'tur'='FORKLIFT_TASIMA' AND (x->>'revizyon')::int=1 AND (x->>'son_revizyon')::boolean)
   AND EXISTS (SELECT 1 FROM jsonb_array_elements(a) x WHERE x->>'tur'='FORKLIFT_TASIMA' AND (x->>'revizyon')::int=0 AND NOT (x->>'son_revizyon')::boolean)
  FROM (SELECT public.csr_vardiya_belge_api('arsiv', jsonb_build_object('bas', current_date - 10, 'bit', current_date + 1)) a) q));
SELECT test_yardim.bekle('V8N: belge kopyasi onay anindaki 2 satiri tutar', (SELECT jsonb_array_length(b->'satirlar') = 2 AND b->>'onaylayan' = 'Amir E'
   AND b->'satirlar'->0->>'yapan' = 'Op A'
  FROM (SELECT public.csr_vardiya_belge_api('belge', jsonb_build_object('id', (SELECT (x->>'id') FROM jsonb_array_elements(public.csr_vardiya_belge_api('arsiv')) x
     WHERE x->>'tur'='FORKLIFT_TASIMA' AND (x->>'revizyon')::int=0))) b) q));
SELECT test_yardim.hata('V8N: kalite onaylayamaz', $$SELECT public.csr_vardiya_belge_api('onayla', (SELECT jsonb_build_object('tur','BIGBAG_TESLIM','uretim_gunu',uretim_gunu,'vardiya',vardiya,'ozet','x') FROM public.t_v8n))$$, 'yalnız o vardiyanın amiri');

-- Arsiv degismez
RESET ROLE;
SELECT test_yardim.hata('V8N: onayli belge guncellenemez', $$UPDATE csr_hammadde.vardiya_belgeleri SET satir_sayisi = 0$$, 'değiştirilemez');
SELECT test_yardim.hata('V8N: onayli belge silinemez', $$DELETE FROM csr_hammadde.vardiya_belgeleri$$, 'değiştirilemez');

-- Temizlik (test verisi)
SET session_replication_role = replica;
DELETE FROM csr_hammadde.vardiya_belgeleri;
DELETE FROM csr_hammadde.stok_hareketleri WHERE hedef_kullanim_id >= 900000;
DELETE FROM public.bigbag_kayitlari WHERE seri_no = 'V8N-0001';
SET session_replication_role = origin;
DROP TABLE public.t_v8n;
SELECT 'SENARYO V8N BITTI';
