# CSR V5 — Rapor, kod ve fotoğraf iyileştirmesi
- Üretim form yardımcıları ve rapor hesapları ayrı modüllere taşındı. Rapor hesapları girdiler değişmedikçe yeniden yapılmaz.
- Depo sabitleri ayrıldı, kullanılmayan state kaldırıldı, tarih hesapları mevcut 15 saniyelik saate bağlandı.
- Depo fotoğrafı tür/boyut/çözünürlük kontrolü, dikey boyut sınırı, decode hata yönetimi. Mevcut JPEG data URL biçimi korunur. Sunucu doğrulaması değildir.
- 7 yeni otomatik test. SQL, yetki kuralları, stok kayıtları ve vardiya politikaları değiştirilmedi.
- Windows lint/build, gerçek tarayıcı ve fotoğraf testi gereklidir. Ana bundle küçülmesi garanti edilmez. Kalan React Hook uyarıları, gerçek RLS testleri, offline ve Arıtma ayrı işlerdir.
