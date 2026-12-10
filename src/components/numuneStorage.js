import { supabase } from '../supabaseClient'
import { KAMERA_MAX_BYTES, gorselDosyaDogrula } from '../modules/Depo/gorselUtils.js'
import { NUMUNE_BUCKET, numuneYolu, numuneToken, eskiNumuneMi } from './numuneDosyaKurallari.js'
// File-specific retry reuses the same immutable object path. Never reuse a photo across BigBags.
const uploads=new WeakMap()
export async function numuneYukle(file,expectedUid) {
  gorselDosyaDogrula(file)
  if(!['image/jpeg','image/webp'].includes(file.type)||file.size>KAMERA_MAX_BYTES)throw Error('Optimize edilmiş JPEG veya WebP kamera fotoğrafı gerekli.')
  const {data,error}=await supabase.auth.getUser()
  const uid=data?.user?.id
  if(error||!uid||(expectedUid&&uid!==expectedUid))throw Error('Oturum değişti veya doğrulanamadı. Fotoğraf kaydedilmedi.')
  let entry=uploads.get(file)
  if(entry&&entry.uid!==uid)throw Error('Fotoğraf başka oturuma ait. Yeniden çekin.')
  if(!entry){entry={uid,path:`${uid}/${crypto.randomUUID()}.${file.type==='image/webp'?'webp':'jpg'}`,done:false,pending:null};uploads.set(file,entry)}
  if(entry.done)return numuneToken(entry.path)
  if(entry.pending)return entry.pending
  const bucket=supabase.storage.from(NUMUNE_BUCKET)
  const job=(async()=>{
    const result=await bucket.upload(entry.path,file,{upsert:false,contentType:file.type,cacheControl:'3600'})
    if(result.error){
      const code=String(result.error.statusCode||result.error.status||'')
      const msg=String(result.error.message||'')
      if(code==='409'||/already exists|duplicate/i.test(msg)){
        // A timed-out earlier upload might have succeeded; the database still verifies this exact object.
        const check=await bucket.createSignedUrl(entry.path,60)
        if(check.error||!check.data?.signedUrl)throw Error('Fotoğrafın önceki yüklemesi doğrulanamadı.')
      }else throw Error('Fotoğraf yüklenemedi: '+msg)
    }
    entry.done=true
    return numuneToken(entry.path)
  })()
  entry.pending=job
  try{return await job}finally{entry.pending=null}
}
export async function numuneGoster(value){
  if(!value)return null
  const path=numuneYolu(value)
  if(path){const {data,error}=await supabase.storage.from(NUMUNE_BUCKET).createSignedUrl(path,900);if(error||!data?.signedUrl)throw Error('Numune dosyası açılamadı.');return data.signedUrl}
  if(eskiNumuneMi(value))return value
  throw Error('Eski fotoğraf formatı tanınmadı. Mevcut kayıt değiştirilmedi.')
}
