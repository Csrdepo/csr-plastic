// BigBag günlük numarası her (üretim günü, kaynak) için ayrı sayılır; aynı gün farklı kaynaklarda iki "#1" olabilir.
// Formlarda asıl kimlik CSR seri no'dur; günlük no kaynağıyla birlikte küçük gösterilir.
const KISA = { 'ARA ÜRÜN': 'Ara ürün', 'DOLUM İSTASYONU': 'Dolum ist.', 'HOMOJENİZASYON SİLOSU': 'Silo' }

export function kaynakKisa(kaynak) {
  const k = String(kaynak || '').trim()
  if (!k) return ''
  if (KISA[k.toLocaleUpperCase('tr-TR')]) return KISA[k.toLocaleUpperCase('tr-TR')]
  const kucuk = k.toLocaleLowerCase('tr-TR')
  return kucuk.charAt(0).toLocaleUpperCase('tr-TR') + kucuk.slice(1)
}

export function gunlukNoYaz(no, kaynak) {
  if (no == null || no === '') return ''
  const kk = kaynakKisa(kaynak)
  return '#' + no + (kk ? ' · ' + kk : '')
}
