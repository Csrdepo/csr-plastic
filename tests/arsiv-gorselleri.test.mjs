import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

// Her arşiv kartının görsel dosyası olmalı (yoksa kart görseli kırık görünür).
test('arsiv kartlarinin hepsinin gorseli var', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const esleme = Object.fromEntries([...(app.match(/const ARSIV_GORSEL=\{([^}]*)\}/)?.[1] || '').matchAll(/([a-z_]+):'([a-z_]+)'/g)].map(m => [m[1], m[2]]))
  const turler = [...new Set([...app.matchAll(/\['(?:uretim|depo|bakim|istek|ayristirma)','([a-z_]+)','[^']*[A-ZÇĞİÖŞÜ ][^']*'\]/g)].map(m => m[1]))]
  assert.ok(turler.length >= 10, 'arsiv turleri bulunamadi')
  for (const h of turler) {
    const dosya = new URL(`../public/csr-archive/${esleme[h] || h}.webp`, import.meta.url)
    assert.ok(existsSync(dosya), `${h} icin gorsel yok`)
  }
})
