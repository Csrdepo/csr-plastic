// BigBag etiketi: termal yazıcı, 60 x 40 mm rulo etiket (her BigBag tek etiket/sayfa).
// Ekrandaki etiket değişmez; yazdırırken ayrı bir baskı kopyası oluşturulur ve
// yalnız o basılır (sayfanın geri kalanı boş sayfa üretmesin diye gizlenir).
export const ETIKET_GENISLIK_MM = 60
export const ETIKET_YUKSEKLIK_MM = 40
export const ETIKET_HTML_SINIFI = 'csr-bigbag-etiket-baski'
const KOK_SINIFI = 'csr-etiket-6040'
const STIL_ID = 'csr-etiket-6040-stil'

export const ETIKET_60X40_CSS = `
.${KOK_SINIFI}{display:none}
@media print{
  @page{size:${ETIKET_GENISLIK_MM}mm ${ETIKET_YUKSEKLIK_MM}mm;margin:0}
  html.${ETIKET_HTML_SINIFI},html.${ETIKET_HTML_SINIFI} body{width:${ETIKET_GENISLIK_MM}mm;height:${ETIKET_YUKSEKLIK_MM}mm;margin:0!important;padding:0!important;background:#fff!important}
  html.${ETIKET_HTML_SINIFI} body>*:not(.${KOK_SINIFI}){display:none!important}
  html.${ETIKET_HTML_SINIFI} .${KOK_SINIFI},html.${ETIKET_HTML_SINIFI} .${KOK_SINIFI} *{visibility:visible!important}
  html.${ETIKET_HTML_SINIFI} .${KOK_SINIFI}{display:flex!important;position:static!important;width:${ETIKET_GENISLIK_MM}mm;height:${ETIKET_YUKSEKLIK_MM}mm;box-sizing:border-box;padding:2mm;gap:2mm;align-items:center;overflow:hidden;break-inside:avoid;page-break-inside:avoid;font-family:Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .${KOK_SINIFI} svg{width:30mm!important;height:30mm!important;flex:none}
  .${KOK_SINIFI} .e-yazi{flex:1;min-width:0;display:flex;flex-direction:column;gap:1.2mm;overflow:hidden}
  .${KOK_SINIFI} .e-seri{font-size:11pt;font-weight:700;line-height:1.05;overflow-wrap:anywhere}
  .${KOK_SINIFI} .e-urun{font-size:8.5pt;font-weight:700;line-height:1.1;overflow-wrap:anywhere}
  .${KOK_SINIFI} .e-kimlik{font-size:8.5pt;font-weight:700;line-height:1.1;white-space:pre-line;overflow-wrap:anywhere}
  .${KOK_SINIFI} .e-bolge{font-size:8.5pt;font-weight:700;line-height:1.1;white-space:pre-line;overflow-wrap:anywhere}
  .${KOK_SINIFI} .e-net{font-size:10pt;font-weight:700;line-height:1.1;border-top:.3mm solid #000;padding-top:1mm;overflow-wrap:anywhere}
}`

function temizle() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.remove(ETIKET_HTML_SINIFI)
  document.querySelectorAll('.' + KOK_SINIFI + ',#' + STIL_ID).forEach(el => el.remove())
}

// '2026-11-05' -> '05.11.2026'; tanınmayan değer boş döner.
export function etiketTarihi(t) {
  const m = String(t ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

// Etiketteki yazı satırları. Boş bilgi (bölge, no, tarih) basılmaz.
export function etiketSatirlari({ seri, urun, kg, bolge, no, tarih }) {
  const satirlar = [['e-seri', seri], ['e-urun', urun]]
  const kimlik = [String(no ?? '').trim() && `NO: ${String(no).trim()}`, etiketTarihi(tarih)].filter(Boolean)
  if (kimlik.length) satirlar.push(['e-kimlik', kimlik.join('\n')])
  const b = String(bolge ?? '').trim()
  if (b) satirlar.push(['e-bolge', `BÖLGE:\n${b}`])
  satirlar.push(['e-net', `NET: ${kg} KG`])
  return satirlar
}

// kaynak: ekrandaki etiket kutusu (#yazdirilacak-etiket); QR SVG'si buradan kopyalanır.
export function etiket60x40Yazdir(kaynak, { seri, urun, kg, bolge, no, tarih }) {
  temizle()
  const qr = kaynak?.querySelector('svg')
  if (!qr) throw Error('Etiket QR kodu bulunamadı.')
  const stil = document.createElement('style')
  stil.id = STIL_ID
  stil.textContent = ETIKET_60X40_CSS
  const kok = document.createElement('div')
  kok.className = KOK_SINIFI
  kok.setAttribute('aria-hidden', 'true')
  const svg = qr.cloneNode(true)
  svg.removeAttribute('width'); svg.removeAttribute('height')
  const yazi = document.createElement('div'); yazi.className = 'e-yazi'
  for (const [sinif, metin] of etiketSatirlari({ seri, urun, kg, bolge, no, tarih })) {
    const d = document.createElement('div'); d.className = sinif; d.textContent = String(metin ?? '')
    yazi.append(d)
  }
  kok.append(svg, yazi)
  document.head.append(stil)
  document.body.append(kok)
  document.documentElement.classList.add(ETIKET_HTML_SINIFI)
  // Bazı tarayıcılar afterprint'i önizleme açılırken atar; kısa gecikmeyle temizle.
  window.addEventListener('afterprint', () => setTimeout(temizle, 1500), { once: true })
  window.print()
}
