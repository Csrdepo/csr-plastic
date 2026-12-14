-- V8G2 geri alma: iki fonksiyondaki çağrı yeniden aktif_vardiya()'ya döner, yardımcı silinir.
BEGIN;
DO $y$
DECLARE hedef regprocedure; d text;
BEGIN
  FOREACH hedef IN ARRAY ARRAY['csr_hammadde.d_qr_kg_ekle(text,text,text,numeric,text)'::regprocedure,
                               'public.csr_qr_is_emirleri()'::regprocedure] LOOP
    d := pg_get_functiondef(hedef);
    IF strpos(d, 'csr_hammadde.d_qr_aktif_vardiya() a /*V8G2*/') = 0 THEN CONTINUE; END IF;
    EXECUTE replace(d, 'csr_hammadde.d_qr_aktif_vardiya() a /*V8G2*/', 'csr_hammadde.aktif_vardiya() a');
  END LOOP;
END $y$;
DROP FUNCTION IF EXISTS csr_hammadde.d_qr_aktif_vardiya();
COMMIT;
SELECT 'CSR_V8G2_GERI_ALINDI' AS sonuc;
