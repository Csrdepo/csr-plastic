# CSR Plastic — çalışma notları

## Canlı veriler (kullanıcının talimatı, 16.12.2026)
- Canlı sistemdeki şu anki BigBag, sevkiyat listesi/formu vb. kayıtlar DENEME amaçlıdır (sistem henüz gerçek kullanıma geçiş aşamasında).
- Bunun için kullanıcıya tekrar "gerçek mi, deneme mi?" diye sorma; deneme kabul et.
- Yine de canlıda kayıt silme/değiştirme yalnız kullanıcı onayıyla yapılır.

## Kalıcı kurallar
1. Önce mevcut kodu ve veritabanını incele. 2. Bilmediğini uydurma. 3. Çalışan sistemi değiştirmeden önce etkisini analiz et.
4. Tek seferde tek SQL veya tek PowerShell işlemi ver. 5. Kullanıcının çıktısını görmeden sonraki adıma geçme.
6. Her değişiklikte test yap. 7. Başarılı sonucu ve değişiklik geçmişini kaydet (DEGISIKLIK-GECMISI-QR.md).
8. Canlı sisteme kullanıcı onayı olmadan müdahale etme (SQL'i kullanıcı çalıştırır; main'e push = canlı, onayla).
- Çalışan özellikleri silme; FM V7 ve FIX01–FIX04 bozulmaz; RLS'i kontrol etmeden değiştirme; d_bakiye()/d_ara_dogrula() düşünmeden değişmez.
- Gerçek Supabase anahtarları ve .env GitHub'a konmaz.
- İletişim: Türkçe, kısa, adım adım (🟦 POWERSHELL / 🟩 CANLI SUPABASE SQL EDITOR).

