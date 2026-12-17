import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { QR_ADRES } from '../src/components/depoSabitleri.js'

const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('etiket QR linki sabit canlı adres', () => {
  assert.equal(QR_ADRES, 'https://csr-plastic-nine.vercel.app')
  assert.match(app, /return `\$\{QR_ADRES\}\/\?seri=\$\{encodeURIComponent\(seriNo\)\}`/)
  assert.doesNotMatch(app, /window\.location\.origin\}\/\?seri=/)
})

test('telefon kamerasıyla açılan ?seri= linki BigBag bilgi kartını açar', () => {
  const i = app.indexOf("const okunanSeri = params.get('seri')")
  const blok = app.slice(i, i + 900)
  assert.match(blok, /setDetayKayit\(\{ \.\.\.bulunan/)
  assert.doesNotMatch(blok, /formuOtomatikDoldur/)
  assert.match(blok, /if \(depoIzin\.qr\)/)
})
