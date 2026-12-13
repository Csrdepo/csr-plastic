// ÜRT.FR.006 Forklift günlük kontrol formu: hangi soru hangi araçta sorulur, sonuç nasıl hesaplanır.
// Veritabanı (csr_15_forklift_kontrol_kaydet) aynı kuralı uygular; burası yalnız ekran içindir.

export const KAFALAR = ['BIÇAKLI', 'ATAŞMANLI']

// Takılı kafa: değişebilir araçta operatörün seçtiği, diğerlerinde aracın sabit kafası.
export function etkinKafa(arac, secilen) {
  if (!arac) return null
  const k = arac.degisebilir_atasman ? secilen : (arac.mevcut_atasman || secilen)
  return KAFALAR.includes(k) ? k : null
}

export function aracMaddeleri(sablon, arac, kafa) {
  if (!sablon || !Array.isArray(sablon.maddeler) || !arac || !kafa) return []
  return sablon.maddeler.filter(m => (!m.enerji || m.enerji === arac.enerji_turu) && (!m.atasman || m.atasman === kafa))
}

// dogru: sorunsuz cevap (ör. "kaçak var mı?" için false). Belirtilmemişse Evet sorunsuzdur.
export const sorunlu = (m, cevap) => typeof cevap === 'boolean' && cevap !== (m.dogru !== false)

export function formDurumu(maddeler, cevaplar, saat) {
  const eksik = maddeler.filter(m => typeof cevaplar[m.kod] !== 'boolean').length
  const sorunlar = maddeler.filter(m => sorunlu(m, cevaplar[m.kod]))
  const s = String(saat ?? '').trim().replace(',', '.')
  const saatGecerli = /^\d{1,10}(\.\d{1,2})?$/.test(s)
  return { eksik, sorunlar, saatGecerli, saat: saatGecerli ? Number(s) : null, hazir: maddeler.length > 0 && eksik === 0 && saatGecerli }
}

// Sunucuya yalnız bu aracın soruları gider (fazla anahtar reddedilir).
export function gonderilecekCevaplar(maddeler, cevaplar) {
  return Object.fromEntries(maddeler.map(m => [m.kod, cevaplar[m.kod]]))
}
