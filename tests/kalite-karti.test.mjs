import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')

test('Kalite kartı: uygunsuzluk ve iade kararı Kalite içinde, ana sayfada ayrı kart yok', () => {
  const app = oku('src/App.jsx')
  assert.match(app, /id:'kalite',baslik:'Kalite'/)
  assert.doesNotMatch(app, /<MenuKart kart=\{\{id:'uygunsuzluk'/)
  assert.doesNotMatch(app, /<MenuKart kart=\{\{id:'iade'/)
  assert.match(app, /<KalitePage /)
  const k = oku('src/modules/Kalite/KalitePage.jsx')
  assert.match(k, /UygunsuzlukPage/)
  assert.match(k, /iadeKarar && <button/)
})

test('İstek / Öneri artık uygunsuzluk formu açmaz', () => {
  assert.doesNotMatch(oku('src/modules/Istek/IstekPage.jsx'), /Uygunsuzluk/)
})

test('BigBag İadeleri Depo içinde sekme', () => {
  const d = oku('src/modules/Depo/DepoPage.jsx')
  assert.match(d, /id:'iade',label:'BigBag İadeleri'/)
  assert.match(d, /iade:Boolean\(context\.iadeDurum\)/)
  assert.match(d, /sekme === 'iade' && context\.iadeDurum && <Suspense/)
  assert.match(oku('src/App.jsx'), /depoPageContext = \{ iadeDurum,/)
})
