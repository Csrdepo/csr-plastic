# Yerel mod

Uygulamayı canlı veya DEV Supabase'e bağlanmadan, tamamen kendi bilgisayarınızda çalıştırır.
Production şeması (veri olmadan) Docker içindeki yerel bir Supabase'e yüklenir.

## Gerekenler (bir kez)
- Docker Desktop (açık olmalı, en az 4 GB bellek)
- Node.js
- Windows PowerShell (Windows'ta hazır gelir)
- Şema dosyası: handover zip'indeki `CSR-PLASTIC/database/CSR_DATABASE_SCHEMA_20261212.sql`
  dosyasını projedeki `database/` klasörüne kopyalayın (güvenlik için GitHub'da tutulmuyor)

## Komutlar
```
npm run yerel          # başlat (ilk sefer 5-10 dk)
npm run yerel:durdur   # durdur (veriler korunur)
npm run yerel:sifirla  # yerel veritabanını silip sıfırdan kur
```

Uygulama: http://localhost:5173 · Veritabanı paneli: http://127.0.0.1:54323

Test kullanıcıları (şifre `Yerel1234!`): `operator@yerel.test`, `operator2@yerel.test`,
`amir@yerel.test`, `depo@yerel.test`, `sahip@yerel.test`.

## Nasıl çalışır
- `.yerel-supabase/` ayrı bir Supabase klasörüdür; repodaki `supabase/migrations` otomatik uygulanmaz
  (o dosyalar mevcut şemayı yamalar, boş veritabanında çalışmaz). Betik şemayı yükler, sonra V8E migration'larını uygular.
- Adres ve anahtar `.env.development.local` dosyasına yazılır; `.env.local` dosyanıza dokunulmaz.
  Durdurunca bu dosya silinir ve uygulama yeniden `.env.local` ayarını kullanır.
- Vardiya yerel olarak 23 saat açık tutulur; ertesi gün `npm run yerel` ile tazelenir.
- Edge Function, e-posta ve push bildirimleri yerel modda çalışmaz.
