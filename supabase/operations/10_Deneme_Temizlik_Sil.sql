-- 10: DENEME VERİSİ TEMİZLİĞİ — canlıya geçiş (kullanıcı onayı 17.12.2026)
-- Ne yapar (tek işlem; herhangi bir hata olursa HİÇBİR ŞEY değişmez):
--   1) Listedeki her tablonun var olduğunu kontrol eder.
--   2) Silinecek her tabloyu csr_yedek_20261217 şemasına kopyalar (yedek; uygulama/API göremez).
--   3) İşlem verilerini siler (TRUNCATE), id sayaçlarını sıfırlar.
--   4) Vardiya planlarında yalnız bu haftadan (Pazartesi) önceki haftaları siler; bu hafta ve sonrası kalır.
--   5) CSR seri no (CSR000001), QR çuval no, mal kabul sipariş no sayaçlarını başa alır; iş emri no 201'den (L-201-YYYY) devam eder.
-- KORUNUR: kullanıcılar/roller/yetkiler, ayar tabloları, stok bölgeleri, ürün kodları, forkliftler,
--   forklift form şablonu, telefon bildirim cihazları, BigBag teslim yetkileri, csr_test_arsivi (eski yedekler).
-- Supabase Storage'daki dosyalar (fotoğraflar) bu SQL ile silinmez.
BEGIN;
-- Biri uygulamayı kullanıyor ve tabloyu tutuyorsa 10 sn içinde vazgeçer (hiçbir şey değişmez); tekrar denenir.
SET LOCAL lock_timeout = '10s';

DO $temizlik$
DECLARE
  -- Tamamen silinecek tablolar
  sil text[] := ARRAY[
    'csr_aritma.gecmis', 'csr_aritma.kayit',
    'csr_hammadde.ayristirma_fm_arsiv', 'csr_hammadde.ayristirma_fm_donemleri', 'csr_hammadde.ayristirma_fm_form_gecmisi',
    'csr_hammadde.ayristirma_fm_form_taslaklari', 'csr_hammadde.ayristirma_fm_gonderimleri_v7', 'csr_hammadde.ayristirma_fm_hat_besleme',
    'csr_hammadde.ayristirma_fm_hat_besleme_gecmisi', 'csr_hammadde.ayristirma_fm_mutabakat_v7', 'csr_hammadde.ayristirma_fm_personelleri', 'csr_hammadde.ayristirma_fm_teslim_baglantilari',
    'csr_hammadde.ayristirma_form_gecmisi', 'csr_hammadde.ayristirma_form_taslaklari', 'csr_hammadde.ayristirma_gorevleri',
    'csr_hammadde.ayristirma_hat_besleme', 'csr_hammadde.ayristirma_hat_besleme_gecmisi', 'csr_hammadde.ayristirma_teslim_gecmisi',
    'csr_hammadde.ayristirma_teslimleri',
    'csr_hammadde.bigbag_bolge_duzeltme_izni', 'csr_hammadde.bigbag_dolum_onaylari', 'csr_hammadde.bigbag_duzeltme_izni',
    'csr_hammadde.bigbag_gunluk_sayac', 'csr_hammadde.bigbag_gunluk_stok_raporlari', 'csr_hammadde.bigbag_iadeleri',
    'csr_hammadde.bigbag_iptal_izni', 'csr_hammadde.bigbag_numune_izni', 'csr_hammadde.bigbag_uretim_gecmisi',
    'csr_hammadde.bigbag_uretim_iptalleri', 'csr_hammadde.bigbag_uretim_teslimleri',
    'csr_hammadde.bolge_kullanimlari',
    'csr_hammadde.d_acilislar', 'csr_hammadde.d_ara_kapat_izni', 'csr_hammadde.d_cikislar', 'csr_hammadde.d_eski_kapat_izni',
    'csr_hammadde.d_form_aktarimlari', 'csr_hammadde.d_girisler', 'csr_hammadde.d_qr_cuvallar', 'csr_hammadde.d_qr_hareketler',
    'csr_hammadde.d_qr_kapat_izni', 'csr_hammadde.d_silo_kapanislar',
    'csr_hammadde.forklift_form_duzeltmeleri', 'csr_hammadde.forklift_form_kayitlari', 'csr_hammadde.forklift_olaylari',
    'csr_hammadde.forklift_olcum_duzeltmeleri',
    'csr_hammadde.form_onay_gecmisi', 'csr_hammadde.form_onay_kayitlari', 'csr_hammadde.form_taslaklari',
    'csr_hammadde.is_emri_kayit_baglantilari', 'csr_hammadde.is_emri_lotlari', 'csr_hammadde.lot_mutabakatlari',
    'csr_hammadde.mal_kabul_balya_bilgisi', 'csr_hammadde.mal_kabul_kalite_onaylari', 'csr_hammadde.mal_kabulleri',
    'csr_hammadde.stok_hareketi_lotlari', 'csr_hammadde.stok_hareketleri', 'csr_hammadde.stok_sayimlari',
    'csr_hammadde.tedarikciler', 'csr_hammadde.v8i_iade_izni', 'csr_hammadde.v8j_onay_izni',
    'csr_hammadde.vardiya_belgeleri', 'csr_hammadde.vardiya_fazla_mesai', 'csr_hammadde.yonetim_gecmisi',
    'csr_ik.izin_gecmisi', 'csr_ik.izin_talepleri',
    'csr_kys.rapor_sayac', 'csr_kys.uygunsuzluk_gecmisi', 'csr_kys.uygunsuzluklar',
    'csr_yetki.bigbag_geri_alma_gecmisi',
    'public.ayristirma_cizelgeleri', 'public.ayristirma_makina_kullanim', 'public.bakim_ariza_kayitlari', 'public.bakim_gunluk_isler',
    'public.bigbag_kayitlari', 'public.csr_bildirimler', 'public.csr_uretim_mail_gonderimleri', 'public.depo_gunluk_is_emirleri',
    'public.is_emirleri', 'public.istek_bildirimleri', 'public.makina_kullanim_formlari', 'public.sevkiyat_formlari',
    'public.sevkiyat_listeleri', 'public.uretim_hatti_kontrol_formlari', 'public.uretim_kayit_formlari'
  ];
  -- Bu haftadan önceki satırları silinecek tablolar (tablo, tarih kolonu)
  -- Sıra önemli: vardiya_plan_gecmisi.hafta -> haftalik_vardiya_planlari.hafta (FK); önce geçmiş silinir.
  kismi text[][] := ARRAY[
    ['csr_hammadde.vardiya_plan_gecmisi', 'hafta'],
    ['csr_hammadde.haftalik_vardiya_planlari', 'hafta'],
    ['csr_hammadde.personel_vardiyalari', 'uretim_gunu']
  ];
  sayaclar text[] := ARRAY['public.csr_seri_seq', 'csr_hammadde.d_qr_cuval_no_seq',
                           'csr_hammadde.is_emri_numara_seq', 'csr_hammadde.mal_kabul_siparis_seq'];
  bu_pazartesi date := date_trunc('week', now() AT TIME ZONE 'Europe/Istanbul')::date;
  t text; eksik text[] := ARRAY[]::text[]; i int; r record;
  hedef oid[]; kapali_once text[]; kapali_sonra text[];
  k_tablo text[] := ARRAY[]::text[]; k_ad text[] := ARRAY[]::text[]; k_mod text[] := ARRAY[]::text[];
