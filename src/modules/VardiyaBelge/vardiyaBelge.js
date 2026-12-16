// V8N: Vardiya belgeleri (vardiya sonu amir onayı → Dijital Arşiv). Saf yardımcılar (test edilebilir).
export const BELGE_TURLERI = {
  FORKLIFT_TASIMA: { ad: 'Forklift Taşıma Formu', kisa: 'Forklift taşımaları', onaylayan: 'Vardiya amiri' },
  BIGBAG_TESLIM: { ad: 'BigBag Kayıt / Teslim Formu', kisa: 'BigBag teslimleri', onaylayan: 'Vardiya amiri', no: 'DPL.FR.002' },
  DEPO_STOK: { ad: 'Depo Stok Kayıt Formu (CSR/QR)', kisa: 'Depo stok kayıtları', onaylayan: 'Depo şefi', no: 'DPL.FR.001' },
}
export const turAdi = t => BELGE_TURLERI[t]?.ad || t

// Forklift hareket türü → kâğıt form numarası (forklift ekranındaki başlıklarla aynı)
export const FORKLIFT_BOLUMLERI = [
  { no: 'ÜRT.FR.010', ad: 'Tır İndirme', turler: ['TIR_INDIRME'] },
  { no: 'ÜRT.FR.011', ad: 'Hammadde Çekim', turler: ['HAM_CEKIM'] },
  { no: 'ÜRT.FR.012', ad: 'Presten Balya Taşıma', turler: ['PRES_GIRIS'] },
  { no: 'ÜRT.FR.013', ad: 'Üretime Ara Mamul Taşıma', turler: ['URETIM_CEKIM'] },
  { no: null, ad: 'Diğer hareketler (transfer, sayım, iptal)', turler: ['TRANSFER', 'SAYIM_GIRIS', 'SAYIM_CIKIS', 'TERS_HAREKET'] },
]
export function forkliftBolumle(satirlar = []) {
  const bilinen = new Set(FORKLIFT_BOLUMLERI.flatMap(b => b.turler))
  return FORKLIFT_BOLUMLERI.map((b, i) => ({
    ...b,
    satirlar: satirlar.filter(r => b.turler.includes(r.tur) || (i === FORKLIFT_BOLUMLERI.length - 1 && !bilinen.has(r.tur))),
  })).filter(b => b.satirlar.length > 0)
}

export const vardiyaAdi = v => Number(v) === 1 ? '1. vardiya (08:00–20:00)' : '2. vardiya (20:00–08:00)'
export const gunYaz = g => g ? String(g).slice(0, 10).split('-').reverse().join('.') : '—'
export const revYaz = r => r == null ? '—' : String(r).padStart(2, '0')
export const saat = z => z ? new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date(z)) : '—'
export const zaman = z => z ? new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(z)) : '—'
export const sayi = n => n == null || n === '' ? '—' : Number(n).toLocaleString('tr-TR')

export function toplamKg(satirlar = []) {
  return satirlar.reduce((t, r) => t + (r.iptal ? 0 : Number(r.kg) || 0), 0)
}
