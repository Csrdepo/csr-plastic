import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('V8K: telefon bildirimi iş emri başlığını taşır, arıza metni korunur', () => {
  const api = oku('api/csr-push.js'), sw = oku('public/sw.js')
  assert.match(api, /select\('id,alici,created_at,olay,baslik'\)/)
  assert.match(api, /n\.olay==='is_emri'/)
  assert.match(api, /Yeni arıza bildiriminiz var/)
  assert.match(sw, /typeof data\.body === 'string'/)
})

test('V8K: migration her iş emri ekleyişinde, açan hariç, bildirim yazar ve hatada iş emrini durdurmaz', () => {
  const sql = oku('supabase/migrations/20261216160000_csr_v8k_is_emri_bildirimi.sql')
  assert.match(sql, /AFTER INSERT ON public\.is_emirleri/)
  assert.match(sql, /IS DISTINCT FROM auth\.uid\(\)/)
  assert.match(sql, /EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/)
})
