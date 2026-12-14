import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hareketToplamlari, turAdi, malzemeAdi } from '../src/modules/Forklift/hareketKurallari.js'

test('hareket toplamları tür+malzeme bazında, kg bilinmeyenler ayrı sayılır', () => {
  const t = hareketToplamlari([
    { tur: 'PRES_GIRIS', malzeme_turu: 'ARAŞEFFAF', balya_adedi: 2, kg: 1500.5 },
    { tur: 'PRES_GIRIS', malzeme_turu: 'ARAŞEFFAF', balya_adedi: 3, kg: 2000 },
    { tur: 'TIR_INDIRME', malzeme_turu: 'HAM', balya_adedi: 20, kg: null },
    { tur: 'TERS_HAREKET', malzeme_turu: 'HAM', balya_adedi: 1, kg: 700 },
  ])
  assert.deepEqual(t.map(x => [x.tur, x.adet, x.balya, x.kg, x.kgBilinmeyen]), [
    ['PRES_GIRIS', 2, 5, 3500.5, 0], ['TIR_INDIRME', 1, 20, 0, 1], ['TERS_HAREKET', 1, 1, 700, 0]])
  assert.equal(turAdi('PRES_GIRIS'), 'Presten taşıma')
  assert.equal(malzemeAdi('ARAŞEFFAF'), 'Ara şeffaf')
  assert.equal(turAdi('YENI'), 'YENI')
})

test('arşiv mevcut RPC ile çalışır, limit 200 sınırında kalır, kontrol formları korunur', () => {
  const h = readFileSync('src/modules/Forklift/HareketArsivi.jsx', 'utf8')
  assert.match(h, /stokRpc\('hareket_arsivi'/)
  assert.match(h, /SAYFA = 200/)
  const a = readFileSync('src/modules/Forklift/ForkliftArsiv.jsx', 'utf8')
  assert.match(a, /forklift_kontrol_listesi/)
  assert.match(a, /ÜRT\.FR\.009/)
  assert.match(a, /Taşıma hareketleri/)
})
