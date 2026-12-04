import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { kapsamaAit, istekNesli } from '../../components/istekNesli.js'
import { profiliCoz } from './profil.js'
export { profiliCoz } from './profil.js'
const bosProfil = { izinler: [], bolumler: [], rol: null, hazir: false, hata: null }
export default function useYetkiler(uid) {
  const kapsam = useMemo(() => ({ uid }), [uid])
  const [sonuc, setSonuc] = useState(null)
  useEffect(() => {
    if (!kapsam.uid) return
    const nesil = istekNesli(), guncel = nesil.baslat()
    ;(async () => {
      try {
        const { data, error } = await supabase.rpc('csr_onayli_profilim')
        if (!guncel()) return
        if (error) throw error
        const profil = profiliCoz(data)
        const gercek = await supabase.rpc('csr_yetkilerim')
        if (!guncel()) return
        if (gercek.error) console.warn('Rol bilgisi okunamadi', gercek.error.code || 'RPC')
        setSonuc({ kapsam, veri: { uid: kapsam.uid, ...profil, rol: gercek.error ? null : gercek.data?.rol || null } })
      } catch {
        if (guncel()) setSonuc({ kapsam, veri: { uid: kapsam.uid, ...bosProfil, hata: 'Yetki profili okunamadı. Çıkış yapıp tekrar giriş yapın.' } })
      }
    })()
    return () => nesil.kapat()
  }, [kapsam])
  return uid ? kapsamaAit(sonuc, kapsam, bosProfil) : bosProfil
}
