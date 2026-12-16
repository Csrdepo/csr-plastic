import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ayniEmir, gonderilmis, emirAdaylari, emirParametresi, emirBigBaglari } from '../src/modules/Uretim/isEmriSecimi.js'

const s = { form: 'uretim_kayit', gun: '2026-12-16', vardiya: 1 }
const e1 = { id: 11, is_emri_no: 'IE-1' }, e2 = { id: 12, is_emri_no: 'IE-2' }

test('ayni iş emri: kimlik varsa kimlik, yoksa numara', () => {
  assert.equal(ayniEmir({ is_emri_id: 11 }, { id: 11 }), true)
  assert.equal(ayniEmir({ is_emri_id: 11, is_emri_no: 'IE-1' }, { id: 12, no: 'IE-1' }), false)
  assert.equal(ayniEmir({ is_emri_id: 0, is_emri_no: 'IE-1' }, { id: 12, no: 'IE-2' }), false)
  assert.equal(ayniEmir({ is_emri_id: 0, is_emri_no: '' }, { id: 12, no: 'IE-2' }), true)
})

test('1. iş emri gönderildi, 2. açıldı: yalnız 2. aday', () => {
  const satirlar = [{ form_kodu: 'uretim_kayit', uretim_gunu: s.gun, vardiya: 1, durum: 'ONAY_BEKLIYOR', is_emri_id: 11, is_emri_no: 'IE-1' }]
  const a = emirAdaylari({ satirlar, s, gunlukGun: s.gun, emirler: [e2], taslaklar: [{ is_emri_id: 11, is_emri_no: 'IE-1' }] })
  assert.deepEqual(a.map(x => x.id), [12])
  assert.equal(gonderilmis(satirlar, s, { id: 11, no: 'IE-1' }), true)
  assert.equal(gonderilmis(satirlar, { ...s, form: 'uretim_makina' }, { id: 11, no: 'IE-1' }), false)
})

test('1. iş emri kapatıldı ama taslağı gönderilmedi: iki aday, seçim gerekir', () => {
  const a = emirAdaylari({ satirlar: [], s, gunlukGun: s.gun, emirler: [e2], taslaklar: [{ is_emri_id: 11, is_emri_no: 'IE-1' }], etiket: () => '1.EXTRUDER / 1.YIKAMA' })
  assert.deepEqual(a.map(x => [x.id, x.no]), [[11, 'IE-1'], [12, 'IE-2']])
  assert.equal(a[0].emir, null)
  assert.equal(a[1].emir, e2)
})

test('başka günün iş emri aday olmaz; eski kimliksiz taslak tekrar listelenmez', () => {
  assert.equal(emirAdaylari({ satirlar: [], s, gunlukGun: '2026-12-15', emirler: [e1], taslaklar: [] }).length, 0)
  const a = emirAdaylari({ satirlar: [], s, gunlukGun: s.gun, emirler: [e1], taslaklar: [{ is_emri_id: 0, is_emri_no: 'IE-1' }] })
  assert.deepEqual(a.map(x => x.id), [0])
})

test('parametre ve BigBag filtresi', () => {
  assert.deepEqual(emirParametresi({}), {})
  assert.deepEqual(emirParametresi({ emir: 0 }), { is_emri_id: '0' })
  assert.deepEqual(emirParametresi({ emir: 12 }), { is_emri_id: '12' })
  const liste = [{ is_emri_no: 'IE-1' }, { is_emri_no: 'IE-2' }, { is_emri_no: null }]
  assert.equal(emirBigBaglari(liste, 'IE-2').length, 2)
  assert.equal(emirBigBaglari(liste, '').length, 3)
})

test('UretimOnay iş emri seçimini kullanır, eski sunucuya uyumlu', () => {
  const src = readFileSync(new URL('../src/modules/Uretim/UretimOnay.jsx', import.meta.url), 'utf8')
  assert.match(src, /api\('taslaklar'/)
  assert.match(src, /Desteklenmeyen/)
  assert.match(src, /emirParametresi\(s\)/)
  assert.match(src, /emirBigBaglari\(/)
})

test('V8H migration: Ayrıştırma taslağı 0 slotu, d_bakiye dokunulmaz', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261216100000_csr_v8h_uretim_formu_is_emri.sql', import.meta.url), 'utf8')
  assert.match(sql, /AND is_emri_id=0 \/\*V8H:slot0\*\//)
  assert.ok(!/v8h_yama\('csr_hammadde\.d_(bakiye|ara_dogrula)/.test(sql) && !/FUNCTION csr_hammadde\.d_(bakiye|ara_dogrula)/.test(sql))
  const rb = readFileSync(new URL('../supabase/rollback/20261216100000_csr_v8h_geri_al.sql', import.meta.url), 'utf8')
  assert.match(rb, /V8H geri alma DURDU/)
})
