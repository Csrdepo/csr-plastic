import test from 'node:test'
import assert from 'node:assert/strict'
import { DEPO_URUN_KODLARI, ARA_URUN_KODLARI } from '../src/components/urunKodlari.js'
import { URETIM_URUN_KODLARI } from '../src/modules/Uretim/uretimFormKurallari.js'
import { urunRengiGetir } from '../src/modules/Depo/depoUtils.js'

test('r-LDPE 2001 son ürün olarak depo ve üretim listelerinde', () => {
  assert.ok(DEPO_URUN_KODLARI.includes('r-LDPE 2001'))
  assert.ok(URETIM_URUN_KODLARI.includes('r-LDPE 2001'))
  assert.ok(!ARA_URUN_KODLARI.includes('r-LDPE 2001'))
  assert.equal(urunRengiGetir('r-LDPE 2001'), '#b91c1c')
  assert.equal(DEPO_URUN_KODLARI.indexOf('r-LDPE 2001'), DEPO_URUN_KODLARI.indexOf('r-LDPE 2000') + 1)
})

test('ZAYİ, İADE ve DÖKÜNTÜ depo ürün kodu (r-LDPE dışı, yalnız depo)', async () => {
  const { URUN_KODLARI } = await import('../src/components/depoSabitleri.js')
  const { DEPO_URUN_KODLARI, ARA_URUN_KODLARI } = await import('../src/components/urunKodlari.js')
  const { rLdpeKodNormalizeEt, rLdpeKayitMi, urunRengiGetir } = await import('../src/modules/Depo/depoUtils.js')
  const { URETIM_URUN_KODLARI } = await import('../src/modules/Uretim/uretimFormKurallari.js')
  assert.deepEqual(URUN_KODLARI.slice(-3), ['ZAYİ', 'İADE', 'DÖKÜNTÜ'])
  // D kataloğu (silo/ara) ve üretim formu değişmez: SQL gerekmez.
  for (const k of ['ZAYİ', 'İADE', 'DÖKÜNTÜ']) {
    assert.ok(!DEPO_URUN_KODLARI.includes(k)); assert.ok(!ARA_URUN_KODLARI.includes(k)); assert.ok(!URETIM_URUN_KODLARI.includes(k))
  }
  for (const [g, c] of [['zayi', 'ZAYİ'], ['Zayı', 'ZAYİ'], ['ZAYI', 'ZAYİ'], [' iade ', 'İADE'], ['IADE', 'İADE'], ['dokuntu', 'DÖKÜNTÜ'], ['Döküntü', 'DÖKÜNTÜ'], ['DOKUNTU', 'DÖKÜNTÜ'], ['r-ldpe 2000', 'r-LDPE 2000']]) assert.equal(rLdpeKodNormalizeEt(g), c)
  // Depo listesi ve sıradaki CSR no bu kayıtları da görür.
  assert.ok(rLdpeKayitMi({ urun_kodu: 'ZAYİ' })); assert.ok(rLdpeKayitMi({ urun_kodu: 'iade' })); assert.ok(!rLdpeKayitMi({ urun_kodu: 'X' }))
  assert.equal(urunRengiGetir('ZAYİ'), '#44403c'); assert.equal(urunRengiGetir('İADE'), '#c026d3'); assert.equal(urunRengiGetir('DÖKÜNTÜ'), '#92400e'); assert.ok(rLdpeKayitMi({ urun_kodu: 'DÖKÜNTÜ' }))
})
