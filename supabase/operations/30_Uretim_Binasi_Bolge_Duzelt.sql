-- CSR 30: Uretim binasinda ayni kareye (UB-1) yazilan 3 BigBag'i ayri karelere ayirir.
-- CSR000298 UB-1 kalir, CSR000299 -> UB-2, CSR000300 -> UB-3.
-- Kayitlar beklenen durumda degilse HICBIR SEY yazilmaz. Geri alma: supabase/rollback/30_Uretim_Binasi_Bolge_Duzelt_geri_al.sql
BEGIN;

DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.bigbag_kayitlari
   WHERE id IN (298, 299, 300) AND bigbag_bolgesi = 'UB-1' AND durum = 'DEPO SEVK';
  IF n <> 3 THEN RAISE EXCEPTION 'CSR30: 3 kayit UB-1 bekleniyordu, % bulundu. Hicbir sey yazilmadi.', n; END IF;
  SELECT count(*) INTO n FROM public.bigbag_kayitlari
   WHERE upper(btrim(bigbag_bolgesi)) IN ('UB-2', 'UB-3') AND durum IN ('DEPO SEVK', 'KARANTINA');
  IF n <> 0 THEN RAISE EXCEPTION 'CSR30: UB-2/UB-3 baska BigBag ile dolu. Hicbir sey yazilmadi.'; END IF;
END $$;

UPDATE public.bigbag_kayitlari b
SET bigbag_bolgesi = v.yeni,
    son_islem_yapan = 'Bölge düzeltme (CSR 30)',
    son_islem_zamani = to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    islem_gecmisi = (
      SELECT jsonb_agg(e ORDER BY o) FROM (
        SELECT jsonb_build_object('id', 'csr30-' || b.id, 'kullanici', 'Bölge düzeltme (CSR 30)',
                 'zaman', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                 'ozet', 'Kayıt Güncellendi',
                 'detaylar', jsonb_build_array('Bölge: UB-1 → ' || v.yeni, 'Üretim binasında her BigBag ayrı kare')) AS e, 0::bigint AS o
        UNION ALL
        SELECT x.e, x.o FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(b.islem_gecmisi) = 'array' THEN b.islem_gecmisi ELSE '[]'::jsonb END
        ) WITH ORDINALITY AS x(e, o) WHERE x.o <= 29
      ) t
    )
FROM (VALUES (299::bigint, 'UB-2'), (300::bigint, 'UB-3')) AS v(id, yeni)
WHERE b.id = v.id;

DO $$
BEGIN
  IF (SELECT string_agg(bigbag_bolgesi, ',' ORDER BY id) FROM public.bigbag_kayitlari WHERE id IN (298, 299, 300)) <> 'UB-1,UB-2,UB-3'
  THEN RAISE EXCEPTION 'CSR30: dogrulama basarisiz'; END IF;
END $$;

SELECT 'CSR_30_OK' AS sonuc, string_agg(seri_no || '=' || bigbag_bolgesi, ', ' ORDER BY id) AS bolgeler
FROM public.bigbag_kayitlari WHERE id IN (298, 299, 300);

COMMIT;
