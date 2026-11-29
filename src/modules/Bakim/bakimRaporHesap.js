const iso=d=>d.toISOString().slice(0,10)
export function raporDonemi(secim,tur){
 const d=new Date(secim+'T00:00:00Z')
 if(tur==='haftalik')d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));else d.setUTCDate(1)
 const son=new Date(d);if(tur==='haftalik')son.setUTCDate(son.getUTCDate()+7);else son.setUTCMonth(son.getUTCMonth()+1)
 const dahil=new Date(son);dahil.setUTCDate(dahil.getUTCDate()-1)
 return {bas:iso(d),son:iso(son),dahilSon:iso(dahil)}
}
export const dakikaMetni=ms=>ms==null?'Veri yok':`${Math.floor(ms/3600000)} sa ${Math.floor(ms/60000)%60} dk`
export function raporHesapla(arizalar,rutinler,donem,gun,gunlukTarih,yapanAdi){
 const dahil=s=>s>=donem.bas&&s<donem.son
 const tarih=v=>v&&Number.isFinite(Date.parse(v))?gun(new Date(v)):''
 const bildirilen=arizalar.filter(a=>dahil(tarih(a.created_at)))
 const kapanan=arizalar.filter(a=>a.durum==='Kapandı'&&dahil(tarih(a.kapandi_at)))
 const rutin=rutinler.filter(r=>dahil(gunlukTarih(r)))
 const ort=alan=>{const a=kapanan.map(x=>Date.parse(x[alan])-Date.parse(x.created_at)).filter(n=>Number.isFinite(n)&&n>=0);return a.length?a.reduce((s,n)=>s+n,0)/a.length:null}
 const m=new Map(),p=new Map()
 for(const a of bildirilen){const k=a.ekipman||'Belirtilmemiş';m.set(k,(m.get(k)||0)+1)}
 const person=(k,i)=>{const v=p.get(k)||[0,0];v[i]++;p.set(k,v)}
 for(const a of kapanan)person(a.kapatan||a.mudahale_eden||'Belirtilmemiş',0)
 for(const r of rutin)person(yapanAdi(r),1)
 return {bildirilen,kapanan,rutin,ortMudahale:ort('mudahale_baslangic'),ortKapanis:ort('kapandi_at'),makineler:[...m].sort((a,b)=>b[1]-a[1]),personeller:[...p].map(([k,v])=>[k,...v]).sort((a,b)=>b[1]+b[2]-a[1]-a[2])}
}
