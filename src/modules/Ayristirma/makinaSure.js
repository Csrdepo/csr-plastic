export function vardiyaDakika(s,vardiya){
 if(!/^\d{2}:\d{2}$/.test(s||''))return null;
 const [h,m]=s.split(':').map(Number);if(h>23||m>59)return null;
 const start=vardiya==='SABAH'?480:vardiya==='GECE'?1200:null;
 if(start===null)return null;const elapsed=(h*60+m-start+1440)%1440;return elapsed<=720?elapsed:null;
}
export function sureHesapla(satirlar,vardiya){
 const minute=s=>vardiyaDakika(s,vardiya);let hata='';let lastEnd=null;
 const manuel=(v,oto)=>{if(v==null)return oto;if(v==='')return null;const n=Number(v);if(!Number.isInteger(n)||n<0||n>720){hata='Süre 0 ile 720 arasında tam dakika olmalı.';return null;}return n;};
 const hesap=satirlar.map((r,i)=>{const a=minute(r.baslangic),b=minute(r.durus),next=minute(satirlar[i+1]?.baslangic);let calisma=null,durma_dk=null;
 if((r.baslangic&&a===null)||(r.durus&&b===null))hata='Saatler seçilen vardiyanın içinde olmalı.';
 if(a!==null&&b!==null){if(b<a)hata='Duruş saati başlangıçtan önce olamaz.';else calisma=b-a;}
 if(a!==null&&lastEnd!==null&&a<lastEnd)hata='Satırlar kronolojik sırada olmalı.';
 if(b!==null)lastEnd=b;
 if(b!==null&&next!==null){if(next<b)hata='Sonraki başlangıç, önceki duruştan önce olamaz.';else durma_dk=next-b;}
 calisma=manuel(r.calismaManuel,calisma);
 durma_dk=manuel(r.durmaManuel??(r.durma!==''&&r.durma!=null?r.durma:null),durma_dk);
 return {...r,calisma,durma_dk};});
 const cal=hesap.reduce((a,r)=>a+(r.calisma??0),0),dur=hesap.reduce((a,r)=>a+(r.durma_dk??0),0);if(cal+dur>720)hata='Toplam süre 12 saati geçemez.';
 return {hesap,cal,dur,hata};
}
