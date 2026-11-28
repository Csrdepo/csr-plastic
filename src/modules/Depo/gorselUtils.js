export function gorselSikistir(dosya) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxGenislik = 900
        let genislik = img.width
        let yukseklik = img.height

        if (genislik > maxGenislik) {
          yukseklik = Math.round((yukseklik * maxGenislik) / genislik)
          genislik = maxGenislik
        }

        canvas.width = genislik
        canvas.height = yukseklik
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, genislik, yukseklik)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      img.src = event.target.result
    }
    reader.readAsDataURL(dosya)
  })
}
