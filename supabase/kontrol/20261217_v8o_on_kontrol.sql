-- V8O on kontrol (SALT OKUMA): canli akisin okuyacagi tablolar/kolonlar canlida var mi
SELECT
  to_regclass('csr_hammadde.vardiya_belgeleri') IS NOT NULL AS v8n_var,
  to_regclass('csr_hammadde.bigbag_iadeleri') IS NOT NULL AS iade_var,
  to_regclass('csr_kys.uygunsuzluklar') IS NOT NULL AS uygunsuzluk_var,
  to_regclass('csr_hammadde.bigbag_dolum_onaylari') IS NOT NULL AS dolum_onay_var,
  to_regclass('csr_hammadde.mal_kabul_kalite_onaylari') IS NOT NULL AS mal_kabul_kalite_var,
  to_regclass('csr_aritma.kayit') IS NOT NULL AS aritma_var,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='sevkiyat_formlari'
     AND column_name IN ('onay_zamani','onay_durumu','onaylayan_isim','gonderen_isim','toplam_kg','red_gerekcesi')) AS sevkiyat_onay_kolon_6,
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE son_islem_zamani ~ '^\d{4}-\d{2}-\d{2}T') AS iso_zamanli_bigbag,
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE son_islem_zamani IS NOT NULL AND son_islem_zamani !~ '^\d{4}-\d{2}-\d{2}T') AS farkli_zamanli_bigbag;
