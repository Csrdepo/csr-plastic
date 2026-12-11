import { useBildirimState } from './csrBildirim.js'
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
const key=import.meta.env.VITE_VAPID_PUBLIC_KEY
function decode(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
export async function telefonBildiriminiKapat(){
 if(!('serviceWorker' in navigator))return
 const reg=await navigator.serviceWorker.getRegistration('/')
 const sub=await reg?.pushManager?.getSubscription()
 if(!sub)return
 try{await supabase.from('csr_push_cihazlar').delete().eq('endpoint',sub.endpoint)}finally{await sub.unsubscribe()}
}
export default function TelefonBildirimleri({uid}){
 const [aktif,setAktif]=useState(false),[busy,setBusy]=useState(false),[mesaj,setMesaj]=useBildirimState('')
 const destek=typeof window!=='undefined' && window.isSecureContext && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
 useEffect(()=>{let alive=true; if(destek) (async()=>{try{const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager?.getSubscription();if(!sub)return;const {data,error}=await supabase.from('csr_push_cihazlar').select('endpoint').eq('endpoint',sub.endpoint).eq('alici',uid).maybeSingle();if(alive)setAktif(!error&&!!data)}catch{}})();return()=>{alive=false}},[uid,destek])
 async function ac(){setBusy(true);setMesaj('');try{
  if(!key)throw new Error('Canlı push anahtarı henüz yapılandırılmadı.')
  if(await Notification.requestPermission()!=='granted')throw new Error('Telefon bildirim izni verilmedi.')
  const reg=await navigator.serviceWorker.register('/sw.js');await reg.update();await navigator.serviceWorker.ready
  let sub=await reg.pushManager.getSubscription()
  if(sub){await telefonBildiriminiKapat();sub=null}
  sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(key)})
  const j=sub.toJSON();const {error}=await supabase.from('csr_push_cihazlar').upsert({endpoint:sub.endpoint,alici:uid,p256dh:j.keys.p256dh,auth_key:j.keys.auth},{onConflict:'endpoint'})
  if(error){await sub.unsubscribe();throw error}
  setAktif(true);setMesaj('Telefon bildirimi etkin.')
 }catch(e){setAktif(false);setMesaj(e.message||'Bildirim etkinleştirilemedi.')}finally{setBusy(false)}}
 async function kapat(){setBusy(true);try{await telefonBildiriminiKapat();setAktif(false);setMesaj('Bu cihazda telefon bildirimi kapalı.')}catch{setMesaj('Bildirim kapatılamadı. Telefon ayarından izni kaldırın.')}finally{setBusy(false)}}
 return <div style={{marginTop:10,color:'#14532d'}}>{destek?<button type="button" disabled={busy} onClick={aktif?kapat:ac} style={{padding:10,border:'1px solid #bbd7c4',borderRadius:10,background:'#fff',color:'#14532d',cursor:'pointer'}}>{aktif?'Telefon bildirimini kapat':'Telefon bildirimini aç'}</button>:<small>Telefon bildirimi için desteklenen tarayıcı veya iPhone ana ekran uygulaması gerekir.</small>}{mesaj&&<p role="status">{mesaj}</p>}</div>
}
