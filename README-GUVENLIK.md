# CSR Sistem Güvenliği V1 — 3 Aralık 2026

Bu paket `CSR-TAM-PROJE.zip`, `CSR-VERITABANI-SEMA.sql` ve `CSR-EDGE-FUNCTIONS.zip` üzerinden hazırlanmıştır. Mevcut stok veya kayıtları değiştirmez. **Tamamlanmış bir canlı güvenlik sertifikasyonu değildir.** Önce denetim, sonra tek kontrollü yayın. Ham SQL'deki webhook başlığı bir sır içerdiğinden dağıtılan başlangıç şeması bu tetikleyici olmadan saklanır. Ham şema yalnızca özel yerel yedekte tutulmalıdır; GitHub ve Vercel'e yüklenmemelidir. Bu pakette veritabanı verileri, auth kullanıcıları, şifreler, Storage nesneleri, Vault değerleri ve cron iş verileri yoktur.

## Kurulum sırası

1. Paketi `C:\CSR\GUVENLIK-V1` klasörüne aç. `01_Sadece_Denetim.sql` dosyasını Supabase SQL Editor'da çalıştır. Bu sorgu tablo/RLS/ACL, gerçek rol atamaları, Storage ve cron durumunu getirir; cron komutlarını veya secret değerlerini döndürmez. Sonucu incele. İsteğe bağlı `01B_Anon_Okuma_Denetimi.sql` yalnız anonim okuma denetimi yapar ve rollback ile biter; boş tablo erişimin engellendiğini ispatlamaz. Düşük yetkili okuma/yazma/silme testleri üretim kopyasında yapılmalıdır.
2. Önce mevcut verilerin güvenli yedeğini Supabase Dashboard üzerinden doğrula. Şema dump'ı veri yedeği değildir. `02_Guvenlik.sql` yalnız anonim tablo yetkilerini daraltır, gereksiz authenticated TRUNCATE/TRIGGER/REFERENCES/MAINTAIN izinlerini kaldırır, eski BigBag yedek tablosuna authenticated erişimini kaldırır, mail log tablosu ve yönetici RPC'si ekler. Mevcut satırları değiştirmez. Bu SQL'in uygulanması, denetim çıktısı onaylanmadan yapılmamalıdır. Başarı: `CSR_GUVENLIK_V1_SQL_OK`. Dosyanın aynısı `patch/supabase/migrations/20261203140000_csr_guvenlik_v1.sql`. İkisini ayrı ayrı çalıştırma. `db reset` veya eski migration'ları üretim projesine tekrar uygulama.
3. Yerel yama: `powershell -ExecutionPolicy Bypass -File C:\CSR\GUVENLIK-V1\03_Kur.ps1`. SHA256 kontrolü güncel dosyalarla eşleşmezse kurulumu durdurur. Değiştirilen dosyaları ve `.bak` dosyalarını dışarıda yedekler. Node test ve build hatasında kaynak geri alınır. Başarı: `CSR_GUVENLIK_V1_YEREL_OK`. `npm run lint` ayrıca çalıştırılabilir; eski kodun lint bulgularını otomatik düzeltmeyin. Tam build ve tarayıcı testi burada yapılmadı.
4. **Mail geçişi**: Resend mevcut; yeni bir hizmet gerekmiyor. Önce mevcut cron, mail teslimat kayıtları ve sağlayıcı gönderen doğrulaması incelenmeli. Edge Functions Secrets bölümüne rastgele, en az 32 karakterli `CSR_REPORT_WEBHOOK_SECRET` ekle; aynı değeri Supabase Vault'da `csr_uretim_mail_webhook_secret` adıyla sakla. Değeri paylaşma veya kaynak koda yazma. Mevcut `RESEND_API_KEY` değerini paylaşma; `CSR_REPORT_FROM` ve `CSR_REPORT_TO` isteğe bağlıdır, varsayılan eski fonksiyonla aynıdır. Mevcut rapor cron'u varsa önce bilinçli olarak devre dışı bırak; mevcut işlerin tamamını silme. Yalnız güvenlik kontrolü ve onaydan sonra proje klasöründen `npx.cmd supabase@latest functions deploy gunluk-uretim-raporu --project-ref wymaxpdjzmdohjyqsqkj --no-verify-jwt` çalıştır. JWT gateway doğrulaması bu tek server-to-server fonksiyonda kapatılır; kod kendi secret'ını zorunlu doğrular. Şifre sıfırlama fonksiyonunu redeploy etme. `04_Mail_Zamanlayici.sql` UTC/GMT doğrular, eski aktif mail işini görünce durur ve 08:05 TSİ ile 08:10/15/20 tekrarlarını kurar. Tek tarih için DB log + Resend idempotency anahtarı vardır. Sağlayıcı kabulü teslimat garantisi değildir. Belirsiz eski gönderimler manuel mutabakat gerektirir. Mevcut 10:00 BigBag cron'una dokunma. Cron başarı durumu sadece HTTP isteğinin kuyruğa alınması olabilir; gerçek mail logu ayrıca doğrulanmalıdır.
5. **Push anahtarı rotasyonu**: eski webhook başlığı şema dump'ında bulundu. Yeni rastgele en az 32 karakterli değeri Vercel `CSR_PUSH_WEBHOOK_SECRET` ve Vault `csr_push_webhook_secret` olarak ayrı ayrı tanımla. Değerleri gönderme. Mevcut `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` ortam değişkenlerinin isimlerini ve aktif olup olmadıklarını doğrula. `api/csr-push.js` ve `web-push` gerekli sunucu kodudur, kaldırılmaz. Vercel yayını ve `05_Push_Vault.sql` kesintiyi en aza indirmek için birlikte planlanmalıdır. SQL tetikleyicisi sırrı Vault'dan okur ve yalnız bildirim ID'sini gönderir. Push ve mail gerçek uçtan uca testleri henüz yapılmadı. Yeni secret aktif olmadan tetikleyiciyi değiştirme.
6. **Vercel**: Production env'de `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (yalnız publishable key) tanımla. Koddaki mevcut public URL/key fallback'i uyumluluk için şimdilik korunur. Canlı projeyi değiştirme. `.env` veya service role key'i Git'e koyma. SQL/Edge/cron/push konfigürasyonu doğrulandıktan sonra tek yayın: `npx.cmd vercel --prod --build-env VITE_CSR_URETIM_PILOT=0 --build-env VITE_CSR_URETIM_ONAY=1 --build-env VITE_CSR_BIGBAG_LIVE=1`. Daha önce tanımlı başka özellik bayraklarını koru.
7. **GitHub**: `git status --short`, `git remote -v`, `git branch --show-current` ile doğru özel depoyu kontrol et. GitHub geride olduğundan yalnız beş dosyayı değil güncel kaynak ağacını karşılaştır. `src`, `public`, `api`, `tests`, `supabase/functions`, `supabase/migrations`, `supabase/baseline`, `package.json`, `package-lock.json`, `index.html`, `vite.config.js`, güvenlik ayarları ve README'yi inceleyerek stage et. Daha önce izlenen `.bak`, `CSR-*`, dist, yerel yedek, secret dosyaları `.gitignore` eklenince kendiliğinden Git'ten kalkmaz; `git ls-files` ile denetle. Otomatik commit/push/force push yapılmaz. Veritabanı başlangıç şeması kişiye özgü UID/yetki kuralları içerir; depo özel olmalıdır. Eski migration dosyası üretimde yeniden çalıştırılmaz.

