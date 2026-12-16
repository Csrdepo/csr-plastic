import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { iadeDurumEtiketi, iadeKgGecerli, iadeAdimi } from '../src/modules/Depo/iadeYardim.js'
import { DURUM_RENKLERI } from '../src/components/depoSabitleri.js'

test('V8I: yarim iade kilo kontrolu', () => {
  assert.equal(iadeKgGecerli('300', 1000), true)
  assert.equal(iadeKgGecerli('300,5', 1000), true)
  assert.equal(iadeKgGecerli('1000', 1000), true)
  assert.equal(iadeKgGecerli('701', 1000, 300), false)
  assert.equal(iadeKgGecerli('700', 1000, 300), true)
  for (const k of ['0', '-5', '', 'abc', '1e3', '12.3456']) assert.equal(iadeKgGecerli(k, 1000), false, k)
})

test('V8I: durum etiketi ve depo adimi', () => {
  assert.equal(iadeDurumEtiketi({ durum: 'KARAR_BEKLIYOR' }), 'Kalite kararı bekliyor')
  assert.equal(iadeDurumEtiketi({ durum: 'AGROMEL' }), 'Karar: Agromelden besleme')
  assert.match(iadeAdimi({ durum: 'NORMAL_STOK', aksiyon_tamam: false }), /normal stok/)
  assert.match(iadeAdimi({ durum: 'KARANTINA', aksiyon_tamam: false }), /karantina/)
  assert.equal(iadeAdimi({ durum: 'NORMAL_STOK', aksiyon_tamam: true }), '')
})

test('V8I: KARANTINA rengi tanimli, elle durum listesinde secenek yok', () => {
  assert.ok(DURUM_RENKLERI.KARANTINA)
  const depo = readFileSync(new URL('../src/modules/Depo/DepoPage.jsx', import.meta.url), 'utf8')
  assert.ok(!/<option[^>]*value="KARANTINA"/.test(depo))
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(app, /kayit\.durum === 'KARANTINA' \|\| yeniDurum === 'KARANTINA'/)
  assert.match(app, /csr_iade_api/)
})
