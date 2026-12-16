import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { birlestir, gunlereBol, kategori, olayAnahtari } from '../src/modules/CanliAkis/canliAkis.js'

const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('V8O: birleştirme tekrar etmez, yeniden eskiye sıralar', () => {
  const a = { zaman: '2026-12-17T08:00:00Z', kategori: 'URETIM', baslik: 'İş emri açıldı: L-1' }
  const b = { zaman: '2026-12-17T09:00:00Z', kategori: 'FORKLIFT', baslik: 'Presten sahaya taşıdı', kisi: 'Hasan' }
  const c = { zaman: '2026-12-17T07:00:00Z', kategori: 'BAKIM', baslik: 'Arıza bildirildi: Kırıcı' }
  const l = birlestir([a, c], [b, a])
  assert.deepEqual(l.map(o => o.baslik), [b.baslik, a.baslik, c.baslik])
  assert.equal(new Set(l.map(olayAnahtari)).size, 3)
  assert.deepEqual(birlestir([], [{ baslik: 'zamansız' }]), [])
})

test('V8O: İstanbul gününe göre gruplar', () => {
  const g = gunlereBol([
    { zaman: '2026-12-17T22:30:00Z', baslik: 'x' }, // İstanbul 18.12 01:30
    { zaman: '2026-12-17T20:00:00Z', baslik: 'y' }, // 17.12 23:00
    { zaman: '2026-12-17T08:00:00Z', baslik: 'z' },
  ])
  assert.deepEqual(g.map(x => x.anahtar), ['2026-12-18', '2026-12-17'])
  assert.deepEqual(g[1].olaylar.map(o => o.baslik), ['y', 'z'])
})

test('V8O: bilinmeyen kategori çökmez', () => {
  assert.equal(kategori('URETIM').ad, 'Üretim')
  assert.equal(kategori('YENI_TUR').ad, 'YENI_TUR')
})

test('V8O: ana sayfa kartı bağlı, yenileme 30 sn', () => {
  const app = oku('src/App.jsx')
  assert.match(app, /baslik:'Canlı Akış'/)
  assert.match(app, /canliAcik && vbOkurRol/)
  const s = oku('src/modules/CanliAkis/CanliAkis.jsx')
  assert.match(s, /csr_canli_akis/)
  assert.match(s, /YENILEME_MS = 30000/)
  assert.match(s, /visibilityState === 'visible'/)
})
