import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sureHesapla, formHatalari, BOS_FORM, talepFormu, tarihSaat } from '../src/modules/IK/izinKurallari.js'
import { BASVURU_TURLERI } from '../src/modules/Istek/data/basvuruTurleri.js'
import { formBul } from '../src/formlar/formKatalogu.js'

test('süre hesabı: tam gün + kalan saat', () => {
  assert.deepEqual(sureHesapla('2026-12-20T08:00', '2026-12-23T08:00'), { gun: 3, saat: 0 })
  assert.deepEqual(sureHesapla('2026-12-20T08:00', '2026-12-20T12:30'), { gun: 0, saat: 4.5 })
  assert.equal(sureHesapla('2026-12-20T08:00', '2026-12-20T07:00'), null)
})

test('form doğrulama', () => {
  assert.ok(formHatalari(BOS_FORM).length > 0)
  const iyi = { ...BOS_FORM, baslangic: '2026-12-20T08:00', bitis: '2026-12-21T08:00', sure_gun: '1', sure_saat: '0' }
  assert.deepEqual(formHatalari(iyi), [])
  assert.ok(formHatalari({ ...iyi, izin_turu: 'DIGER' }).some(h => h.includes('Diğer')))
  assert.ok(formHatalari({ ...iyi, sure_gun: '0', sure_saat: '0' }).some(h => h.includes('süre')))
  assert.ok(formHatalari({ ...iyi, bitis: '2026-12-19T08:00' }).some(h => h.includes('Bitiş')))
})

test('talepten forma dönüş ve tarih yazımı', () => {
  const f = talepFormu({ izin_turu: 'MAZERET', baslangic: '2026-12-20T08:00:00', bitis: '2026-12-20T12:00:00', sure_gun: 0, sure_saat: 4, ekler: ['RESMI_EVRAK'] })
  assert.equal(f.baslangic, '2026-12-20T08:00'); assert.equal(f.sure_saat, '4'); assert.deepEqual(f.ekler, ['RESMI_EVRAK'])
  assert.equal(tarihSaat('2026-12-20T08:00:00'), '20.12.2026 08:00')
})

test('İzin Talebi İstek/Öneri seçeneklerinden kalktı, İK.FR.004 katalogda', () => {
  assert.ok(!BASVURU_TURLERI.some(t => t.ad === 'İzin Talebi'))
  assert.equal(formBul('İK.FR.004')?.ad, 'İzin Talep Formu')
})

test('onay zinciri SQL kararlarla aynı', () => {
  const s = readFileSync('supabase/migrations/20261214140000_csr_v8g5_ik_izin_talepleri.sql', 'utf8')
  assert.match(s, /WHEN p_rol IN \('mekanik_bakim','elektrik_bakim'\) THEN ARRAY\['bakim_sefi'\]/)
  assert.match(s, /WHEN p_rol = 'aritma_operatoru' THEN ARRAY\['aritma_sefi'\]/)
  assert.match(s, /WHEN p_rol = 'insan_kaynaklari' THEN ARRAY\['vardiya_izleme'\]/)
  assert.match(s, /ELSE ARRAY\['vardiya_amiri'\]/)
  assert.match(s, /Kendi izin talebinize karar veremezsiniz/)
})
