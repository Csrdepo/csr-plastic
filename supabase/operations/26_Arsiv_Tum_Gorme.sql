-- 26_Arsiv_Tum_Gorme.sql
-- Amaç: Dijital Arşiv'deki HER klasörü şu kişiler görebilsin (salt okuma):
--   vardiya amirleri, Yıldız (kalite), Seçil (vardiya_izleme), Ulaş (vardiya_sevkiyat),
--   Furkan (bakim_sefi), Kubilay (aritma_sefi), Cem (depo_lojistik), sistem sahibi.
-- Yazma/onay yetkileri DEĞİŞMEZ; yalnız okuma/listeleme kapıları genişler.
-- Yöntem: tek yardımcı public.csr_arsiv_tumu(); canlı fonksiyon metinleri yerinde yamalanır
-- (her yama tam 1 eşleşme bekler, yoksa tüm işlem geri alınır). Tekrar çalıştırılabilir.
BEGIN;

CREATE OR REPLACE FUNCTION public.csr_arsiv_tumu()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT auth.uid() IS NOT NULL
     AND coalesce(public.csr_operasyon_erisebilir(), false)
     AND EXISTS (SELECT 1 FROM csr_yetki.atamalar a
                  WHERE a.kullanici_uid = auth.uid()
                    AND a.rol IN ('vardiya_amiri','kalite','vardiya_izleme','vardiya_sevkiyat',
                                  'bakim_sefi','aritma_sefi','depo_lojistik','sistem_sahibi'))
$$;
REVOKE ALL ON FUNCTION public.csr_arsiv_tumu() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_arsiv_tumu() TO authenticated;

