import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FORM_BILGI, bekleyenSayisi, formBasligi, dolduranlar, anahtar } from '../src/modules/BigBagForm/bigbagFormKurallari.js'
import { formBul } from '../src/formlar/formKatalogu.js'

test('form numaraları katalogla aynı', () => {
  for (const f of Object.values(FORM_BILGI)) assert.equal(formBul(f.no)?.ad, f.ad)
})

test('bekleyen = onaylanmamış veya onaydan sonra değişmiş', () => {
  assert.equal(bekleyenSayisi([{ durum: 'BEKLIYOR' }, { durum: 'ONAYLANDI' }, { durum: 'DEGISTI' }]), 2)
  assert.equal(bekleyenSayisi(null), 0)
})

test('başlık, dolduranlar ve anahtar', () => {
  assert.equal(formBasligi({ form: 'SILO', uretim_gunu: '2026-03-25', vardiya: 0 }), 'Silo BigBag · 25.03.2026 · günlük')
  assert.equal(formBasligi({ form: 'DOLUM', uretim_gunu: '2026-03-25', vardiya: 2 }), 'Dolum istasyonu BigBag · 25.03.2026 · 2. vardiya')
  assert.deepEqual(dolduranlar([{ operator: 'A' }, { operator: 'B' }, { operator: 'A' }, {}]), ['A', 'B'])
  assert.equal(anahtar({ form: 'DOLUM', uretim_gunu: '2026-03-25', vardiya: '1' }), 'DOLUM|2026-03-25|1')
})

test('ekran yalnız V8G4 RPC lerini kullanır; SQL onay yetkisini ve imzayı denetler', () => {
  const j = readFileSync('src/modules/BigBagForm/BigBagDolumFormlari.jsx', 'utf8')
  for (const r of ['csr_bbf_liste', 'csr_bbf_detay', 'csr_bbf_onayla']) assert.match(j, new RegExp(`'${r}'`))
  const s = readFileSync('supabase/migrations/20261214130000_csr_v8g4_bigbag_dolum_formlari.sql', 'utf8')
  assert.match(s, /a\.rol='vardiya_amiri' OR \(a\.rol='depo_sefi'/)
  assert.match(s, /p_imza IS DISTINCT FROM z->>'imza'/)
  assert.match(s, /ENABLE ROW LEVEL SECURITY/)
})
