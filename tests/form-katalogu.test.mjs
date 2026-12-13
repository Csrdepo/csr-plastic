import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { FORMLAR, BOLUMLER, formImzaVerisi, revizyonMetni } from '../src/formlar/formKatalogu.js'

const kayit = JSON.parse(readFileSync(new URL('../src/formlar/formRevizyonlari.json', import.meta.url), 'utf8'))
const imza = f => createHash('sha256').update(formImzaVerisi(f)).digest('hex').slice(0, 16)

test('31 form, numaralar benzersiz ve bölüm kısaltmalı', () => {
  assert.equal(FORMLAR.length, 31)
  assert.equal(new Set(FORMLAR.map(f => f.no)).size, 31)
  for (const f of FORMLAR) {
    assert.ok(BOLUMLER[f.bolum], f.no)
    assert.match(f.no, /^(ÜRT|HMD|DPL|ÇEV|BKM|YNT)\.FR\.\d{3}$/)
    assert.ok(f.alanlar.length > 0 && f.alanlar.every(([b, a]) => b && a.length > 0), f.no)
  }
})

test('form alanı değiştiyse revizyon işlenmiş olmalı (npm run form-revizyon)', () => {
  for (const f of FORMLAR) assert.equal(kayit[f.no]?.imza, imza(f), `${f.no} ${f.ad} değişti: "npm run form-revizyon" çalıştırın`)
})

test('revizyon metni biçimi', () => {
  for (const f of FORMLAR) assert.match(revizyonMetni(f.no), /^(— \/ 00|\d\d\.\d\d\.\d{4} \/ \d\d)$/)
})

test('forklift formundaki sorular veritabanı şablonuyla aynı', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261213120000_csr_v8f1_forklift_kontrol_formu.sql', import.meta.url), 'utf8')
  const fk = FORMLAR.find(f => f.no === 'ÜRT.FR.009')
  const sorular = fk.alanlar.filter(([b]) => b.startsWith('Kontrol')).flatMap(([, a]) => a)
  for (const s of sorular) assert.ok(sql.includes(s), 'Migration içinde yok: ' + s)
})
