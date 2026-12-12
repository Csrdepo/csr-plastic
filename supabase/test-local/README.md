# Yerel SQL testi (Supabase gerektirmez)

Production şema export'u (`database/CSR_DATABASE_SCHEMA_20261212.sql`) yerel bir
PostgreSQL'e yüklenir, V8E migration'ları uygulanır ve QR çuval senaryosu
adım adım doğrulanır. Production verisi kullanılmaz.

**Yalnız yerel Postgres'e karşı çalıştırın.** Betik hedef veritabanını silip yeniden oluşturur.

```bash
PGHOST=localhost PGPORT=5432 PGUSER=postgres ./supabase/test-local/calistir.sh
```

Dosyalar:

- `00_supabase_stub.sql`: `auth.uid()`, `auth.jwt()` ve Supabase rollerinin taklidi.
- `01_seed.sql`: test kullanıcıları (operatör, ikinci operatör, amir, depo), roller, aktif vardiya.
- `10_v8e_qr_cuval_senaryo.sql`: her adımı doğrulayan senaryo; ilk hatada durur.

Notlar:

- `csr_14b6b_bigbag_guard` bölge yazmayı production'daki sabit kullanıcı
  UUID'leriyle sınırlıyor. Seed bu yüzden o listedeki bir UUID'yi test depo kullanıcısı yapıyor.
- Bu test gerçek Supabase'in yerini tutmaz (Storage, Edge Function, PostgREST şema
  ayarları yok). Son doğrulama DEV Supabase projesinde yapılmalı.
