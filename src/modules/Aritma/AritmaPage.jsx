import {veriGiriliyor} from '../../components/csrBildirimKurallari.js'
import { useBildirimState } from '../../components/csrBildirim.js'
import {useEffect,useRef,useState} from 'react'
import {supabase} from '../../supabaseClient.js'
import {formlar,donemSaatleri,donemSec,donemSecenekleri,donemKimlik,donemEtiket,taslakCagrisi} from './aritmaFormlari.js'
import AritmaForm from './AritmaForm.jsx'
import './aritma.css'
import {aritmaHata} from './aritmaHata.js'
import {aritmaYenileme} from './aritmaYenileme.js'
import {yazdir} from './aritmaYazdir.js'
const bugun=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
async function rpc(ad,p={}){try{const {data,error}=await supabase.rpc(ad,p);if(error)throw error;return data}catch(error){throw new Error(aritmaHata(error))}}
function useExit(kilit){useEffect(()=>{const kontrol=e=>{e.detail.push(()=>!kilit.current)};const unload=e=>{if(kilit.current){e.preventDefault();e.returnValue=''}};window.addEventListener('csr:before-module-exit',kontrol);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('csr:before-module-exit',kontrol);window.removeEventListener('beforeunload',unload)}},[kilit])}
function Operator({plan:ilkPlan,operator,geri}){
 const [plan,P]=useState(ilkPlan),[yenileHata,YH]=useBildirimState(''),[tercih,Tercih]=useState('')
 const d=donemSec(plan,tercih), secenekler=donemSecenekleri(plan)
 const [tab,T]=useState('saatlik'),[kayit,K]=useState(null),[veri,V]=useState({}),[mesaj,M]=useBildirimState(''),[busy,B]=useState(false),[dirty,D]=useState(false),[clock,C]=useState(Date.now())
 const lock=useRef(false),exit=useRef(false),alive=useRef(true),generation=useRef(0)
 exit.current=dirty||busy;useExit(exit)
 useEffect(()=>{alive.current=true;const id=setInterval(()=>C(Date.now()),15000);return()=>{alive.current=false;clearInterval(id)}},[])
 useEffect(()=>aritmaYenileme({
  kilitli:()=>exit.current,
  oku:()=>rpc('csr_aritma_v6_durum'),
  uygula:x=>{if(x.rol!=='operator'||!x.aktif){P(null);YH('Arıtma erişimi kapalı.');return}P(x.plan);YH('')},
  hata:e=>YH('Vardiya yenilenemedi: '+e.message)
 }),[])
 const gun=d?.gun,kod=d?.kod,fmId=d?.fm_id,baslangic=d?.baslangic,bitis=d?.bitis
 const fmKapali=kod==='FM'&&!plan?.fm_yazma_acik
 const c=d?taslakCagrisi(d,tab):null
 const args=c?.args
 const kimlik=JSON.stringify([donemKimlik(d),tab])
 const saatler=kod==='FM'?donemSaatleri(baslangic,bitis):null
 const etiket=donemEtiket(d)
 useEffect(()=>{const g=++generation.current;K(null);V({});D(false);M('');if(!gun||!c||fmKapali){B(false);return}B(true);rpc(c.ad,{...args,p_islem:'oku'}).then(x=>{if(g===generation.current&&alive.current){K({...x,kimlik});V(x.veri||{})}}).catch(e=>{if(g===generation.current&&alive.current)M(e.message)}).finally(()=>{if(g===generation.current&&alive.current)B(false)});return()=>{generation.current++}},[tab,gun,kod,fmId,baslangic,bitis,fmKapali])
 async function kaydet(islem='yaz', background=false){
  if(lock.current||!kayit||kayit.kimlik!==kimlik||kayit.durum!=='TASLAK')return false
  lock.current=true;exit.current=true;B(true);M('')
  try{const x=await rpc(c.ad,{...args,p_islem:islem,p_surum:kayit.surum,p_veri:veri});if(x.cakisma)throw new Error('Başka cihazda kayıt değişti. Değerleri not alın; sayfayı yenileyip sunucudaki sürümü kontrol edin.');if(alive.current){K({...x,veri,kimlik});D(false);M(islem==='gonder'?'Onaya gönderildi.':'Taslak sunucuya kaydedildi.',background)}return true}catch(e){if(alive.current)M(e.message);return false}finally{lock.current=false;if(alive.current)B(false)}
 }
 // One in-flight write; input is disabled while saving. Failed writes remain dirty.
 useEffect(()=>{if(!dirty||busy||!kayit||mesaj)return;const id=setInterval(()=>{if(!veriGiriliyor(document.activeElement))void kaydet('yaz',true)},1200);return()=>clearInterval(id)},[dirty,busy,kayit,veri,mesaj])
 function yaz(k,v){exit.current=true;V(o=>({...o,[k]:v}));D(true);M('')}
 const slotAcik=s=>{if(saatler)return (saatler.find(x=>x.saat===s)?.zaman??Infinity)<=clock;const tarih=new Date(gun+'T'+s+':00+03:00').getTime()+(kod==='2'&&s<'08:00'?86400000:0);return tarih<=clock}
 const degistir=t=>{if(!exit.current)T(t)}
 return <><button onClick={()=>{if(!exit.current)geri()}} disabled={exit.current}>← Ana sayfa</button><h2>Arıtma – Operatör</h2>{yenileHata&&<p role="alert">{yenileHata}</p>}{secenekler.length>1&&<nav>{secenekler.map(x=><button key={donemKimlik(x)} disabled={exit.current} aria-pressed={donemKimlik(d)===donemKimlik(x)} onClick={()=>{if(!exit.current)Tercih(donemKimlik(x))}}>{x.gun} · {donemEtiket(x)} {x.son_saat?"(Ek süre)":""}</button>)}</nav>}{!d?<p>Aktif planlı vardiya bulunamadı.</p>:fmKapali?<p>{gun} · {etiket} — Fazla mesai kayıt erişimi henüz açılmadı.</p>:<><p>{gun} · {etiket}</p><nav>{formlar.map(f=><button key={f.id} aria-pressed={tab===f.id} disabled={exit.current} onClick={()=>degistir(f.id)}>{f.ad}</button>)}</nav><p role="status">{busy?'Sunucu işlemi sürüyor…':mesaj|| (dirty?'Kaydedilmemiş değişiklik var':kayit?.durum||'Kayıt yüklenemedi')}</p>{kayit?.kimlik===kimlik&&kayit?.durum==='TASLAK'&&<><AritmaForm {...{tab,veri,yaz,gun,operator,slotAcik}} vardiya={etiket} saatler={saatler?.map(x=>x.saat)} azamiSure={saatler?(Date.parse(bitis)-Date.parse(baslangic))/3600000:24} disabled={busy}/><button disabled={busy||!dirty} onClick={()=>kaydet()}>Taslağı kaydet</button> {dirty&&<button disabled={busy} onClick={()=>{if(window.confirm('Kaydedilmemiş değişiklikler bırakılıp son sunucu kaydı açılsın mı?')){V(kayit.veri||{});D(false);M('Kaydedilmemiş değişiklikler bırakıldı.')}}}>Değişiklikleri bırak</button>} <button disabled={busy} onClick={()=>{if(window.confirm('Kayıt şef onayına gönderilsin mi?'))kaydet('gonder')}}>Onaya gönder</button></>}{kayit&&kayit.durum!=='TASLAK'&&<p>Form gönderilmiş. Yalnız şef işlem yapabilir.</p>}</>}</>
}
function Sef({geri, saltOkunur=false, arsiv=false}){
 const [ilk,I]=useState(bugun),[son,S]=useState(bugun),[durum,F]=useState(saltOkunur?'ONAYLANDI':'ONAY_BEKLIYOR'),[liste,L]=useState([]),[sec,Q]=useState(null),[veri,V]=useState({}),[gerekce,G]=useState(''),[mesaj,M]=useBildirimState(''),[busy,B]=useState(false),[dirty,D]=useState(false)
 const lock=useRef(false),exit=useRef(false);exit.current=dirty||busy;useExit(exit)
 async function yukle(onceki=null){if(lock.current||dirty)return;lock.current=true;B(true);M('');Q(null);try{const x=await rpc('csr_aritma_liste',{p_ilk:ilk,p_son:son,p_durum:durum||null,p_onceki_id:onceki});L(x||[])}catch(e){L([]);M(e.message)}finally{lock.current=false;B(false)}}
 async function karar(islem){if(saltOkunur||!sec||lock.current)return;if(islem!=='onay'&&gerekce.trim().length<3){M('Gerekçe yazınız.');return}if(dirty&&islem!=='duzelt'){M('Önce düzeltmeyi kaydedin veya değişiklikleri iptal edin.');return}if(!window.confirm('İşlem uygulansın mı?'))return;lock.current=true;B(true);M('');try{const x=await rpc('csr_aritma_karar',{p_id:sec.id,p_surum:sec.surum,p_islem:islem,p_gerekce:gerekce||null,p_veri:islem==='duzelt'?veri:null});if(x.cakisma)throw new Error('Kayıt değişmiş. Listeyi yeniden yükleyin.');D(false);Q(null);L([]);G('');M('İşlem kaydedildi. Listeyi yeniden yükleyiniz.')}catch(e){M(e.message)}finally{lock.current=false;B(false)}}
 function ac(k){if(exit.current)return;Q(k);V(k.veri||{});G('');M('')}
 const secenekler=['ONAY_BEKLIYOR','IADE','ONAYLANDI','IPTAL','TASLAK']
 return <>{!arsiv&&<button disabled={exit.current} onClick={geri}>← Ana sayfa</button>}<h2>{arsiv?'Arıtma kayıtları (salt okunur)':'Arıtma – Şef kontrolü ve arşiv'}</h2><fieldset disabled={exit.current}><label>İlk tarih <input type="date" value={ilk} onChange={e=>I(e.target.value)}/></label><label>Son tarih <input type="date" value={son} onChange={e=>S(e.target.value)}/></label><label>Durum <select value={durum} onChange={e=>F(e.target.value)}><option value="">Tümü</option>{secenekler.map(x=><option key={x}>{x}</option>)}</select></label><button onClick={()=>yukle()}>Listeyi yükle</button></fieldset><p role="status">{busy?'İşlem sürüyor…':mesaj}</p>{liste.map(k=><p key={k.id}><button disabled={exit.current} onClick={()=>ac(k)}>{k.gun} · {donemEtiket(k)} · {k.gorunen_isim} · {formlar.find(f=>f.id===k.form)?.ad} · {k.durum}</button></p>)}{liste.length===50&&<button disabled={exit.current} onClick={()=>yukle(liste.at(-1).id)}>Sonraki 50 kayıt</button>}{sec&&<><div id="aritma-yazdir-alani"><p>Kayıt No: {sec.id} · Sürüm: {sec.surum} · Durum: {sec.durum}</p><AritmaForm tab={sec.form} veri={veri} yaz={(k,v)=>{D(true);V(o=>({...o,[k]:v}))}} gun={sec.gun} vardiya={donemEtiket(sec)} saatler={sec.vardiya==='FM'?donemSaatleri(sec.baslangic,sec.bitis).map(x=>x.saat):undefined} slotAcik={s=>sec.vardiya!=='FM'||(donemSaatleri(sec.baslangic,sec.bitis).find(x=>x.saat===s)?.zaman??Infinity)<=Date.now()} azamiSure={sec.vardiya==='FM'?(Date.parse(sec.bitis)-Date.parse(sec.baslangic))/3600000:24} operator={sec.gorunen_isim} disabled={saltOkunur||busy||sec.durum==='IPTAL'}/></div>{sec.durum==='ONAYLANDI'&&<button disabled={busy||dirty} onClick={()=>{try{yazdir(document.getElementById('aritma-yazdir-alani'))}catch(e){M(e.message)}}}>Yazdır</button>}{!saltOkunur&&<><label>İşlem gerekçesi<textarea value={gerekce} disabled={busy} onChange={e=>G(e.target.value)}/></label><nav>{sec.durum!=='IPTAL'&&<button disabled={busy||!dirty} onClick={()=>karar('duzelt')}>Düzeltmeyi kaydet</button>}{['ONAY_BEKLIYOR','IADE'].includes(sec.durum)&&<button disabled={busy||dirty} onClick={()=>karar('onay')}>Onayla</button>}{sec.durum==='ONAY_BEKLIYOR'&&<button disabled={busy||dirty} onClick={()=>karar('iade')}>İade et</button>}{sec.durum==='ONAYLANDI'&&<button disabled={busy||dirty} onClick={()=>karar('geri_al')}>Onayı geri al</button>}{sec.durum!=='IPTAL'&&<button disabled={busy||dirty} onClick={()=>karar('iptal')}>İptal et</button>}<button disabled={busy} onClick={()=>{if(!dirty||window.confirm('Kaydedilmemiş düzeltmeler silinsin mi?')){V(sec.veri||{});D(false);G('')}}}>Değişiklikleri bırak</button></nav></>}</>}</>
}
// Dijital Arşiv kartı: yalnız şef/yönetici, salt okunur. Düzeltme/onay Arıtma ekranında kalır.
export function AritmaArsiv({tumu=false}={}){
 const [durum,D]=useState(null),[hata,H]=useState('')
 useEffect(()=>{let alive=true;rpc('csr_aritma_v6_durum').then(x=>{if(alive)D(x)}).catch(e=>{if(alive)H(e.message)});return()=>{alive=false}},[])
 if(tumu)return <main className="aritma-onizleme"><Sef geri={()=>{}} saltOkunur arsiv/></main>
 if(hata)return <p role="alert">{hata}</p>
 if(!durum)return <p role="status">Arıtma yetkisi sorgulanıyor…</p>
 if(!durum.aktif||!['sef','yonetici'].includes(durum.rol))return <p>Arıtma arşivine erişim yok.</p>
 return <main className="aritma-onizleme"><Sef geri={()=>{}} saltOkunur arsiv/></main>
}
export default function AritmaPage({geri,operator}){
 const [durum,D]=useState(null),[hata,H]=useBildirimState(''),[tab,T]=useState('saatlik')
 useEffect(()=>{let alive=true;rpc('csr_aritma_v6_durum').then(x=>{if(alive)D(x)}).catch(e=>{if(alive)H(e.message)});return()=>{alive=false}},[])
 return <main className="aritma-onizleme">{hata?<><button onClick={geri}>← Ana sayfa</button><p role="alert">{hata}</p></>:!durum?<p role="status">Arıtma yetkisi sorgulanıyor…</p>:!durum.aktif?<><button onClick={geri}>← Ana sayfa</button><h2>Arıtma – {durum.aktif?'Yönetici kontrolü':'Kapalı sistem'}</h2><p role="status">Sunucu bağlantısı başarılı. Rol: {durum.rol}. Kayıt erişimi {durum.aktif?'rol ile sınırlı':'kapalı'}.</p>{durum.rol==='yonetici'&&<><nav>{formlar.map(f=><button key={f.id} onClick={()=>T(f.id)}>{f.ad}</button>)}</nav><AritmaForm tab={tab} veri={{}} yaz={()=>{}} gun={bugun()} vardiya="08:00–18:00" operator="Önizleme" disabled/></>}</>:durum.rol==='operator'?<Operator plan={durum.plan} operator={operator} geri={geri}/>:['sef','yonetici'].includes(durum.rol)?<Sef geri={geri} saltOkunur={durum.rol==='yonetici'}/>:<p>Yetki yok.</p>}</main>
}
