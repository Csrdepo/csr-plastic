import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { kaynakKisa, gunlukNoYaz } from '../src/components/bigbagNo.js'

test('günlük BigBag no kaynağıyla yazılır', () => {
  assert.equal(gunlukNoYaz(1, 'ARA ÜRÜN'), '#1 · Ara ürün')
  assert.equal(gunlukNoYaz(1, 'DOLUM İSTASYONU'), '#1 · Dolum ist.')
  assert.equal(gunlukNoYaz(3, 'HOMOJENİZASYON SİLOSU'), '#3 · Silo')
  assert.equal(gunlukNoYaz(2, ''), '#2')
  assert.equal(gunlukNoYaz(null, 'ARA ÜRÜN'), '')
  assert.equal(kaynakKisa('1. HAT'), '1. hat')
})

test('formlarda CSR seri no önde, günlük no kaynağıyla', () => {
  const bbf = readFileSync(new URL('../src/modules/BigBagForm/BigBagDolumFormlari.jsx', import.meta.url), 'utf8')
  assert.match(bbf, /<b>\{s\.seri_no \|\| '—'\}<\/b>/)
  assert.match(bbf, /gunlukNoYaz\(s\.bigbag_no, s\.kaynak\)/)
  assert.doesNotMatch(bbf, /<th>Ara Ürün QR<\/th>/)
  assert.match(bbf, /\{s\.qr_no && <small>QR: \{s\.qr_no\}<\/small>\}/)
  const vb = readFileSync(new URL('../src/modules/VardiyaBelge/VardiyaBelgeGorunum.jsx', import.meta.url), 'utf8')
  assert.match(vb, /gunlukNoYaz\(r\.bigbag_no, r\.kaynak\)/)
})
