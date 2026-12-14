-- V8G6: amir/şef/üst yönetim izni üst yönetim onayıyla biter (YALNIZ YEREL). 18 numaralı testin verisini kullanır.
\set ON_ERROR_STOP 1
RESET ROLE;
-- V8G5 ile açılmış, hâlâ ILK_ONAY bekleyen amir talebi oluştur (migration öncesi)
\ir ../rollback/20261214150000_csr_v8g6_geri_al.sql
SELECT test_yardim.kim('b');
INSERT INTO t_id SELECT 'amir2', (public.csr_izin_kaydet('{"izin_turu":"YILLIK","baslangic":"2026-12-15T00:00","bitis":"2026-12-20T00:00","sure_gun":5}')->>'id')::bigint;
RESET ROLE;
SELECT test_yardim.bekle('V8G6 oncesi: amir talebinde IK adimi var', (SELECT son_onay_rolleri=ARRAY['insan_kaynaklari'] FROM csr_ik.izin_talepleri WHERE id=(SELECT id FROM t_id WHERE ad='amir2')));
\ir ../migrations/20261214150000_csr_v8g6_izin_ust_yonetim_tek_adim.sql
\ir ../migrations/20261214150000_csr_v8g6_izin_ust_yonetim_tek_adim.sql
SELECT test_yardim.bekle('V8G6: bekleyen amir talebinden IK adimi kalkti', (SELECT son_onay_rolleri='{}' FROM csr_ik.izin_talepleri WHERE id=(SELECT id FROM t_id WHERE ad='amir2')));
SELECT test_yardim.bekle('V8G6: zaten SON_ONAY daki eski talep degismedi', (SELECT durum='SON_ONAY' AND son_onay_rolleri=ARRAY['insan_kaynaklari'] FROM csr_ik.izin_talepleri WHERE id=(SELECT id FROM t_id WHERE ad='amir')));
SELECT test_yardim.kimu('14');
SELECT test_yardim.bekle('V8G6: ust yonetim onayi ile ONAYLANDI', public.csr_izin_karar((SELECT id FROM t_id WHERE ad='amir2'),1,'ONAYLA')->>'durum'='ONAYLANDI');
SELECT test_yardim.kim('b');
SELECT test_yardim.bekle('V8G6: amirin profilinde IK adimi yok', jsonb_array_length(public.csr_izin_profilim()->'son_onay_adlari')=0);
SELECT test_yardim.kim('a');
SELECT test_yardim.bekle('V8G6: operatorun yolu degismedi (IK var)', public.csr_izin_profilim()->'son_onay_adlari' ? 'IK');
RESET ROLE;
SELECT 'V8G6_IZIN_TEK_ADIM_SENARYO_TAMAM';
