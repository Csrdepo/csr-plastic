import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const oku = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('V8L: analiz görseli numuneden ayrı yüklenir, yalnız laboratuvar yetkisiyle kaydedilir', () => {
  const app = oku('src/App.jsx')
  assert.match(app, /izinliAlanlar\.add\('analiz_gorsel'\)/)
  assert.match(app, /guncelAlanlar\.analiz_gorsel=detayKayit\._analiz_dosya\?await numuneYukle/)
  assert.match(oku('src/modules/Depo/depoService.js'), /select\('analiz_gorsel,koku,gaz'\)/)
  const depo = oku('src/modules/Depo/DepoPage.jsx')
  const kutu = depo.indexOf('LABORATUVAR ANALİZ BİLGİLERİ'), gorsel = depo.indexOf('>ANALİZ GÖRSELİ<'), durum = depo.indexOf('baslik="DURUM"')
  assert.ok(kutu > 0 && kutu < gorsel && gorsel < durum, 'analiz gorseli laboratuvar kutusunun icinde olmali')
})

test('V8L: migration lab listesi lab korumasıyla aynı, okuma yaması işaretli', () => {
  const sql = oku('supabase/migrations/20261216180000_csr_v8l_analiz_gorseli.sql')
  assert.match(sql, /6b295e4d-585c-441f-acfb-d9f6b4484375/)
  assert.match(sql, /3d563e47-49f5-4738-871f-e27dcf6f3716/)
  assert.match(sql, /\/\*V8L:okuma\*\//)
})
