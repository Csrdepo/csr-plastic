# CSR V4 – Kod kalitesi ve oturum kapsamı

V3 üzerine SHA-256 kontrollü, geri alınabilir kaynak yaması. SQL veya canlı yayın otomatik uygulanmaz.

- İş emri bileşeni, kuralları, RPC servisi ve hook ayrıldı. Eski oturum / bölüm yanıtları yeni kapsamda gösterilmez. Otomatik yenileme V3 davranışını korur; elle yenileme son isteği esas alır.
- Onaylı profil ve arıza bildirimleri oturum kapsamına bağlı. Bildirim polling görünür ve çevrimiçi iken çalışır.
- Seçili kullanılmayan değişkenler kaldırıldı. Yetki metinleri, vardiya, stok ve yazma RPC kuralları değiştirilmedi.
- 14 ek saf fonksiyon ve sentetik profil testi. Gerçek personel / RLS negatif testleri değildir.
- 07_V4_RPC_Denetimi.sql yalnız metadata okur; isteğe bağlı, otomatik uygulanmaz.

## Yerel doğrulama
Kur-V4.ps1 kaynak hash kontrolü, yedekleme, test, lint ve build çalıştırır. Herhangi bir komut başarısız olursa kaynak dosyaları geri yükler. Canlıya göndermeden önce iş emri, üretim, ayrıştırma, bildirim merkezi ve iki farklı yetkili hesap arasında çıkış/giriş kontrol edin. Gerçek stok/üretim kaydı oluşturmayın.

## Kalan işler
Gerçek personel RLS/RPC testleri, tam lint temizliği, büyük ana modül, mobil ve görsel optimizasyon, offline kapsam. Lint sonucu Windows'ta ölçülecek. Test uygulaması canlı veritabanına bağlı olabilir; yazma testleri izole ortam gerektirir.
