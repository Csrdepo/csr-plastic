-- V8G6 geri alma: onay yolunu V8G5 haline döndürür; bu rollerin hâlâ ILK_ONAY bekleyen taleplerine İK adımını geri ekler.
CREATE OR REPLACE FUNCTION csr_ik.d_onay_yolu(p_rol text, OUT ilk text[], OUT son text[])
  LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE
           WHEN p_rol IN ('mekanik_bakim','elektrik_bakim') THEN ARRAY['bakim_sefi']
           WHEN p_rol = 'aritma_operatoru' THEN ARRAY['aritma_sefi']
           WHEN p_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat') THEN ARRAY['vardiya_izleme','vardiya_sevkiyat']
           WHEN p_rol = 'insan_kaynaklari' THEN ARRAY['vardiya_izleme']
           ELSE ARRAY['vardiya_amiri'] END,
         CASE WHEN p_rol = 'insan_kaynaklari' THEN ARRAY[]::text[] ELSE ARRAY['insan_kaynaklari'] END
$$;
REVOKE ALL ON FUNCTION csr_ik.d_onay_yolu(text) FROM PUBLIC;
UPDATE csr_ik.izin_talepleri SET son_onay_rolleri=ARRAY['insan_kaynaklari'], guncelleme_zamani=clock_timestamp()
 WHERE durum='ILK_ONAY' AND talep_eden_rol IN ('bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat');
SELECT 'CSR_V8G6_GERI_ALINDI' AS sonuc;
