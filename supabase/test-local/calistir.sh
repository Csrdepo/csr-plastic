#!/bin/bash
# Yerel Postgres'te production semasi + migration'lar + V8E senaryosu.
# Kullanim: PGHOST=... PGPORT=... PGUSER=postgres ./calistir.sh [veritabani_adi]
# Gercek Supabase projesine KARSI CALISTIRMAYIN: veritabanini silip yeniden olusturur.
set -euo pipefail
DB=${1:-csr_yerel_test}
KOK=$(cd "$(dirname "$0")/../.." && pwd)
SEMA="$KOK/database/CSR_DATABASE_SCHEMA_20261212.sql"
[ -f "$SEMA" ] || { echo "Sema dosyasi yok: $SEMA"; exit 1; }
case "${PGHOST:-localhost}" in *supabase*) echo "Supabase adresine karsi calistirilamaz"; exit 1;; esac
P="psql -X -q -v ON_ERROR_STOP=1 -d $DB"
dropdb --if-exists "$DB"; createdb "$DB"
$P -f "$(dirname "$0")/00_supabase_stub.sql"
psql -X -q -d "$DB" -f "$SEMA" 2>&1 | grep -E "ERROR" && { echo "Sema yuklenemedi"; exit 1; } || true
$P -f "$(dirname "$0")/01_seed.sql"
$P -f "$KOK/supabase/migrations/20261212150000_csr_v8e0_qr_cuval_sema.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212160000_csr_v8e1_qr_cuval_akis.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212160000_csr_v8e1_qr_cuval_akis.sql" >/dev/null   # tekrar calistirma guvenli mi
$P -f "$KOK/supabase/migrations/20261212170000_csr_v8e2_qr_tek_etiket.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212170000_csr_v8e2_qr_tek_etiket.sql" >/dev/null   # tekrar calistirma guvenli mi
$P -f "$KOK/supabase/migrations/20261212180000_csr_v8e3_eski_cuval_uretim_kapatir.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212180000_csr_v8e3_eski_cuval_uretim_kapatir.sql" >/dev/null   # tekrar
$P -f "$KOK/supabase/migrations/20261212190000_csr_v8e4_qr_form_tek_onay.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212190000_csr_v8e4_qr_form_tek_onay.sql" >/dev/null   # tekrar
$P -f "$KOK/supabase/migrations/20261212200000_csr_v8e5_depo_ara_kapat_kapali.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261212200000_csr_v8e5_depo_ara_kapat_kapali.sql" >/dev/null   # tekrar
$P -f "$KOK/supabase/migrations/20261213100000_csr_v8e6_rapor_qr_ara.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261213100000_csr_v8e6_rapor_qr_ara.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/10_v8e_qr_cuval_senaryo.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261213120000_csr_v8f1_forklift_kontrol_formu.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261213120000_csr_v8f1_forklift_kontrol_formu.sql" >/dev/null   # tekrar
$P -f "$KOK/supabase/migrations/20261213130000_csr_v8f2_forklift_otomatik_ariza_yok.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261213130000_csr_v8f2_forklift_otomatik_ariza_yok.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/11_v8f1_forklift_kontrol.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261213140000_csr_v8f3_forklift_form_onay_arsiv.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261213140000_csr_v8f3_forklift_form_onay_arsiv.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/12_v8f3_forklift_onay.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261213150000_csr_v8f4_forklift_amir_plandan.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261213150000_csr_v8f4_forklift_amir_plandan.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/13_v8f4_forklift_amir_plan.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261214100000_csr_v8g1_ayristirma_ara_seffaf.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214100000_csr_v8g1_ayristirma_ara_seffaf.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/14_v8g1_ara_seffaf.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261214110000_csr_v8g2_qr_vardiya_plandan.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214110000_csr_v8g2_qr_vardiya_plandan.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/15_v8g2_qr_vardiya_plan.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$(dirname "$0")/16_v8g3_hareket_arsivi_yetki.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR|sonuc|_OK|GERI"
$P -f "$KOK/supabase/migrations/20261214130000_csr_v8g4_bigbag_dolum_formlari.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214130000_csr_v8g4_bigbag_dolum_formlari.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/17_v8g4_bigbag_dolum_formlari.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261214140000_csr_v8g5_ik_izin_talepleri.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214140000_csr_v8g5_ik_izin_talepleri.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/18_v8g5_ik_izin.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$(dirname "$0")/19_v8g6_izin_tek_adim.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261214160000_csr_v8g7_uygunsuzluk_formu.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214160000_csr_v8g7_uygunsuzluk_formu.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/20_v8g7_uygunsuzluk.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261214170000_csr_v8g8_mal_kabul_kalite_onayi.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261214170000_csr_v8g8_mal_kabul_kalite_onayi.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/21_v8g8_mal_kabul_kalite.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216100000_csr_v8h_uretim_formu_is_emri.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216100000_csr_v8h_uretim_formu_is_emri.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/22_v8h_is_emri_formlari.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216120000_csr_v8i_bigbag_iade.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216120000_csr_v8i_bigbag_iade.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/23_v8i_bigbag_iade.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216140000_csr_v8j_sevkiyat_kalite_onayi.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216140000_csr_v8j_sevkiyat_kalite_onayi.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/24_v8j_sevkiyat_onay.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216160000_csr_v8k_is_emri_bildirimi.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216160000_csr_v8k_is_emri_bildirimi.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/25_v8k_is_emri_bildirim.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216180000_csr_v8l_analiz_gorseli.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216180000_csr_v8l_analiz_gorseli.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/26_v8l_analiz_gorseli.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261216200000_csr_v8m_siparis_no_otomatik.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261216200000_csr_v8m_siparis_no_otomatik.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/27_v8m_siparis_no.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261217100000_csr_v8n_vardiya_belgeleri.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261217100000_csr_v8n_vardiya_belgeleri.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/28_v8n_vardiya_belgeleri.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
$P -f "$KOK/supabase/migrations/20261217120000_csr_v8o_canli_akis.sql" >/dev/null
$P -f "$KOK/supabase/migrations/20261217120000_csr_v8o_canli_akis.sql" >/dev/null   # tekrar
$P -f "$(dirname "$0")/29_v8o_canli_akis.sql" 2>&1 | grep -E "tamam|BASARISIZ|SENARYO|ERROR"
