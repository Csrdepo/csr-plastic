import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEPOLAR, bolgeKonumSayisi, depoKonumSayisi, konumCoz, konumKodu, haritaHesapla, hucreDurumu, sevkSerileri } from '../src/modules/Depo/depoHaritasi.js'
const oku = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')

test('Depo düzenleri çizimlerle aynı konum sayısında', () => {
  const [d1, d2] = DEPOLAR
  assert.deepEqual(d1.bolgeler.map(bolgeKonumSayisi), [118, 88])
  assert.deepEqual(d2.bolgeler.map(bolgeKonumSayisi), [152, 74])
  assert.equal(depoKonumSayisi(d1), 206)
  assert.equal(depoKonumSayisi(d2), 226)
})

test('Konum kodu numara-harf: 13-C = 13. kolon, C sırası', () => {
  assert.equal(konumKodu(1, 1, 13, 3), 'D1-B1-13-C')
  assert.equal(konumKodu(2, 1, 1, 8), 'D2-B1-1-H')
  assert.equal(konumCoz('d1 b1 13-c').kod, 'D1-B1-13-C')
  assert.equal(konumCoz('D1-B1-13C').kod, 'D1-B1-13-C')
  assert.equal(konumCoz(' D2-B1-20-F ').kod, 'D2-B1-20-F')
  assert.equal(konumCoz('D1-B1-05/03').kod, 'D1-B1-5-C') // eski yazım da okunur
})

test('Çizimde olmayan konum reddedilir', () => {
  assert.equal(konumCoz('A-1'), null)
  assert.equal(konumCoz(''), null)
  assert.equal(konumCoz(null), null)
  assert.equal(konumCoz('D1-B1-17-D'), null) // D sırası 16 kolon
  assert.ok(konumCoz('D1-B1-18-C'))
  assert.equal(konumCoz('D2-B1-17-G'), null) // G sırası 16 kolon
  assert.equal(konumCoz('D2-B2-15-E'), null) // E sırası 14 kolon
  assert.equal(konumCoz('D3-B1-1-A'), null)
  assert.equal(konumCoz('D1-B1-1-H'), null) // depo 1 bölge 1'de 7 sıra
  assert.ok(konumCoz('D2-B1-16-H'))
})

test('Hücre durumları: dolu, sevkiyata ayrıldı, kontrol gerekli', () => {
  const sevk = new Set(['CSR-2'])
  assert.equal(hucreDurumu([], sevk), 'BOS')
  assert.equal(hucreDurumu([{ seri_no: 'CSR-1', durum: 'DEPO SEVK' }], sevk), 'DOLU')
  assert.equal(hucreDurumu([{ seri_no: 'CSR-2', durum: 'DEPO SEVK' }], sevk), 'SEVK')
  assert.equal(hucreDurumu([{ seri_no: 'CSR-3', durum: 'KARANTINA' }], sevk), 'KONTROL')
  assert.equal(hucreDurumu([{ seri_no: 'CSR-1', durum: 'DEPO SEVK' }, { seri_no: 'CSR-4', durum: 'DEPO SEVK' }], sevk), 'KONTROL')
})

test('Satılan / Agromel BigBag kareyi doldurmaz; yeri olmayanlar ayrı listelenir', () => {
  const kayitlar = [
    { id: 1, seri_no: 'CSR-1', durum: 'DEPO SEVK', bigbag_bolgesi: 'D1-B1-1-A' },
    { id: 2, seri_no: 'CSR-2', durum: 'SATILDI', bigbag_bolgesi: 'D1-B1-2-A' },
    { id: 3, seri_no: 'CSR-3', durum: 'AGROMELDEN BESLEME', bigbag_bolgesi: 'D1-B1-3-A' },
    { id: 4, seri_no: 'CSR-4', durum: 'DEPO SEVK', bigbag_bolgesi: 'A-1' },
    { id: 5, seri_no: 'CSR-5', durum: 'DEPO SEVK', bigbag_bolgesi: null }
  ]
  const { hucreler, haritaDisi } = haritaHesapla(kayitlar, sevkSerileri([{ seriNolar: ['CSR-9'] }]))
  assert.deepEqual([...hucreler.keys()], ['D1-B1-1-A'])
  assert.equal(hucreler.get('D1-B1-1-A').durum, 'DOLU')
  assert.deepEqual(haritaDisi.map(k => k.id), [4, 5])
})

test('Depo sayfası: Depo Haritası sekmesi ve iki bölge alanında haritadan seçim', () => {
  const p = oku('src/modules/Depo/DepoPage.jsx')
  assert.match(p, /id: 'harita', label: 'Depo Haritası'/)
  assert.match(p, /harita: depoIzin\.liste/)
  assert.equal((p.match(/<KonumSecici /g) || []).length, 2)
  assert.doesNotMatch(p, /placeholder="Örn: A-1"/)
  assert.match(oku('src/App.jsx'), /const depoPageContext = \{ iadeDurum,[^\n]*yeniKayitEkle, kayitlar[,} ]/)
})

