-- V8F1: Forklift vardiya başı kontrol formu (ÜRT.FR.006) devreye alınır.
-- Yalnız EKLEME yapar:
--  * forklift_form_kayitlari'na atasman / notlar / sonuc / ariza_id sütunları (boş kalabilir)
--  * yeni RPC csr_15_forklift_kontrol_kaydet: soruları araca göre süzer (enerji + kafa),
--    "uygun değil" çıkarsa bakım arıza kaydı açar
--  * csr_15_forklift_sablonlari_oku authenticated'a açılır (fonksiyon kendi rol kontrolünü yapar)
--  * VARDIYA_KONTROL şablonu (aynısı zaten aktifse dokunmaz)
-- Eski csr_15_forklift_form_kaydet / duzelt / iptal DEĞİŞMEZ ve kapalı kalır.
-- Tekrar çalıştırmak güvenlidir.
BEGIN;

ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS atasman text;
ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS notlar text;
ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS sonuc text;
ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD COLUMN IF NOT EXISTS ariza_id bigint;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='forklift_form_kayitlari_v8f1_check') THEN
  ALTER TABLE csr_hammadde.forklift_form_kayitlari ADD CONSTRAINT forklift_form_kayitlari_v8f1_check CHECK (
   (atasman IS NULL OR atasman IN ('BIÇAKLI','ATAŞMANLI'))
   AND (notlar IS NULL OR length(notlar)<=2000)
   AND (sonuc IS NULL OR sonuc IN ('UYGUN','UYGUN_DEGIL')));
 END IF;
END$$;