-- Yama yardımcısı: fonksiyon metninde p_eski -> p_yeni (tam 1 eşleşme şart).
CREATE FUNCTION pg_temp.yama(p_sema text, p_ad text, p_eski text, p_yeni text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE o oid; d text; n int;
BEGIN
  SELECT p.oid INTO STRICT o FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
   WHERE s.nspname = p_sema AND p.proname = p_ad;
  d := pg_get_functiondef(o);
  IF strpos(d, p_yeni) > 0 THEN RETURN; END IF;            -- zaten yamalı
  n := (length(d) - length(replace(d, p_eski, ''))) / length(p_eski);
  IF n <> 1 THEN RAISE EXCEPTION 'YAMA %.%: % eşleşme (1 bekleniyordu)', p_sema, p_ad, n; END IF;
  EXECUTE replace(d, p_eski, p_yeni);
END $$;

-- Forklift kontrol formları (ARSIV modu)
SELECT pg_temp.yama('public','csr_15_forklift_kontrol_listesi',
 $x$IF r IS NULL OR r NOT IN ('vardiya_amiri','bakim_sefi','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi') THEN$x$,
 $x$IF (r IS NULL OR r NOT IN ('vardiya_amiri','bakim_sefi','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi')) AND NOT public.csr_arsiv_tumu() THEN$x$);
-- Forklift taşıma hareketleri (presten taşıma, hammadde çekimi ...)
SELECT pg_temp.yama('public','csr_15_hareket_arsivi',
 $x$IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT EXISTS ($x$,
 $x$IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT public.csr_arsiv_tumu() AND NOT EXISTS ($x$);
-- BigBag dolum formları (liste + detay; onay fonksiyonu değişmez)
SELECT pg_temp.yama('public','csr_bbf_liste',
 $x$IF NOT csr_hammadde.d_bbf_onayci() THEN$x$, $x$IF NOT (csr_hammadde.d_bbf_onayci() OR public.csr_arsiv_tumu()) THEN$x$);
SELECT pg_temp.yama('public','csr_bbf_detay',
 $x$IF NOT csr_hammadde.d_bbf_onayci() THEN$x$, $x$IF NOT (csr_hammadde.d_bbf_onayci() OR public.csr_arsiv_tumu()) THEN$x$);
-- Arıtma kayıtları (şef olmayan yalnız ONAYLANDI kayıtları görür; mevcut satır filtresi)
SELECT pg_temp.yama('public','csr_aritma_liste',
 $x$IF coalesce(csr_aritma.rol(),'') NOT IN ('sef','yonetici') OR NOT EXISTS$x$,
 $x$IF (coalesce(csr_aritma.rol(),'') NOT IN ('sef','yonetici') AND NOT public.csr_arsiv_tumu()) OR NOT EXISTS$x$);
-- Sonuçlanan başvurular (istek): tüm başvurular
SELECT pg_temp.yama('public','csr_istek_listele',
 $x$where b.user_id=u or u in ($x$, $x$where b.user_id=u or public.csr_arsiv_tumu() or u in ($x$);
-- Mal kabul kayıtları
SELECT pg_temp.yama('public','csr_15_mal_kabulleri_oku',
 $x$IF NOT (coalesce(csr_hammadde.yetki('tedarikci'),false) OR coalesce(csr_hammadde.yetki('menu_saha'),false)) THEN$x$,
 $x$IF NOT (coalesce(csr_hammadde.yetki('tedarikci'),false) OR coalesce(csr_hammadde.yetki('menu_saha'),false) OR public.csr_arsiv_tumu()) THEN$x$);
SELECT pg_temp.yama('public','csr_mkk_liste',
 $x$IF v_rol<>'kalite' AND NOT coalesce(csr_hammadde.yetki('menu_onay'),false) THEN$x$,
 $x$IF v_rol<>'kalite' AND NOT coalesce(csr_hammadde.yetki('menu_onay'),false) AND NOT public.csr_arsiv_tumu() THEN$x$);
-- KYS / İK / İSG form arşivleri
SELECT pg_temp.yama('public','csr_kys_form_arsiv',
 $x$tumu := CASE p_form$x$, $x$tumu := public.csr_arsiv_tumu() OR CASE p_form$x$);
SELECT pg_temp.yama('public','csr_kys_form_getir',
 $x$IF NOT (f.olusturan_uid=b.uid OR (y->>'sk_tumu')::boolean) THEN$x$,
 $x$IF NOT (f.olusturan_uid=b.uid OR (y->>'sk_tumu')::boolean OR public.csr_arsiv_tumu()) THEN$x$);
SELECT pg_temp.yama('public','csr_kys_form_getir',
 $x$IF NOT (f.olusturan_uid=b.uid OR (y->>'tumu')::boolean$x$,
 $x$IF NOT (f.olusturan_uid=b.uid OR public.csr_arsiv_tumu() OR (y->>'tumu')::boolean$x$);
SELECT pg_temp.yama('public','csr_kys_form_listesi',
 $x$IF p_mod='TUMU' AND NOT (karar OR (y->>'tumu')::boolean$x$,
 $x$IF p_mod='TUMU' AND NOT (public.csr_arsiv_tumu() OR karar OR (y->>'tumu')::boolean$x$);
-- Uygunsuzluk (KYS.FR.010)
SELECT pg_temp.yama('public','csr_uyg_listesi',
 $x$IF NOT csr_kys.d_tumunu_gorur(b.rol) THEN$x$, $x$IF NOT (csr_kys.d_tumunu_gorur(b.rol) OR public.csr_arsiv_tumu()) THEN$x$);
SELECT pg_temp.yama('public','csr_uyg_profilim',
 $x$'tumu',csr_kys.d_tumunu_gorur(b.rol),$x$, $x$'tumu',(csr_kys.d_tumunu_gorur(b.rol) OR public.csr_arsiv_tumu()),$x$);
-- İzin talepleri (İK.FR.004)
SELECT pg_temp.yama('public','csr_izin_listesi',
 $x$IF NOT csr_ik.d_arsiv_rolu(b.rol) THEN$x$, $x$IF NOT (csr_ik.d_arsiv_rolu(b.rol) OR public.csr_arsiv_tumu()) THEN$x$);
SELECT pg_temp.yama('public','csr_izin_profilim',
 $x$'arsiv', csr_ik.d_arsiv_rolu(b.rol));$x$, $x$'arsiv', (csr_ik.d_arsiv_rolu(b.rol) OR public.csr_arsiv_tumu()));$x$);
-- BigBag iadeleri (yalnız yetki + liste okuma)
SELECT pg_temp.yama('public','csr_iade_api',
 $x$IF NOT coalesce(v_kabul OR v_karar, false) THEN$x$,
 $x$IF NOT coalesce(v_kabul OR v_karar OR (p_islem IN ('yetki','liste') AND public.csr_arsiv_tumu()), false) THEN$x$);
-- Vardiya belgeleri (okuma; onay kuralları v_amir/v_sef ile aynı kalır)
SELECT pg_temp.yama('public','csr_vardiya_belge_api',
 $x$v_okur := coalesce(v_rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'), false);$x$,
 $x$v_okur := coalesce(v_rol IN ('vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'), false) OR public.csr_arsiv_tumu();$x$);
-- Ayrıştırma makina kullanım arşivi bayrağı
SELECT pg_temp.yama('public','csr_ayr_pilot_durum',
 $x$'makina_arsiv', r NOT IN ($x$, $x$'makina_arsiv', public.csr_arsiv_tumu() OR r NOT IN ($x$);

-- Tablo okuma (RLS): kısıtlayıcı kişi listesi politikalarına "OR csr_arsiv_tumu()" eklenir.
DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN SELECT * FROM pg_policies WHERE schemaname = 'public' AND (tablename, policyname) IN (
      ('uretim_kayit_formlari','csr_02b_select'), ('makina_kullanim_formlari','csr_02b_select'),
      ('uretim_hatti_kontrol_formlari','csr_02b_select'), ('ayristirma_cizelgeleri','csr_02b_select'),
      ('ayristirma_cizelgeleri','csr_02a_select'), ('bakim_gunluk_isler','csr_05b_gunluk_select'),
      ('sevkiyat_formlari','csr_04a_form_select'), ('sevkiyat_listeleri','csr_04a_liste_select'))
  LOOP
    n := n + 1;
    IF strpos(r.qual, 'csr_arsiv_tumu') = 0 THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I USING ((%s) OR public.csr_arsiv_tumu())',
                     r.policyname, r.schemaname, r.tablename, r.qual);
    END IF;
  END LOOP;
  IF n <> 8 THEN RAISE EXCEPTION 'Politika sayısı % (8 bekleniyordu)', n; END IF;
END $$;

-- İzin veren okuma politikaları (kişi listesi olan tablolara)
DROP POLICY IF EXISTS csr_26_arsiv_oku ON public.ayristirma_makina_kullanim;
CREATE POLICY csr_26_arsiv_oku ON public.ayristirma_makina_kullanim FOR SELECT TO authenticated USING (public.csr_arsiv_tumu());
DROP POLICY IF EXISTS csr_26_arsiv_oku ON public.bakim_ariza_kayitlari;
CREATE POLICY csr_26_arsiv_oku ON public.bakim_ariza_kayitlari FOR SELECT TO authenticated USING (public.csr_arsiv_tumu());
DROP POLICY IF EXISTS csr_26_arsiv_oku ON public.bakim_gunluk_isler;
CREATE POLICY csr_26_arsiv_oku ON public.bakim_gunluk_isler FOR SELECT TO authenticated USING (public.csr_arsiv_tumu());
DROP POLICY IF EXISTS csr_26_arsiv_bakim_gorsel ON storage.objects;
CREATE POLICY csr_26_arsiv_bakim_gorsel ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'bakim-ariza-gorselleri' AND public.csr_arsiv_tumu());

-- Doğrulama
SELECT 'CSR_26_OK' AS sonuc,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
    WHERE s.nspname = 'public' AND p.proname <> 'csr_arsiv_tumu'
      AND pg_get_functiondef(p.oid) LIKE '%csr_arsiv_tumu%') AS yamali_fonksiyon,
  (SELECT count(*) FROM pg_policies WHERE coalesce(qual,'') LIKE '%csr_arsiv_tumu%') AS politika,
  (SELECT count(*) FROM csr_yetki.atamalar WHERE rol IN ('vardiya_amiri','kalite','vardiya_izleme',
     'vardiya_sevkiyat','bakim_sefi','aritma_sefi','depo_lojistik','sistem_sahibi')) AS arsiv_gorecek_kisi;

COMMIT;
