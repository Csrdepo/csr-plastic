const izinli = new Set(['image/jpeg','image/png','image/webp'])
export const KAMERA_MAX_BYTES = 2500000
export function gorselDosyaDogrula(dosya) {
  if (!dosya || !izinli.has(dosya.type) || !Number.isFinite(dosya.size) || dosya.size <= 0 || dosya.size > 10*1024*1024) throw Error('JPEG, PNG veya WebP (en fazla 10 MB) gerekli.')
}
export function gorselBoyutu(genislik,yukseklik) {
  if (!Number.isFinite(genislik)||!Number.isFinite(yukseklik)||genislik<1||yukseklik<1||genislik*yukseklik>40000000) throw Error('Fotoğraf çözünürlüğü geçersiz veya çok yüksek.')
  const oran=Math.min(1,2048/Math.max(genislik,yukseklik))
  return {genislik:Math.max(1,Math.round(genislik*oran)),yukseklik:Math.max(1,Math.round(yukseklik*oran))}
}
const blobOlustur=(canvas,format)=>new Promise(resolve=>canvas.toBlob(resolve,format,0.90))
export async function kameraDosyasi(kaynak,w,h,format='image/webp') {
  const {genislik,yukseklik}=gorselBoyutu(w,h)
  const canvas=document.createElement('canvas');canvas.width=genislik;canvas.height=yukseklik
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Fotoğraf hazırlanamadı.')
  ctx.drawImage(kaynak,0,0,genislik,yukseklik)
  let blob=await blobOlustur(canvas,format)
  if(!blob||blob.type!==format)blob=await blobOlustur(canvas,'image/jpeg')
  if(!blob||!['image/jpeg','image/webp'].includes(blob.type)||!blob.size||blob.size>KAMERA_MAX_BYTES)throw Error('Fotoğraf hazırlanamadı veya 2,5 MB güvenli sınırını aştı. Yeniden çekin.')
  return new File([blob],`csr-${Date.now()}.${blob.type==='image/webp'?'webp':'jpg'}`,{type:blob.type})
}
export async function gorselDataUrl(dosya) {
  gorselDosyaDogrula(dosya)
  if (!['image/jpeg','image/webp'].includes(dosya.type)||dosya.size>KAMERA_MAX_BYTES) throw Error('Optimize edilmiş kamera fotoğrafı gerekli.')
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>typeof r.result==='string'?resolve(r.result):reject(Error('Fotoğraf okunamadı.'));r.onerror=()=>reject(Error('Fotoğraf okunamadı.'));r.readAsDataURL(dosya)})
}
