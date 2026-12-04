# CSR V3 — performans ve kod kalitesi, ilk paket

V2 tabanlıdır. Depo grafiklerini ihtiyaç anında yükler; iş emri ve depo yetki otomatik sorgularını görünürlük/bağlantıya göre duraklatır ve otomatik çağrı çakışmalarını önler. Menü metadatası ve ara ürün saf kuralları ayrı modüllere taşındı. Bazı kullanılmayan değişkenler kaldırıldı. İş kuralları, SQL, stoklar, vardiya ve yetkiler değiştirilmedi.

Kur-V3.ps1 kaynak SHA256 kontrolü yapar, değişen dosyaları yedekler, test/lint/build çalıştırır; hata durumunda kaynakları geri yükler. Windows PowerShell 5.1 JSON uyumluluğu için manifest doğrudan okunur. Canlı yayın otomatik yapılmaz.

Tam App/UretimPage refactor, tüm lint uyarıları, görsel optimizasyonu, gerçek kullanıcı yetkileri ve mobil testler bu pakette tamamlanmadı. Grafik chunk boyutları ve lint sayısı yerel Vite çıktısında ölçülmelidir.
