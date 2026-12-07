import test from 'node:test'
import assert from 'node:assert/strict'
import { cikisiDogrula } from '../src/components/cikisDogrulama.js'
const ok = async () => ({ error: null })
test('Çıkış başarılı olduğunda doğrulanır', async () => {
  assert.deepEqual(await cikisiDogrula(ok, ok), { basarili: true, bildirimHatasi: false })
})
test('Çıkış SDK hatası başarı sayılmaz', async () => {
  assert.equal((await cikisiDogrula(ok, async () => ({ error: new Error('secret') }))).basarili, false)
})
test('Çıkış ağ istisnası başarı sayılmaz', async () => {
  assert.equal((await cikisiDogrula(ok, async () => { throw Error('network') })).basarili, false)
})
test('Bildirim hatası çıkışı engellemez', async () => {
  assert.deepEqual(await cikisiDogrula(async () => { throw Error('push') }, ok), { basarili: true, bildirimHatasi: true })
})
test('Eksik çıkış yanıtı başarı sayılmaz', async () => {
  assert.equal((await cikisiDogrula(ok, async () => undefined)).basarili, false)
})
