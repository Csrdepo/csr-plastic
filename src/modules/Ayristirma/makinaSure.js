export function vardiyaDakika(s,vardiya){
 if(!/^\d{2}:\d{2}$/.test(s||''))return null;
 const [h,m]=s.split(':').map(Number);if(h>23||m>59)return null;
 const x=h*60+m;const start=vardiya==='SABAH'?480:vardiya==='GECE'?1200:null;
 if(start===null)return null;const elapsed=(x-start+1440)%1440;return elapsed<=720?elapsed:null;
}
export function sureHesapla(satirlar,vardiya){
 const minute=s=>vardiyaDakika(s,vardiya);let hata='';let lastEnd=null;
 const hesap=satirlar.map((r,i)=>{const a=minute(r.baslangic),b=minute(r.durus),next=minute(satirlar[i+1]?.baslangic);let calisma=null,durma_dk=null;
 if((r.baslangic&&a===null)||(r.durus&&b===null))hata='Saatler seçilen vardiyanın içinde olmalı.';
 if(a!==null&&b!==null){if(b<a)hata='Duruş saati başlangıçtan önce olamaz.';else calisma=b-a;}
 if(a!==null&&lastEnd!==null&&a<lastEnd)hata='Satırlar kronolojik sırada olmalı.';
 if(b!==null)lastEnd=b;
 if(b!==null&&next!==null){if(next<b)hata='Sonraki başlangıç, önceki duruştan önce olamaz.';else durma_dk=next-b;}
 if(r.durma!==''&&r.durma!=null){const d=Number(r.durma);if(!Number.isInteger(d)||d<0||d>720||(b!==null&&b+d>720)||(durma_dk!==null&&d!==durma_dk))hata='Durma süresi vardiya veya saatlerle uyumlu değil.';else durma_dk=d;}
 return {...r,calisma,durma_dk};});
 const cal=hesap.reduce((a,r)=>a+(r.calisma??0),0),dur=hesap.reduce((a,r)=>a+(r.durma_dk??0),0);if(cal+dur>720)hata='Toplam süre 12 saati geçemez.';
 return {hesap,cal,dur,hata};
}
