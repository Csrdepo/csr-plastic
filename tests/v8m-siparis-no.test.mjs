import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('V8M: yurt içinde sipariş no gönderilmez (sunucu verir), yurt dışında zorunlu ve elle', () => {
  const s = oku('src/modules/Hammadde/HammaddePage.jsx')
  assert.match(s, /p_siparis_no:kabul\.p_yurtdisi\?\(kabul\.p_siparis_no\|\|''\)\.trim\(\):null/)
  assert.match(s, /Otomatik verilir/)
  const sql = oku('supabase/migrations/20261216200000_csr_v8m_siparis_no_otomatik.sql')
  assert.match(sql, /START 1/)
  assert.match(sql, /nextval\('csr_hammadde\.mal_kabul_siparis_seq'\)/)
})
