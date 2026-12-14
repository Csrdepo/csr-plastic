import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync(new URL('../supabase/migrations/20261214170000_csr_v8g8_mal_kabul_kalite_onayi.sql', import.meta.url), 'utf8')
const panel = readFileSync(new URL('../src/modules/Hammadde/KaliteOnayPanel.jsx', import.meta.url), 'utf8')

test('V8G8 mevcut mal kabul akışına dokunmuyor', () => {
  for (const yasak of ['csr_15_mal_kabul_onayla', 'FUNCTION csr_hammadde.yetki', 'FUNCTION public.csr_15_', 'ALTER TABLE csr_hammadde.mal_kabulleri', 'UPDATE csr_hammadde.mal_kabulleri', 'csr_hammadde.bolge_kullanimlari'])
    assert.ok(!sql.includes(yasak), 'migration içinde olmamalı: ' + yasak)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS csr_hammadde\.mal_kabul_kalite_onaylari/)
})

test('kalite onayı yalnız kalite rolüne, son onaydan sonra', () => {
  assert.match(sql, /v_rol IS DISTINCT FROM 'kalite'/)
  assert.match(sql, /m\.durum IN \('TAMAMLANDI','REDDEDİLDİ'\)/)
})

test('panel yalnız yeni RPC\'leri çağırır', () => {
  assert.ok(panel.includes("'csr_mkk_onayla'") && panel.includes("'csr_mkk_liste'"))
  assert.ok(!panel.includes('mal_kabul_onayla\''))
})
