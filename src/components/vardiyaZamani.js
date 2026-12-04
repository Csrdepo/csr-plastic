export function vardiyaAnahtari(tarih = new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(tarih);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));const h=Number(p.hour);const d=new Date(Date.UTC(+p.year,+p.month-1,+p.day-(h<8?1:0)));return {gun:d.toISOString().slice(0,10),vardiya:h>=8&&h<20?1:2}
}