test('Harita: dolu kare ürün rengiyle, sıralar harfle', () => {
  const h = oku('src/modules/Depo/DepoHaritasi.jsx')
  assert.match(h, /urunRengiGetir\(urun\)/)
  assert.match(h, /siraHarfi\(r \+ 1\)/)
  assert.match(h, /placeholder="Örn: D1-B1-13-C \/ UB-5"/)
})

test('App sekme koruması Depo Haritası ve BigBag İadeleri sekmelerini Ana Sayfa\'ya atmaz', () => {
  const a = oku('src/App.jsx')
  assert.match(a, /const izinli = \{[^}]*harita: depoIzin\.liste/)
  assert.match(a, /const izinli = \{[^}]*iade: Boolean\(iadeDurum\)/)
  // DepoPage'deki her sekme App'teki izin listesinde olmalı
  const ids = [...oku('src/modules/Depo/DepoPage.jsx').matchAll(/\{ ?id: ?'(\w+)', ?label/g)].map(m => m[1])
  const izinli = a.match(/const izinli = \{([^}]*)\}/)[1]
  for (const id of ids) assert.match(izinli, new RegExp('\\b' + id + ':'), id + ' izin listesinde yok')
})

test('Depo haritası son seçilen depoyu hatırlar (Depo 2 girişinde Depo 1\'e dönmez)', async () => {
  const { sonDepoOku, sonDepoYaz } = await import('../src/modules/Depo/depoHaritasi.js')
  const m = new Map(); const d = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
  assert.equal(sonDepoOku(d), 1)
  sonDepoYaz(2, d); assert.equal(sonDepoOku(d), 2)
  sonDepoYaz(9, d); assert.equal(sonDepoOku(d), 2)
  assert.equal(sonDepoOku({ getItem: () => { throw Error('kapali') } }), 1)
  assert.equal(sonDepoOku(undefined), 1)
})

test('Üretim binası: UB-n konumu, kareler BigBag geldikçe oluşur', async () => {
  const m = await import('../src/modules/Depo/depoHaritasi.js')
  assert.equal(m.DEPOLAR.find(d => d.no === m.URETIM_BINASI_NO)?.ad, 'ÜRETİM BİNASI')
  assert.equal(m.konumCoz(' ub-7 ')?.kod, 'UB-7')
  assert.equal(m.konumCoz('ÜB 3')?.kod, 'UB-3')
  assert.equal(m.konumCoz('UB-0'), null)
  assert.equal(m.konumCoz('D1-B1-13-C')?.kod, 'D1-B1-13-C')
  const k = (id, b, durum = 'DEPO SEVK') => ({ id, seri_no: 'CSR' + id, urun_kodu: 'r-LDPE 2000', durum, bigbag_bolgesi: b })
  const { hucreler, haritaDisi } = m.haritaHesapla([k(1, 'UB-1'), k(2, 'UB-2'), k(3, 'UB-4'), k(4, 'UB-3', 'SATILDI'), k(5, 'D1-B1-1-A')])
  assert.equal(haritaDisi.length, 0)
  // Satılan BigBag yerini boşaltır; yeni kayıt ilk boş numarayı alır.
  assert.deepEqual(m.uretimBinasiKareleri(hucreler), { nolar: [1, 2, 4], siradaki: 3 })
  assert.deepEqual(m.uretimBinasiKareleri(new Map()), { nolar: [], siradaki: 1 })
  sonDepo: {
    const st = new Map(); const d = { getItem: x => st.get(x) ?? null, setItem: (x, v) => st.set(x, v) }
    m.sonDepoYaz(3, d); assert.equal(m.sonDepoOku(d), 3)
  }
})

test('Üretim binası: her yeni BigBag ayrı kare alır (UB-1, UB-2, UB-3)', async () => {
  const m = await import('../src/modules/Depo/depoHaritasi.js')
  const k = (id, b) => ({ id, seri_no: 'CSR' + id, urun_kodu: 'r-LDPE 6003', durum: 'DEPO SEVK', bigbag_bolgesi: b })
  const kayitlar = []
  let bolge = 'UB-1'
  for (const id of [298, 299, 300]) {
    const kaydedilen = m.uretimKoduAyarla(bolge, kayitlar)
    const yeni = k(id, kaydedilen); kayitlar.push(yeni)
    bolge = m.sonrakiBolge(kaydedilen, kayitlar.slice(0, -1), yeni)
  }
  assert.deepEqual(kayitlar.map(x => x.bigbag_bolgesi), ['UB-1', 'UB-2', 'UB-3'])
  assert.equal(bolge, 'UB-4')
  // Dolu numara elle yazılsa da çakışmaz; depo kareleri ve boş bölge aynen kalır.
  assert.equal(m.uretimKoduAyarla('ub-2', kayitlar), 'UB-4')
  assert.equal(m.uretimKoduAyarla('D1-B1-1-A', kayitlar), 'D1-B1-1-A')
  assert.equal(m.sonrakiBolge('D1-B1-1-A', kayitlar, k(1, 'D1-B1-1-A')), 'D1-B1-1-A')
  assert.equal(m.uretimKoduAyarla('', kayitlar), '')
  const app = oku('src/App.jsx')
  assert.match(app, /bigbag_bolgesi: kaydedilecekBolge,/)
  assert.match(app, /setBigbagBolgesi\(sonrakiBolge\(kaydedilecekBolge, kayitlar/)
})
