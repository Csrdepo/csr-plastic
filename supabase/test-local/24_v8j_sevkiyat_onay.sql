-- V8J: Sevkiyat formu Kalite onayi ile stoktan dusme. Form onaya gider, Kalite/ust yonetim onaylar veya reddeder,
-- onayda BigBag SATILDI + bagli liste Tamamlandi; eski "Sevkiyati tamamla" istemciye kapali.
\set ON_ERROR_STOP 1
RESET ROLE;
SET session_replication_role = replica;
INSERT INTO csr_hammadde.vardiya_fazla_mesai(personel_uid, baslangic, bitis, gerekce, yapan_uid)
  SELECT '46b96ea8-e258-46eb-afcf-3e9a69bf3a49', clock_timestamp() - interval '1 hour', s.bitis, 'V8J test', '46b96ea8-e258-46eb-afcf-3e9a69bf3a49'
  FROM csr_hammadde.vardiya_saatleri(clock_timestamp()) s
 WHERE NOT EXISTS (SELECT 1 FROM csr_hammadde.vardiya_fazla_mesai f WHERE f.personel_uid = '46b96ea8-e258-46eb-afcf-3e9a69bf3a49' AND f.bitis >= clock_timestamp());
INSERT INTO public.bigbag_kayitlari(seri_no, bigbag_no, uretim_tarihi, miktar, urun_kodu, kaynak, durum, bigbag_bolgesi)
VALUES ('V8J-1', 9101, current_date - 3, 1000, 'r-LDPE 3000', '1.EXTRUDER', 'DEPO SEVK', 'S-1'),
       ('V8J-2', 9102, current_date - 3, 1200, 'r-LDPE 3000', '1.EXTRUDER', 'DEPO SEVK', 'S-1'),
       ('V8J-3', 9103, current_date - 3, 900, 'r-LDPE 2000', '1.EXTRUDER', 'DEPO SEVK', 'S-2');
INSERT INTO public.sevkiyat_listeleri(baslik, musteri, seri_nolar, kalemler, toplam_kg)
VALUES ('V8J liste', NULL, '["V8J-1","V8J-2"]', '[]', 2200);
-- Ust yonetim (0014) uygulama profiline ekli olsun (canlida ust yonetim profilleri plandadir)
UPDATE csr_yetki_plan.plan_v1 SET icerik = jsonb_set(icerik, '{profiller}', (icerik->'profiller') || '[{"uid":"00000000-0000-0000-0000-000000000014"}]'::jsonb)
 WHERE surum = '20261128_v1' AND NOT (icerik->'profiller') @> '[{"uid":"00000000-0000-0000-0000-000000000014"}]'::jsonb;
-- Eski (onay oncesi) form
INSERT INTO public.sevkiyat_formlari(firma, tarih, satirlar, aciklamalar) VALUES ('ESKI FIRMA', current_date - 10, '[]', 'eski');
SET session_replication_role = origin;

CREATE TABLE IF NOT EXISTS public.t_v8j(ad text PRIMARY KEY, deger text);
GRANT ALL ON public.t_v8j TO authenticated;
INSERT INTO public.t_v8j SELECT 'liste', id::text FROM public.sevkiyat_listeleri WHERE baslik = 'V8J liste';
INSERT INTO public.t_v8j SELECT 'teslim_bekleyen', b.seri_no FROM public.bigbag_kayitlari b
  JOIN csr_hammadde.bigbag_uretim_teslimleri t ON t.bigbag_id = b.id
 WHERE t.teslim_durumu = 'TESLIM_BEKLIYOR' AND b.durum = 'DEPO SEVK' ORDER BY b.id LIMIT 1;

CREATE FUNCTION test_yardim.satir(VARIADIC s text[]) RETURNS jsonb LANGUAGE sql AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('siraNo', i, 'urun', 'r-LDPE 3000', 'miktar', '1000', 'bigBagNo', '1', 'seriNo', x) ORDER BY i), '[]'::jsonb)
  FROM unnest(s) WITH ORDINALITY u(x, i) $$;
CREATE FUNCTION test_yardim.form_gonder(p_firma text, p_satir jsonb, p_liste bigint DEFAULT NULL) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v bigint; BEGIN
  INSERT INTO public.sevkiyat_formlari(olusturan_email, dokuman_no, firma, tarih, satirlar, arac_kontrol, liste_id, onay_durumu)
  VALUES ('depo@test', 'DPL.FR.004', p_firma, current_date, p_satir, '[]', p_liste, 'ONAYLANDI') RETURNING id INTO v; RETURN v; END $$;
