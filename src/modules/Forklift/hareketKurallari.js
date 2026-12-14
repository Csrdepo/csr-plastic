// Forklift taşıma hareketleri arşivi: etiketler ve toplamlar (csr_15_hareket_arsivi satırları).
export const HAREKET_TURLERI = {
  PRES_GIRIS: 'Presten taşıma',
  TIR_INDIRME: 'Tır indirme',
  HAM_CEKIM: 'Hammadde çekimi',
  URETIM_CEKIM: 'Üretime ara mamul',
  TRANSFER: 'Bölge transferi',
  BASLANGIC: 'Başlangıç stoku',
  SAYIM_GIRIS: 'Sayım girişi',
  SAYIM_CIKIS: 'Sayım çıkışı',
  TERS_HAREKET: 'İptal (ters kayıt)',
}
export const MALZEME = { HAM: 'Hammadde', 'ARAŞEFFAF': 'Ara şeffaf', 'BALKÖPÜĞÜ': 'Bal köpüğü', 'RENKLİ': 'Renkli' }
export const turAdi = t => HAREKET_TURLERI[t] || t
export const malzemeAdi = m => MALZEME[m] || m

// Tür + malzeme bazında toplam balya ve kg (iptal kayıtları ayrı sayılır, toplamdan düşülmez).
export function hareketToplamlari(satirlar) {
  const m = new Map()
  for (const r of satirlar) {
    const k = r.tur + '|' + r.malzeme_turu
    const t = m.get(k) || { tur: r.tur, malzeme_turu: r.malzeme_turu, adet: 0, balya: 0, kg: 0, kgBilinmeyen: 0 }
    t.adet += 1
    t.balya += Number(r.balya_adedi) || 0
    if (r.kg == null) t.kgBilinmeyen += 1; else t.kg += Number(r.kg) || 0
    m.set(k, t)
  }
  const sira = Object.keys(HAREKET_TURLERI)
  return [...m.values()].sort((a, b) => sira.indexOf(a.tur) - sira.indexOf(b.tur) || String(a.malzeme_turu).localeCompare(String(b.malzeme_turu), 'tr'))
}

export function saatYaz(z) {
  if (!z) return '—'
  return new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(z))
}
