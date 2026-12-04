export async function bakimGorsel(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size<1 || file.size>10*1024*1024) throw new Error('JPEG, PNG veya WebP (en fazla 10 MB) seçin.')
  const bitmap = await createImageBitmap(file)
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40000000) throw new Error('Fotoğraf çözünürlüğü çok yüksek.')
    const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height))
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Fotoğraf hazırlanamadı.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82));if(!blob||blob.size>10*1024*1024)throw new Error('Fotoğraf sıkıştırılamadı.')
    return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'})
  }finally{bitmap.close()}
}