CREATE FUNCTION test_yardim.sevk(i text, p jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$ SELECT public.csr_sevkiyat_onay_api(i, p) $$;
CREATE FUNCTION test_yardim.v8j(ad text) RETURNS text LANGUAGE sql AS $$ SELECT deger FROM public.t_v8j WHERE t_v8j.ad = v8j.ad $$;
CREATE FUNCTION test_yardim.fd(id bigint) RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$ SELECT onay_durumu FROM public.sevkiyat_formlari WHERE sevkiyat_formlari.id = fd.id $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA test_yardim TO authenticated;

-- 1. Depo formu gonderir: onaya gider, stok degismez
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
INSERT INTO public.t_v8j VALUES ('f1', test_yardim.form_gonder('KOROZO', test_yardim.satir('v8j-1', 'V8J-2'), test_yardim.v8j('liste')::bigint)::text);
RESET ROLE;
SELECT test_yardim.bekle('V8J: form onaya gider (istemci ONAYLANDI yazsa da), seri ve toplam kg sunucuda',
  (SELECT onay_durumu = 'ONAY_BEKLIYOR' AND seri_nolar = '["V8J-1","V8J-2"]'::jsonb AND toplam_kg = 2200
      AND gonderen_isim = 'Depo Sefi' AND onaylayan_uid IS NULL AND liste_id = test_yardim.v8j('liste')::bigint
   FROM public.sevkiyat_formlari WHERE id = test_yardim.v8j('f1')::bigint));
SELECT test_yardim.bekle('V8J: onay oncesi stok degismez',
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE seri_no IN ('V8J-1','V8J-2') AND durum = 'DEPO SEVK') = 2);

SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.hata('V8J: firma zorunlu', $$SELECT test_yardim.form_gonder(' ', test_yardim.satir('V8J-3'))$$, 'Firma');
SELECT test_yardim.hata('V8J: CSR numarasiz dolu satir reddedilir',
  $$SELECT test_yardim.form_gonder('KOROZO', '[{"siraNo":1,"urun":"r-LDPE 3000","miktar":"900"}]')$$, 'CSR numarasi olmayan');
SELECT test_yardim.hata('V8J: bos form reddedilir', $$SELECT test_yardim.form_gonder('KOROZO', '[{"siraNo":1,"urun":""}]')$$, 'BigBag yok');
SELECT test_yardim.hata('V8J: ayni BigBag iki satirda', $$SELECT test_yardim.form_gonder('KOROZO', test_yardim.satir('V8J-3','v8j-3'))$$, 'birden fazla');
SELECT test_yardim.hata('V8J: baska bekleyen formdaki BigBag', $$SELECT test_yardim.form_gonder('KOROZO', test_yardim.satir('V8J-1'))$$, 'onay bekleyen');
SELECT test_yardim.hata('V8J: satilmis BigBag gonderilemez', $$SELECT test_yardim.form_gonder('KOROZO', test_yardim.satir('V8I-T2'))$$, 'Stokta');
SELECT test_yardim.hata('V8J: olmayan BigBag', $$SELECT test_yardim.form_gonder('KOROZO', test_yardim.satir('YOK-999'))$$, 'bulunamadi');
SELECT test_yardim.hata('V8J: teslim bekleyen BigBag gonderilemez',
  format($$SELECT test_yardim.form_gonder('KOROZO', test_yardim.satir(%L))$$, test_yardim.v8j('teslim_bekleyen')), 'hazir olmayan');
SELECT test_yardim.hata('V8J: onaydaki form degistirilemez',
  $$UPDATE public.sevkiyat_formlari SET firma = 'X' WHERE id = test_yardim.v8j('f1')::bigint$$, 'degistirilemez');
UPDATE public.sevkiyat_formlari SET aciklamalar = 'eski duzeltme' WHERE firma = 'ESKI FIRMA';
SELECT test_yardim.bekle('V8J: eski form (onay akisi disi) duzenlenebilir',
  (SELECT aciklamalar FROM public.sevkiyat_formlari WHERE firma = 'ESKI FIRMA') = 'eski duzeltme');
SELECT test_yardim.hata('V8J: eski formda onay alanlari yazilamaz',
  $$UPDATE public.sevkiyat_formlari SET onay_durumu = 'ONAYLANDI' WHERE firma = 'ESKI FIRMA'$$, 'dogrudan');
SELECT test_yardim.hata('V8J: depo onay veremez', $$SELECT test_yardim.sevk('yetki')$$, 'yetkiniz yok');
SELECT test_yardim.hata('V8J: eski Sevkiyati tamamla kapali',
  format($$SELECT public.csr_sevkiyat_tamamla(%s)$$, test_yardim.v8j('liste')), 'permission denied');
SELECT test_yardim.hata('V8J: istemci onay izni yazamaz',
  $$INSERT INTO csr_hammadde.v8j_onay_izni VALUES (txid_current(), auth.uid())$$, 'permission denied');

-- 2. Kalite (vardiya disinda) reddeder
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8J: kalite bekleyen sayisini gorur', (test_yardim.sevk('yetki')->>'bekleyen')::int = 1);
SELECT test_yardim.bekle('V8J: liste BigBag ayrintisi ve uygunluk',
  (SELECT jsonb_array_length(x->'bigbagler') = 2 AND x->>'uygunluk' IS NULL AND x->>'firma' = 'KOROZO'
   FROM jsonb_array_elements(test_yardim.sevk('liste')) x WHERE (x->>'id')::bigint = test_yardim.v8j('f1')::bigint));
