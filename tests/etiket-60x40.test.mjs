import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ETIKET_60X40_CSS, ETIKET_GENISLIK_MM, ETIKET_YUKSEKLIK_MM } from '../src/modules/Depo/etiketBaski.js'

test('BigBag etiketi 60x40 mm termal baskı', () => {
  assert.equal(ETIKET_GENISLIK_MM, 60)
  assert.equal(ETIKET_YUKSEKLIK_MM, 40)
  assert.match(ETIKET_60X40_CSS, /@page\{size:60mm 40mm;margin:0\}/)
  // @page yalnız etiket basılırken eklenen stilde: sevkiyat listesi/formu baskısı etkilenmez.
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(app, /60mm 40mm/)
  const depo = readFileSync(new URL('../src/modules/Depo/DepoPage.jsx', import.meta.url), 'utf8')
  assert.match(depo, /etiket60x40Yazdir\(document\.getElementById\('yazdirilacak-etiket'\)/)
  const fn = depo.slice(depo.indexOf('async function etiketiYazdir'), depo.indexOf('async function etiketiYazdir') + 1500)
  assert.doesNotMatch(fn, /window\.print\(\)/)
})

test('BigBag etiketinde bölge satırı', async () => {
  const { etiketSatirlari, ETIKET_60X40_CSS } = await import('../src/modules/Depo/etiketBaski.js')
  assert.deepEqual(etiketSatirlari({ seri: 'CSR000276', urun: 'r-LDPE 2000', kg: 984, bolge: ' D2-B1-13-C ', no: 16, tarih: '2026-11-05' }), [
    ['e-seri', 'CSR000276'], ['e-urun', 'r-LDPE 2000'], ['e-kimlik', 'NO: 16\n05.11.2026'], ['e-bolge', 'BÖLGE:\nD2-B1-13-C'], ['e-net', 'NET: 984 KG']
  ])
  // Bölge boşsa satır yok (eski etiket düzeni).
  assert.deepEqual(etiketSatirlari({ seri: 'A', urun: 'B', kg: 1, bolge: '' }).map(x => x[0]), ['e-seri', 'e-urun', 'e-net'])
  assert.match(ETIKET_60X40_CSS, /\.e-bolge\{/)
  assert.match(ETIKET_60X40_CSS, /\.e-kimlik\{/)
  // Yalnız biri varsa o basılır; ikisi de yoksa satır yok.
  assert.deepEqual(etiketSatirlari({ seri: 'A', urun: 'B', kg: 1, tarih: '2026-01-05T00:00:00' })[2], ['e-kimlik', '05.01.2026'])
  assert.deepEqual(etiketSatirlari({ seri: 'A', urun: 'B', kg: 1, no: 0 })[2], ['e-kimlik', 'NO: 0'])
  assert.equal(etiketSatirlari({ seri: 'A', urun: 'B', kg: 1, tarih: 'bozuk' }).length, 3)
  const depo = readFileSync(new URL('../src/modules/Depo/DepoPage.jsx', import.meta.url), 'utf8')
  assert.match(depo, /bolge:k\.bigbag_bolgesi/)
  assert.match(depo, /no:k\.bigbag_no,tarih:k\.uretim_tarihi/)
  assert.match(depo, /BÖLGE: \{String\(seciliEtiket\.bigbag_bolgesi\)\.trim\(\)\}/)
})
