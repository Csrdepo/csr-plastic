import { ARA_URUN_KODLARI } from './urunKodlari.js'
import { kgTopla } from '../modules/Uretim/dolum.js'
export const ARA_SEBEPLER = [{key:'gaz',ad:'Gaz'},{key:'renk',ad:'Renk'},{key:'koku',ad:'Koku'},{key:'yanik',ad:'Yanık'},{key:'kirlilik',ad:'Kirlilik'}]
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
