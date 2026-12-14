-- V8G1 senaryosu: ara şeffaf alanı, eski taslak uyumu, toplam kontrolü
\set ON_ERROR_STOP 1
DO $$
DECLARE eski jsonb:='{"bal_kopugu_kg":1,"renkli_kg":0,"jelatin_kg":0,"pp_pet_serit_kg":0,"hammadde_torbasi_kg":0,"demir_kg":0,"kasa_kg":0,"cop_kg":0,"pres_ara_seffaf_kg":0,"pres_renkli_kg":0,"pres_bal_kopugu_kg":0,"pres_hammadde_torbasi_kg":0,"toplam_kg":1}';
 yeni jsonb; hata boolean; t timestamptz:=now()-interval '1 hour';
BEGIN
 -- 1) FM V7 doğrulayıcı: eski taslak (ara şeffaf yok) kabul
 PERFORM csr_hammadde.ayristirma_fm_onay_veri_v7('ayristirma_cizelge',eski,10,1,t,now());
 -- 2) ara şeffaf var ve toplama dahil: kabul
 yeni:=eski||'{"ara_seffaf_kg":9000,"toplam_kg":9001}';
 PERFORM csr_hammadde.ayristirma_fm_onay_veri_v7('ayristirma_cizelge',yeni,10,1,t,now());
 -- 3) ara şeffaf var ama toplama dahil değil: ret
 hata:=false; BEGIN PERFORM csr_hammadde.ayristirma_fm_onay_veri_v7('ayristirma_cizelge',eski||'{"ara_seffaf_kg":5}',10,1,t,now()); EXCEPTION WHEN others THEN hata:=true; END;
 IF NOT hata THEN RAISE EXCEPTION 'BASARISIZ: toplam disi ara seffaf kabul edildi'; END IF;
 -- 4) negatif: ret
 hata:=false; BEGIN PERFORM csr_hammadde.ayristirma_fm_onay_veri_v7('ayristirma_cizelge',eski||'{"ara_seffaf_kg":-1,"toplam_kg":0}',10,1,t,now()); EXCEPTION WHEN others THEN hata:=true; END;
 IF NOT hata THEN RAISE EXCEPTION 'BASARISIZ: negatif ara seffaf kabul edildi'; END IF;
 -- 5) kolon ve populate
 IF (jsonb_populate_record(NULL::public.ayristirma_cizelgeleri,yeni)).ara_seffaf_kg<>9000 THEN RAISE EXCEPTION 'BASARISIZ: populate'; END IF;
 RAISE NOTICE 'V8G1 dogrulayici tamam';
END $$;

-- Pilot tetikleyici: aynı kuralı taslak tablosunun bir kopyasında dene
CREATE TEMP TABLE tt (LIKE csr_hammadde.ayristirma_form_taslaklari INCLUDING DEFAULTS);
CREATE TRIGGER tt_k BEFORE UPDATE ON tt FOR EACH ROW EXECUTE FUNCTION csr_hammadde.ayristirma_pilot_hesap_kontrol();
INSERT INTO tt(is_emri_id,uretim_gunu,vardiya,form_kodu,veri,olusturan_uid,guncelleyen_uid) VALUES
 (1,current_date,1,'ayristirma_cizelge','{"f":{"bal_kopugu_kg":1,"renkli_kg":0,"jelatin_kg":0,"pp_pet_serit_kg":0,"hammadde_torbasi_kg":0,"demir_kg":0,"kasa_kg":0,"cop_kg":0,"pres_ara_seffaf_kg":0,"pres_renkli_kg":0,"pres_bal_kopugu_kg":0,"pres_hammadde_torbasi_kg":0,"toplam_kg":1}}',gen_random_uuid(),gen_random_uuid()),
 (2,current_date,1,'ayristirma_cizelge','{"f":{"ara_seffaf_kg":100,"bal_kopugu_kg":1,"renkli_kg":0,"jelatin_kg":0,"pp_pet_serit_kg":0,"hammadde_torbasi_kg":0,"demir_kg":0,"kasa_kg":0,"cop_kg":0,"pres_ara_seffaf_kg":0,"pres_renkli_kg":0,"pres_bal_kopugu_kg":0,"pres_hammadde_torbasi_kg":0,"toplam_kg":101}}',gen_random_uuid(),gen_random_uuid()),
 (3,current_date,1,'ayristirma_cizelge','{"f":{"ara_seffaf_kg":100,"bal_kopugu_kg":1,"renkli_kg":0,"jelatin_kg":0,"pp_pet_serit_kg":0,"hammadde_torbasi_kg":0,"demir_kg":0,"kasa_kg":0,"cop_kg":0,"pres_ara_seffaf_kg":0,"pres_renkli_kg":0,"pres_bal_kopugu_kg":0,"pres_hammadde_torbasi_kg":0,"toplam_kg":1}}',gen_random_uuid(),gen_random_uuid());
ALTER TABLE tt DROP CONSTRAINT IF EXISTS ayristirma_form_taslaklari_check;
DO $$
DECLARE hata boolean:=false;
BEGIN
 UPDATE tt SET durum='ONAYLANDI' WHERE is_emri_id IN (1,2);
 BEGIN UPDATE tt SET durum='ONAYLANDI' WHERE is_emri_id=3; EXCEPTION WHEN others THEN hata:=true; END;
 IF NOT hata THEN RAISE EXCEPTION 'BASARISIZ: tetikleyici toplam disi ara seffafi kabul etti'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE proname='csr_ayr_form_ilk_onay' AND pg_get_functiondef(oid) LIKE '%COALESCE(c.ara_seffaf_kg,0)%') OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE proname='csr_ayr_form_onayla' AND pg_get_functiondef(oid) LIKE '%ara_seffaf_kg=COALESCE(c.ara_seffaf_kg,0)%') THEN RAISE EXCEPTION 'BASARISIZ: kayit fonksiyonlari'; END IF;
 RAISE NOTICE 'V8G1 SENARYO tamam';
END $$;
