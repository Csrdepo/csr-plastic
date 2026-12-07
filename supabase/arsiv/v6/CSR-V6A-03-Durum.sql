-- V6-A.03: Salt okuma durum RPC'si. Mevcut plan veya kayıtlar değiştirilmez.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
DO $pre$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM csr_aritma.ayar WHERE tek AND aktif) OR to_regprocedure('public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)') IS NULL OR has_function_privilege('anon','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'V6-A.02 kurulum veya erişim durumu beklenenden farklı'; END IF;
END $pre$;
CREATE FUNCTION public.csr_aritma_v6_durum() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $v6$
DECLARE x jsonb; p jsonb; d jsonb; k text; n bigint; f bigint; u uuid:=auth.uid();
BEGIN
 x:=public.csr_aritma_durum(); -- Mevcut rol ve yetki kontrolü aynen uygulanır.
 IF x->>'rol' IS DISTINCT FROM 'operator' OR NOT coalesce((x->>'aktif')::boolean,false) THEN RETURN x; END IF;
 p:=x->'plan';
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RETURN x; END IF;
 FOREACH k IN ARRAY ARRAY['aktif_donem','taslak_ek_sure'] LOOP
  d:=p->k;
  IF d->>'kaynak'='FAZLA_MESAI' AND d->>'kod'='FM' THEN
   SELECT count(*),min(m.id) INTO n,f FROM csr_hammadde.vardiya_fazla_mesai m
   WHERE m.personel_uid=u AND m.iptal_zamani IS NULL AND m.kayit_zamani<=(p->>'sunucu_zamani')::timestamptz
    AND m.baslangic=(d->>'baslangic')::timestamptz AND m.bitis=(d->>'bitis')::timestamptz;
   IF n=1 THEN p:=jsonb_set(p,ARRAY[k],d||jsonb_build_object('fm_id',f::text)); END IF;
  END IF;
 END LOOP;
 p:=p||jsonb_build_object('fm_yazma_acik',has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE'));
 RETURN jsonb_set(x,ARRAY['plan'],p);
END $v6$;
REVOKE ALL ON FUNCTION public.csr_aritma_v6_durum() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.csr_aritma_v6_durum() TO authenticated;
DO $post$ BEGIN
 IF has_function_privilege('anon','public.csr_aritma_v6_durum()','EXECUTE') OR NOT has_function_privilege('authenticated','public.csr_aritma_v6_durum()','EXECUTE') OR has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'RPC yetki kontrolü başarısız'; END IF;
END $post$;
COMMIT;
SELECT 'CSR_V6A_03_DURUM_OK' AS sonuc,(SELECT count(*) FROM csr_aritma.kayit) AS mevcut_kayit,(SELECT count(*) FROM csr_aritma.kayit WHERE durum='TASLAK') AS taslak,has_function_privilege('anon','public.csr_aritma_v6_durum()','EXECUTE') AS anonim_durum,has_function_privilege('authenticated','public.csr_aritma_v6_durum()','EXECUTE') AS personel_durum,has_function_privilege('authenticated','public.csr_aritma_fm_taslak(bigint,text,text,bigint,jsonb)','EXECUTE') AS personel_fm;
