-- V6-C.01: yalnızca kesin sayısal saatlik alanlar ve şef zaman koruması.
-- Supabase SQL Editor: tamamını tek seferde çalıştırın.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
LOCK TABLE csr_aritma.kayit IN SHARE ROW EXCLUSIVE MODE;
DO $pre$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif)
 OR NOT has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE')
 OR has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') THEN
  RAISE EXCEPTION 'V6-A önkoşulu sağlanmadı';
 END IF;
END $pre$;
CREATE FUNCTION csr_aritma.v6c_saatlik_sayi(j jsonb) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $fn$
DECLARE r record; s text;
BEGIN
 FOR r IN SELECT key,value FROM jsonb_each_text(j) LOOP
  s:=btrim(r.value);
  IF s='' THEN CONTINUE; END IF;
  -- Dengeleme/Giriş debi; temiz su 1. ve 2. hat debileri.
  IF r.key ~ '^[0-9]{2}:[0-9]{2}_(0_0|1_0|1_1)$' THEN
   IF s !~ '^[0-9]{1,12}([.,][0-9]{1,6})?$' THEN
    RAISE EXCEPTION 'Geçersiz debi: %',r.key;
   END IF;
  -- pH sayısal olmalı; fiziksel/işletme üst-alt sınırı belirlenmedi.
  ELSIF r.key ~ '^[0-9]{2}:[0-9]{2}_(0_2|1_3)$' THEN
   IF s !~ '^-?[0-9]{1,12}([.,][0-9]{1,6})?$' THEN
    RAISE EXCEPTION 'Geçersiz pH: %',r.key;
   END IF;
  END IF;
 END LOOP;
END $fn$;
REVOKE ALL ON FUNCTION csr_aritma.v6c_saatlik_sayi(jsonb) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION csr_aritma.v6c_sef_saat(j jsonb,b timestamptz,e timestamptz,z timestamptz) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $fn$
BEGIN
 IF b IS NULL OR e IS NULL OR z IS NULL OR e<=b OR e>b+interval '24 hours' THEN RAISE EXCEPTION 'Geçersiz ölçüm dönemi'; END IF;
 IF EXISTS(SELECT 1 FROM generate_series(b,e,interval '2 hours') t
 CROSS JOIN LATERAL jsonb_each_text(j) a
 WHERE t<e AND t>z AND a.key<>'not' AND btrim(a.value)<>''
 AND split_part(a.key,'_',1)=to_char(t AT TIME ZONE 'Europe/Istanbul','HH24:MI')) THEN
  RAISE EXCEPTION 'Gelecek saat için ölçüm girilemez';
 END IF;
END $fn$;
REVOKE ALL ON FUNCTION csr_aritma.v6c_sef_saat(jsonb,timestamptz,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
-- Canlı fonksiyonların yalnızca doğrulanmış tek bağlantı noktasını değiştir.
DO $patch$
DECLARE p regprocedure; d text; old text; new text;
BEGIN
 FOREACH p IN ARRAY ARRAY['csr_aritma.dogrula(text,text,jsonb,boolean)'::regprocedure,'csr_aritma.dogrula_fm(text,jsonb,boolean,timestamptz,timestamptz)'::regprocedure] LOOP
  d:=pg_get_functiondef(p);
  old:='IF tamam THEN FOREACH k IN ARRAY zorunlu LOOP';
  new:='IF f=''saatlik'' THEN PERFORM csr_aritma.v6c_saatlik_sayi(j); END IF;'||chr(10)||old;
  IF (length(d)-length(replace(d,old,'')))<>length(old) OR strpos(d,'v6c_saatlik_sayi')>0 THEN RAISE EXCEPTION 'Doğrulama bağlantısı farklı: %',p; END IF;
  EXECUTE replace(d,old,new);
 END LOOP;
 p:='public.csr_aritma_karar(bigint,bigint,text,text,jsonb)'::regprocedure;
 d:=pg_get_functiondef(p);
 old:='UPDATE csr_aritma.kayit SET veri=j,durum=hedef,surum=surum+1,guncelleme=clock_timestamp() WHERE id=k.id RETURNING * INTO k;';
 new:='IF p_islem IN (''onay'',''duzelt'') AND k.form=''saatlik'' THEN PERFORM csr_aritma.v6c_sef_saat(j,k.baslangic,k.bitis,clock_timestamp()); END IF;'||chr(10)||old;
 IF (length(d)-length(replace(d,old,'')))<>length(old) OR strpos(d,'v6c_sef_saat')>0 THEN RAISE EXCEPTION 'Şef bağlantısı farklı'; END IF;
 EXECUTE replace(d,old,new);
END $patch$;
-- Başarısız bir test bütün kurulumu geri alır. Kayıt yazılmaz.
DO $test$
DECLARE b timestamptz:='2025-12-07 20:00:00+03'; e timestamptz:=b+interval '12 hours';
BEGIN
 PERFORM csr_aritma.dogrula('saatlik','1','{"08:00_0_0":"12,5","08:00_0_2":"7.2","08:00_1_3":"7","08:00_2_1":"Evet"}',false);
 PERFORM csr_aritma.dogrula_fm('saatlik','{"20:00_1_0":"0","20:00_1_3":"7,1"}',false,b,e);
 BEGIN
  PERFORM csr_aritma.dogrula('saatlik','1','{"08:00_0_0":"-1"}',false);
  RAISE EXCEPTION 'TEST03 başarısız';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Geçersiz debi:%' THEN RAISE; END IF; END;
 BEGIN
  PERFORM csr_aritma.dogrula_fm('saatlik','{"20:00_1_3":"abc"}',false,b,e);
  RAISE EXCEPTION 'TEST04 başarısız';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Geçersiz pH:%' THEN RAISE; END IF; END;
 PERFORM csr_aritma.v6c_sef_saat('{"22:00_0_0":"1"}',b,e,b+interval '2 hours');
 BEGIN
  PERFORM csr_aritma.v6c_sef_saat('{"00:00_0_0":"1"}',b,e,b+interval '3 hours');
  RAISE EXCEPTION 'TEST06 başarısız';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Gelecek saat için ölçüm girilemez' THEN RAISE; END IF; END;
 IF has_function_privilege('anon','csr_aritma.v6c_saatlik_sayi(jsonb)','EXECUTE') OR has_function_privilege('authenticated','csr_aritma.v6c_saatlik_sayi(jsonb)','EXECUTE') OR has_function_privilege('anon','csr_aritma.v6c_sef_saat(jsonb,timestamptz,timestamptz,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','csr_aritma.v6c_sef_saat(jsonb,timestamptz,timestamptz,timestamptz)','EXECUTE') THEN RAISE EXCEPTION 'Yardımcı fonksiyon erişimi açık'; END IF;
END $test$;
COMMIT;
SELECT 'CSR_V6C_01_OK' AS sonuc,7 AS basarili_test,(SELECT count(*) FROM csr_aritma.kayit) AS mevcut_kayit,has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS anonim_fm,has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS personel_fm;
