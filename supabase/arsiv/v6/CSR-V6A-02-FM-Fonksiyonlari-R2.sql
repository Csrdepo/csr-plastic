-- V6-A.02 R2: FM RPC ve kısıtlamalar. Normal RPC imzaları değişmez.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
LOCK TABLE csr_aritma.kayit IN ACCESS EXCLUSIVE MODE;
DO $pre$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif) OR EXISTS(SELECT 1 FROM csr_aritma.kayit WHERE fm_id IS NOT NULL OR vardiya='FM') THEN RAISE EXCEPTION 'Beklenmeyen Arıtma durumu'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('csr_aritma.csr_aritma_fm_form_tekil') AND indisunique AND indisvalid) THEN RAISE EXCEPTION 'FM tekil indeksi eksik'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='csr_aritma.kayit'::regclass AND conname='csr_aritma_fm_kimlik_check' AND convalidated) THEN RAISE EXCEPTION 'FM kimlik kontrolü eksik'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='csr_aritma.kayit'::regclass AND conname='csr_aritma_fm_fk' AND convalidated) THEN RAISE EXCEPTION 'FM FK eksik'; END IF;
 IF has_table_privilege('authenticated','csr_aritma.kayit','INSERT') OR has_table_privilege('authenticated','csr_aritma.kayit','UPDATE') THEN RAISE EXCEPTION 'Doğrudan tablo yetkisi mevcut'; END IF;
END $pre$;
-- Şef fonksiyonu dışarıdan değişmişse üzerine yazma.
DO $check$
BEGIN
 IF md5(pg_get_functiondef('public.csr_aritma_karar(bigint,bigint,text,text,jsonb)'::regprocedure)) IS DISTINCT FROM 'aeb1e74e9952cbb043b39b79706761b8' THEN
  RAISE EXCEPTION 'Şef fonksiyonu MD5 kontrolü başarısız; kurulum durduruldu';
 END IF;
