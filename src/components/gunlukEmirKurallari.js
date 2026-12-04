export const hatNo = s => /^\s*([12])(?:\s|\.|$)/.exec(String(s ?? ''))?.[1] || ''
export function emirHatti(e, bolum) {
  if (!e) return ''
  if (bolum === 'ayristirma') return hatNo(e.ayristirma_hatti) ? `${hatNo(e.ayristirma_hatti)}. HAT` : ''
  const x = hatNo(e.extruder_hatti), y = hatNo(e.yikama_hatti)
  return x && y ? `${x}.EXTRUDER / ${y}.YIKAMA` : ''
}
export const emirLot = (e, bolum) => String((bolum === 'ayristirma' ? e?.ayristirma_lot_no : e?.uretim_lot_no) ?? '').trim()
export function emirCoz(emirler, bolum, hat) {
  if (emirler.length === 1) return emirler[0]
  if (!hat) return null
  const eslesen = emirler.filter(e => emirHatti(e, bolum) === hat)
  return eslesen.length === 1 ? eslesen[0] : null
}
export function emirHatasi(g, e, bolum) {
  if (g.hata) return `İş emri okunamadı: ${g.hata}`
  if (g.yuk) return 'İş emri yükleniyor…'
  if (!g.emirler.length) return 'Bu üretim günü için uygun iş emri yok.'
  if (!e) return 'Birden fazla iş emri var. Hattı seçin; aynı hatta birden fazla emir varsa amire bildirin.'
  if (!emirLot(e, bolum)) return 'İş emrinde LOT numarası eksik. Amire bildirin.'
  if (!emirHatti(e, bolum)) return 'İş emrinde hat bilgisi eksik veya geçersiz. Amire bildirin.'
  return ''
}
export function emirKimlikUyumlu(f, e, bolum, olcumVar, lotAlani) {
  if (!e || !f) return false
  if (f.is_emri_id != null && String(f.is_emri_id) !== String(e.id)) return !olcumVar
  if (olcumVar) {
    if (String(f.is_emri_no || '').trim() !== String(e.is_emri_no || '').trim() || f.tarih !== e.tarih) return false
    if (f[lotAlani] && String(f[lotAlani]).trim() !== emirLot(e, bolum)) return false
  }
  return true
}
// İş emri değişmişse eski taslağı başka işe taşımadan durdur.
export const kanonik = v => Array.isArray(v) ? v.map(kanonik) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,kanonik(v[k])])) : v
