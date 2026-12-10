import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { gorunurYenileme } from './gorunurYenileme.js'
import { kapsamaAit, istekNesli } from './istekNesli.js'
const bos = { liste: [], say: 0, hata: '', yukleniyor: true }
export function useArizaBildirimleri(uid) {
  const kapsam = useMemo(() => ({ uid }), [uid])
  const [sonuc, setSonuc] = useState(null)
  const [surum, setSurum] = useState(0)
  const yenile = () => setSurum(x => x + 1)
  useEffect(() => {
    if (!kapsam.uid) return
    const nesil = istekNesli()
    async function getir() {
      const guncel = nesil.baslat()
      try {
        const [r,s] = await Promise.all([
          supabase.from('csr_bildirimler').select('id,ariza_id,olay,baslik,created_at,okundu_at').eq('alici',kapsam.uid).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100),
          supabase.from('csr_bildirimler').select('id',{count:'exact',head:true}).eq('alici',kapsam.uid).is('okundu_at',null)
        ])
        if (!guncel()) return
        if (r.error || s.error) throw Error('Bildirimler yüklenemedi.')
        setSonuc({ kapsam, veri: { uid:kapsam.uid,liste:r.data||[],say:s.count||0,hata:'',yukleniyor:false } })
      } catch {
        if (guncel()) setSonuc(v => ({ kapsam, veri: { ...kapsamaAit(v,kapsam,bos),uid:kapsam.uid,hata:'Bildirimler yüklenemedi. Yenilemeyi deneyin.',yukleniyor:false } }))
      }
    }
    const stop = gorunurYenileme(getir,30000)
    return () => { nesil.kapat(); stop() }
  }, [kapsam,surum])
  return { ...(uid ? kapsamaAit(sonuc,kapsam,bos) : {...bos,yukleniyor:false}),yenile }
}
