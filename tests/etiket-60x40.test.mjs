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