SELECT test_yardim.hata('V8J: red gerekcesiz olmaz',
  format($$SELECT test_yardim.sevk('reddet', '{"form_id":%s}')$$, test_yardim.v8j('f1')), 'gerekcesi zorunlu');
SELECT test_yardim.bekle('V8J: kalite reddeder',
  test_yardim.sevk('reddet', jsonb_build_object('form_id', test_yardim.v8j('f1'), 'gerekce', 'Plaka eksik'))->>'onay_durumu' = 'REDDEDILDI');
RESET ROLE;
SELECT test_yardim.bekle('V8J: redde stok ve liste degismez',
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE seri_no IN ('V8J-1','V8J-2') AND durum = 'DEPO SEVK') = 2
  AND (SELECT sevkiyat_durumu FROM public.sevkiyat_listeleri WHERE id = test_yardim.v8j('liste')::bigint) = 'Hazırlanıyor'
  AND (SELECT red_gerekcesi = 'Plaka eksik' AND onaylayan_isim = 'Kalite Y' FROM public.sevkiyat_formlari WHERE id = test_yardim.v8j('f1')::bigint));

-- 3. Depo duzeltip yeniden gonderir; ust yonetim onaylar
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
INSERT INTO public.t_v8j VALUES ('f2', test_yardim.form_gonder('KOROZO', test_yardim.satir('V8J-1', 'V8J-2'), test_yardim.v8j('liste')::bigint)::text);
INSERT INTO public.t_v8j VALUES ('f3', test_yardim.form_gonder('SİSAN', test_yardim.satir('V8J-3'))::text);
SELECT test_yardim.kimu('14');
SELECT test_yardim.bekle('V8J: ust yonetim onaylar',
  (test_yardim.sevk('onayla', jsonb_build_object('form_id', test_yardim.v8j('f2')))->>'bigbag_adedi')::int = 2);
SELECT test_yardim.hata('V8J: onaylanan form tekrar onaylanmaz',
  format($$SELECT test_yardim.sevk('onayla', '{"form_id":%s}')$$, test_yardim.v8j('f2')), 'onay beklemiyor');
RESET ROLE;
SELECT test_yardim.bekle('V8J: onayda BigBag SATILDI (musteri, satis tarihi, gecmis), liste Tamamlandi',
  (SELECT count(*) FROM public.bigbag_kayitlari WHERE seri_no IN ('V8J-1','V8J-2') AND durum = 'SATILDI' AND musteri = 'KOROZO'
     AND satis_tarihi = (now() AT TIME ZONE 'Europe/Istanbul')::date AND islem_gecmisi->0->>'ozet' LIKE 'Sevkiyat Kalite onayi%') = 2
  AND (SELECT sevkiyat_durumu = 'Tamamlandı' AND tamamlayan_personel = 'Ust Izleme' FROM public.sevkiyat_listeleri WHERE id = test_yardim.v8j('liste')::bigint)
  AND test_yardim.fd(test_yardim.v8j('f2')::bigint) = 'ONAYLANDI');
SELECT test_yardim.bekle('V8J: izin tablosu bos', NOT EXISTS (SELECT 1 FROM csr_hammadde.v8j_onay_izni));

-- 4. Onay beklerken BigBag baska yoldan cikarsa onay durur
SET session_replication_role = replica;
UPDATE public.bigbag_kayitlari SET durum = 'AGROMELDEN BESLEME' WHERE seri_no = 'V8J-3';
SET session_replication_role = origin;
SELECT test_yardim.kimu('17');
SELECT test_yardim.bekle('V8J: listede uygunluk uyarisi',
  (SELECT x->>'uygunluk' LIKE 'Stokta%V8J-3%' FROM jsonb_array_elements(test_yardim.sevk('liste')) x WHERE (x->>'id')::bigint = test_yardim.v8j('f3')::bigint));
SELECT test_yardim.hata('V8J: stokta olmayan BigBag ile onay olmaz',
  format($$SELECT test_yardim.sevk('onayla', '{"form_id":%s}')$$, test_yardim.v8j('f3')), 'Onaylanamaz');
SELECT test_yardim.bekle('V8J: onay olmayinca form hala bekliyor', test_yardim.fd(test_yardim.v8j('f3')::bigint) = 'ONAY_BEKLIYOR');

-- 5. Onaylanan formu silme ve iade baglantisi
SELECT test_yardim.kim('genel');
SELECT test_yardim.hata('V8J: onaylanmis form silinemez',
  format($$DELETE FROM public.sevkiyat_formlari WHERE id = %s$$, test_yardim.v8j('f2')), 'silinemez');
SELECT test_yardim.kimx('46b96ea8-e258-46eb-afcf-3e9a69bf3a49');
SELECT test_yardim.bekle('V8J: onayla satilan BigBag iade alinabilir',
  (test_yardim.iade('aday', '{"seri_no":"V8J-1"}')->>'iade_edilebilir')::boolean);
RESET ROLE;
SELECT test_yardim.bekle('V8J: anon onay API cagiramaz',
  NOT has_function_privilege('anon','public.csr_sevkiyat_onay_api(text,jsonb)','EXECUTE'));
SELECT ' SENARYO V8J BITTI';
