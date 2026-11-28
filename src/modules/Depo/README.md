# Depo Modülü

- `DepoPage.jsx`: Depo ekranının JSX/sunum katmanı.
- `depoService.js`: BigBag kayıtlarının Supabase veri erişim katmanı (listeleme, ekleme, güncelleme ve silme).

**Geçiş notu:** Depo'nun ekran state'leri, filtreleri, QR tarayıcı yaşam döngüsü, sevkiyat akışları ve günlük iş emri akışları henüz `src/App.jsx` içindeki uygulama denetleyicisindedir. Bir sonraki refaktör adımında bunlar özel hook'lara ve servis dosyalarına ayrılacaktır.

`depoService.js`, veritabanı işlemlerini arayüzden ayırır. Eski veritabanı şemasına yönelik mevcut uyumluluk denemeleri korunmuştur. Bu katman güvenlik/RLS yerine geçmez; erişim yetkileri Supabase tarafında uygulanmalıdır.
