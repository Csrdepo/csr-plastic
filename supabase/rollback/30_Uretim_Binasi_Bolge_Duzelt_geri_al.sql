-- CSR 30 geri alma: CSR000299/CSR000300 bolgesini UB-1'e dondurur, csr30 gecmis satirini kaldirir.
-- Yalniz bolgesi hala CSR 30'un verdigi deger olan kayitlara dokunur.
BEGIN;
UPDATE public.bigbag_kayitlari b
SET bigbag_bolgesi = 'UB-1',
    islem_gecmisi = coalesce((SELECT jsonb_agg(x.e ORDER BY x.o) FROM jsonb_array_elements(b.islem_gecmisi) WITH ORDINALITY x(e, o)
                              WHERE x.e ->> 'id' IS DISTINCT FROM 'csr30-' || b.id), '[]'::jsonb)
FROM (VALUES (299::bigint, 'UB-2'), (300::bigint, 'UB-3')) AS v(id, yeni)
WHERE b.id = v.id AND b.bigbag_bolgesi = v.yeni AND jsonb_typeof(b.islem_gecmisi) = 'array';
SELECT 'CSR_30_GERI_ALINDI' AS sonuc, string_agg(seri_no || '=' || bigbag_bolgesi, ', ' ORDER BY id) FROM public.bigbag_kayitlari WHERE id IN (298, 299, 300);
COMMIT;
