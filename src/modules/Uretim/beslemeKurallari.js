// Planlanan kaynaklar ile gerçekleşen KG alanları ayrı tutulur.
export function planliBeslemeSecimi(sekil) {
  switch (String(sekil || '').trim()) {
    case 'Ayrıştırma Hattı':
    case 'Ayrıştırma Hattından Besleme':
      return { besleme_hat_secili: true, besleme_stok_secili: false }
    case "Shredder'dan Besleme":
      return { besleme_hat_secili: false, besleme_stok_secili: true }
    case "Ayrıştırma Hattı + Shredder'dan Besleme":
      return { besleme_hat_secili: true, besleme_stok_secili: true }
    default: return {}
  }
}
export function yeniBeslemeAlanlari(order) {
  return { ...planliBeslemeSecimi(order.besleme_sekli),
    besleme_hat_kg: '', stok_balya_kg: '',
    planli_besleme_sekli: order.besleme_sekli || '' }
}
export function beslemeKgHatasi(f) {
  const kaynaklar = [['besleme_hat_secili','besleme_hat_kg'],['besleme_stok_secili','stok_balya_kg']]
  const secili = kaynaklar.filter(([k]) => f[k] === true)
  if (!secili.length || secili.some(([,k]) => !Number.isFinite(Number(f[k])) || Number(f[k]) <= 0))
    return 'En az bir besleme kaynağı seçin ve seçilen her kaynak için sıfırdan büyük kg girin.'
  return ''
}
