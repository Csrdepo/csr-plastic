import {useEffect,useRef,useState} from 'react'
import {supabase} from '../supabaseClient'
export function vardiyaAnahtari(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));const h=Number(p.hour);const d=new Date(Date.UTC(+p.year,+p.month-1,+p.day-(h<8?1:0)));return {gun:d.toISOString().slice(0,10),vardiya:h>=8&&h<20?1:2}
}
export default function useVardiyaTaslak({uid,form,gun,vardiya,enabled,initial}){
 const key=`csr-draft-v1:${uid}:${form}:${gun}:${vardiya}`;
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
 const [value,setValue]=useState(()=>read()?.value||initial());const [status,setStatus]=useState('Taslak yükleniyor…');const [ready,setReady]=useState(!enabled);const [expired,setExpired]=useState(false);const [conflict,setConflict]=useState(false);
 const state=useRef(read()||{value,rev:0,dirty:false});const running=useRef(false),alive=useRef(true),timer=useRef(null),blocked=useRef(false),loaded=useRef(false);
 function persist(){try{localStorage.setItem(key,JSON.stringify(state.current));return true}catch{setStatus('Cihaz hafızasına yazılamadı; ekranı kapatmayın.');return false}}
 const rpc=async(islem,veri=null)=>{const {data,error}=await supabase.rpc('csr_15_taslak',{p_form:form,p_gun:gun,p_vardiya:vardiya,p_islem:islem,p_surum:state.current.rev,p_veri:veri});if(error)throw error;return data};
 async function sync(){if(navigator.onLine===false||!enabled||!loaded.current||running.current||blocked.current||!state.current.dirty)return;const now=vardiyaAnahtari();if(now.gun!==gun||now.vardiya!==vardiya){setExpired(true);return}running.current=true;const snapshot=state.current.value;try{const r=await rpc('yaz',snapshot);if(r.cakisma){blocked.current=true;setConflict(true);setStatus('Başka cihazda değişiklik var. Yerel taslak korundu; amire bildirin.');return}state.current.rev=r.surum;state.current.dirty=state.current.value!==snapshot;const ok=persist();if(alive.current&&ok)setStatus(state.current.dirty?'Kaydediliyor…':'Sunucuya kaydedildi.');}catch(e){if(alive.current)setStatus('Sunucuya kaydedilemedi. Cihazdaki taslak korunuyor: '+e.message)}finally{running.current=false}}
 useEffect(()=>{alive.current=true;if(!enabled)return;setReady(false);let cancelled=false;async function load(){try{const r=await rpc('oku');if(cancelled)return;const local=state.current;if(local.dirty&&local.rev!==r.surum){blocked.current=true;setConflict(true);setStatus('Başka cihazda değişiklik var. Yerel taslak korundu.');}else if(!local.dirty){state.current={value:r.veri?.f?r.veri:initial(),rev:r.surum,dirty:false};setValue(state.current.value);persist();setStatus('Taslak hazır.')}loaded.current=true;}catch(e){if(!cancelled)setStatus('Çevrimdışı veya sunucu erişilemiyor. Yerel taslak kullanılacak.')}finally{if(!cancelled)setReady(true)}}
 load();const tick=setInterval(()=>{const now=vardiyaAnahtari();if(now.gun!==gun||now.vardiya!==vardiya){setExpired(true);setStatus('Vardiya sona erdi. Taslak saklandı.');return}if(!loaded.current&&!blocked.current)load();else sync()},4000);const online=()=>{if(loaded.current)sync();else load()};window.addEventListener('online',online);return()=>{cancelled=true;alive.current=false;clearInterval(tick);clearTimeout(timer.current);window.removeEventListener('online',online)}},[key,enabled]);
 function change(fn){if(!enabled||!ready||expired||blocked.current)return;const now=vardiyaAnahtari();if(now.gun!==gun||now.vardiya!==vardiya){setExpired(true);setStatus('Vardiya sona erdi. Taslak saklandı.');return}const next=typeof fn==='function'?fn(state.current.value):fn;if(next===state.current.value)return;state.current.value=next;state.current.dirty=true;setValue(next);if(persist())setStatus('Cihaza kaydedildi · sunucu bekleniyor');clearTimeout(timer.current);timer.current=setTimeout(sync,700)}
 async function flush(){clearTimeout(timer.current);const now=vardiyaAnahtari();if(now.gun!==gun||now.vardiya!==vardiya){setExpired(true);return false}if(blocked.current||expired||!loaded.current)return false;for(let i=0;running.current&&i<100;i++)await new Promise(r=>setTimeout(r,50));if(running.current)return false;await sync();return !state.current.dirty&&!blocked.current}
 async function finish(){clearTimeout(timer.current);const r=await rpc('temizle');if(r.cakisma)throw new Error('Taslak başka cihazda değişmiş.');state.current={value:initial(),rev:r.surum,dirty:false};persist();setValue(state.current.value);setStatus('Form tamamlandı. Yeni taslak hazır.');}
 useEffect(()=>{if(!enabled)return;const guard=e=>{if(state.current.dirty||running.current){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard)},[key,enabled]);
 // CSR module exit: only dirty drafts need a server flush.
 useEffect(()=>{
   if(!enabled)return;
   const check=e=>{e.detail.push(async()=>{
     if(!state.current.dirty&&!running.current)return true;
     return await flush();
   })};
   window.addEventListener('csr:before-module-exit',check);
   return()=>window.removeEventListener('csr:before-module-exit',check);
 });
 return {value,change,status,ready,expired,conflict,flush,finish,sync}
}
