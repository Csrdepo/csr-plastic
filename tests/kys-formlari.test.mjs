import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BOS_FR014, BOS_FR036, BOS_KALEM, fr014Hatalari, fr014Veri, fr036Hatalari, degerlendirmeHatalari, kalemBigbagtan } from '../src/modules/KysForm/kysFormKurallari.js'

test('KYS.FR.014 istemci denetimi ve gönderilecek veri', () => {
  const f = BOS_FR014()
  assert.ok(fr014Hatalari(f).includes('Firma bilgisi'))
  assert.ok(fr014Hatalari(f).includes('En az bir ürün satırı'))
  f.firma = 'ABC Ltd'; f.kalemler = [{ ...BOS_KALEM(), bigbag_no: 'CSR000005' }, BOS_KALEM()]
  assert.deepEqual(fr014Hatalari(f), ['Her satırda ürün bilgisi'])
  f.kalemler[0].urun = ' r-LDPE '
  assert.deepEqual(fr014Hatalari(f), [])
  const v = fr014Veri(f)
  assert.equal(v.kalemler.length, 1)
  assert.equal(v.kalemler[0].urun, 'r-LDPE')
  f.kalemler = Array.from({ length: 6 }, () => ({ ...BOS_KALEM(), urun: 'x' }))
  assert.ok(fr014Hatalari(f).includes('En fazla 5 ürün'))
})

test('KYS.FR.014 BigBag kaydından otomatik doldurma', () => {
  const k = kalemBigbagtan({ ...BOS_KALEM(), bigbag_no: 'CSR5', numune_sayisi: '2' }, { seri_no: 'CSR000005', urun_kodu: 'r-LDPE 2000', is_emri: 'L-201', uretim_tarihi: '2026-12-17', miktar: 1050 })
  assert.deepEqual(k, { urun: 'r-LDPE 2000', is_emri: 'L-201', bigbag_no: 'CSR000005', uretim_tarihi: '2026-12-17', bigbag_kg: '1050', numune_sayisi: '2', numune_miktari: '' })
  assert.equal(kalemBigbagtan({ urun: 'Elle' }, null).urun, 'Elle')
})

test('KYS.FR.036 bildirim ve değerlendirme denetimi', () => {
  const f = BOS_FR036()
  assert.deepEqual(fr036Hatalari(f), ['İlgili personel', 'Bildirim konusu', 'İlgili birim', 'Öncelik', 'Gözlemlenen durum'])
  Object.assign(f, { ilgili_personel: 'Ali Veli', konular: ['KKD', 'DIGER'], birimler: ['ISG'], oncelik: 'ACIL', gozlem: 'Baret yok' })
  assert.deepEqual(fr036Hatalari(f), ['Diğer konu açıklaması'])
  f.diger_aciklama = 'Gürültü'
  assert.deepEqual(fr036Hatalari(f), [])
  assert.deepEqual(degerlendirmeHatalari({ sonuc: '', durum: 'X' }), ['Değerlendirme sonucu', 'Durum'])
  assert.deepEqual(degerlendirmeHatalari({ sonuc: 'Eğitim verildi', durum: 'TAMAMLANDI' }), [])
})

test('SQL 13: tablolar kapalı, RPC yetkileri ve rol kuralları', () => {
  const s = readFileSync(new URL('../supabase/operations/13_KYS_Formlari_FR014_FR036.sql', import.meta.url), 'utf8')
  for (const f of ['csr_kys_form_profil', 'csr_kys_form_kaydet', 'csr_kys_form_karar', 'csr_kys_form_listesi', 'csr_kys_form_getir'])
    assert.match(s, new RegExp(`FUNCTION public\\.${f}\\([^)]*\\)[^;]*?SECURITY DEFINER SET search_path TO ''`, 's'), f)
  assert.match(s, /REVOKE ALL ON csr_kys\.kys_formlar, csr_kys\.kys_form_gecmisi, csr_kys\.kys_form_sayac FROM PUBLIC/)
  assert.match(s, /'fr014_onay',\s+p_rol IN \('kalite','sistem_sahibi'\)/)
  assert.match(s, /'fr036_degerlendir', p_rol IN \('kalite','insan_kaynaklari','sistem_sahibi'\)/)
  assert.match(s, /data:image\/\(jpeg\|webp\);base64/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./, 'mevcut tablolara dokunmaz')
})

