-- V8G6: Üst yönetimin (vardiya_izleme / vardiya_sevkiyat) ilk onayladığı izinler TEK ADIM: İK onayı yok.
-- Etkilenen talep eden rolleri: bakim_sefi, aritma_sefi, vardiya_amiri, vardiya_izleme, vardiya_sevkiyat.
-- Diğer herkesin yolu aynı (amir/şef -> İK). İK'nın kendi izni zaten tek adımdı.
-- Yalnız csr_ik.d_onay_yolu değişir + bu rollerin bekleyen (ILK_ONAY) taleplerinde son onay kaldırılır.
CREATE OR REPLACE FUNCTION csr_ik.d_onay_yolu(p_rol text, OUT ilk text[], OUT son text[])
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE
           WHEN p_rol IN ('mekanik_bakim','elektrik_bakim') THEN ARRAY['bakim_sefi']
           WHEN p_rol = 'aritma_operatoru' THEN ARRAY['aritma_sefi']
           WHEN p_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat') THEN ARRAY['vardiya_izleme','vardiya_sevkiyat']
           WHEN p_rol = 'insan_kaynaklari' THEN ARRAY['vardiya_izleme']
           ELSE ARRAY['vardiya_amiri'] END,
         CASE WHEN p_rol IN ('insan_kaynaklari','bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat') THEN ARRAY[]::text[]
              ELSE ARRAY['insan_kaynaklari'] END
$$;
REVOKE ALL ON FUNCTION csr_ik.d_onay_yolu(text) FROM PUBLIC;

UPDATE csr_ik.izin_talepleri SET son_onay_rolleri='{}', guncelleme_zamani=clock_timestamp()
 WHERE durum='ILK_ONAY' AND talep_eden_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat')
   AND son_onay_rolleri <> '{}';

DO $$
BEGIN
  IF (csr_ik.d_onay_yolu('vardiya_amiri')).son <> '{}' OR (csr_ik.d_onay_yolu('uretim_operatoru')).son <> ARRAY['insan_kaynaklari']
     OR (csr_ik.d_onay_yolu('mekanik_bakim')).son <> ARRAY['insan_kaynaklari'] THEN RAISE EXCEPTION 'V8G6 dogrulamasi basarisiz'; END IF;
END $$;
SELECT 'CSR_V8G6_IZIN_UST_YONETIM_TEK_ADIM_OK' AS sonuc,
  (SELECT count(*) FROM csr_ik.izin_talepleri WHERE durum='ILK_ONAY' AND son_onay_rolleri='{}' AND talep_eden_rol<>'insan_kaynaklari') AS guncellenen_bekleyen_talep;
