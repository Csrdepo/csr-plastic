# QR Çuval – Değişiklik Geçmişi

Her satır: ne yapıldı, nerede test edildi, canlı durumu.

| Adım | Ne | Test | Canlı |
|---|---|---|---|
| V8E0 | QR tabloları/fonksiyonları (canlıda zaten vardı, değişiklik yok) | Yerel: canlı şema kopyası, fonksiyon özeti birebir aynı | Yüklendi `CSR_V8E0_QR_SEMA_OK` (12.12.2026) |
| V8E1 | QR kg onayla stoğa, DOLDU, otomatik BigBag; eski toplu kapatma QR kg'ını kapsamaz | Yerel senaryo + geri alma testi (622 fonksiyon/yetki birebir) | Yüklendi `CSR_V8E1_QR_AKIS_OK` (12.12.2026) |
| V8E1 geri alma | `supabase/rollback/20261212160000_csr_v8e1_geri_al.sql` | Yerel | Gerekmedi |
| V8E2 | QR etiketi 1–1000 adet (tek tek); A4 baskı | İlk sürüm canlıda metin farkı yüzünden durdu (değişiklik yok); boşluk toleranslı sürüm yerelde test edildi | Yüklendi `CSR_V8E2_QR_TEK_ETIKET_OK` (12.12.2026) |
| V8E3 | Eski (QR'sız) açık çuvalı üretim personeli kapatır → BigBag depoda teslim bekler | Yerel senaryo | Yüklendi `CSR_V8E3_ESKI_CUVAL_OK` (12.12.2026). CSR000083 (320 kg), CSR000084 (100 kg) kapatıldı |
| V8E4 | QR kg iş emrine bağlı; vardiya formunda görünür, toplam/kapasite/rapora girer; form onayı QR kg'ını onaylar (tek onay); onaylı forma sonradan kg eklenmez | Yerel senaryo (iş emri zorunlu, yanlış forma sayılmaz, tek kez stoğa, rapor, defter mutabakatı) + birim testleri | Yüklendi `CSR_V8E4_QR_FORM_TEK_ONAY_OK` (12.12.2026). Ön kontrol: eklenecek yer 1, V8E4 yok, QR hareket 0 |
| V8E4 geri alma | `supabase/rollback/20261212190000_csr_v8e4_geri_al.sql` | Yerel: geri alma sonrası fonksiyon/yetki özeti V8E4 öncesiyle birebir; tekrar çalışır; V8E4 yeniden yüklenebilir | Gerekmedi |

## Canlı durum notları (12.12.2026)
- QR'a yazılmış kg yok; 102 boş QR etiketi var.
- QR ekranı canlı uygulamada kapalı (`VITE_CSR_QR_CUVAL` yayında yok).
- Ana dal (main): V8E0–V8E3 ekran kodu gönderildi (QR bayrağı kapalı olduğu için kullanıcı görmez). V8E4 yalnız çalışma dalında.

## V8E4 canlı doğrulama (12.12.2026)
Okuma SQL'i: form onayı bağlı, yeni kg ekleme var, eski 4 parametreli kalktı, form/rapor/iş emri fonksiyonları ve is_emri_no kolonu var (7/7 true).
Ekran testi bekliyor: o gün aktif üretim iş emri yoktu (hafta sonu); pazartesi yapılacak.

## Bekleyen işler (sırasıyla, her biri onayla)
1. Pazartesi: yerelde (canlı veritabanına bağlı) QR kg ekleme → iş emri seçimi → formda görünme → form onayı → stok ve rapor kontrolü.
2. V8E4 ekran kodunu ana dala (main) almak. Önemli: main'deki eski QR ekranı 4 parametreli kg ekleme çağırır, canlıda artık yok. QR bayrağı main'deki eski kodla açılmamalı.
3. Yayın: `VITE_CSR_QR_CUVAL=1` ile Vercel yayını.

## Yayın (12.12.2026)
- main = da6bfa3 (V8E0–V8E4 ekran kodu dahil), 155/155 test, derleme hatasız.
- Vercel prod: `npx.cmd vercel --prod ... --build-env VITE_CSR_QR_CUVAL=1` → https://csr-plastic-nine.vercel.app (Ready).
- Kullanıcı kararı: QR, gerçek ekranda kg/form onayı testi yapılmadan açık yayınlandı (o gün aktif iş emri yoktu).
- Geri dönüş: aynı komut `VITE_CSR_QR_CUVAL=0` ile; veritabanı için supabase/rollback dosyaları.

## Vercel otomatik yayın olayı (12.12.2026)
- main'e yapılan her push, Vercel Git entegrasyonuyla OTOMATİK canlıya gider (Production).
- QR açık CLI yayınından (fjj02vkrw) sonra günlük commit'inin main'e push'u QR'sız yeni bir canlı yayın yaptı (epdj08wus) ve QR'ı kapattı.
- Düzeltme: Vercel Production ortam değişkeni `VITE_CSR_QR_CUVAL=1` eklendi; CLI ile yeniden yayın yapıldı.
- Kural: main'e push = canlıya yayın. Kullanıcı onayı olmadan main'e push yapılmaz.

- CLI ile yapılan iki yeniden yayın (`npx vercel --prod --build-env ...`) yine QR'sız çıktı; Vercel kaynağı eski `main · Add V8D5` gösteriyordu.
- Çözüm: GitHub main'den (888428d) otomatik yapılan yayın, QR ortam değişkeni eklendikten sonra yeniden derlendi:
  `npx.cmd vercel redeploy csr-plastic-epdj08wus-csr-plastic.vercel.app --target production` → csr-plastic-5meaa3wkz (Ready).
  Kullanıcı canlıda doğruladı: QR açık, Depo ara ürün sekmesi kalktı.
- Bundan sonra yayın yolu: main'e push (kullanıcı onayıyla) → Vercel otomatik canlı. Bayraklar Vercel ortam değişkenlerinde.

## Korunanlar
`d_bakiye()`, `d_ara_dogrula()`, eski BigBag kayıtları, stok geçmişi, RLS politikaları değiştirilmedi.
Mevcut fonksiyonlara yalnız işaretli parçalar eklendi (`/*V8E1*/`, `/*V8E3*/`, `/*V8E4*/`).

## V8E5 — Depo eski ara ürün kapatma kapatıldı (2026-12-12)
- Dosya: `supabase/migrations/20261212200000_csr_v8e5_depo_ara_kapat_kapali.sql`
- Geri alma: `supabase/rollback/20261212200000_csr_v8e5_geri_al.sql`
- Ne yapar: `public.csr_d_ara_kapat` başına tek engel (`/*V8E5*/`): "Ara ürün çuvalları Üretim > QR Çuval ekranından kapatılır." Fonksiyon silinmedi. Alperen'in teslim yetkisi (Fiziksel Teslim) değişmedi.
- Canlı ön kontrol: yama yeri 1 kez, V8E1 yamalı, depo eski yoldan hiç kapatmamış, eski açık kg 0.
- Yerel test: senaryo V8E_SENARYO_TAMAM; geri alma 2 kez → fonksiyonlar birebir aynı (662 satır), tekrar uygulanabiliyor.
- Canlı: YÜKLENDİ, kullanıcı onayıyla (CSR_V8E5_DEPO_ARA_KAPAT_KAPALI_OK).
- Canlı doğrulama: v8e5_var, v8e1_bakiye, v8e1_emir, v8e1_hat = true; teslim yetkisi kaydı 1 (Alperen) korunuyor.

## Canlı yayın — Açık ara ürün kartı (2026-12-12)
- Yerel kontrol (kullanıcı): kart yalnız Üretim > QR Çuval'da; Üretim Kayıt ve Depo'da yok.
- Test 155/155, build OK. Kullanıcı onayıyla main'e push edildi (5c66f00), Vercel otomatik yayın.

## Yedek scripti (2026-12-13)
- `scripts/yedek/canli-yedek-al.ps1`: canlının TAM yedeği (veri + şema), yalnız okur. Yöntem V8D_PAKET\UYGULA.ps1 ile aynı (Docker postgres:17.12 pg_dump, şifre her seferinde sorulur), migration adımı yok.
- Kontroller: boyut ≥ 1 MB, pg_restore -l okunabilir, tablo verisi ≥ 50; başarısızsa boş dosya bırakmaz. `-Kopya` ile ikinci yere kopyalar.
- Not: son tam yedek 11.12 (V8E0–V8E5 öncesi); 9.12 12:52 tarihli yedek 0 MB (başarısız).

## Bekleyen işler / kararlar (2026-12-13)
- Canlı veriler sahte; uygulama bitince işlem kayıtları sıfırlanacak (kullanıcı, rol, ürün kodu, vardiya tanımları kalacak). Veri yedeği şimdilik gerekmiyor; şema 12.12 dump + repo migration'ları.
- Ankara: kendi sunucu + backend Python (ekip yazacak). Uygulama bitince kod dondurulacak, teslim paketi hazırlanacak: işlem listesi (≥58 RPC, 12 tablo), iş kuralları, karşılaştırma testleri, frontend bağlantı notu.
- Ertelendi: sistem sahibi için "Rol değiştir".
- Sırada: sabah raporu (gunluk-uretim-raporu) QR ara ürün kg'yi saymıyor; pazartesi QR gerçek testi; telefon kamerası; QR etiket yeniden basımda kod/sebep; "eski çuvallar aşağıda" yazısı.

## V8E6 — Sabah üretim raporuna QR ara ürün (2026-12-13)
- Canlı zamanlayıcılar (kullanıcı SQL çıktısı): `csr_uretim_mail_v1_0805` (07:00/05/10/15 UTC = 10:00 TSİ, mail atan rapor), `csr_bigbag_gunluk_stok_raporu_1000` (mail yok, DB'ye BigBag stok raporu), `gunluk-uretim-raporu-job` (pasif, eski).
- Sorun: rapor ara mamulü yalnız form `ara_mamul` alanından okuyordu; QR kg hiç sayılmıyordu.
- SQL: `supabase/migrations/20261213100000_csr_v8e6_rapor_qr_ara.sql` — yalnız EKLER: `public.csr_rapor_qr_ara_gun(date)`, yalnız service_role çağırabilir; yalnız ONAYLANDI QR kg; vardiya + iş emri + sebep kırılımı. Geri alma: `supabase/rollback/20261213100000_csr_v8e6_geri_al.sql`.
- Edge Function `gunluk-uretim-raporu`: ara mamul = form + onaylı QR; "QR ara ürün çuvalları" tablosu; QR okunamazsa mail yine gider, kırmızı uyarı yazar.
- Test: yerel senaryo V8E_SENARYO_TAMAM (7 yeni V8E6 testi); geri alma birebir (662); rapor kodu sahte veriyle çalıştırıldı (QR var / QR okunamadı senaryoları doğru). npm test geçti.
- Canlı SQL: YÜKLENDİ (CSR_V8E6_RAPOR_QR_ARA_OK).
- Edge Function: canlı sürüm 8 önce okundu, repodaki eski sürümle aynıydı. Kullanıcı onayıyla Supabase bağlantısından yayınlandı → sürüm 9, ACTIVE, verify_jwt=false (eskisiyle aynı). Geri dönüş: eski index.ts (git d313a91^) yeniden yayınlanır.

## Arşiv kartı görseli düzeltmesi (2026-12-13)
- Sorun: "Ayrıştırma makina kullanım formları" kartının görseli kırık görünüyordu; `public/csr-archive/ayristirma_makina.webp` dosyası hiç yoktu.
- Düzeltme (`src/App.jsx`): `ARSIV_GORSEL` eşlemesi (ayristirma_makina → ayristirma.webp) + herhangi bir görsel yüklenemezse genel arşiv görseli (`arsiv.webp`).
- Test: `tests/arsiv-gorselleri.test.mjs` her arşiv kartının görsel dosyası olduğunu denetler (eski kodda başarısız, yeni kodda geçer). npm test 156/156, build OK.

## Dijital Arşiv: Ayrıştırma tek kart + Arıtma kartı (2026-12-13)
- Ayrıştırma: "Ayrıştırma çizelgeleri" ve "Ayrıştırma makina kullanım formları" kartları tek "Ayrıştırma kayıtları" kartında birleşti; içeride "Çizelgeler / Makina kullanım formları" sekmeleri (`AyristirmaPilot.jsx` > `AyrArsiv`). Makina sekmesi eski kuralla: şef değil + makina_arsiv yetkisi.
- Arıtma: yeni "Arıtma kayıtları" kartı (`AritmaArsiv`). Görür: arıtma şefi ve sistem sahibi (yönetici); operatör görmez. Salt okunur (varsayılan ONAYLANDI filtresi, yazdır var; düzelt/onay yok). Veri: mevcut `csr_aritma_liste`. Görsel: genel arşiv görseli.
- Veritabanına dokunulmadı. Test: 158/158, build OK, lint uyarı sayısı değişmedi (138).
- Canlı: kullanıcı onayıyla main'e push edildi (arşiv görseli düzeltmesi + ayrıştırma tek kart + Arıtma kartı). Vercel otomatik yayın. Test 158/158, build OK.

## Planlanan: İnsan Kaynakları kartı (2026-12-13 kararları)
- Ana ekrana yeni "İnsan Kaynakları" kartı; içinde Yıllık izin formu + Günlük izin formu (kağıt formlar kullanıcıdan gelecek, birebir yapılacak).
- Onay: önce herhangi bir vardiya amiri (kendi talebini onaylayamaz), sonra İK son onay. Ret gerekçeli.
- Güncelleme: bakım ekibinin izin talepleri için ilk onay Furkan Bey, arıtma personelinin ilk onayı Kubilay Bey; diğer personel vardiya amirleri. (Sistemdeki hesapları/rolleri SQL ile doğrulanacak.)
- Kalan izin günü takibi şimdilik yok.
- İstek/Öneri'den "İzin Talebi" türü kaldırılacak; eski "İzin Talebi" kayıtları deneme kaydı → silinecek (önce sayım SQL'i, silme İK kartı canlıya çıkarken).
- Canlı rol listesi (kullanıcı SQL): bakim_sefi 1 (Furkan Hünerli), mekanik_bakim 1, elektrik_bakim 1, aritma_sefi 1 (Kubilay Duman), aritma_operatoru 3, insan_kaynaklari 1 (Gülcan Özel), vardiya_amiri 3.
- Kural isimle değil rolle kurulacak: mekanik/elektrik_bakim → bakim_sefi; aritma_operatoru → aritma_sefi; diğerleri → vardiya_amiri (kendi talebi hariç); son onay insan_kaynaklari.
- Onaylayanların kendi izinleri (kullanıcı kararı): bakım şefi, arıtma şefi ve vardiya amirlerinin ilk onayı Ulaş Bey veya Seçil Hanım; İK'nın (Gülcan Özel) kendi izninde son onay Seçil Hanım. Doğrulandı: Seçil Soylu = vardiya_izleme, Ulaş Bingöl = vardiya_sevkiyat; iki rolün görünen adı canlıda zaten "Üst Yönetim" (rol kodlarına dokunulmayacak). İzin kuralında "üst yönetim" = bu iki rol.
- Gülcan Özel (İK) kendi izni: ilk ve son onay Seçil Hanım (tek adım).
- Rol görünen adı: vardiya_izleme ve vardiya_sevkiyat → "Üst Yönetici" (canlı SQL: UPDATE csr_yetki.roller.ad; Vardiya Planı etiketi kodda güncellendi, sonraki yayında canlıya çıkar).
- Bekleyen: kağıt form fotoğrafları, eski kayıt sayım sonucu.

## V8F1 — Forklift vardiya başı kontrol formu (ÜRT.FR.006) (2026-12-13)
- Canlı ön kontrol: şablon 0, kayıt 0, eski forklift form RPC'lerinin 5'i de authenticated'a kapalı.
- Kararlar: elektrikli araçlara 2 akü sorusu eklendi; mazotluda operatör takılı kafayı seçer, sorular ona göre;
  "uygun değil" → otomatik bakım arıza kaydı (öncelik Yüksek, konum Forklift; bildirim mevcut arıza tetikleyicisiyle).
- Migration `20261213120000_csr_v8f1_forklift_kontrol_formu.sql` (yalnız ekleme): 4 boş sütun, yeni
  `csr_15_forklift_kontrol_kaydet`, `csr_15_forklift_sablonlari_oku` authenticated'a açıldı, 23 maddelik şablon.
  Eski form_kaydet/duzelt/iptal değişmedi, kapalı kaldı.
- Soru sayısı: mazotlu 19, elektrikli bıçaklı 18, elektrikli ataşmanlı 18.
- Yerel test: `11_v8f1_forklift_kontrol.sql` 26 kontrol TAMAM (V8E senaryosu da TAMAM); geri alma şeması birebir aynı.
- Ekran: Forklift > "Vardiya Kontrol Formu" sekmesi (`KontrolFormu.jsx`, kurallar `kontrolFormKurallari.js`),
  doldurulmamış araç uyarısı. npm test 166/166, build OK.
- CANLI: SQL yüklendi (CSR_V8F1_FORKLIFT_KONTROL_OK); doğrulama 1,23,true,false,false,true,4 — beklenenle aynı.
- Ekran (frontend) henüz main'e alınmadı.

## V8F2 — Forklift formu otomatik arıza açmaz (2026-12-13)
- Kullanıcı yerel denemede karar verdi: "uygun değil" çıkınca bakıma otomatik arıza kaydı AÇILMASIN.
- `20261213130000_csr_v8f2_forklift_otomatik_ariza_yok.sql`: yalnız csr_15_forklift_kontrol_kaydet yeniden yazıldı,
  arıza bloğu çıktı; sonuç (UYGUN/UYGUN_DEGIL), sorunlu cevaplar ve not yine kayıtlı. ariza_id boş kalır.
- Geri alma: V8F1 dosyasını tekrar çalıştırmak (yerelde şema birebir aynı döndüğü doğrulandı).
- Ekran: mesajlar "amirine haber ver; gerekiyorsa Bakım'dan arıza bildir" oldu. Yerel senaryo TAMAM, npm test 167/167.
- CANLI: yüklendi (CSR_V8F2_FORKLIFT_ARIZA_KAPALI_OK); doğrulama true,true,true,0,0 (henüz form kaydı yok, arıza açılmamış).

## V8F3 — Forklift formu amir onayı + Dijital Arşiv "Forklift" kartı (2026-12-13)
- Kararlar: formu o vardiyada planlı vardiya amiri onaylar; itirazda gerekçeyle geri gönderir (form iptal sayılır,
  operatör aynı vardiyada yeniden doldurur, iptal edilen form gerekçesiyle kayıtta kalır). Onaylanan form arşive geçer.
- Migration `20261213140000_csr_v8f3_forklift_form_onay_arsiv.sql` (yalnız ekleme): onay_durumu/onaylayan_uid/onay_zamani,
  `csr_15_forklift_kontrol_onay`, `csr_15_forklift_kontrol_listesi` (BENIM/ONAY/ARSIV).
  Arşiv rolleri: vardiya_amiri, bakim_sefi, vardiya_izleme, vardiya_sevkiyat, sistem_sahibi.
- Geri alma `supabase/rollback/20261213140000_csr_v8f3_geri_al.sql` (onaylı form varsa durur); yerelde şema birebir döndü.
- Yerel test `12_v8f3_forklift_onay.sql` 26 kontrol TAMAM (önceki senaryolar da TAMAM).
- Ekran: Forklift > "Form Onayı (N)" sekmesi (amir), operatör kartında onay/geri gönderme durumu,
  Dijital Arşiv > "Forklift kontrol formları" (`ForkliftArsiv.jsx`, görsel `forklift_kontrol.webp`). npm test 169/169, build OK.
- CANLI: yüklendi (CSR_V8F3_FORKLIFT_ONAY_ARSIV_OK); doğrulama true,true,false,3 — beklenenle aynı. Canlıda 1 deneme formu var (onay bekliyor).
- Ekran (frontend) henüz main'e alınmadı.

## V8F4 — Form onayında amir vardiyası haftalık plandan (2026-12-13, DÜZELTME)
- Hata: V8F3 "o vardiyanın amiri"ni personel_vardiyalari'ndan arıyordu; o tabloyu yalnız operatörlerin "Vardiya seç"
  düğmesi doldurur, amirler hiç yoktur → canlı denemede amir planlansa da "Onay bekleyen form yok".
- Düzeltme `20261213150000_csr_v8f4_forklift_amir_plandan.sql`: yardımcı `csr_hammadde.forklift_amir_vardiyada`
  (yayınlanmış haftalık plan: kod=vardiya, sabahta 'M' de; ya da eski tablo kaydı). onay/listesi fonksiyonları buna bağlandı.
- Yerel test `13_v8f4_forklift_amir_plan.sql` TAMAM (planda T → göremez, plan 2/1 → görür ve onaylar).
- Geri alma: V8F3'ü tekrar çalıştır + `supabase/rollback/20261213150000_csr_v8f4_geri_al.sql`; yerelde şema birebir döndü.
- CANLI: yüklendi (CSR_V8F4_FORKLIFT_AMIR_PLAN_OK).

## FORM-1 — Form kataloğu, ortak form başlığı, "Formlar" kartı (yalnız arayüz, veritabanı değişikliği yok)
- `src/formlar/formKatalogu.js`: uygulamadaki 31 form, bölüm kısaltmalı numara (ÜRT/HMD/DPL/ÇEV/BKM/YNT.FR.xxx), ilk yayın 01.01.2027.
- Otomatik revizyon: `npm run form-revizyon` alan değişikliğini imza ile algılar; 01.01.2027 sonrası revizyon no +1 ve tarih = o gün. `npm test` revizyon işlenmemiş değişikliği yakalar.
- `FormBaslik.jsx`: logo · form adı · doküman no · ilk yayın · revizyon tarihi/no.
- Ana sayfada "Formlar" kartı: tüm formların boş önizlemesi + boş formu yazdır.
- Test: npm test geçti, build tamam. Durum: daldaki (claude/handover-env-example), CANLIDA DEĞİL.

## FORM-2 — Ortak başlık ve yeni numaralar tüm ekranlarda (yalnız arayüz, veritabanı değişikliği yok)
- Kâğıt gibi doldurulan formlara logolu başlık (FormBaslik): Üretim (İş Emri, Üretim Kayıt, Hat Kontrol, Makina Kullanım, Ayrıştırma Çizelgesi + detay/yazdır penceresi), Ayrıştırma pilot formları ve Makina Kullanım, Forklift kontrol formu ve detayı, Arıtma 4 formu, Sevkiyat Formu, Sevkiyat Hazırlama Listesi.
- Liste/iş akışı ekranlarına tek satır üst bilgi (FormEtiketi): Tır indirme, Hammadde çekim, Pres taşıma, Ara mamul taşıma, Mal kabul, Stok bölgesi, Tedarikçi, Teslim, QR Çuval, BigBag, Depo stok kaydı, Günlük ortak iş emirleri, Arıza bildirimi, Günlük bakım, Vardiya planı, Fazla mesai, Rol atama, İstek/Öneri.
- Yeni kayıtlar dokuman_no / ilk_yayin_tarihi / revizyon_tarihi_no alanlarına katalogdaki değerleri yazar (taslaktaki eski değer kaydı etkilemez).
- Hat Kontrol formundaki elle yazılan "Revizyon tarihi/no" kutusu kaldırıldı (artık otomatik).
- Arşivdeki eski kayıtlar kaydedildikleri numarayla görünür. Üretim kayıt detayı numarayı katalogdan gösterir (sunucudaki kayıt fonksiyonu hâlâ eski 'ÜRT.FR.001' yazıyor; veritabanı tarafı ayrıca, onayla düzeltilecek).
- Test: npm test 174/174, build tamam; yeni test her form numarasının bir ekranda kullanıldığını ve eski üst bilgilerin kalmadığını denetler. Durum: daldaki, CANLIDA DEĞİL.

## FORM-3 — Tüm form ekranlarında logolu tam başlık (kullanıcı isteği: "bütün ekranlar iş emri gibi")
- Kısa üst bilgi satırı (FormEtiketi) kaldırıldı; aynı ekranlara İş Emri'ndeki logolu başlık (FormBaslik) panelin en üstüne kondu: Bakım (arıza, günlük bakım), Hammadde (mal kabul, bölge, tedarikçi, teslim), Forklift işleri (tır indirme, çekim, pres, ara mamul, arşiv), Depo (stok kaydı, günlük iş emirleri), QR Çuval, BigBag, Vardiya planı, Fazla mesai, Rol atama, İstek/Öneri.
- Depo stok kaydı içindeki iş emri kutusunda ikinci başlık yok (aynı formun parçası).
- Test: npm test 174/174, build tamam. Durum: daldaki, CANLIDA DEĞİL.

## CANLIYA ALINDI — 13.12.2026 (kullanıcı onayıyla)
- main = 62f430f (hızlı ileri alma; main'de daldan farklı commit yoktu). Vercel dağıtımı "success".
- Kapsam: Forklift kontrol formu ekranları (V8F1–V8F4 arayüzü), Form Onayı sekmesi, Forklift arşiv kartı, "Üst Yönetici" etiketi, Formlar kartı, form kataloğu ve tüm ekranlarda logolu form başlığı.
- Veritabanı değişikliği yok (V8F1–V8F4 daha önce canlıya yüklenmişti).

## V8G1 — Ayrıştırma çizelgesine "Ara şeffaf (kg)" (dağınık, üretime giden) — CANLIDA (14.12.2026: SQL CSR_V8G1_ARA_SEFFAF_OK; arayüz main 99c7179, Vercel success)
- Kullanıcı kararı (14.12.2026): dağınık ara şeffaf üretime gider; çıkan toplama eklenir; formda en başta.
- Canlı doğrulama (salt okuma): 5 fonksiyonun canlı tanımı yerel kopyayla md5 aynı (true x5); 5 çizelge kaydı; kolon yok.
- SQL: `supabase/migrations/20261214100000_csr_v8g1_ayristirma_ara_seffaf.sql` — kolon `ara_seffaf_kg numeric DEFAULT 0` + ayristirma_fm_onay_veri_v7 (FM V7), ayristirma_pilot_hesap_kontrol, csr_ayr_form_ilk_onay, csr_ayr_form_onayla, csr_15_fire_verimlilik. Eski taslakta alan yoksa 0 sayılır.
- Geri alma: `supabase/rollback/20261214100000_csr_v8g1_geri_al.sql` — 5 fonksiyonu canlıdaki birebir haline döndürür (md5 doğrulandı), ara şeffaf verisi girilmişse durur.
- Yerel test: tüm senaryolar + 14_v8g1 tamam; migration iki kez çalıştı.
- Arayüz: pilot çizelge, FM çizelge ve eski ekranda "Ara şeffaf" ilk alan; toplam ve arşiv detayına dahil. npm test 178/178, build tamam.
- SIRA ÖNEMLİ: önce SQL canlıya, sonra arayüz (tersi olursa onayda "toplam uyuşmuyor" hatası).

## V8G2 — QR çuval: üretim operatörünün vardiyası yayınlanmış plandan (HATA DÜZELTME) — CANLIDA (14.12.2026, CSR_V8G2_QR_VARDIYA_PLAN_OK)
- Belirti (14.12.2026): QR Çuval > KG ekle'de iş emri listesi boş.
- Sebep (V8E4 tasarım hatası): csr_qr_is_emirleri ve d_qr_kg_ekle vardiyayı aktif_vardiya() (personel_vardiyalari) ile okuyor; o tabloyu yalnız forklift/ayrıştırma operatörleri doldurabiliyor (csr_15_vardiya_sec). Canlı sorgu: bugün yalnız Davut (forklift) ve Orhan (ayrıştırma) satırı var. Yerel testte satır elle eklendiği için yakalanmadı.
- Düzeltme: `csr_hammadde.d_qr_aktif_vardiya()` = saatteki mevcut vardiya; kişi yayınlanmış planda/fazla mesaide aktifse (planli_calisma, üretim formlarıyla aynı kaynak) veya eski usul vardiya seçmişse. İki fonksiyonda tek çağrı değişir (/*V8G2*/). Yardımcı fonksiyon oturumlu kullanıcıya kapalı.
- SQL: `supabase/migrations/20261214110000_csr_v8g2_qr_vardiya_plandan.sql`; geri alma: `supabase/rollback/20261214110000_csr_v8g2_geri_al.sql` (pg_dump ile birebir doğrulandı).
- Yerel test: tüm senaryolar + 15_v8g2 tamam (plandaki operatör görür/ekler, planda olmayan göremez/ekleyemez, eski usul çalışır).

## FK-UI-1 — Presten Balya Taşıma: hangi alanın eksik olduğunu söyler; kg kutusu düzgün görünür (yalnız arayüz)
- Önceki genel uyarı ("Forklift, hedef bölge, pozitif balya adedi ve tartılmış toplam kg girin") yerine eksik alanlar tek tek yazılır (örn. "Eksik: hedef bölge kartına dokunun.").
- Tipi belirtilmemiş/ondalık girişli kutular (tartılmış kg) diğer kutularla aynı stil.
- Test: npm test 178/178, build tamam. Durum: daldaki, CANLIDA DEĞİL.

## FK-ARSIV-1 — Dijital Arşiv > Forklift > Taşıma hareketleri (14.12.2026, daldaki)
- Soru: vardiya amiri forkliftçilerin presten stok alanına götürdüğü balyaları nereden takip edecek?
- Çözüm: ForkliftArsiv iki sekme oldu: "Kontrol formları" (aynen korunur, ÜRT.FR.009) + "Taşıma hareketleri" (yeni, salt okunur).
- Veri: canlıda zaten olan `csr_15_hareket_arsivi` RPC'si (yalnız vardiya amiri + yetkili 2 şef). VERİTABANI DEĞİŞİKLİĞİ YOK.
- Filtre: üretim günü aralığı, işlem türü (varsayılan Presten taşıma), personel. Üstte tür+malzeme toplamı (sefer/balya/kg); iptal satırları kırmızı kenarlı, toplamdan düşülmez.
- Dosyalar: src/modules/Forklift/HareketArsivi.jsx, hareketKurallari.js, ForkliftArsiv.jsx, ForkliftPage.css, tests/forklift-hareket-arsivi.test.mjs
- Test: npm test 180/180, build OK, örnek veriyle ekran görüntüsü kontrol edildi.
- CANLIYA ALINDI 14.12.2026: main 480fc7f (FK-UI-1 pres uyarı düzeltmesi + FK-ARSIV-1), Vercel success.

## V8G3 — hareket arşivi yetkisi (14.12.2026, CANLIDA: CSR_V8G3_HAREKET_ARSIVI_YETKI_OK)
- Hata (canlı): Taşıma hareketleri sekmesi "permission denied for function csr_15_hareket_arsivi". Sebep: fonksiyon yalnız service_role'a açıktı; FK-ARSIV-1'de yetkiyi kontrol etmemiştim (benim hatam).
- Çözüm: supabase/migrations/20261214120000_csr_v8g3_hareket_arsivi_yetki.sql — fonksiyonu değiştirmez, yalnız `GRANT EXECUTE ... TO authenticated`. Önce fonksiyonun SECURITY DEFINER/STABLE, rol kontrollü ve yazmasız olduğunu doğrular; anon kapalı kalır.
- Geri alma: supabase/rollback/20261214120000_csr_v8g3_geri_al.sql (REVOKE).
- Yerel test 16_v8g3: canlı hata üretildi → düzeltildi; amir görür, üretim operatörü 'Yetkisiz işlem', anon kapalı. TAMAM.

## V8G4 — BigBag dolum formları + Onay Bekleyenler kartı (14.12.2026, SQL CANLIDA: CSR_V8G4_BIGBAG_DOLUM_FORMLARI_OK; arayüz daldaki)
- İstek: silodan alınan BigBag'ler günlük forma; dolum istasyonu BigBag'leri (kapanan ara ürün çuvalları dahil) vardiyalık forma; vardiya amiri VEYA yetkili depo şefi onaylasın (biri yeter). Vardiya amirinin onayları tek kartta.
- SQL: supabase/migrations/20261214130000_csr_v8g4_bigbag_dolum_formlari.sql
  - Yeni tablo csr_hammadde.bigbag_dolum_onaylari (RLS açık, doğrudan erişim yok). Yeni fonksiyonlar d_bbf_* (kapalı) + public.csr_bbf_liste / csr_bbf_detay / csr_bbf_onayla (oturumlu; içeride rol kontrolü).
  - Satırlar otomatik: bigbag_uretim_teslimleri + bigbag_kayitlari (iptaller hariç). SILO = kaynak HOMOJENİZASYON SİLOSU (günlük), DOLUM = diğerleri (vardiya).
  - Onay o anki satırların md5 imzasını saklar; satır değişirse 'Onaydan sonra değişti' + yeniden onay. Kendi doldurduğu BigBag'in formunu onaylayamaz.
  - MEVCUT TABLO/FONKSİYON DEĞİŞMEDİ; stok/depo akışı aynı.
- Geri alma: supabase/rollback/20261214130000_csr_v8g4_geri_al.sql (onay kaydı varsa durur). Yerelde: kaldırınca şema birebir aynı (pg_dump AYNI).
- Yerel test 17_v8g4: 15 kontrol TAMAM (yetki, iptal hariç, toplam, imza, idempotent onay, depo şefi onayı, DEGISTI, kendi onayı yasak, tablo erişimi yok).
- Arayüz: ÜRT.FR.014 / ÜRT.FR.015 kataloğa eklendi (33 form). src/modules/BigBagForm/*, src/modules/Onay/* ; App: "Onay Bekleyenler" kartı (vardiya amiri + depo şefi), Dijital Arşiv > BigBag dolum formları.
- npm test 184/184, build OK, örnek veriyle ekran görüntüsü kontrol edildi.
- CANLIYA ALINDI 14.12.2026: main 134daec (V8G4 arayüzü: Onay Bekleyenler kartı, ÜRT.FR.014/015, arşiv), Vercel success.

## V8G5 — İnsan Kaynakları kartı: İzin Talep Formu İK.FR.004 (14.12.2026, SQL CANLIDA: CSR_V8G5_IK_IZIN_OK; arayüz daldaki)
- Kağıt form (İK.FR.004, kullanıcı fotoğrafı) birebir: personel bilgileri, izin türü (9 seçenek), başlangıç/bitiş tarih-saat, gün/saat süre (günlük/saatlik izin dahil), dönüş, gerekçe, iletişim, ekler; Onay: 1) Yönetici 2) Mali ve İdari İşler 3) Nihai durum (Onaylandı/Reddedildi/Revize).
- 13.12 kararlarıyla onay yolu (rolle): mekanik/elektrik_bakim→bakim_sefi; aritma_operatoru→aritma_sefi; bakim_sefi/aritma_sefi/vardiya_amiri→üst yönetim (vardiya_izleme|vardiya_sevkiyat); insan_kaynaklari→vardiya_izleme tek adım; diğer herkes→vardiya_amiri; son onay insan_kaynaklari. Kendi talebine karar yok; ret/revize gerekçeli; revizede personel düzeltip yeniden gönderir.
- Varsayım (kullanıcıya bildirildi): üst yönetimin kendi izni → diğer üst yönetim rolü, sonra İK.
- SQL: supabase/migrations/20261214140000_csr_v8g5_ik_izin_talepleri.sql — yeni şema csr_ik (izin_talepleri, izin_gecmisi; RLS açık, şemaya doğrudan erişim yok) + public.csr_izin_profilim / csr_izin_kaydet / csr_izin_karar / csr_izin_listesi. Mevcut nesne değişmez.
- Geri alma: supabase/rollback/20261214140000_csr_v8g5_geri_al.sql (kayıt varsa durur). Yerelde pg_dump AYNI.
- Yerel test 18_v8g5: 28 kontrol TAMAM.
- Arayüz: src/modules/IK/* ; ana sayfada "İnsan Kaynakları" kartı (herkes; onaycılara bekleyen sayısı); Onay Bekleyenler'e "İzin talepleri" satırı; İstek/Öneri'den "İzin Talebi" seçeneği kaldırıldı (eski kayıtlar ayrı adımda silinecek). Katalog 34 form (İK bölümü).
- npm test 189/189, build OK, örnek veriyle ekran görüntüsü kontrol edildi.
- CANLIYA ALINDI 14.12.2026: main 7c89ab5 (V8G5 arayüzü: İnsan Kaynakları kartı, İK.FR.004, İstek'ten İzin Talebi kaldırıldı), Vercel success.

## V8G6 — Amir/şef/üst yönetim izni tek adım (14.12.2026, CANLIDA: CSR_V8G6_IZIN_UST_YONETIM_TEK_ADIM_OK, güncellenen bekleyen talep 1)
- Kullanıcı kararı (canlı denemede): vardiya amirinin izni Seçil Hanım/Ulaş Bey onaylayınca biter, İK (Gülcan Hanım) adımı yok.
  Aynı kural üst yönetimin ilk onay verdiği tüm talepler için: bakim_sefi, aritma_sefi, vardiya_amiri, vardiya_izleme, vardiya_sevkiyat.
  Diğer personel değişmedi (amir/şef → İK).
- SQL: supabase/migrations/20261214150000_csr_v8g6_izin_ust_yonetim_tek_adim.sql — yalnız csr_ik.d_onay_yolu + bu rollerin ILK_ONAY bekleyen taleplerinden İK adımı kaldırılır. Arayüz değişmedi (tek adım zaten destekli).
- Geri alma: supabase/rollback/20261214150000_csr_v8g6_geri_al.sql. Yerel test 19_v8g6: 6 kontrol TAMAM.

## V8G7 — Uygunsuzluk Formu KYS.FR.010 (SQL: CANLIDA 14.12.2026 — CSR_V8G7_UYGUNSUZLUK_OK; UI: CANLIDA f7e9e60, Vercel success)
- Kararlar (14.12.2026): tüm personel doldurur (İstek/Öneri sayfası → "Uygunsuzluk bildir"). Vardiya amiri ONAYLAR (Kalite'ye gider) veya DÜZELTME İSTER (gerekçeli; personel düzeltip yeniden gönderir). Amir REDDEDEMEZ. Değerlendirme + Sonuç (Kabul/Red/Şartlı Kabul) + DÖF Gerekli/Gereksiz + DÖF No: `kalite` rolü (Yıldız Büyüktürk). Kimse kendi formuna karar veremez.
- SQL: `supabase/migrations/20261214160000_csr_v8g7_uygunsuzluk_formu.sql` — yeni şema `csr_kys` (uygunsuzluklar, uygunsuzluk_gecmisi, rapor_sayac; RLS açık, doğrudan erişim yok). Rapor No kağıttaki biçimde AAYYYY-sıra (ör. 122026-1), ay içinde sıralı. RPC'ler: csr_uyg_profilim, csr_uyg_kaydet, csr_uyg_amir_karar (ONAYLA/DUZELTME), csr_uyg_degerlendir, csr_uyg_listesi (BENIM/BEKLEYEN/TUMU). Tümünü görebilen: kalite, vardiya amirleri, üst yönetim, sistem sahibi. Mevcut hiçbir nesne değişmedi. Beklenen sonuç: `CSR_V8G7_UYGUNSUZLUK_OK`.
- Geri alma: `supabase/rollback/20261214160000_csr_v8g7_geri_al.sql` (kayıt varsa durur).
- Yerel test: `supabase/test-local/20_v8g7_uygunsuzluk.sql` — 36 kontrol TAMAM; migration 2 kez çalıştırıldı; geri alma kayıt varken durdu; geri alma sonrası şema (pg_dump) AYNI.
- UI: `src/modules/Uygunsuzluk/*` (form, 2 sayfalık yazdırılabilir detay, amir onay / düzeltme, kalite değerlendirme, listeler). İstek/Öneri sayfasına kart; Onay Bekleyenler'e "Uygunsuzluk formları" satırı ve sayaç; İstek kartında amir/kalite için bekleyen sayısı; kalite rolünün İstek menüsü yoksa ayrı "Uygunsuzluk Formu" kartı. Katalog: KYS.FR.010 (yeni bölüm KYS — Kalite Yönetim Sistemi), 35 form.
- Testler: npm test 194/194, build OK.
- Kontrol (canlı, salt okuma): İstek menüsü kapalı personel sorgusu → 0 satır; herkes İstek sayfasını görüyor.
- Düzeltme (kullanıcı isteği): Uygunsuzluk ayrı kutu yerine İstek sayfasındaki "Bildirim Türü" kartlarının yanında kart olarak (dokununca form açılır). "+ Yeni Bildirim Oluştur" başlığı görünmüyordu, rengi düzeltildi. npm test 194/194, build OK. CANLIDA 883a84c (Vercel success).
- Karar (14.12.2026): vardiya amirinin açtığı formu diğer vardiya amirlerinden biri onaylar (kullanıcı: "BÖYLE KALSIN"); değişiklik yok.
- Açık nokta: Yıldız Hanım kendi formunu değerlendiremez (tek kalite kullanıcısı) — kendisi form açarsa amir onayından sonra bekler; kim değerlendirecek kullanıcıya soruldu.


## V8G8 — Mal Kabul (HMD.FR.001) Kalite onayı (SQL: CANLIDA — CSR_V8G8_MAL_KABUL_KALITE_OK, başlangıç 2026-12-14 14:32:42 UTC; UI: CANLIDA 3484bfd, Vercel success)
- İnceleme (14.12.2026): mal kabul formunu vardiya amiri / Melik Başak doldurur; son onay (csr_15_mal_kabul_onayla, yetki 'menu_onay') vardiya amiri / Melik Başak / sistem sahibi. Kalite (uid 56def887… = YILDIZ BÜYÜKTÜRK, canlı sorguyla doğrulandı) yalnız görür + tedarikçi yönetir; onay vermiyordu.
- Karar (kullanıcı: "b"): son onaydan SONRA ek olarak Yıldız Hanım da onaylasın.
- Etki analizi: kalite onayı stok kullanımını ENGELLEMEZ (malzeme son onayla kullanıma açılmaya devam eder; Yıldız Hanım yokken üretim durmasın). Mevcut tablo/fonksiyon/yetki değişmedi.
- SQL: `supabase/migrations/20261214170000_csr_v8g8_mal_kabul_kalite_onayi.sql` — yeni tablolar csr_hammadde.mal_kabul_kalite_onaylari, mal_kabul_kalite_ayar (başlangıç zamanı: yalnız bundan sonra son onayı verilen kayıtlar bekleyene düşer). RPC: csr_mkk_liste (BEKLEYEN: kalite; TUMU: kalite + son onay yetkilileri), csr_mkk_onayla (kalite; TAMAMLANDI/REDDEDİLDİ; tekrar çağrıda çift kayıt yok). Beklenen: `CSR_V8G8_MAL_KABUL_KALITE_OK`.
- Geri alma: `supabase/rollback/20261214170000_csr_v8g8_geri_al.sql` (onay kaydı varsa durur).
- Yerel test `supabase/test-local/21_v8g8_mal_kabul_kalite.sql`: 15 kontrol TAMAM; 2 kez çalıştırma; geri alma durdu (kayıt varken); pg_dump AYNI.
- UI: Hammadde Stok → "Kalite onayı (n)" sekmesi (kalite: not + "Kalite onayı ver"; amir/Melik: "Kalite onayları" izleme). Kalite rolüne Hammadde kartında bekleyen sayısı. npm test 197/197, build OK.

## Planlanan V8H — Üretim formları iş emri başına (14.12.2026 inceleme)
- Sorun (kullanıcı): aynı gün 2. iş emri açıldı; Üretim formları hep 1. iş emriyle açılıyor. İki iş emri de 1.EXTRUDER / 1.YIKAMA. Kullanıcı: bir hatta aynı anda tek iş emri olur; 1. kapatılır (is_emirleri.uretim_aktif=false) sonra 2. açılır. Hem art arda hem farklı hat durumu olabilir (C).
- Kök neden: Üretim formları her yerde (operatör, form, gün, vardiya) = TEK form. form_taslaklari PK (kullanici_uid, form_kodu, uretim_gunu, vardiya); form_onay_kayitlari bekleyen unique index aynı 4 kolon; form_onay_akis_kontrol (ONAYLANDI/BEKLIYOR/DUZELTME aynı anahtar), form_onaya_gonder, csr_15_taslak_test, csr_bigbag_uretim_kaydet (taslağı gün+vardiya ile okur), bigbag_form_mutabakat ("vardiyadaki tüm BigBag formda olmalı"). UI: UretimOnay.open() taslak varsa iş emri seçtirmez.
- Canlı = yerel doğrulandı: 90 ilgili fonksiyonun md5'i karşılaştırıldı; 81 aynı, 8 yalnız CRLF farkı, bigbag_form_mutabakat canlı metni alındı → boşluk dışında aynı. Yerel test ortamı canlının kopyası.
- Etkilenen fonksiyonlar (form_taslaklari): csr_15_taslak_test, public.csr_15_taslak (Ayrıştırma/Bakım da kullanır, davranışı değişmemeli), form_duzeltme_taslak, taslak_vardiya_kontrol. (form_onay_kayitlari): form_onay_akis_kontrol, form_onay_zincir_kontrol, form_onaya_gonder, form_yeniden_onaya_gonder, form_duzeltme_*, form_uretim_aktar_test, form_uretim_amir_karar_test, uretim_nihai_guvenlik_guard, bigbag_form_mutabakat, csr_bigbag_uretim_kaydet, csr_bigbag_operator_satirlari, csr_bigbag_uretim_kg_duzelt, bigbag_amir_duzeltebilir, csr_b5_numune_kaydet, d_qr_form_onayli (zaten is_emri_no ile), csr_uretim_api.
- Tasarım taslağı: form_taslaklari'na is_emri_id (Üretim dışı formlar 0, davranış aynı); form_onay_kayitlari'na veriden hesaplanan is_emri_id (generated, tetikleyici çalıştırmadan); anahtar/kilit/kontroller + iş emri. bigbag_uretim_teslimleri.is_emri_no zaten var → mutabakat iş emrine göre. API iş emri verilmezse eski davranış (tek taslak) — geçiş sırasında eski ekran bozulmaz. d_bakiye/d_ara_dogrula'ya dokunulmayacak. Yerelde tam test sonrası adım adım canlı.
- Durum (14.12.2026 mesai sonu): inceleme bitti, SQL yazılmadı, canlıya hiçbir şey gönderilmedi. Yöntem: V8E1'deki gibi metin yaması (beklenen satır tam 1 kez bulunmazsa durur). Ek bulgular: form_duzeltme_taslak (taslağı gün+vardiya ile okur/yazar, ON CONFLICT 4 kolon), form_yeniden_onaya_gonder ve form_duzeltme_yapabilir (aynı vardiyada BEKLIYOR/ONAYLANDI kontrolü), form_onay_zincir_kontrol (düzeltme aynı iş emri olmalı), uretim_nihai_guvenlik_guard (vardiyada tek ONAYLANDI), form_uretim_aktar_test (vardiyadaki tüm BigBag kontrolü, 2 yer), uretim_nihai_veri_dogrula zaten form başına tek iş emri doğruluyor (değişmeyecek). public.csr_15_taslak Ayrıştırma/Bakım için useVardiyaTaslak.js'ten çağrılıyor — davranışı aynı kalmalı (is_emri_id=0). Geçici çözüm: operatör formu 1. iş emriyle gönderip 2. iş emri miktarlarını açıklamaya not eder.

## V8H — Üretim formları iş emri başına (16.12.2026, YEREL TEST TAMAM, canlıya gönderilmedi)
- Migration: supabase/migrations/20261216100000_csr_v8h_uretim_formu_is_emri.sql (token CSR_V8H_IS_EMRI_FORM_OK). Geri alma: supabase/rollback/20261216100000_csr_v8h_geri_al.sql (token CSR_V8H_GERI_ALINDI; aynı vardiyada birden fazla iş emri taslağı/formu varsa DURUR).
- Tablolar: form_taslaklari.is_emri_id (Üretim dışı ve eski taslak 0; PK + is_emri_id; CHECK veri ile tutarlı). form_onay_kayitlari.is_emri_id GENERATED (d_form_emir(form_kodu,veri)); bekleyen onay indeksi ve sürüm kısıtı + is_emri_id.
- Yardımcılar: d_form_emir, v8h_ayni_no, v8h_ayni_veri (kimlik yoksa iş emri no; Üretim dışı form her zaman aynı), v8h_satir_slot (BigBag satırından taslak). İstemciye kapalı.
- 17 fonksiyon metin yamasıyla (/*V8H...*/): csr_15_taslak_test (+p_is_emri_id), public.csr_15_taslak (hep slot 0), form_onaya_gonder (+p_is_emri_id), form_onay_akis_kontrol, form_onay_zincir_kontrol, uretim_nihai_guvenlik_guard, form_yeniden_onaya_gonder, form_duzeltme_yapabilir, form_duzeltme_taslak, bigbag_form_mutabakat, form_uretim_aktar_test, csr_bigbag_uretim_kaydet, csr_bigbag_uretim_kg_duzelt, csr_bigbag_operator_satirlari (+is_emri_no), bigbag_amir_duzeltebilir, csr_b5_numune_kaydet, csr_uretim_api (is_emri_id parametresi, liste is_emri_id/is_emri_no, yeni 'taslaklar'). CRLF gövdeler korunur.
- Ek düzeltme (bulgu): form_uretim_aktar_test "Forma bağlanmamış BigBag" kontrolü QR ara ürün BigBag'lerini de sayıyordu (V8E1 mutabakatta dışlamıştı, burada unutulmuş) → operatör vardiyada QR çuvalı DOLDU yaptıysa üretim formu onayı takılabiliyordu. Artık ARA ÜRÜN hariç.
- d_bakiye / d_ara_dogrula'ya dokunulmadı. Ayrıştırma/Bakım taslak davranışı aynı.
- Yerel test: 22_v8h_is_emri_formlari.sql 39 kontrol TAMAM (aynı hatta art arda 2 iş emri, farklı hatta eşzamanlı, BigBag, onay, düzeltme zinciri, eski ekran, Ayrıştırma). V8H olmadan aynı test "2. iş emri ayrı taslak" adımında BAŞARISIZ (sorun doğrulandı). Tüm testler 270/270 (normal sıra ve V8H önce uygulanmış sıra). Migration iki kez çalıştı. Geri alma iki kez çalıştı, pg_dump şema AYNI; veri varken DURDU.
- Arayüz: src/modules/Uretim/isEmriSecimi.js + UretimOnay.jsx: aktif iş emirleri + gönderilmemiş taslaklar aday; birden fazlaysa seçim; taslak/onaya gönder is_emri_id ile; BigBag listesi ve makine süresi iş emrine göre. Sunucu eskiyse ('taslaklar' yok) eski davranış. npm test 204/204, build OK.
- Canlı sırası: önce SQL (kullanıcı çalıştırır), sonra arayüz (main push, onayla).
- 16.12.2026 canlı 1. deneme: HATA "csr_15_taslak_test icinde 1. beklenen metin 0 kez bulundu" → hiçbir şey değişmedi (BEGIN..COMMIT, hata ile geri döndü). Neden: Windows panosundan yapıştırınca satır sonları CRLF oluyor; çok satırlı aranan metinler canlı fonksiyondaki LF ile eşleşmedi. Ayrıca yamadaki CRLF yedek yolu dosyaya ham kontrol karakteri olarak yazılmıştı. Düzeltme: aranan/yeni metinlerden CR atılıyor (chr(13)), gövde CRLF ise ona çevriliyor; dosyada ham CR yok. Yerelde dosya CRLF'e çevrilip çalıştırıldı: eski dosya aynı hatayı verdi, yenisi iki kez OK, geri alma OK ve şema AYNI. Tüm testler tekrar TAMAM.
- 16.12.2026 V8H SQL CANLIDA: CSR_V8H_IS_EMRI_FORM_OK, is_emirli_taslak 19, is_emirli_onay 15 (ön sorgudaki 19/15 ile aynı: tüm Üretim kayıtları kendi iş emri slotunda). Arayüz henüz canlıda değil (eski ekran eski davranışla çalışmaya devam eder).
- 16.12.2026 V8H arayüz CANLIDA: main b62476e, Vercel success (npm test 204/204, build OK). Üretim formları iş emri başına açılıyor.

## V8I — BigBag müşteri iadesi + KARANTİNA (SQL: CANLIDA 16.12.2026 — CSR_V8I_IADE_OK, iade 0, karantina 0; UI: CANLIDA 081346f, Vercel success)
- İstek: İade gelen (bizim sattığımız) BigBag'i Melik abi / vardiya amirleri kabul eder, bölgeye koyar; Yıldız Hanım karar verir (normal stok / karantina / Agromel), sistem uygular, depo aksiyonu alır. Yarım iade de olur.
- SQL: `supabase/migrations/20261216120000_csr_v8i_bigbag_iade.sql` (token `CSR_V8I_IADE_OK`), geri alma `supabase/rollback/20261216120000_csr_v8i_geri_al.sql` (`CSR_V8I_GERI_ALINDI`; iade kaydı veya KARANTİNA BigBag varsa DURUR).
  - Yeni tablo `csr_hammadde.bigbag_iadeleri` (istemciye kapalı), işlem içi izin tablosu `v8i_iade_izni`, API `public.csr_iade_api(islem, veri)`: yetki / aday / liste / kabul / karar / tamamla.
  - Yetki: kabul + tamamla = rol depo_sefi veya vardiya_amiri; karar = rol kalite.
  - TAM iade: kendi kaydı KARANTINA (müşteri/satış tarihi iade kaydına alınır). YARIM iade: satılan kayıt SATILDI kalır, dönen kg için yeni BigBag `SERINO-I1` (kaynak `İADE`) KARANTINA.
  - Guard yamaları (yalnız işaretli parça, beklenen metin 1 kez yoksa hiçbir şey değişmez): satış guard (KARANTINA geçerli; giriş/çıkış yalnız iade işlemiyle), Agromel guard (kalite kararıyla), BigBag düzenleme guard (iade işleminde bölge), vardiya planı guard (yalnız kalite kararı vardiya dışında da verilebilir).
  - d_bakiye / d_ara_dogrula'ya dokunulmadı. Sevkiyat yalnız DEPO SEVK aldığı için karantina otomatik dışarıda.
- UI: Ana sayfada "BigBag İadeleri" kartı (depo şefi, vardiya amiri, kalite; API yoksa gizli). Depo listesinde KARANTİNA rozeti (elle durum seçimi yok), detayda uyarı, ana sayfada KARANTİNA kartı ve grafikte mor dilim.
- Testler: yerel DB 318/318 (yeni test 23: 50 kontrol; tam/yarım iade, korumalar, vardiya dışı kalite kararı, Agromel kararı, yeni sistem BigBag bölge değişimi, dolum istasyonu kimlik koruması). Migration 2 kez; CRLF (Windows yapıştırma) ile de çalıştı; geri alma 2 kez, şema AYNI; veri varken geri alma DURDU. npm test 207/207, build OK.
- Canlı ön kontrol: yetki alacaklar MELİK BAŞAK (depo_sefi), YILDIZ BÜYÜKTÜRK (kalite), ALİ KARAOĞLU, KEREM ALTINTAŞ, MUSTAFA AYAN (vardiya_amiri); hepsi sisteme girebilir.

## V8J — Sevkiyat formu Kalite onayı → stok onayla düşer (SQL: CANLIDA 16.12.2026 — CSR_V8J_SEVKIYAT_ONAY_OK, eski form 2, onaylı akış form 0; UI: CANLIDA 4255d90, Vercel success)
- İstek: "Sevkiyat formu kaydedilince Yıldız Hanımın onayına gitsin, onayından sonra stok azalsın." "Sevkiyatı tamamla kalksın." Onaylayan: Yıldız (kalite) + üst yönetim (vardiya_izleme, vardiya_sevkiyat).
- Neden: Eski akışta form (DPL.FR.004) yalnız belgeydi; stok yalnız listeden "Sevkiyatı tamamla" ile düşüyordu. Deneme listesi tamamlanmadığı için BigBag'ler DEPO SEVK kaldı ve iade alınamadı.
- SQL: `supabase/migrations/20261216140000_csr_v8j_sevkiyat_kalite_onayi.sql` (token `CSR_V8J_SEVKIYAT_ONAY_OK`), geri alma `supabase/rollback/20261216140000_csr_v8j_geri_al.sql` (`CSR_V8J_GERI_ALINDI`; onay akışına girmiş form varsa DURUR).
  - `sevkiyat_formlari` yeni kolonlar: seri_nolar, liste_id, toplam_kg, onay_durumu (NULL = eski form; ONAY_BEKLIYOR/ONAYLANDI/REDDEDILDI), gönderen/onaylayan, onay zamanı, red gerekçesi.
  - Trigger `csr_v8j_sevk_form_guard`: yeni form her dolu satırda CSR numarası ister, BigBag DEPO SEVK + teslim alınmış + başka bekleyen formda değil olmalı; onay alanlarını sunucu doldurur (istemci "ONAYLANDI" yazamaz). Gönderilen form değiştirilemez, onaylı form silinemez.
  - API `public.csr_sevkiyat_onay_api`: yetki / liste / onayla / reddet. Onayla: BigBag'ler SATILDI (müşteri = firma, satış tarihi = bugün, geçmişe kayıt), bağlı liste Tamamlandı.
  - Vardiya planı guard'ına yalnız onay işlemi için muafiyet (V8I parçasının önüne, işaretli).
  - `csr_sevkiyat_tamamla` istemci yetkisi kaldırıldı (fonksiyon duruyor; geri almada yetki geri verilir).
- UI: Sevkiyat formunda satırda CSR no + ✕ temizle, firma zorunlu (müşteri listesi), buton "Kalite Onayına Gönder". Ana sayfada "Sevkiyat Onayı (n)" kartı (kalite + üst yönetim; API yoksa gizli): BigBag tablosu, uygunluk uyarısı, Onayla / Reddet (gerekçe). Arşivde "Sevkiyatı tamamla" kaldırıldı; formlarda onay rozeti ve detayda onay bilgileri. DPL.FR.004 imzası güncellendi (ilk yayın öncesi, revizyon sayılmadı).
- Testler: yerel DB 349/349 (yeni test 24: 31 kontrol). Migration 2 kez, CRLF ile de; geri alma 2 kez şema AYNI; veri varken DURDU. npm test 209/209, build OK.
- Canlıya geçişte dikkat: SQL'den hemen sonra arayüz yayınlanmalı (eski arayüzdeki form kaydı CSR no göndermediği için reddedilir, "Sevkiyatı tamamla" yetki hatası verir).
- Canlı ön kontrol: onaylayacaklar YILDIZ BÜYÜKTÜRK (kalite), SEÇİL SOYLU (vardiya_izleme), ULAŞ BİNGÖL (vardiya_sevkiyat); hepsi yetki planında.

## V8K — İş emri açılınca herkese bildirim (UI: CANLIDA ef2fdce, Vercel success; SQL: CANLIDA 16.12.2026 — CSR_V8K_IS_EMRI_BILDIRIM_OK, alıcı 28, telefonu açık 2)
- İstek: "Vardiya amiri iş emri oluşturunca tüm personele bildirim gitsin." Seçim: sisteme kayıtlı herkes (açan hariç); zil + telefon bildirimi.
- SQL: `supabase/migrations/20261216160000_csr_v8k_is_emri_bildirimi.sql` (token `CSR_V8K_IS_EMRI_BILDIRIM_OK`), geri alma `supabase/rollback/20261216160000_csr_v8k_geri_al.sql` (`CSR_V8K_GERI_ALINDI`).
  - `is_emirleri` AFTER INSERT trigger `csr_v8k_is_emri_bildirim` → `csr_hammadde.v8k_is_emri_bildir()`: `csr_yetki.atamalar` içindeki herkese (açan hariç) `public.csr_bildirimler` satırı (olay `is_emri`, başlık "Yeni iş emri: L-.. · ürün · hat · tarih").
  - Mevcut `CSR_Telefon_Bildirim` trigger'ı telefon bildirimini gönderir. Bildirim yazılamazsa iş emri yine kaydedilir (alt blok + WARNING). Arıza bildirimleri, RLS, iş emri korumaları değişmedi.
- Uygulama: `api/csr-push.js` iş emri bildiriminde başlığı gönderir (arıza metni aynı); `public/sw.js` gelen metni gösterir; Bildirim Merkezi'nde "İş emri bildirimi" etiketi, bakım butonu yalnız arızada.
- Testler: yerel DB 355/355 (yeni test 25: 6 kontrol). Migration 2 kez + CRLF; geri alma 2 kez, şema AYNI. npm test 211/211, build OK.
- Not: Telefona düşmesi için her kişinin Bildirim Merkezi → Ayarlar → "Telefon bildirimini aç" demiş olması gerekir; açmayanlar zilde görür.

## V8L — BigBag detayına laboratuvar analiz görseli + KOKU / GAZ (SQL: CANLIDA 16.12.2026 — CSR_V8L_ANALIZ_GORSELI_OK, ekleyebilenler: EBRAR YILMAZ (laboratuvar), MUSTAFA AYAN (vardiya_amiri); UI: CANLIDA d1edb19, Vercel success)
- Ek istek: "Ebrar'ın veri girdiği yere koku ve gaz parametreleri: yok / hafif / var." Yeni kolonlar `koku`, `gaz` (NULL veya YOK/HAFIF/VAR, CHECK); yalnız laboratuvar girer (aynı trigger). Detayda iki seçim kutusu; geçmişe "Koku: - → HAFIF". DPL.FR.001 kataloğuna eklendi.
- İstek: "Ebrar kendi bilgilerini girerken BigBag detayına ekstra bir görsel ekleyebilsin." Depo'nun numune fotoğrafı aynen kalır; laboratuvar ikinci, ayrı bir görsel ekler.
- SQL: `supabase/migrations/20261216180000_csr_v8l_analiz_gorseli.sql` (token `CSR_V8L_ANALIZ_GORSELI_OK`), geri alma `supabase/rollback/20261216180000_csr_v8l_geri_al.sql` (`CSR_V8L_GERI_ALINDI`; analiz görseli olan BigBag varsa DURUR).
  - Yeni kolon `bigbag_kayitlari.analiz_gorsel` + tekil dosya indeksi. Trigger `csr_v8l_analiz_gorsel_guard`: yalnız laboratuvar listesi (csr_03c_lab_guard ile aynı 2 kişi) ekler/değiştirir/kaldırır; dosya numune ile aynı kurallar (kendi yüklemesi, JPEG/WebP, ≤2,5 MB, depoda var, numune dosyasıyla aynı olamaz).
  - `csr_v8d_numune_okuma_izinli` yaması (`/*V8L:okuma*/`): BigBag'i görebilen analiz görselini de görür. Numune kuralları, RLS, d_bakiye/d_ara_dogrula değişmedi.
- UI: BigBag detayında "LABORATUVAR ANALİZ GÖRSELİ" bölümü (görsel varsa herkes görür; laboratuvar çeker/değiştirir/kaldırır, Kaydet ile birlikte MFI/kül gibi kaydolur, geçmişe "Analiz görseli eklendi"). Kolon yoksa bölüm gizli; kurulum sırası serbest.
- Testler: yerel DB 368/368 (yeni test 26: 14 kontrol). Migration 2 kez + CRLF; geri alma 2 kez + CRLF, şema AYNI; veri (görsel / koku) varken DURDU. npm test 214/214, build OK.

## V8M — Mal kabul sipariş no: yurt içi otomatik (1, 2, 3…), yurt dışı elle (SQL: CANLIDA 16.12.2026 — CSR_V8M_SIPARIS_NO_OK, seq 1 kullanılmadı, mevcut 10 kayıt; sayaç 1'den (kullanıcı kararı, eski deneme numaraları 1,2,12 kalır); UI: CANLIDA d1edb19, Vercel success)
- İstek: "Hammadde kabul yaparken sipariş numarası kendi atasın, 1'den başlayıp +1; yurt dışı ise manuel girilsin."
- SQL: `supabase/migrations/20261216200000_csr_v8m_siparis_no_otomatik.sql` (token `CSR_V8M_SIPARIS_NO_OK`), geri alma `supabase/rollback/20261216200000_csr_v8m_geri_al.sql` (`CSR_V8M_GERI_ALINDI`; otomatik numara almış kayıt varsa DURUR).
  - Sıra `csr_hammadde.mal_kabul_siparis_seq` (1'den), kolon `siparis_no_otomatik`. Trigger `csr_v8m_siparis_no`: yurt içinde istemci değeri yok sayılır, sıradaki numara yazılır; yurt dışında numara zorunlu (boşluk temizlenir). Otomatik numara sonradan değiştirilemez; yurt dışı numarası düzeltilebilir. Başlangıç kayıtları ve mevcut kayıtlar değişmez. Mal kabul RPC'si, RLS, LOT koruması değişmedi.
- UI: Yeni mal kabulde yurt içinde sipariş no kutusu kilitli ("Otomatik verilir"), "Yurt dışı giriş" işaretlenince zorunlu elle giriş. Arşiv tablosunda "Sipariş no" sütunu. HMD.FR.001 kataloğu güncellendi (ilk yayın öncesi).
- Testler: yerel DB 375/375 (yeni test 27: 7 kontrol). Migration 2 kez + CRLF; geri alma 2 kez + CRLF, şema AYNI; veri varken DURDU. npm test 214/214, build OK.
- Satılanlar kartı isteği: Depo → Liste'de "SATILAN ÜRÜNLER" kartı zaten var; kullanıcı "geç" dedi, değişiklik yapılmadı.

## Depo BigBag Listesi giriş ekranı sadeleştirildi (16.12.2026, UI: CANLIDA 84b7c38, Vercel success)
- İstek: "Çok karmaşık, daha güzel bir şey yapabilir miyiz?" (Depo → BigBag Listesi → "Hangi listeyi görmek istiyorsunuz?")
- Yeni `src/modules/Depo/ListeSecimi.jsx`: üstte sade durum kutuları (Depoda / Satılan / Agromelden beslenen / Karantina varsa / Tümü; büyük sayı + kg), altta "Ürüne göre" satırları yalnız kaydı olan ürünler, kg'a göre sıralı, oran çubuğu ile. Kaydı olmayan ürünler "Kaydı olmayan ürünler (n)" ile açılır. Filtre davranışı (durum/ürün seçimi) aynı; yalnız görünüm değişti. Veritabanı değişikliği yok.
- Test: npm test 214/214, build OK, örnek veriyle bilgisayar ve telefon görünümü kontrol edildi.

## Depo Ana Sayfa sadeleştirildi (16.12.2026, UI: CANLIDA 690b904, Vercel success)
- Kullanıcı Depo Ana Sayfa ekran görüntüsü gönderdi (önceki "çok karmaşık" isteğinin devamı).
- Yeni `src/modules/Depo/DepoOzet.jsx`: tek "Depodaki stok" kartı (kg + BigBag, listeye gider), "Depodaki ürünler" (yalnız depoda olan, kg'a göre sıralı çubuklar; ürüne basınca ürün listesi), "Tüm kayıtların durumu" (tek şerit + Depoda/Satılan/… açıklamaları, basınca o durum listesi). Eski iki kart, 11 ürün çipi, sütun grafiği ve halka grafik kaldırıldı (DepoGrafikleri.jsx dosyası duruyor). Silo kartı ve günlük iş emirleri aynı. Veritabanı değişikliği yok.
- Test: npm test 214/214, build OK, örnek veriyle bilgisayar/telefon görünümü kontrol edildi.

## Depo Ana Sayfa: üretimden teslim bekleyen BigBag'ler (16.12.2026, UI: CANLIDA 1e6e88f, Vercel success)
- İstek: "Ana sayfada üretimden sırada bekleyenleri, teslim bekleyen BigBag'leri görse iyi olmaz mı?"
- DepoOzet'e turuncu "Üretimden teslim bekleyen: n BigBag · kg" kartı: en yeni 8 BigBag (CSR no, ürün, hat, üretim günü, kg); satıra basınca BigBag detayı açılır; teslim yetkisi olanda "Teslim al ›" teslim sekmesine götürür. Veri mevcut `csr_b5_stok_durumlari` sonucundan (listede "Teslim bekliyor" rozetiyle aynı kaynak); bekleyen yoksa veya okunamazsa kart görünmez. Veritabanı değişikliği yok.
- Test: npm test 214/214, build OK, örnek veriyle telefon görünümü kontrol edildi.

## BigBag detayı: analiz görseli laboratuvar kutusuna taşındı (16.12.2026, UI: CANLIDA bbc7478, Vercel success)
- `DepoPage.jsx`: "ANALİZ GÖRSELİ" bölümü, numune fotoğrafının altından alınıp "🔬 LABORATUVAR ANALİZ BİLGİLERİ" kutusunun içine, KOKU/GAZ'ın altına konuldu. Davranış/yetki aynı (yalnız sayfa yerleşimi).
- `tests/v8l-analiz-gorseli.test.mjs`: görselin lab kutusu içinde ve DURUM'dan önce olduğu kontrol ediliyor.
- Test: npm test 214/214, build OK. Veritabanı değişikliği yok.

## Hammadde sayfası başlık rengi (16.12.2026, UI: CANLIDA f69da72, Vercel success)
- Sorun: telefon/bilgisayar koyu temadaysa `index.css` h2 rengini neredeyse beyaz (#f3f4f6) yapıyor; Hammadde sayfasındaki beyaz kutulardaki başlıklar ("Yeni mal kabul" vb.) görünmüyordu.
- `HammaddePage.css`: `.hs-page h2` için sabit koyu yeşil renk (#164e36). Sadece renk; davranış değişmedi.
- Test: npm test 214/214, build OK.

## V8N: Vardiya belgeleri — vardiya sonu amir onayı → Dijital Arşiv (17.12.2026, SQL CANLIDA: CSR_V8N_VARDIYA_BELGELERI_OK, başlangıç 2026-12-16; UI CANLIDA 8a8ff9a, Vercel success)
- Kullanıcı kararı: vardiya sonu onay; onaydan sonra kayıt değişirse form yeniden onaya düşer (revizyon 00, 01…);
  forklift taşıma + BigBag teslim → o vardiyanın amiri; depo stok kaydı → depo şefi. Mal kabul / sevkiyat zaten tek tek onaylı (sonraki adım: günlük yazdırma).
- SQL `20261217100000_csr_v8n_vardiya_belgeleri.sql`: `csr_hammadde.vardiya_belgeleri` (onaylı kopya + md5 parmak izi, değiştirilemez/silinemez),
  `vardiya_belge_ayar` (bekleyenler kurulum gününden başlar, en çok 31 gün), `public.csr_vardiya_belge_api` (yetki/bekleyenler/canli/onayla/arsiv/belge).
  Canlı iş tablolarına dokunmaz (tetikleyici/kolon yok). Amir kontrolü `forklift_amir_vardiyada` (yayınlanan plan) ile.
  Depo stok formunda satış/bölge/sayım/laboratuvar değişiklikleri formu yeniden açmaz; kg/ürün/seri değişikliği açar.
- Geri alma `rollback/20261217100000_csr_v8n_geri_al.sql`: onaylı belge varsa DURDU (kontrol işlem içinde).
- Arayüz: mevcut "Onay Bekleyenler" sayfasında "Vardiya sonu formları" bölümü (amir / depo şefi; kart sayacına eklendi, ayrı kart yok — kullanıcı isteği), Dijital Arşiv > "Vardiya belgeleri" (form başlıklı, Yazdır).
  Forklift formu kâğıt numaralarına bölünür: ÜRT.FR.010/011/012/013 (+ diğer hareketler). BigBag teslim DPL.FR.002, depo stok DPL.FR.001.
- Test: yerel 405/405 (test 28: 30 kontrol), rollback AYNI, CRLF AYNI, veri varken DURDU; npm test 218/218, build OK.

## V8O: Canlı Akış (17.12.2026, SQL CANLIDA: CSR_V8O_CANLI_AKIS_OK, 8 kişi görebilir; UI CANLIDA b607274, Vercel success)
- İstek: fabrikada gün içinde olan her şey saat sırasıyla tek ekranda (iş emri → forklift → ayrıştırma → üretim → BigBag → depo …).
- Kim görür: vardiya amiri, depo şefi, kalite, vardiya izleme/sevkiyat, sistem sahibi (kullanıcı kararı). Operatörler görmez.
- SQL `20261217120000_csr_v8o_canli_akis.sql`: yalnız OKUYAN `public.csr_canli_akis(jsonb)` + 4 yardımcı. Tablo/kolon/tetikleyici yok, kayıt değiştirmez.
  Kaynaklar: iş emri, forklift hareketleri, ayrıştırma gönderim/teslim + çizelge/makina, üretim/ayrıştırma form gönderim/onay, QR çuval kg,
  BigBag doldu/teslim/dolum formu onayı, BigBag işlem geçmişi (depo, laboratuvar → Kalite), mal kabul + kalite onayı, sevkiyat formu + onayı,
  iade, arıza/müdahale/kapanış, günlük bakım, forklift kontrol formu, arıtma, uygunsuzluk, vardiya belgesi onayı. İstek/öneri ve izin talepleri girmez.
  Varsayılan son 2 gün, en çok 7 gün geriye, en çok 300 olay.
- Geri alma `rollback/20261217120000_csr_v8o_geri_al.sql` (yalnız fonksiyonları kaldırır).
- Arayüz: ana sayfada "Canlı Akış" kartı → gün gün zaman çizelgesi, kategori filtresi, 30 sn'de bir yenilenir (sayfa görünürken), yeni gelenler sarı, "Daha eski olaylar".
- Canlı ön kontrol: 22 BigBag eski biçimli son_islem_zamani → ön eleme bunları her zaman tarar (test eklendi).
- Test: yerel 419/419 (test 29: 14 kontrol), rollback AYNI, CRLF AYNI; npm test 222/222, build OK.

## Ana sayfa kart görselleri (17.12.2026, main a733446; Vercel "Deployment rate limited — retry in 24 hours" → canlı site henüz eski görsellerde)
- İstek: aynı görseli kullanan kartlar kendi işine uygun görsel alsın.
- Yeni SVG'ler (`public/csr-menu/`): canli-akis, iade, onay, ik, vardiya, sevk-onay, uygunsuzluk, arsiv-kart. Formlar ve Bildirim Merkezi kendi görselinde kaldı.
- `App.jsx`: yalnız kartların `gorsel` yolları değişti (arşiv kategori ekranındaki arsiv.webp yedeği aynen kaldı).
- Test: npm test 222/222, build OK.

## 16.12.2026 — Ana sayfa kart tasarımı v2
- Kullanıcının verdiği mockup'a göre 16 kart: kart başına renk geçişi, beyaz kutusuz büyük görsel, büyük başlık.
- Dosyalar: public/csr-menu/v2/*.webp, src/csr-kartlar.css, src/components/MenuKart.jsx, App.jsx (css import).
- Arıtma, Sevk Onayı, Uygunsuzluk eski görünümünde kaldı (mockup'ta yok).
- npm test 222/222, build OK. Branch'te; Vercel toplu deploy bekliyor.
- Ek: Arıtma, Sevkiyat Onayı, Uygunsuzluk kartlarına aynı tarzda yeni görsel (public/csr-menu/v2/*.svg) ve renk.
- Tüm kart açıklamaları programın işleyişine göre yenilendi (menuKartlari.js + App.jsx). npm test 222/222, build OK.

## 16.12.2026 — Onay Bekleyenler sayfası yeni görünüm
- Üstte özet (toplam bekleyen + kategori çipleri, dokununca bölüme kayar), bölüm başlıkları simgeli ve okunur renkte (önceden beyaz üstüne beyazdı).
- "Diğer onaylar" renkli kutucuklar + bekleyen rozeti (bekliyor / bekleyen yok / ekranda gör).
- VardiyaOnayPanel'e isteğe bağlı onSayi eklendi (davranış aynı). Dosyalar: OnayMerkezi.jsx, onayMerkezi.css, VardiyaOnaySayfasi.jsx, test v8n.
- npm test 222/222, build OK. Branch'te; Vercel toplu deploy bekliyor.

## 16.12.2026 — Kalite kartı, iade Depo içine
- Ana sayfaya "Kalite" kartı (src/modules/Kalite/KalitePage.jsx, görsel public/csr-menu/v2/kalite.svg): Uygunsuzluk Formu (KYS.FR.010) + karar yetkisi olana BigBag iade kararı.
- Ana sayfadaki ayrı "Uygunsuzluk Formu" ve "BigBag İadeleri" kartları kaldırıldı; İstek / Öneri içindeki uygunsuzluk kutusu kaldırıldı.
- Depo ekranına "BigBag İadeleri" sekmesi (csr_iade_api yetkisi olana). Kalite rolü Depo'ya girmese de Kalite kartından karar verir.
- Sunucu/SQL değişikliği yok. npm test 225/225 (yeni tests/kalite-karti.test.mjs), build OK. Branch'te.

## 16.12.2026 — Görünüm: ortak sekme menüsü + arşiv görselleri
- src/csr-tema.css: tüm modül sekme menüleri tek tarz (simgeli kutucuk, seçili olan yeşil geçişli; telefonda simge solda, 2 sütun).
  Uygulanan yerler: Üretim, Depo, Ayrıştırma, Forklift, Hammadde, İK, Uygunsuzluk (class csr-sekme-bar). Davranış değişmedi.
- Ayrıştırma sekmelerine simge; "Yeni form akışı" notu küçük bilgi kutusu oldu.
- Dijital Arşiv: BigBag dolum, Vardiya belgeleri, Arıtma kartlarına kendi görselleri (public/csr-archive/*.svg); arşiv başlığında CSR logosu.
- tests/arsiv-gorselleri.test.mjs svg eşlemeye ve yeni arşiv türlerine göre güncellendi. npm test 225/225, build OK. Branch'te.

## 16.12.2026 — Formlarda Çuval No gösterimi
- Sorun: aynı gün iki BigBag "1" görünüyordu (CSR000085 kaynak ARA ÜRÜN #1, CSR000086 kaynak DOLUM İSTASYONU #1). Veri doğru: günlük no (üretim günü, kaynak) başına sayılır (uq_bigbag_tarih_kaynak_no).
- Çözüm (yalnız görünüm, kullanıcı onayı): Çuval No sütununda CSR seri no büyük, altında "#1 · Ara ürün" gibi günlük no + kaynak.
  BigBag Dolum formları (BigBagDolumFormlari.jsx) ve vardiya Depo stok formu (VardiyaBelgeGorunum.jsx). Yardımcı: src/components/bigbagNo.js.
- SQL/numaralandırma değişmedi. npm test 227/227 (yeni tests/bigbag-no.test.mjs), build OK. Branch'te.
- Ek: "Ara Ürün QR" ayrı sütunu kaldırıldı; QR no yalnız olan satırda Çuval No hücresinin altında "QR: ..." (kullanıcı onayı). Test güncellendi, 227/227.

## 17.12.2026 — Claude yetenekleri (skills) projeye eklendi
- Kullanıcı isteği: sosyal medyadaki 5 skill paketi. İncelendi; 2'si kuruldu (.claude/skills, uygulamaya etkisi yok, Vercel'e gitmez):
  - karpathy-guidelines (multica-ai/andrej-karpathy-skills, MIT): kod yazarken dikkat kuralları.
  - ui-ux-pro-max (nextlevelbuilder/ui-ux-pro-max-skill, MIT): arayüz tasarım rehberi; yerel CSV arama betiği, ağ erişimi yok. Test klasörü alınmadı.
- Kurulmayanlar: everything-claude-code (1092 skill, 1415 betik, hook'lar), superpowers (oturum başı hook, zorunlu iş akışları), mattpocock/skills (TypeScript odaklı). Gerekçe: incelenemeyecek kadar büyük / iş akışını değiştiren hook'lar.

## Depo Haritası (17.12.2026) — yalnız arayüz, SQL yok
- Depo > "Depo Haritası" sekmesi: DEPO 1 (B1 118 + B2 88) ve DEPO 2 (B1 152 + B2 74) kare düzeni; dolu kare ürün grubunun rengiyle (urunRengiGetir, Depo Ana Sayfa ile aynı), boş gri; Sevkiyata ayrıldı = 🚚 + kesikli turuncu çerçeve, Kontrol gerekli = ⚠ + kırmızı çerçeve; kareye dokununca içindeki BigBag ve Detay.
- Konum kodu mevcut `bigbag_bolgesi` alanına yazılır: `D1-B1-13-C` (depo-bölge-kolon numarası-sıra harfi; karede `13-C`). Eski `D1-B1-13/03` yazımı da okunur. Yeni Giriş ve BigBag detayında "Haritadan seç" (yalnız boş kareler seçilir). Bir kareye tek BigBag; kontrol arayüzde, veritabanında değil.
- Durum: DOLU = DEPO SEVK; SEVKİYATA AYRILDI = DEPO SEVK + kayıtlı sevkiyat listesinde; KONTROL = KARANTINA veya aynı karede 2+ BigBag. SATILDI / AGROMELDEN BESLEME haritada sayılmaz. Eski serbest yazımlı bölgeler "Haritada yeri olmayan" listesinde.
- Dosyalar: src/modules/Depo/depoHaritasi.js, DepoHaritasi.jsx, depoHaritasi.css; DepoPage.jsx, App.jsx (context'e `kayitlar`). Test: tests/depo-haritasi.test.mjs; 234/234, derleme hatasız. Canlı: dalda, deploy bekliyor.
- Düzeltme (17.12.2026): App.jsx sekme koruması (`izinli`) `harita` ve `iade` sekmelerini tanımıyordu; tıklayınca Depo Ana Sayfa'ya atıyordu (iade hatası 13b2dc4'ten beri dalda). İkisi eklendi; DepoPage'deki her sekmenin izin listesinde olduğunu kontrol eden test eklendi. 235/235.

## Toplu canlı yayın (17.12.2026, kullanıcı onayıyla) — UI CANLIDA 71dfb20, Vercel success (csr-plastic + csr-plastic-sgfx)
- main a733446 → 71dfb20 (14 commit, fast-forward). Önceki rate limit kalkmıştı (dal önizlemeleri success). npm test 235/235.
- Giden: kart tasarımı v2 + görseller, Kalite kartı, BigBag iadeleri Depo sekmesi, Onay Bekleyenler, ortak sekme menüsü, arşiv görselleri, dolum formu Çuval No, Depo Haritası + sekme düzeltmesi.
- V8P SQL dosyası main'de ama canlı veritabanına UYGULANMADI (taslak; Vercel SQL çalıştırmaz).

## Depodaki hazır BigBag (eski stok) girişi (17.12.2026) — UI dalda, SQL yok
- İstek: depodaki gerçek BigBag'ler elle girilecek; bazılarında bilgi eksik, eski iş emri sistemde yok.
- Yeni Giriş'te iki mod: "Üretimden yeni BigBag" (eskisi gibi) / "Depodaki hazır BigBag". Hazır modda kaynak `ESKİ STOK (DEVİR)`, günlük iş emri listesi kullanılmaz, iş emri elle (doğrulanmaz), filtreler elle, üretim tarihi boşsa bugün.
- Neden yeni kaynak adı: DB `bigbag_silo_kontrol` HOMOJENİZASYON SİLOSU'nda silodan düşer ve DOLUM İSTASYONU + iş emrinde is_emirleri doğrulaması ister; `bigbag_uretim_kimlik_guard` DOLUM İSTASYONU'nda üretim bağlantısı ister. Diğer kaynak adları "manuel depo kaydı" yolundan geçer. Sevkiyat: üretim teslimi olmayan kayıt `ESKI_SISTEM` → sevkiyata hazır.
- Lot no sevkiyat formunda is_emirleri'nden dinamik okunur: eski iş emirleri sonradan sisteme eklenince kendiliğinden gelir.
- Test: tests/eski-stok-giris.test.mjs; 238/238, build OK.
- Deneme temizliği ADIM 1: supabase/operations/08_Deneme_Temizlik_Envanter.sql (sadece okur; yerel Postgres'te örnek şemayla denendi). Kullanıcı kararları: tüm deneme BigBag/sevkiyat/iade silinecek, CSR no CSR000001'den başlayacak.

## Deneme verisi temizliği — CANLIDA UYGULANDI (17.12.2026)
- Kullanıcı kararları: tüm işlem verileri silinsin (BigBag, sevkiyat, iade, üretim formları, iş emirleri, mal kabul, tedarikçiler, silo/ara ürün, QR çuvalların hepsi, bakım, İK, KYS, bildirimler); vardiya planı yalnız bu hafta (14.12) ve sonrası kalsın; siloda mal yok.
- Korunan: csr_yetki (atamalar/roller), ayar tabloları, bolgeler (42), d_urun_kodlari, forkliftler, forklift şablonu, csr_push_cihazlar, bigbag_teslim_yetkileri, csr_test_arsivi.
- supabase/operations/10_Deneme_Temizlik_Sil.sql: tek transaction; varlık kontrolü; csr_yedek_20261217 şemasına yedek; yalnız AÇIK trigger'ları geçici kapatıp aynı modla geri açar (canlıda bilerek kapalı csr_15e4_planli_operasyon_guard dokunulmaz, önce/sonra listesi aynı değilse geri alır); TRUNCATE (CASCADE yok) RESTART IDENTITY; sayaçlar kendi START değerine (CSR 1, QR 1, sipariş 1, iş emri 201 → L-201-YYYY); lock_timeout 10s; ikinci çalıştırmada durur.
- Yerel test (V7 şema + migration'lar, örnek veri): ilk sürüm ayristirma_fm_personelleri FK'sına takıldı (eklendi) ve tüm trigger'ları açacaktı (düzeltildi). Son sürüm: silinenler 0, bolgeler korundu, plan 2026-12-14/21 kaldı, kapalı trigger listesi aynı (22), sayaçlar CSR=1 iş emri=201.
- Canlı ilk deneme (17.12.2026): 23503 hatası — vardiya_plan_gecmisi.hafta → haftalik_vardiya_planlari.hafta FK; plan önce silinmeye çalışılıyordu. Transaction geri alındı (canlıda değişiklik yok). Düzeltme: kısmi silme sırası geçmiş → plan → personel. Yerelde eski haftaya bağlı geçmiş satırıyla tekrar test edildi: plan 2026-12-14/21, geçmiş 2026-12-14 kaldı, BigBag 0, kapalı trigger listesi aynı.
- Canlı ikinci çalıştırma (17.12.2026): CSR_DENEME_TEMIZLIK_OK — bigbag/iş emri/mal kabul/silo giriş/QR 0; bolgeler 42, atamalar 28; vardiya planı 1, personel vardiya 2 kaldı; yedek tablo 88 (84 sil + 3 kısmi + sayaclar; önceki "89" beklentisi sayım hatasıydı); sayaçlar csr_seri_seq 1, d_qr_cuval_no_seq 1, is_emri_numara_seq 201, mal_kabul_siparis_seq 1. Storage dosyaları silinmedi.

## Eski stokta BigBag no elle (17.12.2026) — UI dalda, SQL 11 kullanıcıda
- İstek: hazır BigBag girişinde çuvaldaki BigBag numarası elle yazılabilsin.
- Engel: DB trigger csr_00b_bigbag_otomatik_no (bigbag_otomatik_numara) her INSERT'te numarayı sayaçtan veriyordu.
- supabase/operations/11_Eski_Stok_BigBag_No_Elle.sql: yalnız kaynak 'ESKİ STOK (DEVİR)' ve numara doluysa korunur; sayaç GREATEST ile en az o numaraya çekilir; diğer kaynaklar aynen otomatik. Canlı fonksiyon md5 V7 ile aynı değilse değişmez. ACL/SECURITY DEFINER korunur.
- Yerel test: elle 5 → 5, boş → 6, elle 2 → 2, başka kaynakta 99 → 1 (yok sayıldı), aynı gün tekrar 5 → uq_bigbag_tarih_kaynak_no hatası (UI'da anlaşılır mesaj).
- UI: hazır modda alan "BİGBAG NO (ÇUVALDAKİ)", boşsa otomatik. 239/239, build OK.
- Canlı 1. deneme: sürüm kontrolü durdurdu (değişiklik yok). Sebep: canlı fonksiyon V7 ile aynı, yalnız satır sonları CRLF (md5 f582a80c…, 767 karakter). Kontrol \r atılarak karşılaştıracak şekilde düzeltildi; yerelde CRLF sürümle denendi: OK, ikinci çalıştırmada durur.
- CANLIDA UYGULANDI (17.12.2026): CSR_11_OK, security_definer true, trigger O.

## Canlı yayın a3cb8c0 (17.12.2026 10:41 UTC)
- Kullanıcı yerelde denedi, onayladı. main 71dfb20 → a3cb8c0 (fast-forward). İçerik: hazır BigBag (eski stok) modu + BigBag no elle, temizlik SQL dosyaları/notları. 239/239, build OK. Vercel iki proje success.

## BigBag etiketi 60x40 mm termal baskı (17.12.2026) — CANLI f4898a4
- Kullanıcı: termal etiket yazıcısı, 60x40 mm. Önceden @page yoktu; etiket ekran ölçüsüyle (320px, QR 160px) basılıyordu, 40 mm'yi aşıyordu.
- src/modules/Depo/etiketBaski.js: yazdırırken ayrı baskı kopyası (QR SVG kopyalanır, CSR no / ürün / NET KG), @page 60mm 40mm margin 0, QR 30 mm; stil yalnız etiket basılırken eklenir (sevkiyat listesi/formu baskısı etkilenmez); afterprint+1.5 sn sonra temizlenir. Ekrandaki etiket aynı.
- Test: Chromium PDF tek sayfa 169.9x113.0 pt (=60x40 mm), yazılar taşmıyor. tests/etiket-60x40.test.mjs; npm test/build OK.

## Telefon kamerasıyla QR (17.12.2026) — CANLI f4898a4
- QR zaten link (?seri=). Değişiklik: link window.location.origin yerine sabit QR_ADRES (https://csr-plastic-nine.vercel.app, kullanıcı onayladı; VITE_QR_ADRES ile değişebilir) — yerelden basılan etikette localhost yazmasın.
- ?seri= ile açılınca (depoIzin.qr) BigBag bilgi kartı (detay modalı) açılır; önceden ekleme yetkilide Yeni Giriş formu kopyalanarak açılıyordu. Bulunamazsa bildirim.
- Not: csrKoduNormalizeEt kısa sayıyı CSR+4 hane yapar (1 → CSR0001); yeni numaralar CSR000001 ise elle '1' araması tutmayabilir — ayrıca bakılacak.
- tests/qr-telefon.test.mjs; 242/242, build OK.
- Canlıya alındı: kullanıcı onayı (PC başında değil, 'kendin canlıya ver'), main a3cb8c0 → f4898a4, Vercel iki proje success 12:25 UTC. Gerçek yazıcıda ilk baskı henüz bekleniyor.

## BigBag guard "permission denied for schema csr_hammadde" (17.12.2026) — SQL 12 CANLIDA
- Belirti: Alperen QR ile açılan kartta yeni numune fotoğrafı kaydedince 'İşlem reddedildi … permission denied for schema csr_hammadde' (Supabase log 12:29–12:30, 3 PATCH 403; bağlam csr_14b6b_bigbag_guard line 101).
- Kök neden: SECURITY INVOKER trigger fonksiyonları IF ifadesinin tamamını planlar; ifadede csr_hammadde.* geçince authenticated (şemada USAGE yok) hata alır, kısa devre/CASE fark etmez. V8I yamalarıyla csr_14b6b_bigbag_guard (bölge), csr_03c3b_satis_guard (durum), csr_03c3a_agro_guard (agromel) ve eski numune IF'i etkilendi → Depo kartında foto/konum/kg/ürün, durum değişikliği ve AGROMELDEN BESLEME herkes için hata veriyordu. Yerelde birebir üretildi.
- supabase/operations/12_BigBag_Guard_Sema_Izni.sql: bigbag_guard tam yeniden yazım (canlı md5 6dfb37b6 kontrolü, canlı kaynak execute_sql ile okundu), satış/agro guard tek satır metin yaması (adet=1 ve ACL kontrolü). csr_hammadde çağrıları iç içe IF'e alındı; yalnız current_user=postgres (SECURITY DEFINER bağlamı) iken değerlendirilir. Yetki kuralları aynı; yetkisizde artık anlaşılır mesaj.
- Yerel test (supabase/test-local/12_guard_sema_izni_test.sql, canlı guard kaynağıyla): ÖNCE 8/8 'permission denied for schema'. SONRA Alperen foto/bölge OK, Ebrar foto OK, Ebrar bölge ve forklift foto anlaşılır redde, genel kg+bölge, SATILDI, AGROMEL OK.
- Not: canlıda execute_sql'in bir çağrısı kullanıcı tarafından reddedildi (PC başında değil); bundan sonra canlı SQL'i kullanıcı çalıştırır.
- CANLIDA UYGULANDI (17.12.2026 ~12:55 UTC): kullanıcı açıkça 'direkt düzeltip canlıya ver' dedi (depoda bekliyorlardı); Claude Supabase execute_sql ile çalıştırdı. Sonuç CSR_12_OK, guard_definer false, yamali_guard 2, guard ACL {postgres=X,service_role=X}.

## KYS.FR.012 Hammadde Kabul Etiketi (17.12.2026) — dalda, canlı değil, SQL yok
- Kullanıcı: Kalite kartına; etiket bölgelere asılıyor, veriler mal kabulden otomatik.
- src/modules/Hammadde/KabulEtiketi.jsx (etiketVerisi: tarih, tedarikçi, sipariş, LOT, balya, cins·oran, miktar, KABUL/ŞARTLI, bölge = stok sahasında aynı LOT'lu bölgeler, Onay kg = net kg), A4 yatay baskı (yalnız etiket basılır). KabulEtiketiPanel: Kalite kartı kutusu (mevcut csr_15_mal_kabulleri_balyali_oku yetkisiyle; RET hariç). Mal kabul arşivi detayında da 'Kabul etiketi' düğmesi.
- Katalog: KYS.FR.012 eklendi (36 form), form-revizyon imzası işlendi. Üst bilgi sistem standardı (ilk yayın 01.01.2027), kâğıttaki 11.11.2024/Rev 001 değil.
- Test: tests/kabul-etiketi.test.mjs; 244/244, build OK; Chromium PDF tek sayfa A4 yatay.

## 17.12.2026 — KYS.FR.014 Numune Gönderim + KYS.FR.036 Durum Bildirim (SQL 13 + UI)
- SQL: supabase/operations/13_KYS_Formlari_FR014_FR036.sql (yalnız csr_kys'e yeni tablolar kys_formlar/kys_form_gecmisi/kys_form_sayac + 5 RPC csr_kys_form_*; mevcut tablolara dokunmaz). Yerel test: supabase/test-local/13_kys_formlari_test.sql → 24/24 beklenen sonuç.
- FR.014: depo/sevkiyat/vardiya/kalite doldurur → Kalite onaylar ya da düzeltme ister (gerekçe zorunlu), sahibi düzeltip yeniden gönderir. 5 ürün satırı, BigBag no yazınca ürün/iş emri/üretim tarihi/kg otomatik. Fotoğraf: tarayıcıda küçültülmüş JPEG (≤5 adet), kayıtta saklanır, listede gelmez. Belge no NG-YYYYMM-nnn.
- FR.036: vardiya/şefler/kalite/İK bildirir → Kalite/İK/sistem sahibi değerlendirir (sonuç, sorumlu, hedef tarih, Açık/Tamamlandı; kapanış tarihi otomatik). Belge no DB-YYYYMM-nnn.
- UI: Kalite kartında iki yeni kutu (yetkiye göre görünür, bekleyen rozetli), src/modules/KysForm/*. Katalog 38 form. npm test 249/249, build OK.
- CANLI: SQL 13 kullanıcı çalıştırdı (CSR_13_OK, 5 RPC, RLS açık). main 4e0eda2 push → Vercel iki proje success.

## 17.12.2026 — SQL 14: KYS form yetkileri kullanıcının istediği gibi + FR.012 etiket onayı
- FR.014: doldurur depo (operatör/şef/lojistik) + vardiya amirleri; onaylar Yıldız (kalite), Ulaş (vardiya_sevkiyat), Seçil (vardiya_izleme), Cem (depo_lojistik). Kendi formunu onaylayamaz.
- FR.036: doldurur vardiya amirleri, bölüm şefleri, Yıldız, Seçil, Ulaş, Gülcan; değerlendirir kalite/İK (kendi bildirimini değil). FR.014 Yıldız da doldurur.
- FR.012: Melik (depo_sefi) + vardiya amirleri "Kalite onayına gönder" (bölge düzenlenebilir); Yıldız onaylar/düzeltme ister; yazdırma yalnız onaydan sonra, etikette "Onaylayan" yazar. Mal kabul başına tek etiket (benzersiz indeks). Hammadde arşivindeki etiket yalnız önizleme.
- Yerel test supabase/test-local/14_kys_yetkileri_test.sql 18/18. npm test 251/251, build OK.
- CANLI: SQL 14 kullanıcı çalıştırdı (CSR_14_OK). UI main'e verilmedi; kullanıcı: "en son hepsini beraber alacağız".

## 17.12.2026 — SQL 15: KYS.FR.006 Uygun Olmayan Malzeme Kontrol Formu
- Doldurur: vardiya amirleri, Melik (depo_sefi), Yakup (ayristirma_sefi), Yıldız (kalite), Ulaş (vardiya_sevkiyat). Karar: Yıldız (kendi formu dahil) → Kabul (olduğu gibi kullan) / Red (zayi) / Şartlı kabul (yeniden işlem ya da ürün kodu değişikliği + yeni kod) ya da düzeltme ister.
- Rapor no AY/YIL/SIRA (12/2026/1, her ay 1'den). Bölümler işaretlenir, DÖF no elle. Kararı onaylayanlar (Ulaş, Yıldız, Seçil) basılı formda; Yıldız satırına sistem onayı yazılır.
- Yerel test supabase/test-local/15_kys_fr006_test.sql 15/15. Katalog 39 form. npm test 252/252, build OK. Kalite kartında yeni kutu.
- CANLI: SQL 15 kullanıcı çalıştırdı (CSR_15_OK). UI dalda, toplu deploy bekliyor.

## 17.12.2026 — SQL 16: İK.FR.048 Şikâyet Kayıt Formu
- Tüm personel doldurur (İK kartı → "📝 Şikâyet Kayıt Formu") → vardiya amiri "yapılacak işlem" yazıp onaylar (kendi şikâyetini değil) → Gülcan (İK) ya da Seçil (vardiya_izleme) "sonuç" yazıp onaylar → ARŞİV. Her aşamada düzeltme istenebilir.
- Gizlilik: yalnız şikâyet sahibi, vardiya amirleri, İK, Seçil, sistem sahibi görür (Kalite görmez). No SK-YYYYMM-nnn. Etik kurul onayı basılı formda boş imza satırı.
- Yerel test supabase/test-local/16_ik_fr048_test.sql 17/17. Katalog 40 form. npm test 253/253, build OK.
- CANLI: SQL 16 kullanıcı çalıştırdı (CSR_16_OK). UI dalda, toplu deploy bekliyor.

## 17.12.2026 — SQL 17: KYS.FR.020 Kontrol Onay Formu
- Ay sonu klasör kontrolü: Yıldız (kalite) klasör + ay seçer, 5 kontrol maddesi, sonuç Uygun/Uygunsuz, hatalı form satırları (tarih / iş emri / not) → Ulaş (vardiya_sevkiyat, Operasyon Müdürü) onaylar / düzeltme ister. Aynı klasör+ay için tek form. No KO-YYYYMM-nnn.
- Yerel test supabase/test-local/17_kys_fr020_test.sql 9/9. Katalog 41 form. npm test 254/254, build OK.
- CANLI: SQL 17 kullanıcı çalıştırdı (CSR_17_OK). UI dalda, toplu deploy bekliyor.

## 17.12.2026 — SQL 18: KYS.FR.035 Satın Alınan Malzeme/Ürün Giriş Kontrol Formu
- Doldurur: Furkan (bakım şefi), Kubilay (arıtma şefi), vardiya amirleri, Melik (depo şefi), Yakup (ayrıştırma şefi). Karar: Yıldız (kalite) Kabul / Şartlı kabul / Red ya da düzeltme. Sistem önerisi: zorunlu doküman eksik → şartlı, fiziksel uygunsuz → red.
- Alanlar: tedarikçi, belge no, birim, malzeme, kategori, SKT, seri no, depolama; 4 doküman satırı (gerekli/var/no-tarih/uygunluk); 7 fiziksel kontrol satırı. No SA-YYYYMM-nnn.
- Yerel test supabase/test-local/18_kys_fr035_test.sql 10/10. Katalog 42 form. npm test 255/255, build OK.
- CANLI: SQL 18 kullanıcı çalıştırdı (CSR_18_OK). UI dalda, toplu deploy bekliyor.

## 17.12.2026 — SQL 19: İDA.FR.001 Duyuru Formu + giriş penceresi
- Duyuru yapar: Ulaş, Seçil, Yıldız, Gülcan, şefler, vardiya amirleri, sistem sahibi (onaysız yayın). İK kartı → "📢 Duyurular" (arşiv, yeni duyuru, yazdır, yayından kaldır, okuyan sayısı).
- Yayındaki okunmamış duyuru uygulamaya giren herkesin önüne pencere olarak çıkar (main.jsx DuyuruPenceresi, 5 dk'da bir ve sekmeye dönünce yeniler); "Okudum" → bir daha çıkmaz. Yayın bitiş tarihi geçince çıkmaz.
- Tablolar csr_kys.duyurular / duyuru_okuma (RLS açık, yalnız RPC). Yerel test supabase/test-local/19_duyuru_test.sql 13/13. Katalog 43 form. npm test 256/256, build OK.
- CANLI: SQL 19 kullanıcı çalıştırdı (CSR_19_OK). UI dalda, toplu deploy bekliyor.

## 17.12.2026 — SQL 20: Duyuru telefon bildirimi
- csr_duyuru_yayinla: yayınlanınca (yapan hariç) tüm personele public.csr_bildirimler satırı (olay 'duyuru', başlık "📢 Duyuru: …") → mevcut CSR_Telefon_Bildirim trigger'ı → /api/csr-push telefon bildirimi + zil. Hata duyuruyu engellemez.
- api/csr-push.js: 'duyuru' olayında başlık gösterilir. Zil: 📢 simgesi, "Duyuru · DY-…", bakım düğmesi yok.
- Duyuru penceresinde cihazda telefon bildirimi kapalıysa "Telefon bildirimini aç" düğmesi (canlıda 28 kişiden 3'ü açık).
- Yerel test supabase/test-local/20_duyuru_bildirim_test.sql OK. npm test 257/257, build OK. api değişikliği main deploy ile canlıya çıkar.
- CANLI: SQL 20 kullanıcı çalıştırdı (CSR_20_OK, 28 alıcı, telefonu açık 3). api/csr-push.js + UI toplu deploy bekliyor.

## 17.12.2026 — İSG.FR.005 İş Kazası Bildirim Formu (SQL 21 + UI)
- SQL 21 (`21_ISG_FR005_Is_Kazasi.sql`): form no KZ-YYYYMM-nnn. Dolduran: vardiya amirleri, şefler, İK, Seçil Hanım, Yıldız Hanım. Onaylayan: İK (Gülcan), Seçil, Yıldız; kendi formunu onaylayamaz. Onayda SGK bildirim tarihi/saati kaydedilir. Gizli: yalnız dolduran + onaylayanlar görür.
- Yerel test `supabase/test-local/21_isg_fr005_test.sql` 13/13.
- UI: `IsKazasiFormu.jsx` + `isgKurallari.js` (alan listesi), KysFormPage'e eklendi; ana sayfada yeni "İSG" kartı (yetkisi olanlara, bekleyen sayısıyla). Katalog 44 form (bolum ISG). npm test 258/258, build OK.
- SQL 21 CANLIDA (CSR_21_OK).

## 17.12.2026 — İSG.FR.007 Ramak Kala Olay Bildirim Formu (SQL 22 + UI)
- SQL 22: tüm personel doldurur → vardiya amiri onayı (AMIR_ONAYI; amir kendi doldurduysa atlanır) → İSG değerlendirmesi (Gülcan/Seçil/Yıldız: risk Düşük/Orta/Yüksek, acil faaliyet, düzeltici/önleyici faaliyet satırları, araştırma gerekli mi) → ONAYLANDI. Kendi formunu onaylayamaz. Görünürlük: dolduran + amirler + İSG onaylayanları. No RK-YYYYMM-nnn. Yerel test 14/14.
- UI: RamakKalaFormu.jsx, İSG kartı artık menü (IsgPage): Ramak Kala (herkes) + İş Kazası (yetkililer). Katalog 45. npm test 259/259, build OK.
- SQL 22 CANLIDA (CSR_22_OK).

## 17.12.2026 — TOPLU CANLI DEPLOY
- Kullanıcı onayıyla dal main'e alındı: 4e0eda2..4d85ed3 (fast-forward, 20 commit). npm test 259/259, build OK. Vercel csr-plastic + csr-plastic-sgfx: success.
- 17.12.2026: İSG kartına görsel (public/csr-menu/v2/isg.svg: baret + uyarı üçgeni + ilk yardım) ve turuncu kart rengi.

## 17.12.2026 — KYS.FR.010 Uygunsuzluk: termin ile atama (SQL 23 + UI)
- SQL 23: Kalite (Yıldız) formu Ulaş / Seçil / Furkan / Kubilay / vardiya amirlerinden birine termin + not ile atar (ATANDI). Atanan kişiye zil + telefon bildirimi (olay 'uygunsuzluk').
- Atanan "yaptığı faaliyeti" yazıp tamamlar → Kaliteye döner (bildirim). Termin dolunca form kendiliğinden Kalite bekleyenlerine düşer ("SÜRE DOLDU"). Kalite kapatır ya da ek termin verir (kişi değiştirilebilir, ek termin sayısı tutulur). Termin dolmadan kapatma yok (sorumlu tamamlamadıysa).
- Yerel test 23_uyg_atama_test.sql 15/15. UI: UygunsuzlukDetay (atama/ek termin/sorumlu paneli), liste durumunda sorumlu + termin, zil/push metni. npm test 259/259, build OK.
- SQL 23 CANLIDA (CSR_23_OK, 0 kayıt, atanabilir 7 kişi).
- 17.12.2026: Uygunsuzluk kalite paneli sadeleştirildi: önce 'Ne yapılacak?' (Sorumluya ata / Değerlendir ve kapat), yalnız seçilen bölüm görünür.

## 17.12.2026 — Dijital Arşiv taraması: her form için klasör (SQL 24 + UI)
- Tarama: Canlıda açık kayıt yok (yalnız 1 kapalı uygunsuzluk, 1 duyuru). Eksik: yeni formların hiçbiri Dijital Arşiv'de değildi; KYS listeleri son 200 kayıtla sınırlıydı.
- Eklenen arşiv klasörleri: KYS.FR.006/012/014/020/035/036, KYS.FR.010 uygunsuzluk (KAPANDI), İK.FR.048 şikâyet, İSG.FR.005/007, İK.FR.004 izin, İDA.FR.001 duyuru, BigBag iadeleri (sonuçlanan, 400 gün), mal kabul kayıtları (Hammadde arşivi).
- Yetki: tümünü görebilen tümünü, diğerleri yalnız kendi sonuçlanmış formlarını görür (sunucu kuralı).
- SQL 24 csr_kys_form_arsiv(form, başlangıç, bitiş): yalnız sonuçlanmış formlar, en fazla 1 yıl aralık, 2000 kayıt. Yerel test 24_kys_arsiv_test.sql 11/11. SQL 24 yoksa ekran son 200 kayıttan süzer.
- npm test 259/259, build OK.

## 17.12.2026 — Çıkmaz sokak taraması: İptal / Red (SQL 25 + UI) ve yazdırma
- Bulgu: "Düzeltme istendi" denen form dolduran düzeltmezse sonsuza kadar açık kalıyordu; yanlış/mükerrer formu kapatmanın yolu yoktu (KYS/İK/İSG formları, uygunsuzluk, izin revize).
- SQL 25: csr_kys_form_iptal (dolduran geri çeker / o aşamadaki onaylayan reddeder; DUZELTME'deki form da reddedilebilir) → IPTAL; csr_uyg_iptal → IPTAL; csr_izin_geri_cek → REDDEDILDI ("Talep sahibi geri çekti"). Gerekçe zorunlu. Arşiv sorgusu IPTAL'i içerir. Yerel test 25_iptal_test.sql 14/14.
- UI: form detayında "Geri çek / Reddet" kutusu, iptal bilgisi yazdırılan formda görünür; arşivde iptaller de listelenir. Yazdır düğmesi eklendi: iade arşivi, mal kabul detayı. npm test 259/259, build OK.
- SQL 24 CANLIDA (CSR_24_OK, 0/0).
- SQL 25 CANLIDA (CSR_25_OK, açık kys 0 / uygunsuzluk 0 / izin 0).
- 17.12.2026: main 4d85ed3..c613cd5 push edildi; Vercel iki projede 'Deployment rate limited — retry in 24 hours'. Canlı site eski sürümde; 24 saat sonra yeniden deploy gerekli.

## 17.12.2026 — Dijital Arşiv görünümü + arşiv tam görme (SQL 26)
- Dijital Arşiv kartları yatay renkli kart + 29 kare SVG ikon (public/csr-archive/ikon).
- SQL 26 (26_Arsiv_Tum_Gorme.sql): public.csr_arsiv_tumu() (roller: vardiya_amiri, kalite, vardiya_izleme, vardiya_sevkiyat, bakim_sefi, aritma_sefi, depo_lojistik, sistem_sahibi). Canlı fonksiyon metinleri yerinde yamalanır (18 fonksiyon; her yama tam 1 eşleşme, canlıda salt okuma sorgusuyla doğrulandı). 8 kısıtlayıcı SELECT politikasına OR csr_arsiv_tumu(); ayristirma_makina_kullanim, bakim_ariza_kayitlari, bakim_gunluk_isler ve bakim-ariza-gorselleri için yeni okuma politikası. Onay/yazma yetkileri değişmez.
- UI: ARSIV_TUMU_ROLLER → tüm arşiv kartları; Üretim/Arıtma arşiv içi yetki atlanır; BigBag dolum arşivinde onay düğmesi gizli.
- SQL 26 CANLIDA (17.12.2026): CSR_26_OK, yamalı fonksiyon 18, politika 12, arşivi görecek kişi 10.
- SQL 27 (27_Canli_Akis_Duruslar.sql): Canlı Akış'a hat duruşları (ÜRT.FR.004 yıkama/extruder satırları, ÜRT.FR.007 ayrıştırma satırları; taslak + onay + kayıt, tekilleştirilmiş). csr_hammadde.v8o_duruslar + csr_canli_akis yaması. Yeni kategori DURUS (⛔ Hat duruşu). Yerel test: 3 duruş doğru, taslak/kayıt tekrarı tek, gece 07:30 ertesi gün. CANLIDA (CSR_27_OK, true, 0).

## Ürün kodu r-LDPE 2001 (18.12.2026)
- İstek: depoda stok girerken r-LDPE 2001 yok; son ürün olarak (2000 gibi) her yere eklensin.
- Kodun geçtiği yerler: src/components/urunKodlari.js (depo + ara ürün listesi), src/modules/Uretim/uretimFormKurallari.js (üretim formu), src/modules/Depo/depoUtils.js (harita rengi #b91c1c); veritabanı: csr_hammadde.d_urun_kodlari (silo/D defteri, FK'ler), public.csr_bigbag_uretim_kaydet ve csr_hammadde.form_uretim_aktar_test (sabit liste: "Gecersiz urun kodu").
- SQL 28 (supabase/operations/28_Urun_Kodu_2001.sql): katalog satırı (ara=false) + iki fonksiyonda "'r-LDPE 2000'," → "'r-LDPE 2000', 'r-LDPE 2001'," metin yaması (tam 1 eşleşme; CRLF/LF fark etmez). Token CSR_28_OK. Geri alma: supabase/rollback/28_Urun_Kodu_2001_geri_al.sql (2001 ile kayıt varsa durur; token CSR_28_GERI_ALINDI).
- Yerel test (Postgres 16, canlı liste metninin LF ve CRLF kopyaları): önce 2001 reddediliyor; SQL 28 iki kez çalıştı (CSR_28_OK, katalog 11); sonra 2001 ve 2000 kabul, 9999 red; SECURITY DEFINER ve EXECUTE yetkisi korunuyor; geri alma çalıştı ve kayıt varken durdu.
- Not: r-LDPE 6004 depo listesinde var, üretim listesinde ve iki fonksiyonda yok (önceden beri; dokunulmadı).
- npm test 262/262, build OK.
- CANLI: SQL 28 kullanıcı çalıştırdı (CSR_28_OK); Claude doğruladı (katalog 11, iki fonksiyonda 2001). Kullanıcı onayıyla dal main'e alındı (d2026b0 → fast-forward, dünkü bekleyenler dahil).

## Depo haritası son depoyu hatırlar (18.12.2026)
- Sorun (kullanıcı): Depo 2'ye BigBag girip etiket alınca harita her seferinde DEPO 1'de açılıyor; iş yavaşlıyor.
- Kök neden: DepoHaritasi depoNo başlangıcı `baslangic?.depo || 1` — yeni kayıtta konum boş olduğu için hep Depo 1.
- Çözüm: depoHaritasi.js sonDepoOku/sonDepoYaz (localStorage 'csr_depo_harita_son_depo', yalnız geçerli depo no). Depo düğmesine basınca ve boş kare seçilince yazılır; harita (görünüm ve "Haritadan seç") konum yoksa son depoyla açılır. Depolama kapalıysa eski davranış (Depo 1). SQL yok.
- Test: tests/depo-haritasi.test.mjs (+1). npm test 263/263, build OK.
- CANLI: kullanıcı onayıyla main'e alındı (18.12.2026).

## Excel'den toplu lab girişi — SQL 29 (20.12.2026)
- İstek: depoya girilen eski stok BigBag'lerin MFI ve kül oranı kullanıcının Excel'inden (Kitap1.xlsx) aktarılsın.
- Eşleşme: ürün kodu + üretim tarihi + BigBag no + kg (±0,5). 234 BigBag'ten 195'i TAM eşleşti; kullanıcı kararıyla YALNIZ bu 195 yazılır.
- Dokunulmayanlar: yazım hatalı 5 (CSR 110/190/192 no+100, CSR 122 yıl 0025, CSR 58 ay hatası), kg'si farklı 18, bulunamayan 16 (CSR 41 tarih 18.12; CSR 85/104 olası çift kayıt).
- Format: MFI 2 basamak ("0.87"); kül Excel'de 0.00% → yüzde olarak "0.49".
- SQL: supabase/operations/29_Excel_Lab_Aktarim.sql. Tek işlem; 195 satırı id+seri+no+tarih+kg+ürün ile yeniden doğrular, lab alanı boş değilse hiçbir şey yazmaz. islem_gecmisi'ne 'csr29-<id>' kimlikli "Excel'den toplu lab girişi" satırı (en fazla 30 satır). Lab koruması (csr_03c_lab_guard) SQL Editor'de (postgres, oturum yok) izin verir.
- Geri alma: supabase/rollback/29_Excel_Lab_Aktarim_geri_al.sql (yalnız ilk geçmiş satırı hâlâ csr29 olanları temizler).
- Test (yerel PG16): postgres dışı rol → lab koruması reddetti; postgres → CSR_29_OK 195/195; ikinci çalıştırma reddedildi; geri alma temiz; tekrar uygulama OK. Canlı ön kontrol (salt okuma): 195 kayıt parmak izi birebir, lab dolu 0.
- CANLI (20.12.2026): kullanıcı çalıştırdı → CSR_29_OK, 195, 195. Doğrulama: 195 kayıtta csr29 geçmiş satırı, örnek CSR000001 = 0.87 / 0.49.

## BigBag etiketinde bölge (21.12.2026)
- İstek: etikete bölge bilgisi eklensin.
- Ekrandaki etiket penceresi: ürün kodunun altında "BÖLGE: D2-B1-13-C" (bölge boşsa satır yok).
- 60x40 termal baskı: etiketBaski.js etiketSatirlari(); ürünün altında "BÖLGE:" + alt satırda kod (pre-line, taşmaz). Bölge boşsa eski düzen. SQL yok; tüm açılış yolları (Yeni Giriş, detay, liste, BigBag Yönetim) bigbag_bolgesi taşıyor.
- Test: tests/etiket-60x40.test.mjs (+1). npm test 264/264, build OK. 60x40 baskı önizlemesi kontrol edildi (4 satır sığıyor).
- Ek (aynı gün, kullanıcı isteği): BigBag no ve üretim tarihi de eklendi. Ekran: "BigBag No: 16 · 05.11.2026". Baskı: ürünün altında "NO: 16" / "05.11.2026" (etiketTarihi: YYYY-MM-DD → GG.AA.YYYY). Boş olan basılmaz. Not: B5 BigBag Yönetim listesi (csr_b5_bigbag_liste) bigbag_no döndürmüyor; o yoldan açılan etikette yalnız tarih çıkar.
- Test: npm test 264/264, build OK; baskı önizlemesi 6 satırla 60x40'a sığıyor.
- CANLI (21.12.2026): kullanıcı onayıyla main ea77cf8; Vercel iki proje success.

## Depo Haritası: Üretim Binası (24.12.2026)
- İstek: Depo 1/2'ye ek olarak üretim binasında da stok var; bölge seçerken "Üretim Binası" seçilsin, BigBag eklendikçe küçük karelerden bir sayfa oluşsun.
- depoHaritasi.js: DEPOLAR'a { no: 3, ad: 'ÜRETİM BİNASI', serbest: true }. Konum kodu "UB-n" (konumCoz "ub-7", "ÜB 3" de okur; UB-0 geçersiz). uretimBinasiKareleri(): dolu numaralar + sıradaki boş numara (boşalan numara önce doldurulur).
- DepoHaritasi.jsx: ÜRETİM BİNASI düğmesi ("N BigBag"); sabit ızgara yok, dolu kareler numara sırasıyla ürün rengiyle dizilir. "Haritadan seç" modunda sonda "+ YENİ / UB-k" kare. Boş sayısı bu bölümde gösterilmez. Son seçilen depo (3 dahil) hatırlanır.
- SQL yok (bigbag_bolgesi serbest metin; DB'de biçim kısıtı yok — kontrol edildi). Etikette "BÖLGE: UB-5" basılır.
- Test: tests/depo-haritasi.test.mjs (+1). npm test 265/265, build OK, tarayıcıda görünüm ve seçim (UB-3) kontrol edildi.
- CANLI (24.12.2026): kullanıcı onayıyla main 9f7585f; Vercel iki proje success.

## Üretim Binası: her BigBag ayrı kare (24.12.2026)
- Sorun (kullanıcı): CSR000298/299/300 üçü de UB-1'e yazıldı; Yeni Giriş'te bölge kaydedildikten sonra formda kalıyordu.
- Çözüm (kod): depoHaritasi.js uretimKoduAyarla() — kaydederken UB kodu doluysa sıradaki boş numara; sonrakiBolge() — kayıttan sonra formdaki bölge UB-(n+1) olur. Depo 1/2 kareleri ve boş bölge değişmez. App.jsx yeniKayitEkle bunları kullanır.
- Test: tests/depo-haritasi.test.mjs (+1; 298/299/300 → UB-1/UB-2/UB-3). npm test 266/266, build OK.
- Veri: supabase/operations/30_Uretim_Binasi_Bolge_Duzelt.sql (299 → UB-2, 300 → UB-3, geçmiş satırı csr30-<id>); geri alma supabase/rollback/30_..._geri_al.sql. Yerel PG16: uygulama OK, ikinci çalıştırma reddedildi, geri alma OK. Kayıtlar teslim bağlantısız (ESKİ STOK), bölge koruması engellemez.
- Kod CANLI (24.12.2026): main 3ff8ea1, Vercel iki proje success. SQL 30 kullanıcı çalıştıracak.

## Ürün kodu ZAYİ ve İADE (25.12.2026)
- İstek: ürün koduna ZAYİ ve İADE eklensin.
- Kapsam: yalnız depo (Yeni Giriş + detay ürün seçimi). urunKodlari.js EK_DEPO_URUN_KODLARI; depoSabitleri URUN_KODLARI = D kataloğu + ZAYİ, İADE. D kataloğu (silo/ara), üretim formu ve DB üretim fonksiyonları DEĞİŞMEDİ → SQL yok (depo elle girişinde DB ürün kodu kontrolü yok; kontrol edildi).
- depoUtils: rLdpeKodNormalizeEt "zayi/Zayı/ZAYI" → ZAYİ, "iade/IADE" → İADE; rLdpeKayitMi bu kodları da kabul eder (yoksa depo listesinden kaybolur ve sıradaki CSR no çakışabilirdi). Renk: ZAYİ #44403c, İADE #c026d3.
- Test: tests/urun-kodu-2001.test.mjs (+1). npm test 267/267, build OK.
- CANLI (25.12.2026): kullanıcı onayıyla main 7aae938; Vercel iki proje success.
- Ek (25.12.2026): DÖKÜNTÜ de eklendi (aynı kapsam, yalnız depo, SQL yok). "dokuntu/Döküntü/DOKUNTU" → DÖKÜNTÜ; renk #92400e. npm test 267/267, build OK. CANLI: main 7cbabbb, Vercel iki proje success.
