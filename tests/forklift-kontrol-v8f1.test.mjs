import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { etkinKafa, aracMaddeleri, formDurumu, gonderilecekCevaplar, sorunlu, aracFormDurumu } from '../src/modules/Forklift/kontrolFormKurallari.js'

const sql = readFileSync(new URL('../supabase/migrations/20261213120000_csr_v8f1_forklift_kontrol_formu.sql', import.meta.url), 'utf8')
const sablon = { tur: 'VARDIYA_KONTROL', maddeler: JSON.parse(sql.match(/\$j\$(\[[\s\S]*?\])\$j\$/)[1]) }
const MAZOT = { id: 1, enerji_turu: 'MAZOT', degisebilir_atasman: true, mevcut_atasman: 'BIÇAKLI' }
const EB = { id: 2, enerji_turu: 'ELEKTRİK', degisebilir_atasman: false, mevcut_atasman: 'BIÇAKLI' }
const EA = { id: 3, enerji_turu: 'ELEKTRİK', degisebilir_atasman: false, mevcut_atasman: 'ATAŞMANLI' }
const kodlar = (a, k) => aracMaddeleri(sablon, a, etkinKafa(a, k)).map(m => m.kod)

test('kağıt formdaki 20 madde + 2 akü maddesi, kodlar tekil', () => {
  assert.equal(sablon.maddeler.length, 23)
  assert.equal(new Set(sablon.maddeler.map(m => m.kod)).size, 23)
  for (const m of sablon.maddeler) assert.match(m.kod, /^[A-Za-z0-9_-]{1,80}$/)
})

test('soru sayıları veritabanı testleriyle aynı', () => {
  assert.equal(kodlar(MAZOT, 'BIÇAKLI').length, 19)
  assert.equal(kodlar(MAZOT, 'ATAŞMANLI').length, 19)
  assert.equal(kodlar(EB).length, 18)
  assert.equal(kodlar(EA).length, 18)
})

test('araca göre doğru sorular', () => {
  assert.ok(kodlar(MAZOT, 'BIÇAKLI').includes('catal_durumu') && !kodlar(MAZOT, 'BIÇAKLI').includes('atasman_sorun'))
  assert.ok(kodlar(MAZOT, 'ATAŞMANLI').includes('atasman_sorun') && !kodlar(MAZOT, 'ATAŞMANLI').includes('catal_durumu'))
  for (const k of ['motor_yag_seviye', 'motor_kayis', 'motor_ic_temizlik', 'kacak_mazot']) { assert.ok(kodlar(MAZOT, 'BIÇAKLI').includes(k)); assert.ok(!kodlar(EB).includes(k)) }
  for (const k of ['aku_sarj', 'aku_kablo', 'kacak_elektrik']) { assert.ok(kodlar(EA).includes(k)); assert.ok(!kodlar(MAZOT, 'BIÇAKLI').includes(k)) }
  assert.ok(!kodlar(EA).includes('catal_durumu') && !kodlar(EB).includes('atasman_sorun'))
})

test('mazotluda kafa seçilmeden soru yok; elektrikli kafası sabit', () => {
  assert.equal(etkinKafa(MAZOT, ''), null)
  assert.deepEqual(aracMaddeleri(sablon, MAZOT, etkinKafa(MAZOT, '')), [])
  assert.equal(etkinKafa(EA, 'BIÇAKLI'), 'ATAŞMANLI')
})

test('"var mı" sorularında EVET sorundur', () => {
  const kacak = sablon.maddeler.find(m => m.kod === 'kacak_mazot'), fren = sablon.maddeler.find(m => m.kod === 'ayak_freni')
  assert.ok(sorunlu(kacak, true) && !sorunlu(kacak, false))
  assert.ok(sorunlu(fren, false) && !sorunlu(fren, true))
  assert.ok(!sorunlu(fren, undefined))
})

test('form durumu: eksik cevap, saat sayacı, sonuç', () => {
  const m = aracMaddeleri(sablon, EB, 'BIÇAKLI')
  const iyi = Object.fromEntries(m.map(x => [x.kod, x.dogru !== false]))
  assert.equal(formDurumu(m, {}, '10').eksik, 18)
  assert.ok(formDurumu(m, iyi, '1250,5').hazir)
  assert.equal(formDurumu(m, iyi, '1250,5').saat, 1250.5)
  for (const s of ['', '-1', 'abc', '1,234', '12.345']) assert.ok(!formDurumu(m, iyi, s).hazir, s)
  assert.equal(formDurumu(m, { ...iyi, lastik_deformasyon: true }, '1').sorunlar.length, 1)
})