END $check$;
CREATE UNIQUE INDEX csr_aritma_normal_form_tekil ON csr_aritma.kayit(uid,form,gun,vardiya) WHERE fm_id IS NULL;
ALTER TABLE csr_aritma.kayit DROP CONSTRAINT kayit_uid_form_gun_vardiya_key;
ALTER TABLE csr_aritma.kayit DROP CONSTRAINT kayit_vardiya_check;
ALTER TABLE csr_aritma.kayit ADD CONSTRAINT kayit_vardiya_check CHECK (vardiya IN ('1','2','M','FM'));
CREATE OR REPLACE FUNCTION csr_aritma.dogrula_fm(f text, j jsonb, tamam boolean, b timestamptz, s_bitis timestamptz)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE izin text[]:=ARRAY[]::text[]; zorunlu text[]:=ARRAY[]::text[]; k text; x jsonb; s text; i int; n int; h text; boyut int[]; saatler text[]; secimler text[]; sayi numeric;
BEGIN
 IF j IS NULL OR jsonb_typeof(j) IS DISTINCT FROM 'object' OR octet_length(j::text)>262144 OR b IS NULL OR s_bitis IS NULL OR s_bitis<=b OR s_bitis>b+interval '24 hours' THEN RAISE EXCEPTION 'Geçersiz form verisi'; END IF;
 CASE f
 WHEN 'mekanik' THEN
  boyut:=ARRAY[2,3,5,6,4,2];
  FOR i IN 0..5 LOOP FOR n IN 0..boyut[i+1]-1 LOOP zorunlu:=array_append(zorunlu,format('m%s_%s',i,n)); END LOOP; END LOOP;
  zorunlu:=zorunlu||ARRAY['basinc','basincDurum']; izin:=zorunlu||ARRAY['bildirilen','aciklama'];
  IF tamam AND (j->>'basincDurum'='Arızalı' OR EXISTS(SELECT 1 FROM jsonb_each_text(j) e WHERE e.key ~ '^m[0-5]_' AND e.value='Arızalı')) THEN zorunlu:=zorunlu||ARRAY['bildirilen','aciklama']; END IF;
 WHEN 'saatlik' THEN
  boyut:=ARRAY[3,4,2,1,2,5];
  SELECT array_agg(to_char(t AT TIME ZONE 'Europe/Istanbul','HH24:MI') ORDER BY t) INTO saatler FROM generate_series(b,s_bitis,interval '2 hours') t WHERE t<s_bitis;
  FOREACH h IN ARRAY saatler LOOP FOR i IN 0..5 LOOP FOR n IN 0..boyut[i+1]-1 LOOP zorunlu:=array_append(zorunlu,format('%s_%s_%s',h,i,n)); END LOOP; END LOOP; END LOOP;
  izin:=zorunlu||ARRAY['not'];
 WHEN 'bakim' THEN
  FOR i IN 0..9 LOOP zorunlu:=array_append(zorunlu,'bakim'||i); izin:=array_append(izin,'bakimNot'||i); END LOOP;
  izin:=izin||zorunlu;
 WHEN 'teslim' THEN
  zorunlu:=ARRAY['sure','debi','cuval','kacak','dozaj','poli','flok','imhofTank','imhofLamella','pres','camur','bypass'];
  izin:=zorunlu||ARRAY['kacakDurum','dozajNot','nem','camurKivam','lab','camurYuzde','bypassSure','tank'];
  FOR i IN 0..6 LOOP izin:=array_append(izin,'cuval'||i); END LOOP;
  FOR i IN 0..7 LOOP izin:=array_append(izin,'neden'||i); END LOOP;
  IF j->>'cuval'='Evet' THEN FOR i IN 0..6 LOOP zorunlu:=array_append(zorunlu,'cuval'||i); END LOOP; END IF;
  IF j->>'kacak'='Evet' THEN zorunlu:=zorunlu||ARRAY['kacakDurum']; END IF;
  IF j->>'dozaj'='Evet' AND tamam AND NOT EXISTS(SELECT 1 FROM jsonb_each(j) e WHERE e.key ~ '^neden[0-7]$' AND e.value='true'::jsonb) AND coalesce(btrim(j->>'dozajNot'),'')='' THEN RAISE EXCEPTION 'Dozaj değişim nedeni gerekli'; END IF;
  IF j->>'pres'='Evet' THEN zorunlu:=zorunlu||ARRAY['nem','camurKivam']; END IF;
  IF j->>'camur'='Evet' THEN zorunlu:=zorunlu||ARRAY['camurYuzde']; END IF;
  IF j->>'bypass'='Evet' THEN zorunlu:=zorunlu||ARRAY['bypassSure','tank']; END IF;
 ELSE RAISE EXCEPTION 'Geçersiz form'; END CASE;
 FOR k,x IN SELECT key,value FROM jsonb_each(j) LOOP
  IF NOT(k=ANY(izin)) THEN RAISE EXCEPTION 'Bilinmeyen alan: %',k; END IF;
  IF k ~ '^neden[0-7]$' THEN IF jsonb_typeof(x)<>'boolean' THEN RAISE EXCEPTION 'Geçersiz seçim: %',k; END IF; CONTINUE; END IF;
  IF jsonb_typeof(x)<>'string' THEN RAISE EXCEPTION 'Metin bekleniyor: %',k; END IF;
  s:=j->>k; IF length(s)>4000 THEN RAISE EXCEPTION 'Alan çok uzun: %',k; END IF;
  IF btrim(s)='' THEN CONTINUE; END IF;
  secimler:=CASE
   WHEN k ~ '^m[0-5]_[0-9]+$' OR k='basincDurum' THEN ARRAY['Sorunsuz (✓)','Arızalı']
   WHEN k='basinc' THEN ARRAY['200 bar altında','200–250 bar','250–300 bar','300 bar üstünde']
   WHEN k ~ '^bakim[0-9]+$' THEN ARRAY['Yapıldı','Yapılmadı']
   WHEN k IN ('cuval','kacak','dozaj','pres','camur','bypass') THEN ARRAY['Evet','Hayır']
   WHEN k='kacakDurum' THEN ARRAY['Nadir','Ara Sıra','Sık','Sürekli']
   WHEN k='poli' THEN ARRAY['Sulu','Normal','İdeal','Katı']
   WHEN k='flok' THEN ARRAY['Küçük','Orta','İdeal','Büyük']
   WHEN k='camurKivam' THEN ARRAY['Sulu','Cıvık Çamur','Katı','Süper Katı']
   WHEN k='bypassSure' THEN ARRAY['15 dk.','30 dk.','45 dk.','60 dk.'] ELSE NULL END;
  IF secimler IS NOT NULL AND NOT(s=ANY(secimler)) THEN RAISE EXCEPTION 'Geçersiz seçenek: %',k; END IF;
  IF k IN ('sure','debi','imhofTank','imhofLamella','nem','camurYuzde') OR k ~ '^cuval[0-6]$' THEN
   IF s !~ '^[0-9]{1,12}([.,][0-9]{1,6})?$' THEN RAISE EXCEPTION 'Geçersiz sayı: %',k; END IF;
   sayi:=replace(s,',','.')::numeric;
   IF (k IN ('nem','camurYuzde') AND sayi>100) OR (k='sure' AND sayi>extract(epoch FROM (s_bitis-b))/3600) OR (k ~ '^cuval[0-6]$' AND sayi<>trunc(sayi)) THEN RAISE EXCEPTION 'Sayı sınırı: %',k; END IF;
  END IF;
 END LOOP;
 IF f='saatlik' AND EXISTS (SELECT 1 FROM generate_series(b,s_bitis,interval '2 hours') t CROSS JOIN LATERAL jsonb_each_text(j) e WHERE t<s_bitis AND t>clock_timestamp() AND split_part(e.key,'_',1)=to_char(t AT TIME ZONE 'Europe/Istanbul','HH24:MI') AND e.key<>'not' AND btrim(e.value)<>'') THEN RAISE EXCEPTION 'Gelecek saat için ölçüm girilemez'; END IF;
 IF tamam THEN FOREACH k IN ARRAY zorunlu LOOP IF coalesce(btrim(j->>k),'')='' THEN RAISE EXCEPTION 'Zorunlu alan eksik: %',k; END IF; END LOOP; END IF;
