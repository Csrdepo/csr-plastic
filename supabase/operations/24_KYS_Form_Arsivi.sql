-- CSR 24: Dijital Arşiv — KYS / İK / İSG formları için tarih aralıklı arşiv sorgusu.
--   Liste RPC'si son 200 kayıtla sınırlı olduğu için eski formlar kaybolmasın diye: yalnız SONUÇLANMIŞ formlar
--   (ONAYLANDI / TAMAMLANDI / ARSIV), en fazla 370 günlük aralık, en fazla 2000 kayıt.
--   Yetki csr_kys_form_listesi ile aynı: tümünü görebilen tümünü, diğerleri yalnız kendi formlarını görür.
--   Yalnız YENİ fonksiyon; mevcut hiçbir nesne değişmez.
BEGIN;

DO $$ BEGIN
  IF to_regprocedure('csr_kys.kf_anahtar(text)') IS NULL OR to_regprocedure('csr_kys.kf_yetki(text)') IS NULL THEN RAISE EXCEPTION 'Önce SQL 13-22 çalıştırılmalı'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.csr_kys_form_arsiv(p_form text, p_baslangic date, p_bitis date) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; y jsonb; a record; tumu boolean; r jsonb;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL THEN RAISE EXCEPTION 'Yetkisiz işlem' USING ERRCODE='42501'; END IF;
  IF p_form NOT IN ('KYS.FR.006','KYS.FR.012','KYS.FR.014','KYS.FR.020','KYS.FR.035','KYS.FR.036','İK.FR.048','İSG.FR.005','İSG.FR.007') THEN RAISE EXCEPTION 'Geçersiz form'; END IF;
  IF p_baslangic IS NULL OR p_bitis IS NULL OR p_bitis < p_baslangic OR p_bitis - p_baslangic > 370 THEN RAISE EXCEPTION 'Geçersiz tarih aralığı (en fazla 1 yıl)'; END IF;
  y := csr_kys.kf_yetki(b.rol); a := csr_kys.kf_anahtar(p_form);
  tumu := CASE p_form
    WHEN 'İK.FR.048' THEN (y->>'sk_tumu')::boolean
    WHEN 'İSG.FR.005' THEN (y->>'isg_onay')::boolean
    WHEN 'İSG.FR.007' THEN (y->>'rk_karar')::boolean
    WHEN 'KYS.FR.012' THEN (y->>'tumu')::boolean OR (y->>a.karar)::boolean OR (y->>a.olustur)::boolean
    ELSE (y->>'tumu')::boolean OR (y->>a.karar)::boolean END;
  SELECT coalesce(jsonb_agg(csr_kys.kf_json(f,false) ORDER BY f.id DESC),'[]') INTO r FROM (
    SELECT * FROM csr_kys.kys_formlar f
     WHERE f.form_no=p_form AND f.durum IN ('ONAYLANDI','TAMAMLANDI','ARSIV')
       AND (tumu OR f.olusturan_uid=b.uid)
       AND (coalesce(f.karar_zamani, f.olusturma_zamani) AT TIME ZONE 'Europe/Istanbul')::date BETWEEN p_baslangic AND p_bitis
     ORDER BY f.id DESC LIMIT 2000) f;
  RETURN r;
END $$;

REVOKE ALL ON FUNCTION public.csr_kys_form_arsiv(text,date,date) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON FUNCTION public.csr_kys_form_arsiv(text,date,date) FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN GRANT EXECUTE ON FUNCTION public.csr_kys_form_arsiv(text,date,date) TO authenticated; END IF;
END $$;

SELECT 'CSR_24_OK' AS sonuc,
  (SELECT count(*) FROM csr_kys.kys_formlar WHERE durum IN ('ONAYLANDI','TAMAMLANDI','ARSIV')) AS arsivdeki_form,
  (SELECT count(*) FROM csr_kys.kys_formlar WHERE durum NOT IN ('ONAYLANDI','TAMAMLANDI','ARSIV')) AS acik_form;

COMMIT;
