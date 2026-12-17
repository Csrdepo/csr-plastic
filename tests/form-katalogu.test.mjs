import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { FORMLAR, BOLUMLER, formImzaVerisi, revizyonMetni } from '../src/formlar/formKatalogu.js'

const kayit = JSON.parse(readFileSync(new URL('../src/formlar/formRevizyonlari.json', import.meta.url), 'utf8'))
const imza = f => createHash('sha256').update(formImzaVerisi(f)).digest('hex').slice(0, 16)

test('36 form, numaralar benzersiz ve bölüm kısaltmalı', () => {
  assert.equal(FORMLAR.length, 44)
  assert.equal(new Set(FORMLAR.map(f => f.no)).size, 44)
  for (const f of FORMLAR) {
    assert.ok(BOLUMLER[f.bolum], f.no)
    assert.match(f.no, /^(ÜRT|HMD|DPL|ÇEV|BKM|YNT|İK|KYS|İDA|İSG)\.FR\.\d{3}$/)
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

test('her form numarası en az bir ekranda kullanılıyor, eski numara kalmadı', async () => {
  const { readdirSync, statSync } = await import('node:fs')
  const { join } = await import('node:path')
  const kok = new URL('../src/', import.meta.url).pathname
  const dosyalar = []
  const gez = d => { for (const a of readdirSync(d)) { const p = join(d, a); if (statSync(p).isDirectory()) { if (a !== 'formlar') gez(p) } else if (/\.(jsx?|mjs)$/.test(a)) dosyalar.push(p) } }
  gez(kok)
  const metin = dosyalar.map(p => readFileSync(p, 'utf8')).join('\n')
  for (const f of FORMLAR) assert.ok(metin.includes(`'${f.no}'`) || metin.includes(`"${f.no}"`), `${f.no} ${f.ad} hiçbir ekranda yok`)
  for (const eski of ['ÇEV.FR.006', "ilk_yayin_tarihi: '14.05.2024'", '19.07.2024', '25.11.2024']) assert.ok(!metin.includes(eski), 'Eski üst bilgi kaldı: ' + eski)
})