test('sunucuya yalnız aracın soruları gider', () => {
  const m = aracMaddeleri(sablon, EA, 'ATAŞMANLI')
  const g = gonderilecekCevaplar(m, { catal_durumu: true, ...Object.fromEntries(m.map(x => [x.kod, true])) })
  assert.deepEqual(Object.keys(g).sort(), m.map(x => x.kod).sort())
})

test('ekranda form sekmesi var, "henüz açılmadı" yazısı kalktı', () => {
  const s = readFileSync(new URL('../src/modules/Forklift/ForkliftPage.jsx', import.meta.url), 'utf8')
  assert.ok(s.includes("['kontrol','Vardiya Kontrol Formu']"))
  assert.ok(s.includes('<KontrolFormu '))
  assert.ok(!s.includes('günlük kontrol formları henüz açılmadı'))
})

test('V8F2: otomatik arıza açılmaz, ekran da öyle söyler', () => {
  const v2 = readFileSync(new URL('../supabase/migrations/20261213130000_csr_v8f2_forklift_otomatik_ariza_yok.sql', import.meta.url), 'utf8')
  assert.ok(!v2.includes('bakim_ariza_kayitlari'))
  const k = readFileSync(new URL('../src/modules/Forklift/KontrolFormu.jsx', import.meta.url), 'utf8')
  assert.ok(k.includes('Otomatik arıza açılmaz') && !k.includes('Arıza kaydı #'))
})

test('V8F3: araç başına form durumu (onay / bekliyor / geri gönderildi)', () => {
  assert.deepEqual(aracFormDurumu([], 1), { tur: 'YOK' })
  assert.equal(aracFormDurumu([{ id: 1, forklift_id: 1, onay_durumu: 'BEKLIYOR' }], 1).tur, 'BEKLIYOR')
  assert.equal(aracFormDurumu([{ id: 1, forklift_id: 1, onay_durumu: 'ONAYLANDI' }], '1').tur, 'ONAYLANDI')
  const geri = aracFormDurumu([{ id: 1, forklift_id: 1, onay_durumu: 'BEKLIYOR', iptal_zamani: 'x', iptal_gerekcesi: 'Sayaç yanlış', iptal_eden: 'Amir' }], 1)
  assert.deepEqual(geri, { tur: 'GERI', gerekce: 'Sayaç yanlış', kim: 'Amir' })
  // geri gönderildikten sonra yeniden doldurulan form geçerlidir
  assert.equal(aracFormDurumu([{ id: 1, forklift_id: 1, iptal_zamani: 'x' }, { id: 2, forklift_id: 1, onay_durumu: 'BEKLIYOR' }], 1).tur, 'BEKLIYOR')
  assert.equal(aracFormDurumu([{ id: 1, forklift_id: 2, onay_durumu: 'ONAYLANDI' }], 1).tur, 'YOK')
})

test('V8F3: amir onay sekmesi ve Dijital Arşiv Forklift kartı bağlı', () => {
  const fp = readFileSync(new URL('../src/modules/Forklift/ForkliftPage.jsx', import.meta.url), 'utf8')
  const app0 = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.ok(fp.includes('<KontrolOnay ') && fp.includes("['onay','Form Onayı'"))
  // onay sekmesi yalnız vardiya amirine görünür (sistem sahibinde "yetkisiz" hatası çıkmasın)
  assert.ok(fp.includes("rol==='vardiya_amiri'?[['onay'") && app0.includes('rol={rol}'))
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.ok(app.includes("['forklift','forklift_kontrol','Forklift kontrol formları']"))
  assert.ok(app.includes("anaBolum==='forklift' ? <ForkliftArsiv"))
  const sql = readFileSync(new URL('../supabase/migrations/20261213140000_csr_v8f3_forklift_form_onay_arsiv.sql', import.meta.url), 'utf8')
  // ekrandaki arşiv rolleri sunucudakiyle aynı olmalı
  for (const r of ['vardiya_amiri','bakim_sefi','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi']) { assert.ok(app.includes(`'${r}'`)); assert.ok(sql.includes(`'${r}'`)) }
})