CREATE OR REPLACE FUNCTION public.csr_15_forklift_kontrol_kaydet(p_istek_id uuid, p_forklift_id bigint, p_atasman text, p_cevaplar jsonb, p_saat_sayaci numeric, p_notlar text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
/*V8F1*/
DECLARE s record; f csr_hammadde.forkliftler%ROWTYPE; t csr_hammadde.forklift_form_sablonlari%ROWTYPE; h csr_hammadde.forklift_form_kayitlari%ROWTYPE;
 v_at text; v_madde jsonb; v_son numeric; v_not text:=nullif(btrim(coalesce(p_notlar,'')),''); v_hatali text; v_sonuc text; v_id bigint; v_ariza bigint;
 v_email text; v_isim text;
BEGIN
 IF NOT coalesce(public.csr_operasyon_erisebilir(),false) OR NOT EXISTS(SELECT 1 FROM csr_yetki.atamalar WHERE kullanici_uid=auth.uid() AND rol='forklift_operatoru') THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM csr_hammadde.aktif_vardiya();
 IF NOT FOUND THEN RAISE EXCEPTION 'Aktif vardiya seçilmelidir' USING ERRCODE='42501'; END IF;
 IF p_istek_id IS NULL OR jsonb_typeof(p_cevaplar) IS DISTINCT FROM 'object' OR length(p_cevaplar::text)>20000 THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
 IF v_not IS NOT NULL AND length(v_not)>2000 THEN RAISE EXCEPTION 'Not en fazla 2000 karakter olabilir'; END IF;
 SELECT * INTO f FROM csr_hammadde.forkliftler WHERE id=p_forklift_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Forklift bulunamadı'; END IF;
 -- Aynı istek tekrar gelirse (internet koptu vb.) ilk sonucu döndür.
 SELECT * INTO h FROM csr_hammadde.forklift_form_kayitlari WHERE istek_id=p_istek_id;
 IF FOUND THEN
  IF h.iptal_zamani IS NULL AND h.yapan_uid=auth.uid() AND h.forklift_id=p_forklift_id AND h.cevaplar=p_cevaplar AND h.saat_sayaci IS NOT DISTINCT FROM p_saat_sayaci AND h.uretim_gunu=s.uretim_gunu AND h.vardiya=s.vardiya AND h.sonuc IS NOT NULL THEN
   RETURN jsonb_build_object('id',h.id,'sonuc',h.sonuc,'ariza_id',h.ariza_id);
  END IF;
  RAISE EXCEPTION 'İşlem kimliği daha önce kullanılmış';
 END IF;
 -- Kafa: değişebilir araçta operatör seçer, diğerlerinde aracın sabit kafası.
 v_at := CASE WHEN f.degisebilir_atasman THEN p_atasman ELSE coalesce(f.mevcut_atasman,p_atasman) END;
 IF v_at IS NULL OR v_at NOT IN ('BIÇAKLI','ATAŞMANLI') THEN RAISE EXCEPTION 'Takılı kafa seçilmelidir (bıçaklı / ataşmanlı)'; END IF;
 IF NOT f.degisebilir_atasman AND p_atasman IS NOT NULL AND p_atasman IS DISTINCT FROM v_at THEN RAISE EXCEPTION 'Bu aracın kafası değiştirilemez'; END IF;
 SELECT * INTO t FROM csr_hammadde.forklift_form_sablonlari WHERE tur='VARDIYA_KONTROL' AND aktif ORDER BY surum DESC LIMIT 1 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Aktif kontrol formu bulunamadı'; END IF;
 SELECT coalesce(jsonb_agg(m),'[]'::jsonb) INTO v_madde FROM jsonb_array_elements(t.maddeler) m
  WHERE (m->>'enerji' IS NULL OR m->>'enerji'=f.enerji_turu) AND (m->>'atasman' IS NULL OR m->>'atasman'=v_at);
 IF jsonb_array_length(v_madde)=0 THEN RAISE EXCEPTION 'Bu araç için kontrol maddesi yok'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(v_madde) m WHERE jsonb_typeof(p_cevaplar->(m->>'kod')) IS DISTINCT FROM 'boolean')
  OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_cevaplar) k(kod) WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_madde) m WHERE m->>'kod'=k.kod))
 THEN RAISE EXCEPTION 'Tüm sorular Evet / Hayır olarak cevaplanmalıdır'; END IF;
 IF p_saat_sayaci IS NULL OR p_saat_sayaci::text IN ('NaN','Infinity','-Infinity') OR p_saat_sayaci<0 OR p_saat_sayaci>9999999999.99 OR p_saat_sayaci<>round(p_saat_sayaci,2) THEN RAISE EXCEPTION 'Geçersiz saat sayacı'; END IF;
 SELECT max(x.saat) INTO v_son FROM (SELECT (detay->'girdi'->>'saat')::numeric AS saat FROM csr_hammadde.forklift_olaylari WHERE forklift_id=p_forklift_id AND iptal_zamani IS NULL AND tur IN ('MAZOT','SAAT_SAYACI') UNION ALL SELECT saat_sayaci FROM csr_hammadde.forklift_form_kayitlari WHERE forklift_id=p_forklift_id AND iptal_zamani IS NULL) x;
 IF v_son IS NOT NULL AND p_saat_sayaci<v_son THEN RAISE EXCEPTION 'Saat sayacı önceki ölçümden (%) düşük olamaz', v_son; END IF;
 IF EXISTS(SELECT 1 FROM csr_hammadde.forklift_form_kayitlari k JOIN csr_hammadde.forklift_form_sablonlari x ON x.id=k.sablon_id WHERE k.forklift_id=p_forklift_id AND k.iptal_zamani IS NULL AND x.tur='VARDIYA_KONTROL' AND k.uretim_gunu=s.uretim_gunu AND k.vardiya=s.vardiya) THEN
  RAISE EXCEPTION 'Bu araç için bu vardiyanın kontrol formu zaten doldurulmuş';
 END IF;
 -- Beklenen cevaptan farklı olan maddeler sorundur.
 SELECT string_agg('• '||(m->>'etiket')||' → '||CASE WHEN (p_cevaplar->>(m->>'kod'))::boolean THEN 'EVET' ELSE 'HAYIR' END, E'\n' ORDER BY ord) INTO v_hatali
  FROM jsonb_array_elements(v_madde) WITH ORDINALITY e(m,ord) WHERE (p_cevaplar->>(m->>'kod'))::boolean IS DISTINCT FROM coalesce((m->>'dogru')::boolean,true);
 v_sonuc := CASE WHEN v_hatali IS NULL THEN 'UYGUN' ELSE 'UYGUN_DEGIL' END;
 -- Değişebilir kafada operatör farklı kafa seçtiyse araç kaydı da güncellenir (izlenebilir olay ile).
 IF f.degisebilir_atasman AND f.mevcut_atasman IS DISTINCT FROM v_at THEN
  INSERT INTO csr_hammadde.forklift_olaylari(istek_id,forklift_id,tur,detay,yapan_uid)
  VALUES(gen_random_uuid(),f.id,'ATASMAN',jsonb_build_object('girdi',jsonb_build_object('atasman',v_at,'gerekce','Vardiya kontrol formunda operatör seçti'),'onceki_atasman',f.mevcut_atasman),auth.uid());
  UPDATE csr_hammadde.forkliftler SET mevcut_atasman=v_at WHERE id=f.id;
 END IF;
 IF v_sonuc='UYGUN_DEGIL' THEN
  SELECT u.email, a.gorunen_isim INTO v_email, v_isim FROM auth.users u LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid=u.id WHERE u.id=auth.uid();
  INSERT INTO public.bakim_ariza_kayitlari(ekipman,konum,aciklama,oncelik,bildiren_email,bildiren,durum)
  VALUES(f.arac_adi,'Forklift',
   'Vardiya kontrol formu UYGUN DEĞİL ('||to_char(s.uretim_gunu,'DD.MM.YYYY')||' '||s.vardiya||'. vardiya, saat sayacı '||p_saat_sayaci||', '||v_at||')'||E'\n'||v_hatali||coalesce(E'\nNot: '||v_not,''),
   'Yüksek',lower(coalesce(v_email,'')),v_isim,'Açık') RETURNING id INTO v_ariza;
 END IF;
 INSERT INTO csr_hammadde.forklift_form_kayitlari(istek_id,forklift_id,sablon_id,uretim_gunu,vardiya,cevaplar,saat_sayaci,yapan_uid,atasman,notlar,sonuc,ariza_id)
 VALUES(p_istek_id,f.id,t.id,s.uretim_gunu,s.vardiya,p_cevaplar,p_saat_sayaci,auth.uid(),v_at,v_not,v_sonuc,v_ariza) RETURNING id INTO v_id;
 RETURN jsonb_build_object('id',v_id,'sonuc',v_sonuc,'ariza_id',v_ariza);
