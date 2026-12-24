// Depo Haritasi: fiziksel BigBag depolarinin kare duzeni ve konum kodu.
// Konum kodu mevcut bigbag_bolgesi (serbest metin) alanina yazilir: "D1-B1-13-C"
//   D1 = depo, B1 = bolge, 13 = kolon (numara), C = sira (harf). Karede "13-C" gorunur.
//   Eski "D1-B1-13/03" yazimi da okunur.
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
  ] },
  // Uretim binasi: sabit cizim yok. Her BigBag'e sirayla "UB-1", "UB-2"... verilir;
  // kareler BigBag geldikce olusur (bos sira numarasi once doldurulur).
  { no: 3, ad: 'ÜRETİM BİNASI', serbest: true, bolgeler: [] }
]
export const URETIM_BINASI_NO = 3
export const uretimKodu = n => `UB-${n}`

// Kare dolgusu urun grubunun rengidir; bu durumlar karede isaretle gosterilir.
export const KONUM_ISARETLERI = [
  ['SEVK', '🚚', 'Sevkiyata ayrıldı'],
  ['KONTROL', '⚠', 'Kontrol gerekli']
]

const HARFLER = 'ABCDEFGHIJKLMNOPRSTUVYZ'
export const siraHarfi = n => HARFLER[n - 1] || String(n)
const harftenSira = h => HARFLER.indexOf(h) + 1

// Depoda fiziksel olarak duran BigBag durumlari; SATILDI / AGROMELDEN BESLEME depodan cikmistir.
const DEPODAKI_DURUMLAR = new Set(['DEPO SEVK', 'KARANTINA'])

export const bolgeKonumSayisi = b => b.siralar.reduce((t, n) => t + n, 0)
export const depoKonumSayisi = d => d.bolgeler.reduce((t, b) => t + bolgeKonumSayisi(b), 0)

export const kareEtiketi = (kolon, sira) => `${kolon}-${siraHarfi(sira)}`

export function konumKodu(depo, bolge, kolon, sira) {
  return `D${depo}-B${bolge}-${kareEtiketi(kolon, sira)}`
}

/** Metni konuma cevirir; gecersiz ya da cizimde olmayan konumda null doner. */
export function konumCoz(metin) {
  const t = String(metin ?? '').trim().toUpperCase()
  const ub = t.match(/^[UÜ]B\s*-?\s*(\d{1,4})$/)
  if (ub) {
    const n = Number(ub[1])
    return n >= 1 ? { depo: URETIM_BINASI_NO, bolge: null, kolon: n, sira: null, kod: uretimKodu(n) } : null
  }
  const m = t.match(/^D\s*(\d+)\s*[-\s]\s*B\s*(\d+)\s*[-\s]\s*(\d{1,2})\s*-?\s*([A-Z])$/) ||
    t.match(/^D\s*(\d+)\s*[-\s]\s*B\s*(\d+)\s*[-\s]\s*(\d{1,2})\s*\/\s*(\d{1,2})$/)
  if (!m) return null
  const [depo, bolge, kolon] = m.slice(1, 4).map(Number)
  const sira = /^\d+$/.test(m[4]) ? Number(m[4]) : harftenSira(m[4])
  const b = DEPOLAR.find(d => d.no === depo)?.bolgeler.find(x => x.no === bolge)
  if (!b || sira < 1 || sira > b.siralar.length || kolon < 1 || kolon > b.siralar[sira - 1]) return null
  return { depo, bolge, kolon, sira, kod: konumKodu(depo, bolge, kolon, sira) }
}

/** Uretim binasindaki dolu kareler (numara sirali) ve yeni BigBag icin siradaki bos numara. */
export function uretimBinasiKareleri(hucreler) {
  const nolar = [...hucreler.keys()].map(k => konumCoz(k)).filter(k => k?.depo === URETIM_BINASI_NO).map(k => k.kolon).sort((a, b) => a - b)
  let siradaki = 1
  for (const n of nolar) { if (n === siradaki) siradaki++; else if (n > siradaki) break }
  return { nolar, siradaki }
}

/**
 * Yeni kayit icin uretim binasi kodu: secilen UB kodu depoda baska BigBag'de ise siradaki bos numara verilir.
 * UB disindaki bolgeler aynen doner.
 */
export function uretimKoduAyarla(bolge, kayitlar) {
  const k = konumCoz(bolge)
  if (k?.depo !== URETIM_BINASI_NO) return bolge
  const { hucreler } = haritaHesapla(kayitlar)
  return hucreler.has(k.kod) ? uretimKodu(uretimBinasiKareleri(hucreler).siradaki) : k.kod
}

/** Kayittan sonra formda kalacak bolge: UB ise siradaki bos numara (her BigBag'e ayri kare), degilse aynen. */
export function sonrakiBolge(bolge, kayitlar, yeniKayit) {
  if (konumCoz(bolge)?.depo !== URETIM_BINASI_NO) return bolge
  return uretimKodu(uretimBinasiKareleri(haritaHesapla([...(kayitlar || []), yeniKayit]).hucreler).siradaki)
}

export const depodaMi = k => DEPODAKI_DURUMLAR.has(k?.durum)

// Son bakilan depo (cihazda hatirlanir): Depo 2'ye giris yapan, her yeni kayitta Depo 1'e donmez.
const SON_DEPO_ANAHTAR = 'csr_depo_harita_son_depo'
export function sonDepoOku(depolama = globalThis.localStorage) {
  try { const n = Number(depolama?.getItem(SON_DEPO_ANAHTAR)); return DEPOLAR.some(d => d.no === n) ? n : 1 } catch { return 1 }
}
export function sonDepoYaz(no, depolama = globalThis.localStorage) {
  try { if (DEPOLAR.some(d => d.no === no)) depolama?.setItem(SON_DEPO_ANAHTAR, String(no)) } catch { /* depolama kapali: yalniz hatirlanmaz */ }
}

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
