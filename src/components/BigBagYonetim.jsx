import { useEffect, useRef, useState } from 'react'
import { B5_AKTIF, b5Rpc } from './bigbagB5.js'
const fmt = v => Number.isFinite(Number(v)) && v != null ? Number(v).toLocaleString('tr-TR',{maximumFractionDigits:3}) : '—'
const dt = v => v ? new Date(v).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}) : '—'
const card={border:'1px solid #bbf7d0',borderRadius:12,padding:12,background:'#fff',color:'#14532d',display:'grid',gap:10,marginBottom:10}
const btn={background:'#166534',color:'#fff',border:0,borderRadius:7,padding:'8px 12px',fontWeight:700,cursor:'pointer'}
const neutral={...btn,background:'#f0fdf4',color:'#14532d',border:'1px solid #86efac'}
const red={...btn,background:'#b91c1c'}
const controls={display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}
const dayNow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const yes=(r)=>{if(r?.basarili!==true)throw Error('İşlem sunucuda doğrulanamadı.');return r}
function notice(message,error){return message?<div role={error?'alert':'status'} style={{padding:9,borderRadius:6,background:error?'#fef2f2':'#f0fdf4',color:error?'#991b1b':'#166534',overflowWrap:'anywhere'}}>{message}</div>:null}

// Photo is linked to the persisted BigBag, never to an index or a draft position.
async function jpeg(file){
  if(!file || !file.type.startsWith('image/') || file.size>20*1024*1024) throw Error('20 MB altında bir fotoğraf seçin.')
  const url=URL.createObjectURL(file)
  try {
    const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Fotoğraf açılamadı.'));i.src=url})
    const canvas=document.createElement('canvas')
    let scale=Math.min(1,900/Math.max(img.width,img.height))
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Fotoğraf dönüştürülemedi.')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
    for(const q of [.78,.6,.4,.22]){const result=canvas.toDataURL('image/jpeg',q);if(result.length<=600000)return result}
    throw Error('Fotoğraf sıkıştırılamadı. Daha küçük bir fotoğraf seçin.')
  } finally {URL.revokeObjectURL(url)}
}
export function BigBagNumune({stock,onRefresh,disabled=false}){
  const [has,setHas]=useState(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[error,setError]=useState(false)
  const lock=useRef(false)
  const id=stock.bigbag_id
  useEffect(()=>{let active=true;setHas(null);b5Rpc('csr_b5_numune_oku',{p_bigbag_id:id}).then(r=>{if(active)setHas(r.numune_var===true)}).catch(e=>{if(active){setError(true);setMsg(e.message)}});return()=>{active=false}},[id,stock.surum])
  async function save(file){
    if(lock.current||!file)return
    lock.current=true;setBusy(true);setMsg('');setError(false)
    try{const data=await jpeg(file);yes(await b5Rpc('csr_b5_numune_kaydet',{p_bigbag_id:id,p_surum:stock.surum,p_gorsel:data}));setHas(true);setMsg('Numune fotoğrafı kaydedildi.');await onRefresh?.()}
    catch(e){setError(true);setMsg(e.message)}finally{lock.current=false;setBusy(false)}
  }
  return <div style={{display:'grid',gap:5,borderTop:'1px solid #dcfce7',paddingTop:6}}>
    <small>Numune: {has===true?'Kaydedildi':has===false?'Henüz yok':'Kontrol ediliyor'}</small>
    {stock.teslim_durumu==='TESLIM_BEKLIYOR'&&!stock.iptal&&<label style={{fontSize:12,fontWeight:700}}>{busy?'Fotoğraf yükleniyor…':has?'Numuneyi değiştir':'Numune fotoğrafı ekle'}<input type="file" accept="image/*" capture="environment" disabled={disabled||busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void save(f)}} style={{display:'block',width:'100%',fontSize:11}}/></label>}
    {notice(msg,error)}
  </div>
}
function ReportGrid({report}){
  const o=report?.ozet
  if(!o)return <div>Bu tarih için arşivlenmiş rapor bulunamadı.</div>
  const ready=(r,unit)=>{const exact=r['sevkiyata_hazir_'+unit];if(exact!=null)return exact;const a=r['teslim_alinan_'+unit],b=r['eski_sistem_'+unit];return a!=null&&b!=null?Number(a)+Number(b):null}
  const summary=[['Toplam stok','toplam'],['Teslim alınan','teslim_alinan'],['Teslim bekleyen','teslim_bekleyen'],['Eski sistem stoku','eski_sistem'],['Sevkiyata hazır*','sevkiyata_hazir'],['Belirsiz','belirsiz'],['İptal (stok dışı)','iptal']]
  return <>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(135px,1fr))',gap:8}}>{summary.map(([label,key])=><div key={key} style={{border:'1px solid #dcfce7',padding:9,borderRadius:8,background:key==='teslim_bekleyen'?'#fffbeb':'#f0fdf4'}}><small>{label}</small><div style={{fontSize:19,fontWeight:800}}>{fmt(key==='sevkiyata_hazir'?ready(o,'kg'):o[key+'_kg'])} kg</div><div>{fmt(key==='sevkiyata_hazir'?ready(o,'adet'):o[key+'_adet'])} çuval</div></div>)}</div>
    <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><thead><tr>{['Ürün','Toplam','Teslim alınan','Teslim bekleyen','Eski stok','Sevkiyata hazır*'].map(s=><th key={s} style={{textAlign:'left',padding:7,background:'#dcfce7'}}>{s}</th>)}</tr></thead><tbody>{(report.urunler||[]).map((r,i)=><tr key={r.urun_kodu||i}><td style={{padding:7,fontWeight:700}}>{r.urun_kodu||'Belirsiz'}</td>{['toplam','teslim_alinan','teslim_bekleyen','eski_sistem','sevkiyata_hazir'].map(k=><td key={k} style={{padding:7,borderBottom:'1px solid #dcfce7',whiteSpace:'nowrap'}}>{fmt(k==='sevkiyata_hazir'?ready(r,'kg'):r[k+'_kg'])} kg<br/>{fmt(k==='sevkiyata_hazir'?ready(r,'adet'):r[k+'_adet'])} çuval</td>)}</tr>)}</tbody></table></div>
    <small>* Fiziksel teslim koşulu tamamlanan aktif stok (eski sistem dahil); sevkiyat rezervasyonu anlamına gelmez. İptal ve belirsiz stok hazır toplamına dahil edilmez.</small>
  </>
}
export default function BigBagYonetim({mode,onStockRefresh,onLabel,refreshKey,section}){
  const [perm,setPerm]=useState(null),[rows,setRows]=useState([]),[cursor,setCursor]=useState(null),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[error,setError]=useState(false),[report,setReport]=useState(null),[date,setDate]=useState(''),[form,setForm]=useState({}),[search,setSearch]=useState(''),[filter,setFilter]=useState('all')
  const lock=useRef(false)
  const canList=mode==='amir'?perm?.amir:mode==='depo'?perm?.teslim:false
  async function refreshPerm(){const p=await b5Rpc('csr_b5_yetki');setPerm(p);return p}
  useEffect(()=>{if(!B5_AKTIF)return;let alive=true;b5Rpc('csr_b5_yetki').then(p=>{if(alive)setPerm(p)}).catch(e=>{if(alive){setError(true);setMsg(e.message)}});return()=>{alive=false}},[])
  async function run(fn){if(lock.current)return;lock.current=true;setBusy(true);setMsg('');setError(false);try{await fn()}catch(e){setError(true);setMsg(e.message)}finally{lock.current=false;setBusy(false)}}
  async function list(more=false){const r=yes(await b5Rpc('csr_b5_bigbag_liste',{p_mod:mode,p_onceki_id:more?cursor:null}));setRows(old=>more?[...old,...r.bigbagler.filter(x=>!old.some(y=>y.bigbag_id===x.bigbag_id))]:r.bigbagler);setCursor(r.sonraki_imlec);setLoaded(true)}
  async function loadReport(d=date){setDate(d);setReport(null);const r=yes(await b5Rpc('csr_b5_rapor',{p_gun:d||null}));setReport(r)}
  useEffect(()=>{if(loaded&&canList&&refreshKey!=null)void run(()=>list())},[refreshKey])
  function fields(row,k,v){setForm(old=>({...old,[row.bigbag_id]:{...old[row.bigbag_id],[k]:v}}))}
  async function act(row,kind){
    const f=form[row.bigbag_id]||{},p={p_bigbag_id:row.bigbag_id,p_surum:row.surum}
    let fn,args
    if(kind==='receive'){if(!f.region?.trim())return setError(true),setMsg('Depo bölgesini girin.');fn='csr_b5_depo_islem';args={...p,p_tur:'al',p_bolge:f.region.trim()}}
    if(kind==='kg'){const kg=Number(String(f.kg??row.kg).replace(',','.'));if(!(kg>0)||!Number.isFinite(kg)||!f.reason?.trim())return setError(true),setMsg('Geçerli KG ve gerekçe girin.');fn='csr_bigbag_amir_kg_duzelt';args={...p,p_yeni_kg:kg,p_gerekce:f.reason.trim()}}
    if(kind==='cancel'){if(!f.reason?.trim())return setError(true),setMsg('İptal gerekçesi girin.');if(!window.confirm(row.seri_no+' iptal edilsin mi?'))return;fn='csr_bigbag_amir_iptal';args={...p,p_gerekce:f.reason.trim()}}
    if(kind==='region'){if(!(f.region??row.bigbag_bolgesi)?.trim()||!f.reason?.trim())return setError(true),setMsg('Bölge ve gerekçe girin.');fn='csr_b5_depo_islem';args={...p,p_tur:'bolge',p_bolge:(f.region??row.bigbag_bolgesi).trim(),p_gerekce:f.reason.trim()}}
    if(kind==='undo'){if(!f.reason?.trim())return setError(true),setMsg('Geri alma gerekçesi girin.');if(!window.confirm(row.seri_no+' teslimi geri alınsın mı?'))return;fn='csr_b5_depo_islem';args={...p,p_tur:'geri',p_gerekce:f.reason.trim()}}
    if(!fn)return
    await run(async()=>{yes(await b5Rpc(fn,args));setMsg('İşlem kaydedildi.');setForm(old=>({...old,[row.bigbag_id]:{}}));try{await list();await onStockRefresh?.()}catch(e){setError(true);setMsg('İşlem kaydedildi, ancak ekran yenilenemedi: '+e.message)}})
  }
  const showList=section===undefined||section==='teslim',showReport=section===undefined||section==='rapor'
  if(!B5_AKTIF||(!showList&&!showReport))return null
  if(!perm){return msg?<section style={card}>{notice(msg,error)}<button style={neutral} onClick={()=>run(refreshPerm)}>BigBag yetkisini yenile</button></section>:null}
  if(!perm.aktif||(!(canList&&showList)&&!(perm.rapor&&showReport)))return null
  const visible=rows.filter(r=>(filter==='all'||r.teslim_durumu===filter)&&[r.seri_no,r.urun_kodu,r.operator,r.is_emri].some(v=>String(v||'').toLocaleLowerCase('tr-TR').includes(search.toLocaleLowerCase('tr-TR'))))
  return <section className="no-print" style={card}>
    <strong>{canList&&showList?(mode==='amir'?'BigBag yönetimi – vardiya amiri':'Üretimden fiziksel teslim / QR'):'BigBag stok raporları'}</strong>
    {notice(msg,error)}
    {showList&&!canList&&mode==='depo'&&<button type="button" style={neutral} disabled={busy} onClick={()=>run(refreshPerm)}>Teslim yetkisini yenile</button>}
    {showList&&canList&&<details open={section===undefined?undefined:true}><summary style={{fontWeight:700,cursor:'pointer'}}>{mode==='amir'?'Üretim BigBag kayıtları':'Teslim bekleyen ve alınan BigBag kayıtları'}</summary>
      <div style={{...controls,margin:'10px 0'}}><button type="button" style={btn} disabled={busy} onClick={()=>run(()=>list())}>{loaded?'Listeyi yenile':'Listeyi aç'}</button><button type="button" style={neutral} disabled={busy} onClick={()=>run(refreshPerm)}>Yetkiyi yenile</button><input placeholder="CSR, operatör, ürün, iş emri" value={search} onChange={e=>setSearch(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Tümü</option><option value="TESLIM_BEKLIYOR">Teslim bekliyor</option><option value="TESLIM_ALINDI">Teslim alındı</option></select></div>
      <div style={{display:'grid',gap:8}}>{visible.map(r=>{const f=form[r.bigbag_id]||{},waiting=r.teslim_durumu==='TESLIM_BEKLIYOR';return <article key={r.bigbag_id} style={{border:'1px solid #d1d5db',borderRadius:8,padding:10,display:'grid',gap:7}}>
        <div style={controls}><strong>{r.seri_no} · {r.urun_kodu} · {fmt(r.kg)} kg</strong><span style={{color:waiting?'#a16207':'#166534',fontWeight:700}}>{waiting?'TESLİM BEKLİYOR':'TESLİM ALINDI'}</span></div>
        <small>{r.uretim_gunu} · {Number(r.vardiya)===2?'Gece':'Gündüz'} · {r.operator||'—'} · {r.is_emri||'—'} · {r.bigbag_bolgesi||'Bölge yok'} · Numune: {r.numune_var?'Var':'Yok'} · QR: {r.qr_yazdirma_zamani?'Kaydedildi':'Yok'}</small>
        {mode==='amir'&&r.amir_islem&&<div style={controls}><input type="number" min="0.001" step="any" aria-label="Yeni KG" value={f.kg??r.kg} onChange={e=>fields(r,'kg',e.target.value)}/><input placeholder="Gerekçe" maxLength={1000} value={f.reason||''} onChange={e=>fields(r,'reason',e.target.value)}/><button type="button" disabled={busy} style={btn} onClick={()=>act(r,'kg')}>KG düzelt</button><button type="button" disabled={busy} style={red} onClick={()=>act(r,'cancel')}>İptal et</button></div>}
        {mode==='amir'&&!r.amir_islem&&<small>Düzenlemeye kapalı (vardiya, teslim veya onay koruması).</small>}
        {mode==='depo'&&waiting&&<div style={controls}><input maxLength={100} placeholder="Depo bölgesi" value={f.region||''} onChange={e=>fields(r,'region',e.target.value)}/><button type="button" disabled={busy} style={btn} onClick={()=>act(r,'receive')}>Fiziksel teslim al</button></div>}
        {mode==='depo'&&!waiting&&<div style={controls}><button type="button" disabled={busy||!onLabel} style={btn} onClick={()=>onLabel?.({id:r.bigbag_id,seri_no:r.seri_no,miktar:r.kg,urun_kodu:r.urun_kodu,bigbag_bolgesi:r.bigbag_bolgesi,uretim_tarihi:r.uretim_tarihi})}>{r.qr_yazdirma_zamani?'QR tekrar yazdır':'QR etiketi'}</button>{!r.qr_yazdirma_zamani&&<><input maxLength={100} placeholder="Yeni bölge" value={f.region??r.bigbag_bolgesi??''} onChange={e=>fields(r,'region',e.target.value)}/><input placeholder="Gerekçe" maxLength={1000} value={f.reason||''} onChange={e=>fields(r,'reason',e.target.value)}/><button type="button" style={neutral} disabled={busy} onClick={()=>act(r,'region')}>Bölge düzelt</button><button type="button" style={red} disabled={busy} onClick={()=>act(r,'undo')}>Teslimi geri al</button></>}</div>}
      </article>})}{loaded&&!visible.length&&<small>Bu filtrede kayıt yok.</small>}</div>
      {cursor!=null&&<button type="button" style={neutral} disabled={busy} onClick={()=>run(()=>list(true))}>Sonraki 100 kayıt</button>}
    </details>}
    {showReport&&perm.rapor&&<details open={section===undefined?undefined:true}><summary style={{fontWeight:700,cursor:'pointer'}}>Anlık stok / 10.00 günlük rapor arşivi</summary><div style={{...controls,margin:'10px 0'}}><button type="button" style={btn} disabled={busy} onClick={()=>run(()=>loadReport(''))}>Anlık stok</button><input type="date" max={dayNow()} value={date} onChange={e=>setDate(e.target.value)}/><button type="button" style={neutral} disabled={busy||!date} onClick={()=>run(()=>loadReport(date))}>Tarihli raporu aç</button></div>
      {report&&<><small>{report.rapor_gunu?`${report.rapor_gunu} · ${report.kaynak==='GECIKMELI'?'Gecikmeli':report.kaynak?'Otomatik':'Rapor yok'} · ${dt(report.olusturma_zamani)}`:'Anlık rapor'}</small><ReportGrid report={report.rapor}/>{report.arsiv?.length>0&&<div style={controls}><label>Arşiv <select value="" onChange={e=>{if(e.target.value)run(()=>loadReport(e.target.value))}}><option value="">Tarih seç</option>{report.arsiv.map(a=><option key={a.rapor_tarihi} value={a.rapor_tarihi}>{a.rapor_tarihi} {a.olusturma_kaynagi==='GECIKMELI'?'(gecikmeli)':''}</option>)}</select></label></div>}</>}
    </details>}
  </section>
}
