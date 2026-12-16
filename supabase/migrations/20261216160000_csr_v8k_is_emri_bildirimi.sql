-- V8K: Yeni is emri acilinca sisteme kayitli herkese bildirim (Bildirim Merkezi zili + telefon bildirimi).
-- Mevcut altyapi kullanilir: public.csr_bildirimler satiri -> CSR_Telefon_Bildirim trigger'i -> /api/csr-push.
-- Bildirim yazilamazsa is emri YINE kaydedilir (alt blok + WARNING). Ariza bildirimleri degismez.
-- Geri alma: supabase/rollback/20261216160000_csr_v8k_geri_al.sql
BEGIN;

CREATE OR REPLACE FUNCTION csr_hammadde.v8k_is_emri_bildir() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE v_baslik text; v_hat text;
BEGIN
  BEGIN
    v_hat := nullif(concat_ws(' / ', nullif(btrim(NEW.ayristirma_hatti), ''), nullif(btrim(NEW.yikama_hatti), ''),
                              nullif(btrim(NEW.extruder_hatti), '')), '');
    v_baslik := left('Yeni iş emri: ' || coalesce(NEW.is_emri_no, '#' || NEW.id::text)
                || coalesce(' · ' || nullif(btrim(NEW.urun_kodu), ''), '')
                || coalesce(' · ' || v_hat, '')
                || coalesce(' · ' || to_char(NEW.tarih, 'DD.MM.YYYY'), ''), 300);
    INSERT INTO public.csr_bildirimler(alici, ariza_id, olay, baslik)
    SELECT DISTINCT a.kullanici_uid, NEW.id::text, 'is_emri', v_baslik
      FROM csr_yetki.atamalar a JOIN auth.users u ON u.id = a.kullanici_uid
     WHERE a.kullanici_uid IS DISTINCT FROM auth.uid();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'CSR V8K is emri bildirimi yazilamadi (SQLSTATE %)', SQLSTATE;
  END;
  RETURN NULL;
END $f$;
REVOKE ALL ON FUNCTION csr_hammadde.v8k_is_emri_bildir() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS csr_v8k_is_emri_bildirim ON public.is_emirleri;
CREATE TRIGGER csr_v8k_is_emri_bildirim AFTER INSERT ON public.is_emirleri
  FOR EACH ROW EXECUTE FUNCTION csr_hammadde.v8k_is_emri_bildir();

DO $d$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'csr_v8k_is_emri_bildirim' AND tgrelid = 'public.is_emirleri'::regclass AND tgenabled = 'O') THEN
    RAISE EXCEPTION 'V8K dogrulama: trigger yok';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'CSR_Telefon_Bildirim' AND tgrelid = 'public.csr_bildirimler'::regclass) THEN
    RAISE EXCEPTION 'V8K dogrulama: telefon bildirim trigger''i yok';
  END IF;
END $d$;
COMMIT;

SELECT 'CSR_V8K_IS_EMRI_BILDIRIM_OK' AS sonuc,
       (SELECT count(*) FROM csr_yetki.atamalar a JOIN auth.users u ON u.id = a.kullanici_uid) AS alici_sayisi,
       (SELECT count(DISTINCT alici) FROM public.csr_push_cihazlar) AS telefonu_acik_kisi;
