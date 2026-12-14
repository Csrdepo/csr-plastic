import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SURECLER, formHatalari, degerlendirmeHatalari, surecAdlari, kayittanForm } from '../src/modules/Uygunsuzluk/uygunsuzlukKurallari.js'

const sql = readFileSync(new URL('../supabase/migrations/20261214160000_csr_v8g7_uygunsuzluk_formu.sql', import.meta.url), 'utf8')

test('süreç kodları veritabanı kısıtıyla aynı', () => {
  const m = sql.match(/surecler <@ ARRAY\[([^\]]+)\]/)
  const db = m[1].split(',').map(s => s.trim().replace(/'/g, ''))
  assert.deepEqual(SURECLER.map(s => s[0]), db)
})

test('form doğrulama', () => {
  assert.deepEqual(formHatalari({ uygunsuzluk_tarihi: '2026-12-10', surecler: ['ISG'], tanim: 'kapak açık' }, '2026-12-14'), [])
  assert.deepEqual(formHatalari({ uygunsuzluk_tarihi: '2026-12-20', surecler: [], tanim: ' ' }, '2026-12-14'), ['tarih ileri olamaz', 'tespit edilen süreç', 'uygunsuzluk tanımı'])
  assert.deepEqual(formHatalari({ uygunsuzluk_tarihi: '', surecler: ['ISG'], tanim: 'abc' }, '2026-12-14'), ['uygunsuzluk tarihi'])
})

test('değerlendirme doğrulama: DÖF gerekli ise no zorunlu', () => {
  assert.deepEqual(degerlendirmeHatalari({ degerlendirme: 'x', sonuc: 'KABUL', dof: 'GEREKSIZ', dof_no: '' }), [])
  assert.deepEqual(degerlendirmeHatalari({ degerlendirme: 'x', sonuc: 'KABUL', dof: 'GEREKLI', dof_no: ' ' }), ['DÖF No'])
  assert.deepEqual(degerlendirmeHatalari({ degerlendirme: '', sonuc: '', dof: '', dof_no: '' }), ['değerlendirme', 'sonuç', 'DÖF gerekli mi'])
})

test('yardımcılar', () => {
  assert.equal(surecAdlari(['URETIM', 'ISG']), 'Üretim, İSG')
  const f = kayittanForm({ uygunsuzluk_tarihi: '2026-12-10', surecler: ['ISG'], tanim: 't', duzeltici_faaliyet: null, rapor_no: '122026-1' })
  assert.deepEqual(f, { uygunsuzluk_tarihi: '2026-12-10', surecler: ['ISG'], tanim: 't', duzeltici_faaliyet: '' })
})

test('amir için ret yok: arayüzde REDDET çağrısı bulunmuyor', () => {
  const d = readFileSync(new URL('../src/modules/Uygunsuzluk/UygunsuzlukDetay.jsx', import.meta.url), 'utf8')
  assert.ok(!d.includes('REDDET'))
  assert.ok(d.includes("amirKarar('ONAYLA')") && d.includes("amirKarar('DUZELTME')"))
})
