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
  assert.match(app, /arsivTumu \|\| \(bolumAcik\('aritma'\) && rol !== 'aritma_operatoru'\)\) arsivSecenekleri\.push\(\['aritma','aritma_arsiv'/)
  assert.match(ar, /export function AritmaArsiv\(/)
  assert.match(ar, /\['sef','yonetici'\]\.includes\(durum\.rol\)/)
  assert.match(ar, /<Sef geri=\{\(\)=>\{\}\} saltOkunur arsiv\/>/)
})

// SQL 26: vardiya amirleri, Yıldız, Seçil, Ulaş, Furkan, Kubilay, Cem ve sistem sahibi her arşiv klasörünü görür.
test('arsiv tum gorme: roller ve her kart', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const sql = readFileSync(new URL('../supabase/operations/26_Arsiv_Tum_Gorme.sql', import.meta.url), 'utf8')
  const roller = ['vardiya_amiri','kalite','vardiya_izleme','vardiya_sevkiyat','bakim_sefi','aritma_sefi','depo_lojistik','sistem_sahibi']
  const ui = app.match(/const ARSIV_TUMU_ROLLER=\[([^\]]*)\]/)[1]
  const db = sql.match(/a\.rol IN \(([^)]*)\)/)[1]
  for (const r of roller) { assert.ok(ui.includes(`'${r}'`), 'UI ' + r); assert.ok(db.includes(`'${r}'`), 'SQL ' + r) }
  const blok = app.slice(app.indexOf('const arsivSecenekleri = []'), app.indexOf('function arsiveGit('))
  const sat = blok.split('\n')
  sat.forEach((l, i) => {
    if (!l.includes('arsivSecenekleri.push(') || /'(kendi_arsiv|duyuru_arsiv|uyg_arsiv)'/.test(l)) return
    // kart ya aynı satırda ya da açan if satırında (üretim) ya da else dalında (ayrıştırma, arsivTumu ilk dalda) kapsanır
    const kapsam = l + sat[i - 1] + (sat.slice(Math.max(0, i - 6), i).join(''))
    assert.ok(kapsam.includes('arsivTumu'), 'arsivTumu eksik: ' + l.trim().slice(0, 80))
  })
  assert.match(app, /if \(arsivTumu\) arsivSecenekleri\.push\(\['ayristirma'/)
})