## 22 madde ve ek tespitler — gerçek durum

| No | Durum | Açıklama |
|---|---|---|
| 1 | Kısmi | 76 tablo, 256 fonksiyon, 129 politika içeren şema sır içeren webhook çıkarılarak sürümlendi; yeni migration ve iki Edge kaynak dosyası eklendi. Tam restore testi, auth/Storage/Vault/seed ve veri yedeği eksik. |
| 2 | Kısmi | 76/76 RLS etkin; anonim ACL daraltma SQL'i hazır, gerçek role özel canlı negatif testler ve Storage politikaları henüz doğrulanmadı. |
| 3 | Düzeltildi (kod) | İki kullanılmayan e-posta sabiti kaldırıldı; bakım yönetimi onaylı yetki + gerçek sistem sahibi rolüne bağlandı. Diğer eski personel UID listeleri canlı matrisle karşılaştırılmalı. |
| 4 | Hazır, canlı değil | Tarayıcı zamanlayıcısı kaldırıldı; server Edge ve cron SQL'i hazır, secret/cron geçişi gerekli. |
| 5 | Kısmi | App, rapor, bazı eski sessiz hatalar için hata bildirimi/log; bütün projeye merkezi telemetry eklenmedi. |
| 6 | Kısmi | Vercel push sunucusu zaten mevcut, web-push tutuldu; Vault rotasyon SQL'i hazır, canlı env/teslimat doğrulanmadı. |
| 7 | Kısmi | Yetki parser, mail durum bileşeni ve bakım görsel servisi ayrıldı; App/Uretim/Depo'nun tam hook/component refactor'u yapılmadı. |
| 8 | Düzeltildi (geçici) | Ayrıştırma gerçek Legacy/Pilot kodu korundu. Arıtma tablosu yok, placeholder menüden geçici gizlendi. Arıtma iş akışı tamamlanmadı. |
| 9 | Hazır | Yerel .bak dosyaları dış yedekte saklanır, ignore dosyaları eklendi/birleştirilir. Git geçmişi ve tracked dosyalar denetlenmeli. |
| 10 | Bekliyor | Re-export uyumluluk için tutuldu; doğrudan kaynak import'larının kaldırılması ayrı refactor işi. |
| 11 | Düzeltildi (temel) | Ek bağımlılık gerektirmeyen node:test ile 11 test; Vitest yerine mevcut Node kullanıldı. Entegrasyon/RLS testleri değil. |
| 12 | Düzeltildi | ErrorBoundary ve kullanıcıya yeniden yükleme uyarısı. |
| 13 | Kısmi | Oxlint ayarı eklendi; gerçek oxlint çalışma sonucu ve tam TypeScript/PropTypes dönüşümü yok. |
| 14 | Kısmi | Env override ve .env.example eklendi, mevcut public fallback canlı ayarlar teyit edilene kadar korunur. |
| 15 | Kısmi | Dört salt-okuma polling gizli sekmede durur; vardiya ve taslak kayıt işlemleri aynı kalır. Realtime dönüşümü yapılmadı. |
| 16 | Kısmi | Bakım yüklemelerinde MIME/10 MB, JPEG sıkıştırma; bucket kuralları audit çıktısıyla doğrulanmalı ve Dashboard'dan ayarlanmalı. |
| 17 | Kısmi | Statik asset cache, taslak çevrimdışı guard; stok/üretim mutasyonları otomatik replay edilmez. Tam çevrimdışı veri kuyruğu yok. |
| 18 | Kısmi | Eski arşiv klasörleri deploy dışında; kullanılmayan logo dış URL olasılığı nedeniyle silinmedi, tüm görseller optimize edilmedi. |
| 19 | Düzeltildi | Manifest orientation any. |
| 20 | Kısmi | Yeni bileşenlerde erişilebilir durum/uyarı; mevcut JSX toplu Prettier düzenlemesi yapılmadı. |
| 21 | Kısmi | Lockfile korunuyor, kurulumda npm run test/build. Paket güvenlik taraması ve npm audit canlı ağda doğrulanmalı. |
| 22 | Hazır | Bu kurulum, rollback ve güvenlik dokümantasyonu; canlı rol ve Storage verileri geldikten sonra tamamlanmalı. |
| 23 | Hazır, işlem yok | GitHub senkronizasyonu için güvenli adımlar; doğrudan push yapılmadı. |
| 24 | Zaten korumalı | Güncel 4 UretimPage + 1 AyristirmaLegacy bloklarında finally mevcut; gereksiz yama yapılmadı. |
| 25–26 | Hazır, canlı değil | Browser endpoint kaldırıldı; date-window, güvenli server header, kalıcı log ve idempotency. |
| 27 | Düzeltildi | Vardiya sunucu cevabı doğrulanmazsa başarılı gösterilmez; ekran verisi korunur. |
| 28 | Düzeltildi (temel) | Sayfalı BigBag çekimi, memoization, tek geçişte ürün grubu toplamları ve Set seçimi. 7000 satır gerçek performans testi yok. |
| 29 | Kısmi | BAK yedeği ve deploy/Git dışlaması; görseller silinmedi. |

