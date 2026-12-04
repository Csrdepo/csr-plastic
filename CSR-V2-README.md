# CSR V2 – kontrollü kalite paketi

Bu paket 4 Aralık 2026 kaynak ZIP'i üzerine hazırlanmıştır. Veritabanını, Vercel'i veya GitHub'ı otomatik değiştirmez. Mevcut roller, vardiya, iş emri, LOT, stok ve rapor alıcıları korunur.

## Uygulanan değişiklikler
- İş emri listesinin eski cihaz önbelleğinden yüklenmesi kaldırıldı; boş sunucu sonucu da doğru işlenir.
- Silme sonrası cihaz önbelleği hatası ayrı ele alınır; başarılı silme başarısız gibi gösterilmez.
- Silme akışında bilinen SQL hata kodları Türkçeleştirildi; ayrıntılı log yalnız geliştirme modunda.
- Vardiya zaman hesabı bağımsız modüle taşındı; Türkiye saat sınırları test edildi. Mevcut 08–20 / 20–08 mantığı değişmedi.
- Mail kaynak SQL'i 10:00, 10:05, 10:10, 10:15 TRT olarak güncellendi; canlı cron zaten bu saatlerde. SQL'i yeniden çalıştırmak gerekmez.
- Salt okunur SQL denetimi eklendi.

## Kurulum
Paketi proje dışındaki bir dizine açın. `Kur-V2.ps1` kaynak SHA-256 değerlerini kontrol eder, yalnız değişen dosyaları yedekler ve kurar. Test/lint/derleme başarısız olursa değişiklikleri geri alır. `npm ci` gerekirse çalıştırılır. Yerel derleme canlıya yayınlanmaz. Ayrıştırma pilot ayarı test amacıyla 1 kullanılır; gerçek Vercel ayarı ayrıca doğrulanmalıdır.

## Sınırlar
Tam modül refaktörü, Arıtma, tüm rollerin gerçek oturum testleri, WebP dönüşümü, çevrimdışı eşitleme, tüm hata ekranları, mobil erişilebilirlik ve kapsamlı performans iyileştirmesi bu sürümde yapılmadı. Fotoğraf güvenliği mevcut V1 haliyle korunur. Üretim veri tabanında SQL çalıştırılmadı. Kurulumdan sonra yönetici ve operatör ekranları ayrı test edilmelidir. GitHub ve Vercel ancak test/onay sonrasında güncellenmelidir.
