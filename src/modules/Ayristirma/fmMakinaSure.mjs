// Standalone candidate; existing normal shift helper is not modified.
export function fmSure(baslangic, bitis, calisma, durma, kg) {
 const a=Date.parse(baslangic), b=Date.parse(bitis);
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a||b-a>86400000) throw Error('Geçersiz fazla mesai dönemi.');
 const sinir=Math.floor((b-a)/60000);
 if(!Number.isInteger(calisma)||!Number.isInteger(durma)||calisma<0||durma<0||calisma+durma>sinir) throw Error('Makina süreleri mesai dönemini aşamaz.');
 if(typeof kg!=='number'||!Number.isFinite(kg)||kg<0) throw Error('Geçersiz hat besleme kg.');
 return {sure_siniri_dk:sinir,toplam_dk:calisma+durma,kapasite:calisma===0?null:Math.round(kg*60/calisma*100)/100};
}
export function fmZamanPenceresi(baslangic,bitis,simdi,mevcutTaslak=false){
 const a=Date.parse(baslangic),b=Date.parse(bitis),z=Date.parse(simdi);
 return Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(z)&&b>a&&b-a<=86400000&&z>=a&&(z<b||(mevcutTaslak===true&&z<b+1800000));
}
