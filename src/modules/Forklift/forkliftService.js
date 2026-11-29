import { useEffect, useState } from 'react'
import { stokRpc } from '../Hammadde/hammaddeService'
export function useForkliftYetki(uid) {
  const [sonuc,setSonuc]=useState(null)
  useEffect(()=>{let aktif=true; if(uid) stokRpc('forklift_menu_yetkisi').then(data=>{if(aktif)setSonuc({uid,data})}).catch(()=>{if(aktif)setSonuc({uid,data:null})}); return ()=>{aktif=false}},[uid])
  return uid && sonuc?.uid===uid ? sonuc.data : null
}
