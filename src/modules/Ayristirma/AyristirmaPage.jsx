import useFormTaslak from '../../components/useFormTaslak'
import FormTaslakDurum from '../../components/FormTaslakDurum'
import {useState} from 'react'
import UretimPage from '../Uretim/UretimPage.jsx'
import MakinaKullanim from './MakinaKullanim.jsx'
import {supabase} from '../../supabaseClient'
const operators=['dcf69dd6-e850-40f5-99a3-e30b702ef68d','3d542009-660f-40c7-8efa-d89eeb729d19']
export default function AyristirmaPage(props){
 const [sekme,S]=useState('cizelge'),[vardiya,V]=useState(null),[gorev,G]=useState([]),[rows,R]=useState([]),[msg,M]=useState(''),[busy,B]=useState(false)
 const op=operators.includes(props.uid), izin=props.yetkiOzeti?.['Ayrıştırma'], yaz=['Tüm yetkiler','Tüm kayıtları gör/düzelt'].includes(izin), oku=yaz||izin==='Görüntüleme'
 const kgTaslak=useFormTaslak({uid:props.uid,form:'ayristirma_kg',enabled:op&&!!vardiya,initial:()=>({})});const kg=kgTaslak.data,K=kgTaslak.set
 async function rpc(ad,p={}){const {data,error}=await supabase.rpc(ad,p);if(error)throw error;return data}
 async function sec(v){B(true);M('');V(null);G([]);R([]);try{const s=await rpc('csr_15_vardiya_sec',{p_vardiya:v});const [g,r]=await Promise.all([rpc('csr_15_ayristirma_kendi_gorevleri'),rpc('csr_15_ayr_kg_liste')]);V(s);G(g||[]);R(r||[])}catch(e){M(e.message)}finally{B(false)}}
 async function save(r){if(busy||kgTaslak.blocked||kg[r.id]==null||kg[r.id]==='')return;B(true);M('');try{if(!await kgTaslak.flush()){M('Taslak sunucuya eşitlenmedi.');return}await rpc('csr_15_ayr_kg_yaz',{p_id:r.id,p_kg:Number(kg[r.id])});R(await rpc('csr_15_ayr_kg_liste'));K(o=>{const n={...o};delete n[r.id];return n});M('Kaydedildi.')}catch(e){M(e.message)}finally{B(false)}}
 if(!op&&!oku)return <p>Form erişimi yok.</p>
 if(props.arsivHedef)return op?<p>Arşiv erişimi yok.</p>:<UretimPage {...props} sadeceAyristirma/>
 return <div style={{display:'grid',gap:12}}><nav className="am-tabs" style={{display:'flex',gap:8,flexWrap:'wrap'}}>{[['cizelge','Ayrıştırma Çizelgesi'],['makina','Makina Kullanım (ÜRT.FR.004)']].map(([k,a])=><button key={k} onClick={()=>S(k)} aria-pressed={sekme===k}>{a}</button>)}</nav>{op&&<section><h3>Vardiya seçimi</h3><button disabled={busy} onClick={()=>sec(1)}>08:00–20:00</button> <button disabled={busy} onClick={()=>sec(2)}>20:00–08:00</button>{vardiya&&<p>{vardiya.uretim_gunu} · {vardiya.vardiya===1?'SABAH':'GECE'}</p>}{msg&&<p role="status">{msg}</p>}{vardiya&&!gorev.length&&<p>Atanmış iş emri bulunmuyor.</p>}</section>}{(!op||vardiya)&&(sekme==='cizelge'?(op?<section className="am-form"><h3>Verilen toplam kg</h3><FormTaslakDurum taslak={kgTaslak}/>{!rows.length&&<p>Amirin oluşturduğu uygun çizelge henüz yok.</p>}{rows.map(r=><form key={r.id} onSubmit={e=>{e.preventDefault();save(r)}}><p>{r.is_emri_no} · {r.tarih} · {r.vardiya} · Kayıt {r.id}</p><label>Verilen toplam kg <input disabled={kgTaslak.blocked||busy} type="number" min="0" step="any" required value={kg[r.id]??r.verilen_toplam_kg??''} onChange={e=>K(o=>({...o,[r.id]:e.target.value}))}/></label><button disabled={busy||kgTaslak.blocked}>Kaydet</button></form>)}</section>:<UretimPage {...props} sadeceAyristirma/>):<MakinaKullanim key={op?`${vardiya.uretim_gunu}-${vardiya.vardiya}`:'admin'} uid={props.uid} yaz={yaz||op} operator={op} vardiya={vardiya} gorev={gorev} personel={props.aktifKullaniciAdi}/>)}</div>
}
