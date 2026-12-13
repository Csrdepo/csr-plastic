// Form alanları değişince revizyonu otomatik işler: imza farklıysa revizyon no +1, tarih = bugün (İstanbul).
// İlk yayın (01.01.2027) öncesindeki değişiklikler revizyon saymaz, yalnız imza güncellenir.
// Kullanım: npm run form-revizyon   (değişiklik varsa formRevizyonlari.json güncellenir; dosya commit edilmeli)
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { FORMLAR, formImzaVerisi } from '../src/formlar/formKatalogu.js'

const dosya = new URL('../src/formlar/formRevizyonlari.json', import.meta.url)
const kayit = JSON.parse(readFileSync(dosya, 'utf8'))
export const imza = f => createHash('sha256').update(formImzaVerisi(f)).digest('hex').slice(0, 16)
const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value]))
const bugunIso = `${p.year}-${p.month}-${p.day}`, bugun = `${p.day}.${p.month}.${p.year}`
const yayinda = bugunIso >= '2027-01-01'
let degisen = 0
const yeni = {}
for (const f of FORMLAR) {
  const eski = kayit[f.no], i = imza(f)
  const revizyonlar = eski?.revizyonlar || []
  if (eski && eski.imza !== i) {
    degisen++
    if (yayinda) revizyonlar.push({ no: (revizyonlar.at(-1)?.no || 0) + 1, tarih: bugun })
    console.log(`${f.no} ${f.ad}: alanlar değişti${yayinda ? ` → revizyon ${bugun} / ${String(revizyonlar.at(-1).no).padStart(2, '0')}` : ' (ilk yayın öncesi, revizyon sayılmadı)'}`)
  } else if (!eski) { degisen++; console.log(`${f.no} ${f.ad}: kataloğa eklendi`) }
  yeni[f.no] = { imza: i, revizyonlar }
}
for (const no of Object.keys(kayit)) {
  if (yeni[no]) continue
  console.log(`UYARI: ${no} katalogdan çıkarılmış; kaydı korunuyor.`)
  yeni[no] = kayit[no]
}
writeFileSync(dosya, JSON.stringify(yeni, null, 1) + '\n')
console.log(degisen ? `${degisen} form güncellendi.` : 'Değişiklik yok.')
