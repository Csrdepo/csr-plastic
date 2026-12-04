import TelefonBildirimleri from './TelefonBildirimleri.jsx'
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export function useArizaBildirimleri(uid) {
  const [veri,setVeri] = useState({uid:null,liste:[],say:0,hata:'',yukleniyor:true})
  const [surum,setSurum] = useState(0)
  const yenile = () => setSurum(x=>x+1)
  useEffect(()=>{
    if(!uid) {setVeri({uid:null,liste:[],say:0,hata:'',yukleniyor:false});return}
    let aktif=true, calisiyor=false
    async function getir(){
      if(calisiyor)return
      calisiyor=true
      try {
        const [r,s]=await Promise.all([
          supabase.from('csr_bildirimler').select('id,ariza_id,olay,baslik,created_at,okundu_at').eq('alici',uid).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100),
          supabase.from('csr_bildirimler').select('id',{count:'exact',head:true}).eq('alici',uid).is('okundu_at',null)
        ])
        if(!aktif)return
        if(r.error||s.error)throw new Error('Bildirimler yüklenemedi.')
        setVeri({uid,liste:r.data||[],say:s.count||0,hata:'',yukleniyor:false})
      }catch{if(aktif)setVeri(v=>({...v.uid===uid?v:{uid,liste:[],say:0},hata:'Bildirimler yüklenemedi. Yenilemeyi deneyin.',yukleniyor:false}))}
      finally{calisiyor=false}
    }
    getir()
    const timer=setInterval(()=>{if(!document.hidden) getir()},15000)
    window.addEventListener('focus',getir)
    return()=>{aktif=false;clearInterval(timer);window.removeEventListener('focus',getir)}
  },[uid,surum])
  return {...(veri.uid===uid?veri:{liste:[],say:0,hata:'',yukleniyor:!!uid}),yenile}
}

const olaylar={yeni:['!','orange'],mudahale:['⚙','orange'],kapandi:['✓','green'],yeniden:['↻','orange']}
export function BildirimZili({say,onClick}){
  return <button type="button" className="csr-notify-bell" onClick={onClick} aria-label={`Bildirim Merkezi, ${say} okunmamış bildirim`}><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{say>0&&<span className="csr-notify-count">{say>99?'99+':say}</span>}</button>
}
export default function ArizaBildirimleri({uid,bildirimler,geri,bakimAc}){
  const {liste,say,hata,yukleniyor,yenile}=bildirimler
  const [filtre,setFiltre]=useState('all')
  const [ayar,setAyar]=useState(false)
  const [busy,setBusy]=useState(false)
  const [mesaj,setMesaj]=useState('')
  const [okunan,setOkunan]=useState([])
  const gorunen=liste.filter(n=>filtre==='all'||(!n.okundu_at&&!okunan.includes(n.id)))
  const okunmamis=liste.filter(n=>!n.okundu_at&&!okunan.includes(n.id))
  async function oku(ids){
    if(busy||!ids.length)return
    setBusy(true);setMesaj('')
    let basarisiz=0
    try{
      for(const id of ids){
        try{const {error}=await supabase.rpc('csr_bildirim_okundu',{p_id:id});if(error)throw error;setOkunan(v=>[...v,id])}catch{basarisiz++}
      }
      if(basarisiz)setMesaj(`${basarisiz} bildirim okundu olarak işaretlenemedi.`)
    }finally{setBusy(false);yenile()}
  }
  return <main className="csr-home csr-notify-page">
    <header className="csr-home-hero"><div className="csr-brand"><img src="/csr-menu/bildirim.svg" alt=""/><div><h1>Bildirim Merkezi</h1><span>Csr Plastic · {say} okunmamış bildirim</span></div></div><button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <section className="csr-notify-content">
      <div className="csr-notify-actions"><h2>Bildirimler</h2><div><button type="button" onClick={yenile} aria-label="Bildirimleri yenile">↻ Yenile</button><button type="button" aria-expanded={ayar} onClick={()=>setAyar(v=>!v)}>⚙ Ayarlar</button></div></div>
      <div hidden={!ayar} className="csr-phone-card"><div className="csr-phone-title"><span aria-hidden="true">▣</span><div><strong>Telefon bildirimleri</strong><small>Uygulama kapalıyken de bildirim alın.</small></div></div><TelefonBildirimleri uid={uid}/></div>
      <div className="csr-notify-tabs" aria-label="Bildirim filtresi"><button type="button" aria-pressed={filtre==='all'} onClick={()=>setFiltre('all')}>Tümü</button><button type="button" aria-pressed={filtre==='new'} onClick={()=>setFiltre('new')}>Okunmamış ({say})</button></div>
      <div className="csr-notify-summary"><small>Son 100 bildirim</small><button type="button" disabled={busy||!okunmamis.length} onClick={()=>oku(okunmamis.map(n=>n.id))}>Listedekileri okundu işaretle</button></div>
      {(hata||mesaj)&&<p role="alert" className="csr-notify-error">{hata||mesaj}</p>}
      {yukleniyor&&<p role="status">Bildirimler yükleniyor…</p>}
      {!yukleniyor&&!gorunen.length&&!hata&&<div className="csr-notify-empty"><strong>✓</strong><p>{filtre==='new'?'Listede okunmamış bildirim yok.':'Henüz bildirim yok.'}</p></div>}
      <div className="csr-notify-list">{gorunen.map(n=>{const read=!!n.okundu_at||okunan.includes(n.id);const [simge,renk]=olaylar[n.olay]||['🔔','green'];return <article key={n.id} className={'csr-notify-item '+(!read?'csr-notify-unread':'')}><span className={'csr-notify-type '+renk} aria-hidden="true">{simge}</span><div className="csr-notify-detail"><strong>{n.baslik}</strong><small>Arıza no: {n.ariza_id} · {new Date(n.created_at).toLocaleString('tr-TR')}</small><div className="csr-notify-item-actions">{!read&&<button type="button" disabled={busy} onClick={()=>oku([n.id])}>Okundu işaretle</button>}{bakimAc&&<button type="button" onClick={bakimAc}>Bakım modülüne git ›</button>}</div></div>{!read&&<span className="csr-notify-dot" aria-label="Okunmamış"/>}</article>})}</div>
    </section><footer className="csr-home-footer">Csr Plastic · Bildirim Merkezi</footer>
  </main>
}
