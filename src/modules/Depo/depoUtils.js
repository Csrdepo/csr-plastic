// ZAYİ / İADE / DÖKÜNTÜ: r-LDPE disi depo kodlari; farkli yazimlar (dokuntu, Zayı, iade) tek bicime cevrilir.
const EK_KODLAR = { ZAYI: 'ZAYİ', IADE: 'İADE', DOKUNTU: 'DÖKÜNTÜ' }
const ekKod = t => EK_KODLAR[String(t).trim().toLocaleUpperCase('tr-TR').replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ü/g, 'U')] || null

export function rLdpeKodNormalizeEt(kod) {
  if (!kod) return ''
  const temiz = String(kod).trim()
  if (!temiz) return ''
  const ek = ekKod(temiz)
  if (ek) return ek
  if (/^r-LDPE/i.test(temiz)) return temiz.replace(/^r-ldpe/i, 'r-LDPE')
  if (/^LDPE/i.test(temiz)) return `r-${temiz.replace(/^ldpe/i, 'LDPE')}`
  return temiz
}

export function rLdpeKayitMi(kayit) {
  const kod = (kayit?.urun_kodu || '').trim()
  return /^r-LDPE/i.test(kod) || Boolean(kod && ekKod(kod))
}

export function sayisalDegerCikar(deger) {
  if (deger === null || deger === undefined || deger === '') return null
  const temiz = String(deger).replace('%', '').replace(',', '.').trim()
  const eslesme = temiz.match(/-?\d+(\.\d+)?/)
  if (!eslesme) return null
  const sayi = parseFloat(eslesme[0])
  return Number.isNaN(sayi) ? null : sayi
}

export function gecmisDizisiAl(kayit) {
  if (!kayit?.islem_gecmisi) return []
  if (Array.isArray(kayit.islem_gecmisi)) return kayit.islem_gecmisi
  if (typeof kayit.islem_gecmisi === 'string') {
    try {
      const parsed = JSON.parse(kayit.islem_gecmisi)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function kullaniciEtiketiOlustur(oturum) {
  const email = (oturum?.user?.email || '').trim().toLowerCase()
  if (!email) return 'Bilinmeyen Kullanıcı'
  const ad = email.split('@')[0]
  return `${ad} (${email})`
}

export function yeniGecmisKaydiOlustur(oturum, ozet, detaylar = []) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kullanici: kullaniciEtiketiOlustur(oturum),
    zaman: new Date().toISOString(),
    ozet,
    detaylar
  }
}

export function yerelTarihStr(tarihDegeri) {
  if (!tarihDegeri) return ''
  const hamStr = String(tarihDegeri)
  if (/^\d{4}-\d{2}-\d{2}$/.test(hamStr.trim())) return hamStr.trim()
  const d = new Date(tarihDegeri)
  if (Number.isNaN(d.getTime())) return hamStr.slice(0, 10)
  const yil = d.getFullYear()
  const ay = String(d.getMonth() + 1).padStart(2, '0')
  const gun = String(d.getDate()).padStart(2, '0')
  return `${yil}-${ay}-${gun}`
}

const URUN_RENKLERI = {
  'r-LDPE 1000': '#16a34a',
  'r-LDPE 2000': '#0284c7',
  'r-LDPE 2001': '#b91c1c',
  'r-LDPE 3000': '#d97706',
  'r-LDPE 4000': '#7c3aed',
  'r-LDPE 5000': '#0d9488',
  'r-LDPE 6000': '#db2777',
  'r-LDPE 6001': '#4f46e5',
  'r-LDPE 6003': '#ca8a04',
  'r-LDPE 6005': '#ea580c',
  'ZAYİ': '#44403c',
  'İADE': '#c026d3',
  'DÖKÜNTÜ': '#92400e'
}

export function urunRengiGetir(kod) {
  const normKod = rLdpeKodNormalizeEt(kod)
  if (URUN_RENKLERI[normKod]) return URUN_RENKLERI[normKod]
  if (URUN_RENKLERI[kod]) return URUN_RENKLERI[kod]
  const yedekRenkler = ['#15803d', '#0369a1', '#b45309', '#6d28d9', '#0f766e', '#be185d']
  let toplam = 0
  for (let i = 0; i < (normKod || '').length; i += 1) {
    toplam += normKod.charCodeAt(i)
  }
  return yedekRenkler[toplam % yedekRenkler.length]
}
