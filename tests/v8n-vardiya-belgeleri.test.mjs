import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forkliftBolumle, revYaz, vardiyaAdi, gunYaz, toplamKg, BELGE_TURLERI } from '../src/modules/VardiyaBelge/vardiyaBelge.js'
import { formBul } from '../src/formlar/formKatalogu.js'

const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('V8N: forklift hareketleri kâğıt form numaralarına bölünür', () => {
  const b = forkliftBolumle([
    { id: 1, tur: 'PRES_GIRIS' }, { id: 2, tur: 'TIR_INDIRME' }, { id: 3, tur: 'PRES_GIRIS' },
    { id: 4, tur: 'TERS_HAREKET' }, { id: 5, tur: 'BILINMEYEN' },
  ])
  assert.deepEqual(b.map(x => x.no), ['ÜRT.FR.010', 'ÜRT.FR.012', null])
  assert.deepEqual(b.find(x => x.no === 'ÜRT.FR.012').satirlar.map(r => r.id), [1, 3])
  assert.deepEqual(b.at(-1).satirlar.map(r => r.id), [4, 5])
  assert.equal(forkliftBolumle([]).length, 0)
})

test('V8N: form numaraları katalogda var', () => {
  for (const no of ['ÜRT.FR.010', 'ÜRT.FR.011', 'ÜRT.FR.012', 'ÜRT.FR.013', BELGE_TURLERI.BIGBAG_TESLIM.no, BELGE_TURLERI.DEPO_STOK.no]) {
    assert.ok(formBul(no), no)
  }
})

test('V8N: biçimler', () => {
  assert.equal(revYaz(0), '00')
  assert.equal(revYaz(3), '03')
  assert.equal(revYaz(null), '—')
  assert.match(vardiyaAdi(2), /20:00–08:00/)
  assert.equal(gunYaz('2026-12-17'), '17.12.2026')
  assert.equal(toplamKg([{ kg: 1000 }, { kg: '500' }, { kg: 900, iptal: true }]), 1500)
})

test('V8N: Onay Bekleyenler içinde ve arşiv kategorisi bağlı', () => {
  const app = oku('src/App.jsx')
  assert.doesNotMatch(app, /baslik:'Vardiya Onayı'/)
  assert.match(oku('src/modules/Onay/OnayMerkezi.jsx'), /<VardiyaOnayPanel( onSayi=\{setVbSayi\})? \/>/)
  assert.match(oku('src/modules/Onay/onaySayaci.js'), /csr_vardiya_belge_api/)
  assert.match(app, /\['vardiya_belge','vardiya_belgeleri','Vardiya belgeleri'\]/)
  assert.match(app, /anaBolum==='vardiya_belge' \? <VardiyaBelgeArsivi/)
  const onay = oku('src/modules/VardiyaBelge/VardiyaOnaySayfasi.jsx')
  assert.match(onay, /ozet: belge\.ozet/)
})
