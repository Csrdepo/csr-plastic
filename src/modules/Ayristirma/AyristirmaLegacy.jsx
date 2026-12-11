import { useBildirimState } from '../../components/csrBildirim.js'
import useFormTaslak from '../../components/useFormTaslak'
import FormTaslakDurum from '../../components/FormTaslakDurum'
import {useState} from 'react'
import TeslimPanel from '../Hammadde/TeslimPanel.jsx'
import UretimPage from '../Uretim/UretimPage.jsx'
import MakinaKullanim from './MakinaKullanim.jsx'
import SefDuzeltme from './SefDuzeltme.jsx'
import {supabase} from '../../supabaseClient'
import { useGunlukIsEmri } from '../../components/useGunlukIsEmri.js'
import { emirLot } from '../../components/gunlukEmirKurallari.js'
const operators=['dcf69dd6-e850-40f5-99a3-e30b702ef68d','3d542009-660f-40c7-8efa-d89eeb729d19']
export default function AyristirmaPage(props){
 const [sekme,S]=useState('cizelge'),[vardiya,V]=useState(null),[rows,R]=useState([]),[msg,M]=useBildirimState(''),[busy,B]=useState(false)
 const op=operators.includes(props.uid), izin=props.yetkiOzeti?.['Ayrıştırma'], yaz=['Tüm yetkiler','Tüm kayıtları gör/düzelt'].includes(izin), oku=yaz||izin==='Görüntüleme'
 const gunluk=useGunlukIsEmri('ayristirma',!!props.uid&&!props.arsivHedef&&(op?!!vardiya:yaz),props.uid)
 const kgTaslak=useFormTaslak({uid:props.uid,form:'ayristirma_kg',enabled:op&&!!vardiya,initial:()=>({})});const kg=kgTaslak.data||{},K=kgTaslak.set
 async function rpc(ad,p={}){const {data,error}=await supabase.rpc(ad,p);if(error)throw error;return data}
 async function sec(v){B(true);M('');V(null);R([]);try{const s=await rpc('csr_15_vardiya_sec',{p_vardiya:v});V(s);const r=await rpc('csr_15_ayr_kg_liste');R(r||[])}catch(e){M(e.message)}finally{B(false)}}
 async function save(r){if(busy||kgTaslak.blocked||kg[r.id]==null||kg[r.id]==='')return;B(true);M('');try{if(!await kgTaslak.flush()){M('Taslak sunucuya eşitlenmedi.');return}await rpc('csr_15_ayr_kg_yaz',{p_id:r.id,p_kg:Number(kg[r.id])});R(await rpc('csr_15_ayr_kg_liste'));K(o=>{const n={...o};delete n[r.id];return n});M('Kaydedildi.')}catch(e){M(e.message)}finally{B(false)}}
 if(!op&&!oku)return <p>Form erişimi yok.</p>
 if(props.arsivHedef)return op?<p>Arşiv erişimi yok.</p>:<UretimPage {...props} sadeceAyristirma/>
 return <div style={{display:'grid',gap:12}}><nav className="am-tabs" style={{display:'flex',gap:8,flexWrap:'wrap'}}>{[['cizelge','Ayrıştırma Çizelgesi'],['makina','Makina Kullanım (ÜRT.FR.004)'],...(gunluk.rol==='ayristirma_sefi'?[['duzelt','Geçmiş kayıt düzeltme']]:[])].map(([k,a])=><button key={k} onClick={()=>S(k)} aria-pressed={sekme===k}>{a}</button>)}</nav>{op&&<section><h3>Vardiya seçimi</h3><button aria-pressed={vardiya?.vardiya===1} disabled={busy||!!vardiya} onClick={()=>sec(1)}>08:00–20:00</button> <button aria-pressed={vardiya?.vardiya===2} disabled={busy||!!vardiya} onClick={()=>sec(2)}>20:00–08:00</button>{vardiya&&<p>{vardiya.uretim_gunu} · {vardiya.vardiya===1?'SABAH':'GECE'}</p>}{msg&&<p role="status">{msg}</p>}{vardiya&&!gunluk.yuk&&!gunluk.hata&&!gunluk.emirler.length&&<p>Günlük ayrıştırma iş emri bulunmuyor. Vardiya amirine bildirin.</p>}</section>}{gunluk.hata&&<p role="alert">{gunluk.hata}</p>}{sekme==='duzelt'&&gunluk.rol==='ayristirma_sefi'?<SefDuzeltme/>:sekme!=='duzelt'&&(!op||vardiya)&&(sekme==='cizelge'?(op?<section className="am-form"><TeslimPanel mod="ayr" emirler={gunluk.emirler}/><h3>Verilen toplam kg (mevcut manuel çizelge)</h3><p>Geçiş döneminde eski girişler korunur. Teslim özeti yukarıdadır.</p><button type="button" disabled={busy} onClick={async()=>{B(true);M('');try{await gunluk.yenile();R(await rpc('csr_15_ayr_kg_liste')||[])}catch(e){M(e.message)}finally{B(false)}}}>Yenile</button>{gunluk.emirler.map(e=><p key={e.id}><strong>{e.is_emri_no}</strong> · LOT: {emirLot(e,'ayristirma')||'—'} · {e.ayristirma_hatti}</p>)}<FormTaslakDurum taslak={kgTaslak}/>{!rows.length&&<p>Amirin oluşturduğu uygun çizelge henüz yok.</p>}{rows.map(r=><form key={r.id} onSubmit={e=>{e.preventDefault();save(r)}}><p>{r.is_emri_no} · {r.tarih} · {r.vardiya} · Kayıt {r.id}</p>{(()=>{const m=gunluk.emirler.filter(x=>x.is_emri_no===r.is_emri_no&&x.tarih===r.tarih);return m.length===1?<p>LOT: {emirLot(m[0],'ayristirma')||'—'}</p>:null})()}<label>Verilen toplam kg <input disabled={kgTaslak.blocked||busy} type="number" min="0" step="any" required value={kg[r.id]??r.verilen_toplam_kg??''} onChange={e=>K(o=>({...o,[r.id]:e.target.value}))}/></label><button disabled={busy||kgTaslak.blocked}>Kaydet</button></form>)}</section>:<UretimPage {...props} sadeceAyristirma ortakGunluk={gunluk}/>):<MakinaKullanim key={op?`${vardiya.uretim_gunu}-${vardiya.vardiya}`:'admin'} uid={props.uid} yaz={yaz||op} operator={op} vardiya={vardiya} gunluk={gunluk} personel={props.aktifKullaniciAdi}/>)}</div>
}
