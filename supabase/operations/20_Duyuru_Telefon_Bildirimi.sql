-- CSR 20: Duyuru yayınlanınca herkese telefon bildirimi + Bildirim Merkezi (zil) kaydı.
--   Yalnız public.csr_duyuru_yayinla değişir (SQL 19 üzerine). Mevcut push altyapısı kullanılır; bildirim hatası duyuruyu engellemez.
BEGIN;
DO $$ BEGIN
  IF to_regclass('csr_kys.duyurular') IS NULL THEN RAISE EXCEPTION 'Önce SQL 19 çalıştırılmalı'; END IF;
  IF to_regclass('public.csr_bildirimler') IS NULL THEN RAISE EXCEPTION 'csr_bildirimler tablosu yok'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.csr_duyuru_yayinla(p_veri jsonb) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE b record; d csr_kys.duyurular; t date := (clock_timestamp() AT TIME ZONE 'Europe/Istanbul')::date; bit date; ay text; n int;
BEGIN
  SELECT * INTO b FROM csr_kys.d_ben();
  IF b.uid IS NULL OR NOT csr_kys.duyuru_yapabilir(b.rol) THEN RAISE EXCEPTION 'Duyuru yapma yetkiniz yok' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_veri) IS DISTINCT FROM 'object' OR length(p_veri::text) > 20000 THEN RAISE EXCEPTION 'Geçersiz duyuru'; END IF;
  IF length(btrim(coalesce(p_veri->>'baslik','')))<3 THEN RAISE EXCEPTION 'Duyuru başlığını yazın'; END IF;
  IF length(btrim(coalesce(p_veri->>'metin','')))<3 THEN RAISE EXCEPTION 'Duyuru metnini yazın'; END IF;
  BEGIN bit := nullif(p_veri->>'yayin_bitis','')::date; EXCEPTION WHEN others THEN RAISE EXCEPTION 'Yayın bitiş tarihi geçersiz'; END;
  IF bit IS NOT NULL AND bit < t THEN RAISE EXCEPTION 'Yayın bitiş tarihi bugünden önce olamaz'; END IF;
  ay := to_char(t,'YYYYMM');
  INSERT INTO csr_kys.kys_form_sayac(anahtar,son) VALUES ('DY'||ay,1)
    ON CONFLICT (anahtar) DO UPDATE SET son=csr_kys.kys_form_sayac.son+1 RETURNING son INTO n;
  INSERT INTO csr_kys.duyurular(belge_no,baslik,metin,duyuru_tarihi,yayin_bitis,veri,olusturan_uid,olusturan)
    VALUES ('DY-'||ay||'-'||lpad(n::text,3,'0'), btrim(p_veri->>'baslik'), btrim(p_veri->>'metin'), t, bit,
      jsonb_strip_nulls(jsonb_build_object('toplanti_tarihi',nullif(p_veri->>'toplanti_tarihi',''),'toplanti_saati',nullif(left(p_veri->>'toplanti_saati',20),''),
        'toplanti_yeri',nullif(left(btrim(coalesce(p_veri->>'toplanti_yeri','')),200),''))), b.uid, b.ad)
    RETURNING * INTO d;
  INSERT INTO csr_kys.duyuru_okuma(duyuru_id,kullanici_uid) VALUES (d.id,b.uid) ON CONFLICT DO NOTHING;
  -- Telefon bildirimi + zil: mevcut altyapı (public.csr_bildirimler → CSR_Telefon_Bildirim → /api/csr-push).
  -- Bildirim yazılamazsa duyuru YİNE yayınlanır.
  BEGIN
    INSERT INTO public.csr_bildirimler(alici, ariza_id, olay, baslik)
    SELECT DISTINCT a.kullanici_uid, d.belge_no, 'duyuru', left('📢 Duyuru: '||d.baslik, 300)
      FROM csr_yetki.atamalar a JOIN auth.users u ON u.id=a.kullanici_uid
     WHERE a.kullanici_uid IS DISTINCT FROM b.uid;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'CSR duyuru bildirimi yazılamadı (SQLSTATE %)', SQLSTATE;
  END;
  RETURN csr_kys.duyuru_json(d, b.uid, true);
END $$;

REVOKE ALL ON FUNCTION public.csr_duyuru_yayinla(jsonb) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON FUNCTION public.csr_duyuru_yayinla(jsonb) FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'GRANT EXECUTE ON FUNCTION public.csr_duyuru_yayinla(jsonb) TO authenticated'; END IF;
END $$;

SELECT 'CSR_20_OK' AS sonuc,
  (SELECT count(*) FROM csr_yetki.atamalar a JOIN auth.users u ON u.id=a.kullanici_uid) AS bildirim_alacak_kisi,
  (SELECT count(DISTINCT alici) FROM public.csr_push_cihazlar) AS telefonu_acik_kisi;

COMMIT;
