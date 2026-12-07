# CSR V6 SQL uygulama geçmişi — 7 Aralık 2026

**Arşivdir. Canlı veritabanında tekrar çalıştırmayın.** Otomatik migration dizinine konulmamıştır. Tam yedek veya sıfırdan kurulum paketi değildir. V5 altyapısı ve daha eski şema değişikliklerine bağımlıdır. R2 canlı fonksiyon MD5 kontrolü içerir.

| Sıra | Dosya | Kullanıcının bildirdiği başarılı çıktı |
|---|---|---|
| 1 | CSR-V6A-01-Fazla-Mesai-Altyapi.sql | CSR_V6A_01_OK |
| 2 | CSR-V6A-02-FM-Fonksiyonlari-R2.sql | CSR_V6A_02_OK |
| 3 | CSR-V6A-03-Durum.sql | CSR_V6A_03_DURUM_OK |
| 4 | CSR-V6A-05E-Aktivasyon.sql | CSR_V6A_05E_OK |
| 5 | CSR-V6C-01-Dogrulama.sql | CSR_V6C_01_OK, 7 test |

İlk üç ve son dosya mevcut paketlerden byte düzeyinde kopyalandı. Aktivasyon SQL'i sohbet sırasında çalıştırılan komuttan yeniden oluşturuldu; orijinal dosya değildir. Başarısız R/R1 paketleri ve geçici personel kimlikleri içeren test SQL'leri arşive eklenmedi. Eski V5 ve öncesi SQL geçmişi bu paketin kapsamı dışındadır. V6-C main: 938213c. Bildirilen testler: 75 yazılım, 42 SQL. Bu arşivleme sırasında yeniden canlı SQL testi yapılmadı.

## SHA-256

- `1f5d4316e4880bd2406cde374efa147a324df6fb25834d334a849ebf9d6e8357`  CSR-V6A-01-Fazla-Mesai-Altyapi.sql
- `864ca9a845b639a1570371a0089a54b2d7c7b585812511bbe2751dd91be4ef56`  CSR-V6A-02-FM-Fonksiyonlari-R2.sql
- `a8b2a40038082a72b1d39dc431542b3752fb3ae24c3ff788a17031ffaea6d4d2`  CSR-V6C-01-Dogrulama.sql
- `68ef774a1b99c7597179106e277a80fd48644da1b1dc1dd304c21bb1abec2ef2`  CSR-V6A-03-Durum.sql
- `02729be5dbdf8800a2d69052c5852a001d7c1c1122a64c3a61ebc859ae8cb77b`  CSR-V6A-05E-Aktivasyon.sql
