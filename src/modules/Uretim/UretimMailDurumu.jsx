import {useBildirimState} from '../../components/csrBildirim.js'
import {useEffect,useState} from 'react'
import {supabase} from '../../supabaseClient'
export default function UretimMailDurumu(){
 const [rows,setRows]=useState([]),[error,setError]=useBildirimState(''),[busy,setBusy]=useState(true),[version,setVersion]=useState(0)
 useEffect(()=>{let active=true;setBusy(true);setError('');supabase.rpc('csr_uretim_mail_durumu').then(({data,error})=>{if(!active)return;if(error){setError('Sunucu rapor durumu doğrulanamadı.');setRows([])}else setRows(Array.isArray(data)?data:[]);setBusy(false)}).catch(()=>{if(active){setError('Rapor durumu okunamadı.');setBusy(false)}});return()=>{active=false}},[version])
 return <section className="no-print" aria-label="Sunucu rapor geçmişi" style={{padding:10,border:'1px solid #cbd5e1',borderRadius:8}}><b>Sunucu mail geçmişi</b> <button type="button" disabled={busy} onClick={()=>setVersion(x=>x+1)}>Yenile</button>{busy?<p role="status">Okunuyor…</p>:error?<p role="alert">{error}</p>:rows.length?<ul>{rows.map(r=><li key={r.rapor_tarihi}>{r.rapor_tarihi} — {r.durum==='GONDERILDI'?'Gönderim sağlayıcı tarafından kabul edildi':r.durum} {r.son_zaman?new Date(r.son_zaman).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}):''}</li>)}</ul>:<p>Henüz doğrulanmış sunucu gönderim kaydı yok.</p>}</section>
}
