import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('KYS.FR.012 etiket verisi mal kabulden dolar', async () => {
  const src = readFileSync(new URL('../src/modules/Hammadde/KabulEtiketi.jsx', import.meta.url), 'utf8')
  const fn = src.slice(src.indexOf('export function etiketVerisi'), src.indexOf('function Etiket('))
  const trTarih = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : (v || '') }
  const kg = v => v == null || v === '' ? '' : Number(v).toLocaleString('tr-TR')
  const etiketVerisi = new Function('trTarih', 'kg', fn.replace('export function etiketVerisi', 'return function') )(trTarih, kg)
  const v = etiketVerisi({ giris_tarihi: '2026-11-18', firma_adi: 'YILMAZ GERİ DÖNÜŞÜM', siparis_no: 'CSRDTR212', kabul_balya_adedi: 10, lot_no: 'YLMZ20261118-1421', hammadde_cinsi: 'HAM', oran: '80.20', net_kg: 5060, karar: 'KABUL' },
    [{ bolge_adi: '2/A', lot_no: 'YLMZ20261118-1421' }, { bolge_adi: '3/B', lot_no: 'BASKA' }])
  assert.equal(v.tarih, '18/11/2026'); assert.equal(v.balya, '10 BALYA'); assert.equal(v.bolge, '2/A')
  assert.equal(v.kabul, true); assert.equal(v.sartli, false); assert.equal(v.miktar, '5.060 KG'); assert.equal(v.onay, '5.060')
})

test('Kalite kartında ve mal kabul arşivinde etiket var', () => {
  const k = readFileSync(new URL('../src/modules/Kalite/KalitePage.jsx', import.meta.url), 'utf8')
  const h = readFileSync(new URL('../src/modules/Hammadde/HammaddePage.jsx', import.meta.url), 'utf8')
  assert.match(k, /KabulEtiketiPanel/); assert.match(k, /KYS\.FR\.012/)
  assert.match(h, /<KabulEtiketi malKabul=\{detay\}/)
})
