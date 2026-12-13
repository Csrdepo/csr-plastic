-- V8E.6 - Sabah uretim raporu (gunluk-uretim-raporu) icin QR ara urun okuma fonksiyonu.
-- YALNIZ EKLER: mevcut hicbir fonksiyon/tablo degismez. Yalniz service_role (rapor fonksiyonu) cagirabilir.
-- Yalniz amir onayli (ONAYLANDI) QR kg sayilir; uretim gunu = vardiya baslangic gunu (form tarihi ile ayni kural).
-- Tekrar calistirmak guvenlidir. Geri alma: supabase/rollback/20261213100000_csr_v8e6_geri_al.sql
BEGIN;
CREATE OR REPLACE FUNCTION public.csr_rapor_qr_ara_gun(p_gun date) RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('vardiya', g.vardiya, 'is_emri_no', g.is_emri_no,
      'gaz', g.gaz, 'renk', g.renk, 'koku', g.koku, 'yanik', g.yanik, 'kirlilik', g.kirlilik, 'toplam', g.toplam)
      ORDER BY g.vardiya, g.is_emri_no), '[]'::jsonb)
  FROM (SELECT h.vardiya, coalesce(h.is_emri_no, '-') AS is_emri_no,
          coalesce(sum(h.kg) FILTER (WHERE c.sebep = 'gaz'), 0) AS gaz,
          coalesce(sum(h.kg) FILTER (WHERE c.sebep = 'renk'), 0) AS renk,
          coalesce(sum(h.kg) FILTER (WHERE c.sebep = 'koku'), 0) AS koku,
          coalesce(sum(h.kg) FILTER (WHERE c.sebep = 'yanik'), 0) AS yanik,
          coalesce(sum(h.kg) FILTER (WHERE c.sebep = 'kirlilik'), 0) AS kirlilik,
          sum(h.kg) AS toplam
        FROM csr_hammadde.d_qr_hareketler h
        JOIN csr_hammadde.d_qr_cuvallar c ON c.id = h.cuval_id
        WHERE h.durum = 'ONAYLANDI' AND h.uretim_gunu = p_gun
        GROUP BY h.vardiya, coalesce(h.is_emri_no, '-')) g
$$;
REVOKE ALL ON FUNCTION public.csr_rapor_qr_ara_gun(date) FROM PUBLIC;
DO $g$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON FUNCTION public.csr_rapor_qr_ara_gun(date) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON FUNCTION public.csr_rapor_qr_ara_gun(date) FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN GRANT EXECUTE ON FUNCTION public.csr_rapor_qr_ara_gun(date) TO service_role; END IF;
END $g$;
COMMIT;
SELECT 'CSR_V8E6_RAPOR_QR_ARA_OK' AS sonuc;
