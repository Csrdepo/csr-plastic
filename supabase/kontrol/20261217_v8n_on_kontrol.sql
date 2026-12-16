-- V8N on kontrol (SALT OKUMA, hicbir seyi degistirmez)
SELECT
  to_regprocedure('csr_hammadde.vardiya_saatleri(timestamptz)') IS NOT NULL AS vardiya_saatleri_var,
  to_regprocedure('csr_hammadde.forklift_amir_vardiyada(uuid,date,smallint)') IS NOT NULL AS amir_vardiya_fonk_var,
  to_regclass('csr_hammadde.vardiya_belgeleri') IS NULL AS v8n_daha_once_kurulmamis,
  (SELECT count(*) FROM csr_hammadde.stok_hareketleri WHERE forklift_id IS NOT NULL AND zaman > now() - interval '7 days') AS son7gun_forklift_hareketi,
  (SELECT count(*) FROM csr_hammadde.bigbag_uretim_teslimleri WHERE teslim_zamani > now() - interval '7 days') AS son7gun_bigbag_teslim,
  (SELECT string_agg(gorunen_isim || ' (' || rol || ')', ', ' ORDER BY rol, gorunen_isim) FROM csr_yetki.atamalar WHERE rol IN ('vardiya_amiri','depo_sefi')) AS onaylayacaklar;
