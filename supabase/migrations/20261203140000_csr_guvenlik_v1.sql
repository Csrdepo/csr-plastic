-- CSR production migration; no existing data changes. Run only after read-only audit.
BEGIN;
REVOKE ALL PRIVILEGES ON TABLE
  public."istek_bildirimleri",
  public."ayristirma_cizelgeleri",
  public."ayristirma_makina_kullanim",
  public."bakim_ariza_kayitlari",
  public."bakim_gunluk_isler",
  public."bigbag_kayitlari",
  public."bigbag_kayitlari_yedek_20261126",
  public."csr_bildirimler",
  public."csr_push_cihazlar",
  public."depo_gunluk_is_emirleri",
  public."is_emirleri",
  public."makina_kullanim_formlari",
  public."sevkiyat_formlari",
  public."sevkiyat_listeleri",
  public."uretim_hatti_kontrol_formlari",
  public."uretim_kayit_formlari"
FROM PUBLIC, anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES, MAINTAIN ON TABLE
  public."istek_bildirimleri",
  public."ayristirma_cizelgeleri",
  public."ayristirma_makina_kullanim",
  public."bakim_ariza_kayitlari",
  public."bakim_gunluk_isler",
  public."bigbag_kayitlari",
  public."bigbag_kayitlari_yedek_20261126",
  public."csr_bildirimler",
  public."csr_push_cihazlar",
  public."depo_gunluk_is_emirleri",
  public."is_emirleri",
  public."makina_kullanim_formlari",
  public."sevkiyat_formlari",
  public."sevkiyat_listeleri",
  public."uretim_hatti_kontrol_formlari",
  public."uretim_kayit_formlari"
FROM authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.bigbag_kayitlari_yedek_20261126 FROM authenticated;
CREATE TABLE IF NOT EXISTS public.csr_uretim_mail_gonderimleri (
 rapor_tarihi date PRIMARY KEY,
 payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
 durum text NOT NULL DEFAULT 'HAZIR' CHECK (durum IN ('HAZIR','GONDERILDI','HATA','BELIRSIZ')),
 ilk_zaman timestamptz NOT NULL DEFAULT clock_timestamp(),
 son_zaman timestamptz NOT NULL DEFAULT clock_timestamp(),
 resend_id text,
 hata_kodu text
);
ALTER TABLE public.csr_uretim_mail_gonderimleri ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.csr_uretim_mail_gonderimleri FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.csr_uretim_mail_gonderimleri TO service_role;
CREATE OR REPLACE FUNCTION public.csr_uretim_mail_durumu() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(csr_yetki.izin_var('rol_yonet'),false) THEN RAISE EXCEPTION 'Yetki yok' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY rapor_tarihi DESC),'[]'::jsonb) FROM
 (SELECT rapor_tarihi,durum,son_zaman,hata_kodu FROM public.csr_uretim_mail_gonderimleri ORDER BY rapor_tarihi DESC LIMIT 14) t);
END $$;
REVOKE ALL ON FUNCTION public.csr_uretim_mail_durumu() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.csr_uretim_mail_durumu() TO authenticated, service_role;
COMMIT;
SELECT 'CSR_GUVENLIK_V1_SQL_OK' AS sonuc;