END $$;
ALTER FUNCTION public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_15_forklift_kontrol_kaydet(uuid,bigint,text,jsonb,numeric,text) TO authenticated, service_role;

-- Şablonu okuma: fonksiyon zaten rol + aktif vardiya kontrolü yapıyor.
REVOKE ALL ON FUNCTION public.csr_15_forklift_sablonlari_oku() FROM anon;
GRANT EXECUTE ON FUNCTION public.csr_15_forklift_sablonlari_oku() TO authenticated;

-- ÜRT.FR.006 maddeleri. enerji / atasman boşsa her araçta sorulur. dogru = sorunsuz cevap.
DO $$
DECLARE m jsonb := $j$[
 {"no":1,"kod":"gozle_kontrol","etiket":"Forklift göz ile kontrol edildi mi? (Vuruk-Ezik-Yağ Kaçağı)","dogru":true},
 {"no":2,"kod":"gunluk_temizlik","etiket":"Günlük temizlik yapıldı mı?","dogru":true},
 {"no":3,"kod":"motor_ic_temizlik","etiket":"Motor iç kısmı temizliği yapıldı mı?","dogru":true,"enerji":"MAZOT"},
 {"no":4,"kod":"kacak_mazot","etiket":"Yakıt, hidrolik, motor yağı, radyatör suyu vb. kaçak var mı?","dogru":false,"enerji":"MAZOT"},
 {"no":4,"kod":"kacak_elektrik","etiket":"Hidrolik yağ kaçağı var mı?","dogru":false,"enerji":"ELEKTRİK"},
 {"no":5,"kod":"lastik_deformasyon","etiket":"Lastiklerde deformasyon var mı?","dogru":false},
 {"no":6,"kod":"gostergeler","etiket":"Göstergeler (yağ basıncı, çalışma saati, yakıt vb.) çalışıyor mu?","dogru":true},
 {"no":7,"kod":"catal_durumu","etiket":"Çatalların durumu kontrol edildi mi?","dogru":true,"atasman":"BIÇAKLI"},
 {"no":8,"kod":"atasman_sorun","etiket":"Ataşman'da sorun var mı?","dogru":false,"atasman":"ATAŞMANLI"},
 {"no":9,"kod":"korkuluk","etiket":"Operatör korkuluğu takılı mı?","dogru":true},
 {"no":10,"kod":"motor_kayis","etiket":"Motor kayışları gözle muayene edildi mi?","dogru":true,"enerji":"MAZOT"},
 {"no":11,"kod":"hidrolik_seviye","etiket":"Hidrolik yağ seviyesi kontrol edildi mi?","dogru":true},
 {"no":12,"kod":"motor_yag_seviye","etiket":"Motor yağ seviyesi kontrol edildi mi?","dogru":true,"enerji":"MAZOT"},
 {"no":13,"kod":"tanitim_etiketi","etiket":"Forklift tanıtım etiketi mevcut mu?","dogru":true},
 {"no":14,"kod":"gaz_yon_pedal","etiket":"Gaz veya yön kontrol pedalı çalışıyor mu?","dogru":true},
 {"no":15,"kod":"ayak_freni","etiket":"Ayak freni düzgün çalışıyor mu?","dogru":true},
 {"no":16,"kod":"park_freni","etiket":"Park freni düzgün çalışıyor mu?","dogru":true},
 {"no":17,"kod":"direksiyon","etiket":"Direksiyon ve/veya sürüş kumandası düzgün çalışıyor mu?","dogru":true},
 {"no":18,"kod":"asansor_egim","etiket":"Asansör eğim kumandası çalışıyor mu? (Öne/Arkaya)","dogru":true},
 {"no":19,"kod":"yuk_kaldirma","etiket":"Yük kaldırma ve indirme düzgün çalışıyor mu?","dogru":true},
 {"no":20,"kod":"korna_isik","etiket":"Korna ve ışıklar düzgün çalışıyor mu?","dogru":true},
 {"no":21,"kod":"aku_sarj","etiket":"Akü şarjı yeterli mi? (Değilse yedek akü takıldı mı?)","dogru":true,"enerji":"ELEKTRİK"},
 {"no":22,"kod":"aku_kablo","etiket":"Akü kabloları ve soketi sağlam mı?","dogru":true,"enerji":"ELEKTRİK"}
]$j$::jsonb; v_surum int;
BEGIN
 IF EXISTS(SELECT 1 FROM csr_hammadde.forklift_form_sablonlari WHERE tur='VARDIYA_KONTROL' AND aktif AND maddeler=m) THEN RETURN; END IF;
 LOCK TABLE csr_hammadde.forklift_form_sablonlari IN SHARE ROW EXCLUSIVE MODE;
 SELECT coalesce(max(surum),0)+1 INTO v_surum FROM csr_hammadde.forklift_form_sablonlari WHERE tur='VARDIYA_KONTROL';
 UPDATE csr_hammadde.forklift_form_sablonlari SET aktif=false WHERE tur='VARDIYA_KONTROL' AND aktif;
 INSERT INTO csr_hammadde.forklift_form_sablonlari(tur,surum,maddeler,aktif,olusturan_uid)
 VALUES('VARDIYA_KONTROL',v_surum,m,true,'f64098e8-ab1a-4500-9b50-e867b80567ea'::uuid);
END$$;

SELECT 'CSR_V8F1_FORKLIFT_KONTROL_OK' AS sonuc;
COMMIT;
