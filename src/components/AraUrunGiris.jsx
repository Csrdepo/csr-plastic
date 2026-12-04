import { ARA_URUN_KODLARI } from './urunKodlari.js'
import { kgTopla } from '../modules/Uretim/dolum.js'
export const ARA_SEBEPLER = [{key:'gaz',ad:'Gaz'},{key:'renk',ad:'Renk'},{key:'koku',ad:'Koku'},{key:'yanik',ad:'Yanık'},{key:'kirlilik',ad:'Kirlilik'}]
const field={width:'100%',minWidth:0,padding:'8px',border:'1px solid #a7c4b0',borderRadius:7,boxSizing:'border-box',background:'#fff',color:'#14532d',fontSize:13}
const btn={padding:'6px 10px',border:'1px solid #86efac',borderRadius:7,background:'#f0fdf4',color:'#14532d',fontWeight:700,cursor:'pointer'}
export function araSatirlar(value){
 const a=value||{};
 if(a.d_surumu===1 && Array.isArray(a.d_satirlar)) return a.d_satirlar;
 return ARA_SEBEPLER.map(s=>({sebep:s.key,kod:'',kg:String(a[s.key]??'')}));
}
export function normalizeAraMamul(value){
 const a=value||{},rows=araSatirlar(a).map(r=>({sebep:r.sebep,kod:String(r.kod??''),kg:String(r.kg??'').trim().replace(',','.')}));
 const result={...a,d_surumu:1,d_satirlar:rows};
 for(const s of ARA_SEBEPLER) result[s.key]=kgTopla(rows.filter(r=>r.sebep===s.key).map(r=>r.kg));
 return result;
}
export function araMamulHata(value){
 const a=normalizeAraMamul(value);
 if(a.d_satirlar.length>200)return 'En fazla 200 ara ürün satırı girilebilir.';
 for(const r of a.d_satirlar){
  if(!ARA_SEBEPLER.some(s=>s.key===r.sebep))return 'Ara ürün sebebi geçersiz.';
  if(r.kg==='')continue;
  if(!/^\d+(?:\.\d+)?$/.test(r.kg)||r.kg.length>32||!Number.isFinite(Number(r.kg))||Number(r.kg)>=1000000000)return 'Geçerli, negatif olmayan ara ürün KG girin.';
  if(Number(r.kg)>0&&!ARA_URUN_KODLARI.includes(r.kod))return 'KG girilen her ara ürün satırında 6000 serisi ürün kodunu seçin.';
 }
 return '';
}
export default function AraUrunGiris({value,onChange}){
 const rows=araSatirlar(value);
 const change=r=>onChange(normalizeAraMamul({...value,d_surumu:1,d_satirlar:r}));
 const update=(i,k,v)=>change(rows.map((r,j)=>j===i?{...r,[k]:v}:r));
 return <section style={{border:'1px solid #bbf7d0',borderRadius:10,padding:10,background:'#f0fdf4',color:'#14532d',display:'grid',gap:8}}>
  <strong>ARA ÜRÜN (KG + ÜRÜN KODU)</strong>
  <small>Her sebep için kodu kendiniz seçin. Aynı ürün kodu farklı vardiyalarda aynı açık çuvalda birikir. Amir onayından sonra depo bakiyesine işlenir.</small>
  {ARA_SEBEPLER.map(s=><div key={s.key} style={{borderTop:'1px solid #dcfce7',paddingTop:6,display:'grid',gap:6}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}><b>{s.ad}</b><button type="button" style={btn} disabled={rows.length>=200} onClick={()=>change([...rows,{sebep:s.key,kod:'',kg:''}])}>+ Satır</button></div>
    {rows.map((r,i)=>r.sebep===s.key&&<div key={i} style={{display:'grid',gridTemplateColumns:'minmax(65px,1fr) minmax(125px,1.5fr) auto',gap:5,alignItems:'center'}}>
      <input style={field} type="number" min="0" step="any" aria-label={`${s.ad} kilogram`} placeholder="KG" value={r.kg??''} onChange={e=>update(i,'kg',e.target.value)}/>
      <select style={field} aria-label={`${s.ad} ürün kodu`} value={r.kod??''} onChange={e=>update(i,'kod',e.target.value)}><option value="">Kod seçiniz</option>{ARA_URUN_KODLARI.map(k=><option key={k} value={k}>{k}</option>)}</select>
      <button type="button" style={btn} aria-label={`${s.ad} satırı sil`} onClick={()=>change(rows.filter((_,j)=>j!==i))}>×</button>
    </div>)}
  </div>)}
 </section>
}
export function AraUrunDetay({value}){
 if(!value||!Array.isArray(value.d_satirlar))return null;
 const rows=value.d_satirlar.filter(r=>Number(r.kg)>0);
 return rows.length>0?<div style={{marginTop:6,display:'grid',gap:3}}>{rows.map((r,i)=><div key={i}>{ARA_SEBEPLER.find(s=>s.key===r.sebep)?.ad||r.sebep}: {r.kod} · {r.kg} kg</div>)}</div>:null;
}
