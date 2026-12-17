// V8O: Canlı akış yardımcıları (saf; test edilebilir).
export const KATEGORILER = {
  URETIM: { ad: 'Üretim', ikon: '🏭', renk: '#15803d' },
  FORKLIFT: { ad: 'Forklift', ikon: '🚜', renk: '#c2410c' },
  AYRISTIRMA: { ad: 'Ayrıştırma', ikon: '♻️', renk: '#0f766e' },
  DEPO: { ad: 'Depo', ikon: '📦', renk: '#1d4ed8' },
  GIRIS_CIKIS: { ad: 'Giriş / çıkış', ikon: '🚚', renk: '#7c3aed' },
  KALITE: { ad: 'Kalite / lab', ikon: '🔬', renk: '#be185d' },
  BAKIM: { ad: 'Bakım / arıza', ikon: '🛠️', renk: '#b91c1c' },
  ARITMA: { ad: 'Arıtma', ikon: '💧', renk: '#0369a1' },
  ONAY: { ad: 'Vardiya onayı', ikon: '✅', renk: '#166534' },
  DURUS: { ad: 'Hat duruşu', ikon: '⛔', renk: '#dc2626' },
}
export const kategori = k => KATEGORILER[k] || { ad: k || 'Diğer', ikon: '•', renk: '#475569' }

// Duruş: aynı hattın aynı saatteki duruşu tek olay (sebep sonradan yazılınca yenisi eskisinin yerine geçer).
export const olayAnahtari = o => o.kategori === 'DURUS' ? `${o.zaman}|DURUS|${o.baslik}` : `${o.zaman}|${o.kategori}|${o.baslik}|${o.kisi || ''}|${o.detay || ''}`

// Yeni gelenleri mevcut listeyle birleştirir: tekrar yok, yeniden eskiye sıralı.
export function birlestir(mevcut = [], yeni = []) {
  const m = new Map()
  for (const o of [...mevcut, ...yeni]) if (o && o.zaman) m.set(olayAnahtari(o), o)
  return [...m.values()].sort((a, b) => new Date(b.zaman) - new Date(a.zaman))
}

const gunFmt = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: 'long', year: 'numeric', weekday: 'long' })
const gunKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
export const saatYaz = z => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date(z))

// Olayları İstanbul gününe göre gruplar (sıra korunur).
export function gunlereBol(olaylar = []) {
  const gruplar = []
  for (const o of olaylar) {
    const k = gunKey.format(new Date(o.zaman))
    let g = gruplar[gruplar.length - 1]
    if (!g || g.anahtar !== k) { g = { anahtar: k, baslik: gunFmt.format(new Date(o.zaman)), olaylar: [] }; gruplar.push(g) }
    g.olaylar.push(o)
  }
  return gruplar
}