## Son durum (17.12.2026) — yeni oturum buradan başlar
- Çalışma dalı: `claude/handover-env-example`. main = canlı (Vercel). main'e push yalnız kullanıcı onayıyla.
- Canlı SQL: V8N vardiya belgeleri, V8O canlı akış uygulandı. 17.12: SQL 11 (eski stok BigBag no), SQL 12 (BigBag guard csr_hammadde şema izni düzeltmesi; kullanıcı izniyle Claude uyguladı). SQL 13 (KYS.FR.014/036) CANLIDA (CSR_13_OK). SQL 14 (form yetkileri + FR.012 onay) CANLIDA (CSR_14_OK). SQL 15 (KYS.FR.006) CANLIDA (CSR_15_OK). SQL 16 (İK.FR.048 şikâyet) CANLIDA (CSR_16_OK). SQL 17 (KYS.FR.020 kontrol onay) CANLIDA (CSR_17_OK). SQL 18 (KYS.FR.035 satın alma giriş) CANLIDA (CSR_18_OK). SQL 19 (İDA.FR.001 duyuru + giriş penceresi) CANLIDA (CSR_19_OK). SQL 20 (duyuru telefon bildirimi) CANLIDA (CSR_20_OK, 28 kişi, telefonu açık 3). SQL 21 (İSG.FR.005 iş kazası; ana sayfada İSG kartı) CANLIDA (CSR_21_OK). SQL 22 (İSG.FR.007 ramak kala: personel → vardiya amiri → İSG) CANLIDA (CSR_22_OK). SQL 23 (FR.010 uygunsuzluk atama + termin) CANLIDA (CSR_23_OK, atanabilir 7). SQL 24 (KYS form arşivi) CANLIDA (CSR_24_OK). SQL 25 (iptal/red, çıkmaz sokak yok) CANLIDA (CSR_25_OK, açık 0/0/0). SQL 26 (26_Arsiv_Tum_Gorme.sql: vardiya amirleri, Yıldız, Seçil, Ulaş, Furkan, Kubilay, Cem, sistem sahibi tüm arşivi salt okur; public.csr_arsiv_tumu() + 18 fonksiyon yaması + 12 politika) CANLIDA (CSR_26_OK, 18, 12, 10). SQL 27 (Canlı Akış hat duruşları: "1.EXTRUDER duruş aldı" vb., kategori DURUS) CANLIDA (CSR_27_OK). Tüm form UI'ı main'de (4d85ed3, toplu deploy 17.12.2026, Vercel iki proje success). V8P (supabase/migrations/20261217140000_csr_v8p_gunluk_belgeler.sql) TASLAK: test/rollback/UI yok, canlıya verilmedi.
- Canlı UI: main 4d85ed3 (17.12.2026 toplu deploy: FR.006/012/014/020/035/036, İK.FR.048 şikâyet, İDA.FR.001 duyuru + giriş penceresi + telefon bildirimi, İSG kartı: İSG.FR.005 iş kazası, İSG.FR.007 ramak kala). Önceki main 4e0eda2. Önceki main f4898a4 (17.12.2026 12:25 UTC, Vercel success, iki proje): + BigBag etiketi 60x40 termal (Bixolon/Seagull sürücü 'CSR 2026'), QR sabit adres csr-plastic-nine.vercel.app, QR okutunca bilgi kartı. Önceki: a3cb8c0, 71dfb20. Toplu deploy yapıldı: kart tasarımı v2, Kalite kartı, iade Depo sekmesi, Onay Bekleyenler, ortak sekme menüsü, arşiv görselleri, dolum formu Çuval No, Depo Haritası (ürün rengi, konum D1-B1-13-C, SQL yok).
- 17.12.2026 akşam: main d2026b0'a alındı (arşiv kartları+ikonlar, SQL 26 UI, SQL 27 duruş UI dahil) AMA Vercel yine rate limited → canlı site hâlâ 4d85ed3. 18.12'de: Vercel'de iki projede (csr-plastic, csr-plastic-sgfx) d2026b0 Redeploy, ya da kullanıcı 'yayınla' derse main'e boş commit. Sonra Yıldız vb. ile Dijital Arşiv'i kontrol et.
- 17.12.2026: main c613cd5'e alındı (İSG görseli, FR.010 atama-termin, Dijital Arşiv klasörleri, iptal/red, yazdır) AMA Vercel 'Deployment rate limited — retry in 24 hours' (günlük limit doldu) → canlı site hâlâ 4d85ed3. 18.12'de Vercel'de main'i Redeploy et (ya da main'e boş commit). Canlıya gönderim TOPLU yapılır, kullanıcı söyleyince.
- Not: dala her push iki Vercel önizlemesi açar (günlük limit); gereksiz push yapma.
- Deneme verisi temizliği CANLIDA YAPILDI (17.12.2026, 10_Deneme_Temizlik_Sil.sql): tüm işlem verileri 0, bolgeler 42 / kullanıcı 28 korundu, vardiya bu hafta kaldı, yedek şema csr_yedek_20261217 (88 tablo), CSR no 1'den, iş emri L-201'den. Kalan: Storage'daki deneme fotoğrafları (SQL silmez), cihazlarda eski yerel taslaklar. CANLIDA: Yeni Giriş 'Depodaki hazır BigBag' modu (kaynak ESKİ STOK (DEVİR), BigBag no elle; SQL 11). Kullanıcı gerçek BigBag girişine başladı.
- 18.12.2026: r-LDPE 2001 (son ürün): SQL 28 CANLIDA (CSR_28_OK, katalog 11). UI + dünkü d2026b0 kullanıcı onayıyla main'e alındı (toplu deploy).
- 20.12.2026: SQL 29 (Excel'den toplu lab girişi, yalnız tam eşleşen 195 BigBag) CANLIDA (CSR_29_OK, 195, 195). Dokunulmayan 39 BigBag (yazım hatalı 5, kg farklı 18, bulunamayan 16) elle girilecek.
- 21.12.2026: BigBag etiketi (ekran + 60x40 baskı): BigBag no, üretim tarihi, bölge eklendi. main ea77cf8 CANLI (Vercel iki proje success). SQL yok.
- 24.12.2026: Depo Haritası'na ÜRETİM BİNASI (UB-n, sabit ızgara yok, kareler BigBag geldikçe oluşur). main 9f7585f CANLI (Vercel iki proje success). SQL yok.
- 24.12.2026: Üretim binası UB-n otomatik artar (her BigBag ayrı kare). main 3ff8ea1 CANLI. SQL 30 (CSR000299→UB-2, 300→UB-3) HAZIR, kullanıcı çalıştıracak.
- 25.12.2026: Depo ürün kodu ZAYİ, İADE, DÖKÜNTÜ (main 7cbabbb CANLI; yalnız depo; D kataloğu/üretim formu değişmedi, SQL yok). main 7aae938 CANLI. Mustafa Eken (ekenmustafa@) şifresi kullanıcı isteğiyle sıfırlandı.
- Sıradaki: 0) DÖF formu (kullanıcı fotoğrafını atacak): FR.010 "DÖF Gerekli" seçilince otomatik DÖF kaydı + sorumlu/termin. 1) V8P tamamla  2) eski serbest yazımlı BigBag bölgelerini haritaya taşımak (kullanıcıyla)  3) görünüm iyileştirmeleri (modül başlık şeridi, formlar, Bakım/Arıtma/Vardiya).
- Ayrıntılı geçmiş: DEGISIKLIK-GECMISI-QR.md (gerekirse yalnız ilgili bölümü oku, tamamını değil).
- Yerel test: `npm test`, `npm run build`; DB testleri supabase/test-local (calistir.sh).

## Çalışma tarzı (token tasarrufu)
- Kısa ve net cevap; gereksiz tekrar yok.
- Ekran görüntüsü/önizleme yalnız büyük tasarım değişikliklerinde.
- Dosyaları baştan sona okuma; ilgili yeri arayıp yalnız o kısmı oku.
