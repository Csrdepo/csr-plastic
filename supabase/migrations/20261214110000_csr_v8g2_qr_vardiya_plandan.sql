-- V8G2: QR çuval KG ekleme — üretim operatörünün vardiyası yayınlanmış plandan okunur.
-- Hata (V8E4 tasarım hatası): csr_qr_is_emirleri ve d_qr_kg_ekle vardiyayı aktif_vardiya()'dan
-- (personel_vardiyalari) okuyordu. O tabloyu yalnız forklift/ayrıştırma operatörleri doldurabiliyor;
-- üretim operatöründe hiç satır olmadığından iş emri listesi hep boş, KG eklenemiyordu.
-- Düzeltme: yeni d_qr_aktif_vardiya() = saat dilimindeki mevcut vardiya; kişi yayınlanmış planda
-- (veya fazla mesaide) aktifse YA DA eski usul vardiya seçmişse döner. Üretim formlarının kullandığı
-- planli_calisma ile aynı kaynak. Yalnız bu iki fonksiyondaki tek çağrı değişir (/*V8G2*/ işaretli).
-- d_bakiye, d_ara_dogrula, FM V7 değişmez. Tekrar çalıştırılabilir.
-- Geri alma: supabase/rollback/20261214110000_csr_v8g2_geri_al.sql
BEGIN;
CREATE OR REPLACE FUNCTION csr_hammadde.d_qr_aktif_vardiya()
RETURNS TABLE(uretim_gunu date, vardiya smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT s.uretim_gunu, s.vardiya
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
  WHERE auth.uid() IS NOT NULL
    AND coalesce(public.csr_operasyon_erisebilir(), false)
    AND (
      coalesce((csr_hammadde.planli_calisma(auth.uid(), clock_timestamp())->>'aktif')::boolean, false)
      OR EXISTS (SELECT 1 FROM csr_hammadde.personel_vardiyalari p
                 WHERE p.kullanici_uid = auth.uid() AND p.uretim_gunu = s.uretim_gunu AND p.vardiya = s.vardiya)
    );
$$;
ALTER FUNCTION csr_hammadde.d_qr_aktif_vardiya() OWNER TO postgres;
REVOKE ALL ON FUNCTION csr_hammadde.d_qr_aktif_vardiya() FROM PUBLIC;
DO $r$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON FUNCTION csr_hammadde.d_qr_aktif_vardiya() FROM %I', r); END IF;
  END LOOP;
END $r$;

DO $y$
DECLARE
  hedef regprocedure;
  d text; n integer;
BEGIN
  FOREACH hedef IN ARRAY ARRAY['csr_hammadde.d_qr_kg_ekle(text,text,text,numeric,text)'::regprocedure,
                               'public.csr_qr_is_emirleri()'::regprocedure] LOOP
    d := pg_get_functiondef(hedef);
    IF strpos(d, '/*V8G2*/') > 0 THEN CONTINUE; END IF;
    n := (length(d) - length(replace(d, 'csr_hammadde.aktif_vardiya() a', ''))) / length('csr_hammadde.aktif_vardiya() a');
    IF n <> 1 THEN RAISE EXCEPTION 'V8G2: % icinde beklenen cagri % kez bulundu; degisiklik yapilmadi', hedef, n; END IF;
    EXECUTE replace(d, 'csr_hammadde.aktif_vardiya() a', 'csr_hammadde.d_qr_aktif_vardiya() a /*V8G2*/');
  END LOOP;
  IF (SELECT count(*) FROM pg_proc WHERE oid IN ('csr_hammadde.d_qr_kg_ekle(text,text,text,numeric,text)'::regprocedure,'public.csr_qr_is_emirleri()'::regprocedure)
        AND strpos(pg_get_functiondef(oid), 'd_qr_aktif_vardiya() a /*V8G2*/') > 0) <> 2 THEN
    RAISE EXCEPTION 'V8G2 dogrulanamadi';
  END IF;
END $y$;
COMMIT;
SELECT 'CSR_V8G2_QR_VARDIYA_PLAN_OK' AS sonuc;