BEGIN
  -- 1) Varlık kontrolü
  FOREACH t IN ARRAY sil || sayaclar LOOP
    IF to_regclass(t) IS NULL THEN eksik := eksik || t; END IF;
  END LOOP;
  FOR i IN 1 .. array_length(kismi, 1) LOOP
    IF to_regclass(kismi[i][1]) IS NULL THEN eksik := eksik || kismi[i][1]; END IF;
  END LOOP;
  IF cardinality(eksik) > 0 THEN
    RAISE EXCEPTION 'Bulunamayan tablo/sayaç, hiçbir şey değişmedi: %', array_to_string(eksik, ', ');
  END IF;
  IF to_regnamespace('csr_yedek_20261217') IS NOT NULL THEN
    RAISE EXCEPTION 'csr_yedek_20261217 şeması zaten var (temizlik daha önce çalışmış olabilir). Hiçbir şey değişmedi.';
  END IF;

  -- 2) Yedek
  CREATE SCHEMA csr_yedek_20261217;
  REVOKE ALL ON SCHEMA csr_yedek_20261217 FROM PUBLIC;
  FOREACH t IN ARRAY sil LOOP
    EXECUTE format('CREATE TABLE csr_yedek_20261217.%I AS TABLE %s', replace(t, '.', '__'), t);
  END LOOP;
  FOR i IN 1 .. array_length(kismi, 1) LOOP
    EXECUTE format('CREATE TABLE csr_yedek_20261217.%I AS TABLE %s', replace(kismi[i][1], '.', '__'), kismi[i][1]);
  END LOOP;
  CREATE TABLE csr_yedek_20261217.sayaclar (sayac text, son_deger bigint);
  FOREACH t IN ARRAY sayaclar LOOP
    EXECUTE format('INSERT INTO csr_yedek_20261217.sayaclar SELECT %L, last_value FROM %s', t, t);
  END LOOP;

  -- 3) Koruma trigger'larını bu işlem içinde kapat. YALNIZ şu an açık olanlar kapatılır ve kaydedilir;
  --    canlıda bilerek kapalı tutulanlar (ör. csr_15e4_planli_operasyon_guard) kapalı kalır.
  hedef := ARRAY(SELECT to_regclass(x)::oid FROM unnest(sil) x
                 UNION ALL SELECT to_regclass(kismi[g][1])::oid FROM generate_series(1, array_length(kismi, 1)) g);
  kapali_once := ARRAY(SELECT t2.tgrelid::regclass::text || '.' || t2.tgname FROM pg_trigger t2
                       WHERE t2.tgrelid = ANY (hedef) AND NOT t2.tgisinternal AND t2.tgenabled = 'D' ORDER BY 1);
  FOR r IN SELECT t2.tgrelid::regclass::text AS tablo, t2.tgname AS ad, t2.tgenabled AS mod
           FROM pg_trigger t2 WHERE t2.tgrelid = ANY (hedef) AND NOT t2.tgisinternal AND t2.tgenabled <> 'D' LOOP
    EXECUTE format('ALTER TABLE %s DISABLE TRIGGER %I', r.tablo, r.ad);
    k_tablo := k_tablo || r.tablo; k_ad := k_ad || r.ad::text; k_mod := k_mod || r.mod::text;
  END LOOP;

  -- 4) Sil. CASCADE yok: listede olmayan bir tablo bunlara bağlıysa hata verir ve hiçbir şey silinmez.
  EXECUTE 'TRUNCATE ' || array_to_string(sil, ', ') || ' RESTART IDENTITY';
  FOR i IN 1 .. array_length(kismi, 1) LOOP
    EXECUTE format('DELETE FROM %s WHERE %I < %L', kismi[i][1], kismi[i][2], bu_pazartesi);
  END LOOP;

  -- 5) Yalnız 3. adımda kapatılanları eski modlarıyla geri aç
  FOR i IN 1 .. coalesce(array_length(k_tablo, 1), 0) LOOP
    EXECUTE format('ALTER TABLE %s ENABLE %s TRIGGER %I', k_tablo[i],
                   CASE k_mod[i] WHEN 'A' THEN 'ALWAYS' WHEN 'R' THEN 'REPLICA' ELSE '' END, k_ad[i]);
  END LOOP;
  kapali_sonra := ARRAY(SELECT t2.tgrelid::regclass::text || '.' || t2.tgname FROM pg_trigger t2
                        WHERE t2.tgrelid = ANY (hedef) AND NOT t2.tgisinternal AND t2.tgenabled = 'D' ORDER BY 1);
  IF kapali_once IS DISTINCT FROM kapali_sonra THEN
    RAISE EXCEPTION 'Trigger durumu değişti, geri alındı. Önce: % / Sonra: %', kapali_once, kapali_sonra;
  END IF;

  -- 6) Numara sayaçları kendi BAŞLANGIÇ değerlerine döner (CSR000001, ARU000001, sipariş 1;
  --    iş emri bilerek 201'den başlar: L-201-2026, kâğıttaki eski iş emirleriyle çakışmasın diye).
  FOREACH t IN ARRAY sayaclar LOOP
    EXECUTE format('ALTER SEQUENCE %s RESTART', t);
  END LOOP;

  RAISE NOTICE 'Temizlik tamam. Bu hafta başlangıcı: %. Geçici kapatılıp açılan trigger: %, zaten kapalı kalan: %',
    bu_pazartesi, coalesce(array_length(k_tablo, 1), 0), coalesce(array_length(kapali_once, 1), 0);
END
$temizlik$;

-- Sonuç: korunan tabloların satır sayıları + silinmesi gerekirken dolu kalan tablo olmamalı
SELECT 'CSR_DENEME_TEMIZLIK_OK' AS sonuc,
  (SELECT count(*) FROM public.bigbag_kayitlari) AS bigbag,
  (SELECT count(*) FROM public.is_emirleri) AS is_emri,
  (SELECT count(*) FROM csr_hammadde.mal_kabulleri) AS mal_kabul,
  (SELECT count(*) FROM csr_hammadde.d_girisler) AS silo_giris,
  (SELECT count(*) FROM csr_hammadde.d_qr_cuvallar) AS qr_cuval,
  (SELECT count(*) FROM csr_hammadde.bolgeler) AS bolge_korunan,
  (SELECT count(*) FROM csr_yetki.atamalar) AS kullanici_korunan,
  (SELECT count(*) FROM csr_hammadde.haftalik_vardiya_planlari) AS vardiya_plani_kalan,
  (SELECT count(*) FROM csr_hammadde.personel_vardiyalari) AS personel_vardiya_kalan,
  (SELECT count(*) FROM pg_tables WHERE schemaname = 'csr_yedek_20261217') AS yedek_tablo,
  (SELECT string_agg(sequencename || ' -> ' || start_value, ', ' ORDER BY sequencename) FROM pg_sequences
    WHERE (schemaname, sequencename) IN (('public','csr_seri_seq'), ('csr_hammadde','d_qr_cuval_no_seq'),
                                         ('csr_hammadde','is_emri_numara_seq'), ('csr_hammadde','mal_kabul_siparis_seq'))) AS siradaki_numaralar;

COMMIT;
