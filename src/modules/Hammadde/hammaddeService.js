import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'

export async function stokRpc(ad, param = {}) {
  const { data, error } = await supabase.rpc('csr_15_' + ad, param)
  if (error) throw new Error(error.message || 'İşlem tamamlanamadı.')
  return data
}
export function useHammaddeYetki(uid) {
  const [sonuc, setSonuc] = useState(null)
  useEffect(() => {
    let aktif = true
    if (!uid) return
    stokRpc('hammadde_menu_yetkisi').then(data => {
      if (aktif) setSonuc({ uid, data })
    }).catch(() => { if (aktif) setSonuc({ uid, data: null }) })
    return () => { aktif = false }
  }, [uid])
  return uid && sonuc?.uid === uid ? sonuc.data : null
}
export const bugun = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const sayi = v => v == null ? '—' : Number(v).toLocaleString('tr-TR', {maximumFractionDigits:3})
export const TUR = ['HAM','ARAŞEFFAF','BALKÖPÜĞÜ','RENKLİ']
export const CINS = ['HDPE','LDPE','PP','DİĞER','HAMMADDE TORBASI','FABRİKA FİRESİ']
export const ORAN = ['99-1','95-5','90-10','80-20','98-2','50-50','60-40','RENKLİ']
