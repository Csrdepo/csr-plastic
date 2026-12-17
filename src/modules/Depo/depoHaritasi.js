// Depo Haritasi: fiziksel BigBag depolarinin kare duzeni ve konum kodu.
// Konum kodu mevcut bigbag_bolgesi (serbest metin) alanina yazilir: "D1-B1-05/03"
//   D1 = depo, B1 = bolge, 05 = sutun (kolon), 03 = sira. Cizimdeki "05/03" etiketiyle aynidir.
// Kural: bir kareye tek BigBag. Veritabani degisikligi yoktur; kontrol arayuzdedir.

// Her bolge: sira sira kolon sayilari (cizimden).
export const DEPOLAR = [
  { no: 1, ad: 'DEPO 1', bolgeler: [
    { no: 1, siralar: [18, 18, 18, 16, 16, 16, 16] }, // 118 konum
    { no: 2, siralar: [15, 15, 15, 15, 14, 14] } //        88 konum
  ] },
  { no: 2, ad: 'DEPO 2', bolgeler: [
    { no: 1, siralar: [20, 20, 20, 20, 20, 20, 16, 16] }, // 152 konum
    { no: 2, siralar: [15, 15, 15, 15, 14] } //              74 konum
  ] }
]

export const KONUM_DURUMLARI = [
  ['BOS', 'Boş'],
  ['DOLU', 'Dolu'],
  ['SEVK', 'Sevkiyata ayrıldı'],
  ['KONTROL', 'Kontrol gerekli']
]

// Depoda fiziksel olarak duran BigBag durumlari; SATILDI / AGROMELDEN BESLEME depodan cikmistir.
const DEPODAKI_DURUMLAR = new Set(['DEPO SEVK', 'KARANTINA'])

const iki = n => String(n).padStart(2, '0')

export const bolgeKonumSayisi = b => b.siralar.reduce((t, n) => t + n, 0)
export const depoKonumSayisi = d => d.bolgeler.reduce((t, b) => t + bolgeKonumSayisi(b), 0)

export function konumKodu(depo, bolge, kolon, sira) {
  return `D${depo}-B${bolge}-${iki(kolon)}/${iki(sira)}`
}

/** Metni konuma cevirir; gecersiz ya da cizimde olmayan konumda null doner. */
export function konumCoz(metin) {
  const m = String(metin ?? '').trim().toLocaleUpperCase('tr-TR')
    .match(/^D\s*(\d+)\s*[-\s]\s*B\s*(\d+)\s*[-\s]\s*(\d{1,2})\s*\/\s*(\d{1,2})$/)
  if (!m) return null
  const [depo, bolge, kolon, sira] = m.slice(1).map(Number)
  const b = DEPOLAR.find(d => d.no === depo)?.bolgeler.find(x => x.no === bolge)
  if (!b || sira < 1 || sira > b.siralar.length || kolon < 1 || kolon > b.siralar[sira - 1]) return null
  return { depo, bolge, kolon, sira, kod: konumKodu(depo, bolge, kolon, sira) }
}

export const depodaMi = k => DEPODAKI_DURUMLAR.has(k?.durum)

/**
 * Kayitlari karelere dagitir.
 * Donus: { hucreler: Map<kod, {bigbagler, durum}>, haritaDisi: [kayit] }
 * haritaDisi: depoda olup bolgesi bos ya da cizimle eslesmeyen BigBag'ler.
 */
export function haritaHesapla(kayitlar, sevkSeriler = new Set()) {
  const hucreler = new Map()
  const haritaDisi = []
  for (const k of kayitlar || []) {
    if (!depodaMi(k)) continue
    const konum = konumCoz(k.bigbag_bolgesi)
    if (!konum) { haritaDisi.push(k); continue }
    if (!hucreler.has(konum.kod)) hucreler.set(konum.kod, { bigbagler: [], durum: 'BOS' })
    hucreler.get(konum.kod).bigbagler.push(k)
  }
  for (const h of hucreler.values()) h.durum = hucreDurumu(h.bigbagler, sevkSeriler)
  return { hucreler, haritaDisi }
}

export function hucreDurumu(bigbagler, sevkSeriler = new Set()) {
  if (!bigbagler?.length) return 'BOS'
  if (bigbagler.length > 1 || bigbagler.some(k => k.durum === 'KARANTINA')) return 'KONTROL'
  if (sevkSeriler.has(bigbagler[0].seri_no)) return 'SEVK'
  return 'DOLU'
}

/** Kayitli sevkiyat listelerindeki seri numaralari. */
export function sevkSerileri(listeler) {
  const s = new Set()
  for (const l of listeler || []) for (const seri of l.seriNolar || []) if (seri) s.add(seri)
  return s
}
