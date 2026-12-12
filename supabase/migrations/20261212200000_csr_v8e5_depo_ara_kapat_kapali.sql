-- V8E.5 - Depo ekranindaki eski ara urun "cuvali kapat" (csr_d_ara_kapat) kapatilir.
-- Ara urun cuvallari yalniz Uretim > QR Cuval ekranindan kapatilir (QR DOLDU / V8E3 eski cuval).
-- Fonksiyon silinmez; basina isaretli tek bir engel eklenir (/*V8E5*/). Depo teslim yetkisi
-- (Fiziksel Teslim) DEGISMEZ. Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/...v8e5...
BEGIN;
DO $y$
DECLARE
  f regprocedure := 'public.csr_d_ara_kapat(uuid,text,numeric,numeric,text,text)'::regprocedure;
  d text := replace(pg_get_functiondef(f), E'\r', '');
  desen text := '(IF\s+NOT\s+csr_hammadde\.d_depo_yetki\(\)\s+THEN\s+RAISE\s+EXCEPTION\s+''Cuval kapatma yetkiniz yok'')';
  n integer;
BEGIN
  IF strpos(d, '/*V8E5*/') > 0 THEN RETURN; END IF;
  SELECT count(*) INTO n FROM regexp_matches(d, desen, 'g');
  IF n <> 1 THEN
    RAISE EXCEPTION 'V8E.5: csr_d_ara_kapat icinde beklenen yer % kez bulundu; degisiklik yapilmadi', n;
  END IF;
  EXECUTE regexp_replace(d, desen, E'RAISE EXCEPTION ''Ara ürün çuvalları Üretim > QR Çuval ekranından kapatılır.'' USING ERRCODE=''42501''; /*V8E5*/\n \\1');
  IF strpos(replace(pg_get_functiondef(f), E'\r', ''), '/*V8E5*/') = 0 THEN
    RAISE EXCEPTION 'V8E.5: dogrulama basarisiz';
  END IF;
END $y$;
COMMIT;
SELECT 'CSR_V8E5_DEPO_ARA_KAPAT_KAPALI_OK' AS sonuc;
