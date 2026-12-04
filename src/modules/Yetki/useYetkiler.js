import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'

const bosProfil = { izinler: [], bolumler: [], rol: null, hazir: false, hata: null }
import { profiliCoz } from './profil.js'
export { profiliCoz } from './profil.js'
export default function useYetkiler(uid) {
  const [sonuc, setSonuc] = useState(null)
  useEffect(() => {
    if (!uid) { setSonuc(null); return }
    let aktif = true
    setSonuc(null)
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('csr_onayli_profilim')
        if (error) throw error
        const profil = profiliCoz(data)
        const gercek = await supabase.rpc('csr_yetkilerim')
        if (gercek.error) console.warn('Rol bilgisi okunamadi', gercek.error.code || 'RPC')
        if (aktif) setSonuc({ uid, ...profil, rol: gercek.error ? null : gercek.data?.rol || null })
      } catch {
        if (aktif) setSonuc({ uid, ...bosProfil, hata: 'Yetki profili okunamadı. Çıkış yapıp tekrar giriş yapın.' })
      }
    })()
    return () => { aktif = false }
  }, [uid])
  return uid && sonuc?.uid === uid ? sonuc : bosProfil
}
