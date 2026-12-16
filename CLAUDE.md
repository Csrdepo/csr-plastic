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
