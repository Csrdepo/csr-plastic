import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'

const bosProfil = { izinler: [], bolumler: [], rol: null, hazir: false, hata: null }
const acik = v => typeof v === 'string' && v.trim() !== '' && v !== 'Kapalı'
export function profiliCoz(data) {
  const o = data?.ozet
  if (data?.surum !== '20261128_v1' || !o || typeof o['Ana menü / kapsam'] !== 'string') throw new Error('Yetki profili geçersiz')
  const bolumler = []
  const menu = o['Ana menü / kapsam']
  const tum = ['Tüm yetkiler', 'Tüm menüler', 'Tüm modüller', 'Tüm menüler; 3 modül kapalı'].includes(menu)
  if (tum || menu.includes('Üretim')) bolumler.push('uretim')
  if (tum || menu.includes('Depo') || menu.includes('Sevkiyat')) bolumler.push('depo')
  if (acik(o['Bakım / arıza'])) bolumler.push('bakim')
  if (acik(o['Arıtma'])) bolumler.push('aritma')
  if (acik(o['Ayrıştırma'])) bolumler.push('ayristirma')
  const izinler = []
  const istek = o['İstek/Şikâyet (diğerleri)']
  if (acik(istek)) { bolumler.push('istek'); izinler.push('istek_oku') }
  if (istek === 'Tüm yetkiler' || (istek?.startsWith('Tümü;') && !istek.includes('kimlik sınırlı'))) izinler.push('istek_yonet')
  if (['Evet', 'Tüm yetkiler'].includes(o['Rol yönetimi'])) { bolumler.push('yetki'); izinler.push('rol_yonet') }
  return { izinler, bolumler, rol: null, hazir: true, hata: null, ozet: o }
}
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
        if (aktif) setSonuc({ uid, ...profil })
      } catch {
        if (aktif) setSonuc({ uid, ...bosProfil, hata: 'Yetki profili okunamadı. Çıkış yapıp tekrar giriş yapın.' })
      }
    })()
    return () => { aktif = false }
  }, [uid])
  return uid && sonuc?.uid === uid ? sonuc : bosProfil
}
