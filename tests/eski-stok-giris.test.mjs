import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ESKI_STOK_KAYNAGI, HAMMADDE_KAYNAKLARI } from '../src/components/depoSabitleri.js'
const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')

test('Eski stok kaynağı silo / dolum dışında ayrı bir ad', () => {
  // DB: bigbag_silo_kontrol yalnız HOMOJENİZASYON SİLOSU / DOLUM İSTASYONU'nu denetler,
  // bigbag_uretim_kimlik_guard yalnız DOLUM İSTASYONU'nda üretim bağlantısı ister.
  assert.equal(ESKI_STOK_KAYNAGI, 'ESKİ STOK (DEVİR)')
  assert.ok(!HAMMADDE_KAYNAKLARI.includes(ESKI_STOK_KAYNAGI))
})

test('Yeni Giriş: eski stok modunda günlük iş emri listesi ve iş emri filtresi kullanılmaz', () => {
  const a = oku('src/App.jsx')
  assert.match(a, /if \(!eskiStokModu && gunlukIsEmriYukleniyor\)/)
  assert.match(a, /if \(!eskiStokModu && kaynak === 'HOMOJENİZASYON SİLOSU' && gunlukIsEmirleri\.length === 0\)/)
  assert.match(a, /if \(!eskiStokModu && gunlukIsEmirleri\.length\) \{\n\s+try \{\n\s+const v = await filtreleriIsEmrindenAl/)
  assert.match(a, /is_emri: eskiStokModu \? eskiIsEmriTemiz : /)
  assert.match(a, /kaynak: eskiStokModu \? ESKI_STOK_KAYNAGI : kaynak,/)
  // normal girişte mesh filtresi eskisi gibi kaydedilir
  assert.match(a, /back_flush_filtre: eskiStokModu \? \(String\(kaydedilecekMesh \|\| ''\)\.trim\(\) \|\| null\) : kaydedilecekMesh,/)
})

test('Yeni Giriş formu: mod seçimi, eski iş emri alanı, filtreler elle yazılabilir', () => {
  const p = oku('src/modules/Depo/DepoPage.jsx')
  assert.match(p, /Depodaki hazır BigBag/)
  assert.match(p, /value=\{eskiIsEmri\} onChange=\{e => setEskiIsEmri/)
  assert.equal((p.match(/readOnly=\{!eskiStokModu&&\(kaynak==='HOMOJENİZASYON SİLOSU'/g) || []).length, 2)
  assert.match(p, /\{!eskiStokModu && depoIzin\.gunlukOku && <div/)
})

test('eski stokta BigBag no elle girilebilir, normal modda otomatik kalır', () => {
  const app = oku('src/App.jsx')
  const depo = oku('src/modules/Depo/DepoPage.jsx')
  const sql = oku('supabase/operations/11_Eski_Stok_BigBag_No_Elle.sql')
  assert.match(app, /bigbag_no: eskiBigbagNoMetin \? parseInt\(eskiBigbagNoMetin, 10\) : null,/)
  assert.match(app, /const eskiBigbagNoMetin = eskiStokModu \?/)
  assert.match(depo, /eskiStokModu\s*\? <input type="number"[^\n]*setBigbagNo/)
  assert.match(depo, /: <input type="text" value="Otomatik" readOnly/)
  assert.match(sql, /NEW\.kaynak = 'ESKİ STOK \(DEVİR\)' AND NEW\.bigbag_no IS NOT NULL/)
  assert.match(sql, /md5\(replace\(prosrc, E'\\r', ''\)\)/)
})
