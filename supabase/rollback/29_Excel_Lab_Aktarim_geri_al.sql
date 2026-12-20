-- CSR 29 geri alma: yalniz CSR 29'un yazdigi ve SONRADAN DEGISMEMIS lab degerlerini temizler,
-- 'csr29-' gecmis satirini kaldirir. Sonradan lab tarafindan degistirilen kayitlara dokunmaz.
BEGIN;

UPDATE public.bigbag_kayitlari b
SET melt_flow_index = NULL,
    kul_orani = NULL,
    islem_gecmisi = coalesce((
      SELECT jsonb_agg(x.e ORDER BY x.o) FROM jsonb_array_elements(b.islem_gecmisi) WITH ORDINALITY x(e, o)
      WHERE x.e ->> 'id' IS DISTINCT FROM 'csr29-' || b.id), '[]'::jsonb)
WHERE b.id IN (1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,21,22,23,24,25,26,27,28,29,30,31,33,34,35,36,38,39,40,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,59,60,61,62,63,64,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,87,88,89,90,91,92,94,95,96,97,98,99,100,101,102,103,112,113,114,115,116,119,120,121,126,127,128,131,132,133,134,135,136,137,138,141,142,146,148,149,150,151,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,178,180,181,182,183,184,185,186,187,188,193,194,196,198,199,200,201,202,203,205,207,208,209,210,211,212,213,215,216,217,218,220,221,222,224,225,226,228,229,230,232,233,234,236,237,240,241,242,243,244,245,246,247,248,249,250)
  AND jsonb_typeof(b.islem_gecmisi) = 'array'
  AND b.islem_gecmisi -> 0 ->> 'id' = 'csr29-' || b.id;

SELECT 'CSR_29_GERI_ALINDI' AS sonuc,
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE islem_gecmisi::text LIKE '%csr29-%') AS kalan_csr29;

COMMIT;