## Operasyonel açıklar

Forklift bölge RPC'sinde `CSR_SAHA_KG_V1` entegrasyonu mevcut; gerçek LOT ve kantar/balya verileri olmadan tüm ortalamaların doğru geldiği söylenemez. Boşalan bölge kapatma, vardiyadan devreden teslim, karışık LOT ve pres, eski fiziksel silo bakiyesi ve pozitif silo farkı bu paket kapsamında **değiştirilmedi**. Bunlar stok hareketi üretir ve iş akışı/veri doğrulaması gerektirir. Önceki üretim/depo sekmeleri, QR ve BigBag kayıt akışı korunur.

## Geri dönüş

Yerel kurulum, başarılı yedek yolunu ekrana yazdırır; `06_Geri_Al.ps1 -Backup '...yedek...'` yalnız yerel yamayı geri alır. SQL ve Edge Function değişikliklerini otomatik tersine çevirmez. Güvenlik grant'lerini geri açmadan önce ayrı onay gerekir. Vercel eski deployment'ı yeniden alias etmek ayrıca bir canlı işlemidir. Ham SQL ile üretime restore yapmayın.

## Kaynak doğrulaması

- Supabase cron / Edge Function: https://supabase.com/docs/guides/functions/schedule-functions
- Supabase Storage limitleri: https://supabase.com/docs/guides/storage/uploads/file-limits
- Resend idempotency: https://resend.com/docs/dashboard/emails/idempotency-keys