END $function$
;
-- Mevcut canlı fonksiyonun yalnızca doğrulama satırını değiştir.
DO $patch$
DECLARE
 d text := pg_get_functiondef('public.csr_aritma_karar(bigint,bigint,text,text,jsonb)'::regprocedure);
 eski text := 'IF p_islem IN (''onay'',''duzelt'') THEN PERFORM csr_aritma.dogrula(k.form,k.vardiya,j,true); END IF;';
 yeni text := 'IF p_islem IN (''onay'',''duzelt'') THEN IF k.vardiya=''FM'' THEN PERFORM csr_aritma.dogrula_fm(k.form,j,true,k.baslangic,k.bitis); ELSE PERFORM csr_aritma.dogrula(k.form,k.vardiya,j,true); END IF; END IF;';
BEGIN
 IF md5(d) IS DISTINCT FROM 'aeb1e74e9952cbb043b39b79706761b8' OR (length(d)-length(replace(d,eski,''))) <> length(eski) THEN
  RAISE EXCEPTION 'Şef fonksiyonu güvenli biçimde güncellenemedi';
 END IF;
 EXECUTE replace(d,eski,yeni);
END $patch$;
REVOKE ALL ON FUNCTION csr_aritma.dogrula_fm(text,jsonb,boolean,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.csr_aritma_fm_taslak(p_fm_id bigint,p_form text,p_islem text,p_surum bigint DEFAULT 0,p_veri jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fm$
DECLARE u uuid:=auth.uid(); m csr_hammadde.vardiya_fazla_mesai%ROWTYPE; k csr_aritma.kayit%ROWTYPE; z timestamptz; p jsonb; d jsonb; e jsonb; a boolean; ek boolean; j jsonb;
BEGIN
 IF csr_aritma.rol() IS DISTINCT FROM 'operator' OR NOT EXISTS(SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif) THEN RAISE EXCEPTION 'Arıtma yetkisi yok' USING ERRCODE='42501'; END IF;
 IF p_fm_id IS NULL OR p_form IS NULL OR p_form NOT IN ('mekanik','saatlik','teslim','bakim') OR p_islem IS NULL OR p_islem NOT IN ('oku','yaz','gonder') THEN RAISE EXCEPTION 'Geçersiz işlem'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('aritma:FM:'||u::text||':'||p_form||':'||p_fm_id::text,0));
 SELECT * INTO m FROM csr_hammadde.vardiya_fazla_mesai WHERE id=p_fm_id AND personel_uid=u AND iptal_zamani IS NULL FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Fazla mesai bulunamadı veya yetkisiz' USING ERRCODE='42501'; END IF;
 SELECT * INTO k FROM csr_aritma.kayit WHERE uid=u AND form=p_form AND fm_id=p_fm_id FOR UPDATE;
 z:=clock_timestamp(); p:=csr_hammadde.planli_calisma(u,z); d:=p->'aktif_donem'; e:=p->'taslak_ek_sure';
 IF m.kayit_zamani>z OR m.bitis<=m.baslangic OR m.bitis>m.baslangic+interval '24 hours' THEN RAISE EXCEPTION 'Geçersiz fazla mesai dönemi'; END IF;
 IF k.id IS NOT NULL AND (k.baslangic IS DISTINCT FROM m.baslangic OR k.bitis IS DISTINCT FROM m.bitis) THEN RAISE EXCEPTION 'Fazla mesai saatleri değişmiş; şef kontrolü gerekli'; END IF;
 a:=coalesce(d->>'kaynak'='FAZLA_MESAI' AND (d->>'baslangic')::timestamptz=m.baslangic AND (d->>'bitis')::timestamptz=m.bitis AND z>=m.baslangic AND z<m.bitis,false);
 ek:=coalesce(k.id IS NOT NULL AND k.durum='TASLAK' AND k.veri<>'{}'::jsonb AND k.olusturma>=m.baslangic AND k.olusturma<m.bitis AND e->>'kaynak'='FAZLA_MESAI' AND (e->>'baslangic')::timestamptz=m.baslangic AND (e->>'bitis')::timestamptz=m.bitis AND z>=m.bitis AND z<m.bitis+interval '30 minutes',false);
 IF NOT(a OR ek) THEN RAISE EXCEPTION 'Atandığınız aktif fazla mesai gerekli' USING ERRCODE='42501'; END IF;
 IF p_islem='oku' THEN RETURN jsonb_build_object('id',k.id,'surum',coalesce(k.surum,0),'durum',coalesce(k.durum,'TASLAK'),'veri',CASE WHEN k.durum='TASLAK' THEN k.veri ELSE '{}'::jsonb END); END IF;
 IF k.id IS NOT NULL AND k.durum<>'TASLAK' THEN RAISE EXCEPTION 'Gönderilmiş kaydı yalnız şef düzeltir' USING ERRCODE='42501'; END IF;
 IF p_surum IS DISTINCT FROM coalesce(k.surum,0) THEN RETURN jsonb_build_object('cakisma',true,'surum',coalesce(k.surum,0)); END IF;
 j:=CASE WHEN p_islem='gonder' AND p_veri IS NULL THEN k.veri ELSE p_veri END;
 PERFORM csr_aritma.dogrula_fm(p_form,j,p_islem='gonder',m.baslangic,m.bitis);
 IF k.id IS NULL THEN
 INSERT INTO csr_aritma.kayit(uid,form,gun,vardiya,fm_id,baslangic,bitis,veri,durum) VALUES(u,p_form,(m.baslangic AT TIME ZONE 'Europe/Istanbul')::date,'FM',m.id,m.baslangic,m.bitis,j,CASE WHEN p_islem='gonder' THEN 'ONAY_BEKLIYOR' ELSE 'TASLAK' END) RETURNING * INTO k;
 ELSE UPDATE csr_aritma.kayit SET veri=j,surum=surum+1,guncelleme=z,durum=CASE WHEN p_islem='gonder' THEN 'ONAY_BEKLIYOR' ELSE 'TASLAK' END WHERE id=k.id RETURNING * INTO k; END IF;
 IF p_islem='gonder' THEN INSERT INTO csr_aritma.gecmis(kayit_id,yapan,islem,surum,veri) VALUES(k.id,u,'GONDER',k.surum,k.veri); END IF;
 RETURN jsonb_build_object('id',k.id,'surum',k.surum,'durum',k.durum);
END $fm$;
-- UI entegrasyonu ve rol testleri tamamlanana kadar yeni RPC dışarıya kapalı.
REVOKE ALL ON FUNCTION public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated;
COMMIT;
SELECT 'CSR_V6A_02_OK' AS sonuc,(SELECT count(*) FROM csr_aritma.kayit) AS mevcut_kayit,(SELECT count(*) FROM csr_aritma.kayit WHERE durum='TASLAK') AS taslak,
 EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('csr_aritma.csr_aritma_normal_form_tekil') AND indisunique AND indisvalid) AS normal_tekil,
 EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('csr_aritma.csr_aritma_fm_form_tekil') AND indisunique AND indisvalid) AS fm_tekil,
 has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS anonim_fm,
 has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS personel_fm;
