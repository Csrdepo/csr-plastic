import { gorselDosyaDogrula,KAMERA_MAX_BYTES } from '../Depo/gorselUtils.js'
export async function bakimGorsel(file){
  gorselDosyaDogrula(file)
  if(file.type!=='image/jpeg'||file.size>KAMERA_MAX_BYTES)throw Error('Optimize edilmiş kamera JPEG fotoğrafı gerekli.')
  return file
}
