import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { labels, payload, C } from '../src/modules/Ayristirma/fmForm.mjs'

const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('ara şeffaf formun en başında ve çıkan toplama dahil (FM)', () => {
  assert.deepEqual(labels[0], ['ara_seffaf_kg', 'Ara şeffaf'])
  const f = Object.fromEntries(labels.map(([k]) => [k, '']))
  f.ara_seffaf_kg = '9000'; f.bal_kopugu_kg = '2'
  const p = payload(C, f, { kg: 9850 })
  assert.equal(p.ara_seffaf_kg, 9000)
  assert.equal(p.toplam_kg, 9002)
})

test('eski taslakta ara şeffaf yoksa 0 sayılır (FM)', () => {
  const f = Object.fromEntries(labels.filter(([k]) => k !== 'ara_seffaf_kg').map(([k]) => [k, 1]))
  const p = payload(C, f, { kg: 1 })
  assert.equal(p.ara_seffaf_kg, 0)
  assert.equal(p.toplam_kg, labels.length - 1)
})

test('pilot ayrıştırma çizelgesi ve eski ekran da ara şeffafla başlar', () => {
  assert.match(oku('src/modules/Ayristirma/AyristirmaPilot.jsx'), /const labels=\[\['ara_seffaf_kg','Ara şeffaf'\]/)
  const u = oku('src/modules/Uretim/UretimPage.jsx')
  assert.match(u, /sayiCevir\(acf\.ara_seffaf_kg\) \+/)
  assert.match(u, /ara_seffaf_kg: sayiCevir\(kayit\.ara_seffaf_kg\)/)
})

test('V8G1 sunucu tarafı: kolon, 5 fonksiyon, eski taslak uyumu ve geri alma', () => {
  const m = oku('supabase/migrations/20261214100000_csr_v8g1_ayristirma_ara_seffaf.sql')
  assert.match(m, /ADD COLUMN IF NOT EXISTS ara_seffaf_kg numeric DEFAULT 0/)
  assert.equal((m.match(/coalesce\(\(f->>'ara_seffaf_kg'\)::numeric,0\)/g) || []).length, 2)
  assert.match(m, /COALESCE\(c\.ara_seffaf_kg,0\)/)
  assert.match(m, /ara_seffaf_kg=COALESCE\(c\.ara_seffaf_kg,0\)/)
  assert.match(m, /f\.ara_seffaf_kg,f\.bal_kopugu_kg/)
  const r = oku('supabase/rollback/20261214100000_csr_v8g1_geri_al.sql')
  assert.match(r, /Ara seffaf verisi girilmis kayit var/)
  assert.ok(!r.includes("ara_seffaf_kg=COALESCE"))
})
