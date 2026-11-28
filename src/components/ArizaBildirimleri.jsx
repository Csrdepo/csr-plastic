import TelefonBildirimleri from './TelefonBildirimleri.jsx'
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function ArizaBildirimleri({ uid, bakimAc }) {
  const [liste, setListe] = useState([])
  const [say, setSay] = useState(0)
  const [acik, setAcik] = useState(false)
  const [hata, setHata] = useState('')
  const [busy, setBusy] = useState(false)
  const [yenile, setYenile] = useState(0)
  useEffect(() => {
    let aktif = true, calisiyor = false
    async function getir() {
      if (calisiyor) return
      calisiyor = true
      try {
        const [r, s] = await Promise.all([
          supabase.from('csr_bildirimler').select('id,ariza_id,olay,baslik,created_at,okundu_at').eq('alici',uid).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100),
          supabase.from('csr_bildirimler').select('id',{count:'exact',head:true}).eq('alici',uid).is('okundu_at',null)
        ])
        if (!aktif) return
        if (r.error || s.error) throw new Error(r.error?.message || s.error?.message)
        setListe(r.data || []); setSay(s.count || 0); setHata('')
      } catch(e) { if(aktif) setHata('Bildirimler yüklenemedi. Yenilemeyi deneyin.') }
      finally { calisiyor = false }
    }
    getir()
    const timer = setInterval(getir, 15000)
    window.addEventListener('focus',getir)
    return () => { aktif = false; clearInterval(timer); window.removeEventListener('focus',getir) }
  }, [uid,yenile])
  async function oku(id) {
    setBusy(true)
    try {
      const {error} = await supabase.rpc('csr_bildirim_okundu',{p_id:id})
      if(error) throw error
      setYenile(x=>x+1)
    } catch(e) { setHata('Bildirim okundu olarak işaretlenemedi.') }
    finally { setBusy(false) }
  }
  const btn = {border:'1px solid #bbd7c4',background:'#fff',color:'#14532d',borderRadius:10,padding:'9px 12px',cursor:'pointer',fontWeight:700}
  return <section style={{background:'#fff',color:'#14532d',border:'1px solid #cce5d3',borderRadius:16,padding:12,margin:'12px 0',minWidth:0}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
      <button type="button" style={btn} aria-expanded={acik} onClick={()=>{setAcik(v=>!v);setYenile(x=>x+1)}}>🔔 Bildirimler {say>0 && <span style={{background:'#b91c1c',color:'#fff',borderRadius:20,padding:'2px 8px',marginLeft:6}}>{say}</span>}</button>
      <button type="button" style={btn} onClick={()=>setYenile(x=>x+1)}>Yenile</button>
    </div>
    <TelefonBildirimleri uid={uid} />
    {hata && <p role="alert" style={{color:'#991b1b'}}>{hata}</p>}
    {acik && <div style={{display:'grid',gap:8,marginTop:12}}>
      <small>Son 100 bildirim · {say} okunmamış</small>
      {!liste.length && !hata && <p>Henüz bildirim yok.</p>}
      {liste.map(n=><article key={n.id} style={{padding:12,border:'1px solid #d1e5d6',borderRadius:12,background:n.okundu_at?'#fff':'#ecfdf5',overflowWrap:'anywhere'}}>
        <strong>{n.baslik}</strong><div style={{fontSize:13,marginTop:5}}>Arıza no: {n.ariza_id} · {new Date(n.created_at).toLocaleString('tr-TR')}</div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>{!n.okundu_at && <button type="button" disabled={busy} style={btn} onClick={()=>oku(n.id)}>Okundu işaretle</button>}{bakimAc && <button type="button" style={btn} onClick={bakimAc}>Bakım modülüne git</button>}</div>
      </article>)}
    </div>}
  </section>
}
