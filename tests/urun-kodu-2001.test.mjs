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
