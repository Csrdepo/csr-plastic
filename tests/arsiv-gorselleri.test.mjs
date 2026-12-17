import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

// Her arşiv kartının görsel dosyası olmalı (yoksa kart görseli kırık görünür).
test('arsiv kartlarinin hepsinin gorseli var', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const esleme = Object.fromEntries([...(app.match(/const ARSIV_IKON=\{([^}]*)\}/)?.[1] || '').matchAll(/'?([^',:{}]+)'?:'([a-z_]+)'/g)].map(m => [m[1], m[2]]))
  const turler = [...new Set([...app.matchAll(/\['[a-z_]+','([^']+)','[^']*[A-ZÇĞİÖŞÜ ][^']*'\]/g)].map(m => m[1]))]
  const kys = readFileSync(new URL('../src/modules/KysForm/kysFormKurallari.js', import.meta.url), 'utf8')
  const kysNo = [...(kys.match(/KYS_ARSIV\s*=\s*\[([\s\S]*?)\n\]/)?.[1] || '').matchAll(/\['([^']+)'/g)].map(m => m[1])
  assert.ok(turler.length >= 15, 'arsiv turleri bulunamadi')
  assert.ok(kysNo.length >= 8, 'KYS arsiv formlari bulunamadi')
  for (const h of [...turler, ...kysNo]) {
    const dosya = new URL(`../public/csr-archive/ikon/${esleme[h] || h}.svg`, import.meta.url)
    assert.ok(existsSync(dosya), `${h} icin ikon yok`)
  }
})

test('ayristirma arsivi tek kart, makina sekmesi icerde', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const ayr = readFileSync(new URL('../src/modules/Ayristirma/AyristirmaPilot.jsx', import.meta.url), 'utf8')
  assert.ok(!app.includes("'ayristirma_makina','Ayrıştırma makina kullanım formları'"), 'makina ayri kart olmamali')
  assert.match(ayr, /function AyrArsiv\(/)
  assert.match(ayr, /makina=\{!chief&&!!profile\.makina_arsiv\}/, 'makina sekmesi eski yetki kuraliyla')
})

test('aritma arsiv karti: operator goremez, salt okunur', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const ar = readFileSync(new URL('../src/modules/Aritma/AritmaPage.jsx', import.meta.url), 'utf8')
  assert.match(app, /bolumAcik\('aritma'\) && rol !== 'aritma_operatoru'\) arsivSecenekleri\.push\(\['aritma','aritma_arsiv'/)
  assert.match(ar, /export function AritmaArsiv\(/)
  assert.match(ar, /\['sef','yonetici'\]\.includes\(durum\.rol\)/)
  assert.match(ar, /<Sef geri=\{\(\)=>\{\}\} saltOkunur arsiv\/>/)
})
