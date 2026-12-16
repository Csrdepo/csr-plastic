import test from 'node:test'
import assert from 'node:assert/strict'
import { bosSevkiyatFormuOlustur, sevkiyatSatirSorunlari } from '../src/modules/Depo/sevkiyatUtils.js'

test('V8J: boş form seriNo ve listeId taşır', () => {
  const f = bosSevkiyatFormuOlustur()
  assert.equal(f.listeId, null)
  assert.ok(f.satirlar.every(s => s.seriNo === ''))
})

test('V8J: firma ve dolu satır zorunlu, seriNo zorunlu, tekrar yok', () => {
  const f = bosSevkiyatFormuOlustur()
  assert.match(sevkiyatSatirSorunlari(f), /[Ff]irma/)
  f.firma = 'KOROOZ'
  assert.notEqual(sevkiyatSatirSorunlari(f), '')
  f.satirlar[0] = { ...f.satirlar[0], urun: 'PET', miktar: '1000' }
  assert.match(sevkiyatSatirSorunlari(f), /1/)
  f.satirlar[0].seriNo = 'CSR000082'
  assert.equal(sevkiyatSatirSorunlari(f), '')
  f.satirlar[1] = { ...f.satirlar[1], urun: 'PET', miktar: '900', seriNo: 'csr000082' }
  assert.notEqual(sevkiyatSatirSorunlari(f), '')
})