test('Kalite kartı FR.014 / FR.036 kutuları ve App bağlantısı', () => {
  const k = readFileSync(new URL('../src/modules/Kalite/KalitePage.jsx', import.meta.url), 'utf8')
  assert.match(k, /csr_kys_form_profil/)
  assert.match(k, /KYS\.FR\.014/); assert.match(k, /KYS\.FR\.036/)
  const a = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(a, /bigbagBul=\{kaliteBigbagBul\}/)
})

test('SQL 14: kullanıcının istediği yetkiler, kendi formunu onaylama yasağı, FR.012 onayı', () => {
  const s = readFileSync(new URL('../supabase/operations/14_KYS_Form_Yetkileri_FR012_Onay.sql', import.meta.url), 'utf8')
  assert.match(s, /'fr014_olustur', p_rol IN \('depo_operatoru','depo_sefi','depo_lojistik','vardiya_amiri','kalite','sistem_sahibi'\)/)
  assert.match(s, /'fr014_onay',\s+p_rol IN \('kalite','vardiya_sevkiyat','vardiya_izleme','depo_lojistik','sistem_sahibi'\)/)
  assert.match(s, /'fr036_olustur', p_rol IN \('vardiya_amiri','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','insan_kaynaklari','sistem_sahibi'\)/)
  assert.match(s, /'fr012_olustur', p_rol IN \('depo_sefi','vardiya_amiri','sistem_sahibi'\)/)
  assert.match(s, /'fr012_onay',\s+p_rol IN \('kalite','sistem_sahibi'\)/)
  assert.match(s, /Kendi doldurduğunuz formu onaylayamazsınız/)
  assert.match(s, /CREATE UNIQUE INDEX IF NOT EXISTS kys_formlar_fr012_mal_kabul/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
})

test('FR.012 etiket: yazdırma yalnız Kalite onayından sonra', () => {
  const k = readFileSync(new URL('../src/modules/Hammadde/KabulEtiketi.jsx', import.meta.url), 'utf8')
  assert.match(k, /\{onaylanmis && <button type="button" className="hs-birincil" onClick=\{yazdir\}>/)
  assert.match(k, /\{onaylanmis && createPortal\(/)
  assert.match(k, /csr_kys_form_kaydet/); assert.match(k, /csr_kys_form_karar/)
})

test('KYS.FR.006: istemci denetimleri ve SQL 15 kuralları', async () => {
  const { BOS_FR006, fr006Hatalari, malzemeKararHatalari } = await import('../src/modules/KysForm/kysFormKurallari.js')
  assert.deepEqual(fr006Hatalari(BOS_FR006()), ['Uygunsuzluğun tanımı', 'Tespit yapılan bölüm'])
  assert.deepEqual(fr006Hatalari({ ...BOS_FR006(), tanim: 'Renkli parça', bolumler: ['AYRISTIRMA'] }), [])
  assert.deepEqual(malzemeKararHatalari({ karar: 'SARTLI' }), ['Şartlı kabul türü'])
  assert.deepEqual(malzemeKararHatalari({ karar: 'SARTLI', sartli_tur: 'URUN_KODU' }), ['Yeni ürün kodu'])
  assert.deepEqual(malzemeKararHatalari({ karar: 'RED' }), [])
  const s = readFileSync(new URL('../supabase/operations/15_KYS_FR006_Uygun_Olmayan_Malzeme.sql', import.meta.url), 'utf8')
  assert.match(s, /'fr006_olustur', p_rol IN \('vardiya_amiri','depo_sefi','ayristirma_sefi','kalite','vardiya_sevkiyat','sistem_sahibi'\)/)
  assert.match(s, /'fr006_onay',\s+p_rol IN \('kalite','sistem_sahibi'\)/)
  assert.match(s, /substr\(d,5,2\)\|\|'\/'\|\|substr\(d,1,4\)\|\|'\/'\|\|n/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
})

test('İK.FR.048 şikâyet: SQL 16 akışı ve gizlilik, İK kartında giriş', () => {
  const s = readFileSync(new URL('../supabase/operations/16_IK_FR048_Sikayet_Kayit.sql', import.meta.url), 'utf8')
  assert.match(s, /'sk_olustur', p_rol IS NOT NULL/)
  assert.match(s, /'sk_amir',\s+p_rol IN \('vardiya_amiri','sistem_sahibi'\)/)
  assert.match(s, /'sk_ik',\s+p_rol IN \('insan_kaynaklari','vardiya_izleme','sistem_sahibi'\)/)
  assert.match(s, /'sk_tumu',\s+p_rol IN \('vardiya_amiri','insan_kaynaklari','vardiya_izleme','sistem_sahibi'\)/)
  assert.match(s, /yeni := 'IK_ONAYI'/); assert.match(s, /yeni := 'ARSIV'/)
  assert.match(s, /Kendi şikayetinizi onaylayamazsınız/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
  const ik = readFileSync(new URL('../src/modules/IK/IkPage.jsx', import.meta.url), 'utf8')
  assert.match(ik, /<KysFormPage form="İK.FR.048"/)
})

test('KYS.FR.020 kontrol onay: SQL 17 kuralları ve Kalite kartı', () => {
  const s = readFileSync(new URL('../supabase/operations/17_KYS_FR020_Kontrol_Onay.sql', import.meta.url), 'utf8')
  assert.match(s, /'fr020_olustur', p_rol IN \('kalite','sistem_sahibi'\)/)
  assert.match(s, /'fr020_onay',\s+p_rol IN \('vardiya_sevkiyat','sistem_sahibi'\)/)
  assert.match(s, /Bu klasör ve ay için kontrol formu zaten var/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
  const k = readFileSync(new URL('../src/modules/Kalite/KalitePage.jsx', import.meta.url), 'utf8')
  assert.match(k, /KYS\.FR\.020/)
})

test('KYS.FR.035 satın alma giriş: karar önerisi ve SQL 18 kuralları', async () => {
  const src = readFileSync(new URL('../src/modules/KysForm/SatinAlmaFormu.jsx', import.meta.url), 'utf8')
  const fn = src.slice(src.indexOf('export function kararOnerisi'), src.indexOf('const Secim'))
  const kararOnerisi = new Function(fn.replace('export function kararOnerisi', 'return function'))()
  assert.equal(kararOnerisi({ dokumanlar: { MSDS: { gerekli: true, var: true, uygun: 'UYGUN' } }, fiziksel: { AMBALAJ: 'UYGUN' } }), 'KABUL')
  assert.equal(kararOnerisi({ dokumanlar: { MSDS: { gerekli: true, var: false } }, fiziksel: { AMBALAJ: 'UYGUN' } }), 'SARTLI')
  assert.equal(kararOnerisi({ dokumanlar: {}, fiziksel: { HASAR: 'DEGIL' } }), 'RED')
  const s = readFileSync(new URL('../supabase/operations/18_KYS_FR035_Satin_Alma_Giris.sql', import.meta.url), 'utf8')
  assert.match(s, /'fr035_olustur', p_rol IN \('bakim_sefi','aritma_sefi','vardiya_amiri','depo_sefi','ayristirma_sefi','sistem_sahibi'\)/)
  assert.match(s, /'fr035_onay',\s+p_rol IN \('kalite','sistem_sahibi'\)/)
  assert.match(s, /Kararı seçin \(Kabul \/ Şartlı kabul \/ Red\)/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
})

test('İDA.FR.001 duyuru: SQL 19 yetkileri, giriş penceresi her ekranda', async () => {
  const { duyuruHatalari, duyuruTarih } = await import('../src/modules/Duyuru/duyuruKurallari.js')
  assert.deepEqual(duyuruHatalari({}), ['Başlık', 'Duyuru metni'])
  assert.equal(duyuruTarih('2026-02-05'), '05.02.2026')
  const s = readFileSync(new URL('../supabase/operations/19_IDA_FR001_Duyuru.sql', import.meta.url), 'utf8')
  assert.match(s, /p_rol IN \('vardiya_sevkiyat','vardiya_izleme','kalite','insan_kaynaklari','depo_sefi','ayristirma_sefi','aritma_sefi','bakim_sefi','vardiya_amiri','sistem_sahibi'\)/)
  assert.match(s, /ALTER TABLE csr_kys\.duyurular ENABLE ROW LEVEL SECURITY/)
  assert.doesNotMatch(s, /bigbag_kayitlari|csr_hammadde\./)
  const m = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(m, /<DuyuruPenceresi \/>/)
})

test('SQL 20: duyuru yayınlanınca zil + telefon bildirimi (yapan hariç), hata duyuruyu engellemez', () => {
  const s = readFileSync(new URL('../supabase/operations/20_Duyuru_Telefon_Bildirimi.sql', import.meta.url), 'utf8')
  assert.match(s, /INSERT INTO public\.csr_bildirimler\(alici, ariza_id, olay, baslik\)/)
  assert.match(s, /'duyuru', left\('📢 Duyuru: '\|\|d\.baslik, 300\)/)
  assert.match(s, /WHERE a\.kullanici_uid IS DISTINCT FROM b\.uid/)
  assert.match(s, /EXCEPTION WHEN OTHERS THEN RAISE WARNING 'CSR duyuru bildirimi yazılamadı/)
  const p = readFileSync(new URL('../api/csr-push.js', import.meta.url), 'utf8')
  assert.match(p, /n\.olay==='is_emri'\|\|n\.olay==='duyuru'/)
  const z = readFileSync(new URL('../src/components/ArizaBildirimleri.jsx', import.meta.url), 'utf8')
  assert.match(z, /duyuru:\['📢','green'\]/)
})

test('İSG.FR.005 iş kazası: zorunlu alanlar ve TC', async () => {
  const { isKazasiHatalari, ISG_BOLUMLER } = await import('../src/modules/KysForm/isgKurallari.js')
  assert.equal(isKazasiHatalari({ sigortali_ad: 'Ali Veli', tc: '12345678901', kaza_tarihi: '2026-12-17', olay: 'Yanık' }).length, 0)
  assert.deepEqual(isKazasiHatalari({ sigortali_ad: 'Al', tc: '0234', kaza_tarihi: '', olay: '' }).length, 4)
  const anahtarlar = ISG_BOLUMLER.flatMap(([, a]) => a.map(x => x[0]))
  assert.equal(new Set(anahtarlar).size, anahtarlar.length)
  assert.ok(anahtarlar.every(k => /^[a-z_]+$/.test(k)))
})

test('İSG.FR.007 ramak kala: zorunlu alanlar', async () => {
  const { rkHatalari, BOS_RK, RISKLER } = await import('../src/modules/KysForm/isgKurallari.js')
  assert.equal(rkHatalari({ ...BOS_RK(), bolum: 'Depo', aciklama: 'Forklift' }).length, 0)
  assert.equal(rkHatalari({ olay_tarihi: '', bolum: '', aciklama: '' }).length, 3)
  assert.deepEqual(RISKLER.map(r => r[0]), ['DUSUK', 'ORTA', 'YUKSEK'])
})
