const izinli = new Set(['image/jpeg', 'image/png', 'image/webp'])
export function gorselDosyaDogrula(dosya) {
  if (!dosya || !izinli.has(dosya.type) || !Number.isFinite(dosya.size) || dosya.size <= 0 || dosya.size > 10 * 1024 * 1024) throw new Error('JPEG, PNG veya WebP (en fazla 10 MB) seçin.')
}
export function gorselBoyutu(genislik, yukseklik) {
  if (!Number.isFinite(genislik) || !Number.isFinite(yukseklik) || genislik < 1 || yukseklik < 1 || genislik * yukseklik > 40000000) throw new Error('Fotoğraf çözünürlüğü geçersiz veya çok yüksek.')
  const oran = Math.min(1, 900 / Math.max(genislik, yukseklik))
  return { genislik: Math.max(1, Math.round(genislik * oran)), yukseklik: Math.max(1, Math.round(yukseklik * oran)) }
}
export async function gorselSikistir(dosya) {
  gorselDosyaDogrula(dosya)
  const url = URL.createObjectURL(dosya)
  try {
    const img = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Fotoğraf açılamadı. Başka bir dosya seçin.'))
      img.src = url
    })
    const {genislik, yukseklik} = gorselBoyutu(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = genislik; canvas.height = yukseklik
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Fotoğraf hazırlanamadı.')
    ctx.drawImage(img, 0, 0, genislik, yukseklik)
    const sonuc = canvas.toDataURL('image/jpeg', 0.72)
    if (!sonuc.startsWith('data:image/jpeg;base64,')) throw new Error('Fotoğraf sıkıştırılamadı.')
    return sonuc
  } finally { URL.revokeObjectURL(url) }
}
