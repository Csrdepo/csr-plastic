-- 08: Deneme verisi temizliği — ADIM 1: ENVANTER (SADECE OKUR, hiçbir şeyi değiştirmez)
-- Amaç: BigBag'e bağlı tüm tabloları ve satır sayılarını görmek; silme SQL'i buna göre yazılacak.
-- Çıktı: tek tablo (tablo, bagli_kolon, satir). En altta özet satırları var.
WITH fk AS (
  SELECT DISTINCT c.conrelid::regclass::text AS tablo, a.attname AS kolon
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
  WHERE c.contype = 'f' AND c.confrelid = 'public.bigbag_kayitlari'::regclass
), sayim AS (
  SELECT tablo, kolon,
    (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %s', tablo), false, true, '')))[1]::text::bigint AS satir
  FROM fk
)
SELECT 'BAGLI TABLO' AS tur, tablo, kolon AS bagli_kolon, satir FROM sayim
UNION ALL SELECT 'OZET', 'public.bigbag_kayitlari', 'toplam', count(*) FROM public.bigbag_kayitlari
UNION ALL SELECT 'OZET', 'public.bigbag_kayitlari', 'durum=' || coalesce(durum, '-'), count(*) FROM public.bigbag_kayitlari GROUP BY durum
UNION ALL SELECT 'OZET', 'public.bigbag_kayitlari', 'kaynak=' || coalesce(kaynak, '-'), count(*) FROM public.bigbag_kayitlari GROUP BY kaynak
UNION ALL SELECT 'OZET', 'public.sevkiyat_listeleri', 'toplam', count(*) FROM public.sevkiyat_listeleri
UNION ALL SELECT 'OZET', 'public.sevkiyat_formlari', 'toplam', count(*) FROM public.sevkiyat_formlari
UNION ALL SELECT 'OZET', 'csr_hammadde.bigbag_iadeleri', 'toplam', count(*) FROM csr_hammadde.bigbag_iadeleri
UNION ALL SELECT 'OZET', 'csr_hammadde.bigbag_gunluk_sayac', 'toplam', count(*) FROM csr_hammadde.bigbag_gunluk_sayac
UNION ALL SELECT 'OZET', 'public.csr_seri_seq', 'son deger', last_value FROM public.csr_seri_seq
UNION ALL SELECT 'OZET', 'yeni sistem aktif', CASE WHEN public.csr_bigbag_yeni_sistem_aktif() THEN 'EVET' ELSE 'HAYIR' END, NULL
UNION ALL SELECT 'OZET', 'tetikleyiciler (bigbag_kayitlari)', string_agg(tgname, ', ' ORDER BY tgname), count(*)
  FROM pg_trigger WHERE tgrelid = 'public.bigbag_kayitlari'::regclass AND NOT tgisinternal
ORDER BY 1, 2, 3;
