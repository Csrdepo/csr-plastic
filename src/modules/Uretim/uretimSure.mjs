export function saatNormal(v) {
  if (v === '24:00') return '00:00'
  return typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''
}
function minute(v, vardiya) {
  const t = saatNormal(v); if (!t) return null
  const [h,m]=t.split(':').map(Number); let n=h*60+m
  if (vardiya==='GECE' && n<480) n+=1440
  if (vardiya==='GECE' && n===480) n+=1440
  return n
}
function interval(row,vardiya) {
  const a=minute(row.baslangic_saati,vardiya), b=minute(row.durus_saati,vardiya)
  if(a===null||b===null) return null
  let end=b; if(end<a) end+=1440
  if(end-a>720) return null
  return [a,end]
}
const fmt=n=>`${Math.floor(n/60)?Math.floor(n/60)+' saat ':''}${n%60||!Math.floor(n/60)?n%60+' dk':''}`.trim()
export function makinaSureleri(rows,vardiya) {
  return rows.map((r,i)=>{
    const next=rows[i+1], span=interval(r,vardiya)
    const out={...r,baslangic_saati:saatNormal(r.baslangic_saati),durus_saati:saatNormal(r.durus_saati),calisma_suresi:span?fmt(span[1]-span[0]):''}
    if(next && saatNormal(next.baslangic_saati)) {
      let n=minute(next.baslangic_saati,vardiya)
      if(span && n<span[1]) n+=1440
      out.durma_suresi=span && n-span[1]<=720?fmt(n-span[1]):''
    }
    return out
  })
}
export function granulSaat(rows,vardiya) {
  const used=(rows||[]).filter(r=>r.baslangic_saati||r.durus_saati||r.calisma_suresi)
  if(!used.length) return null
  const ranges=used.map(r=>interval(r,vardiya)); if(ranges.some(r=>!r)) return null
  ranges.sort((a,b)=>a[0]-b[0]); let total=0,last=-1
  for(const [a,b] of ranges){ if(a<last) return null; total+=b-a; last=b }
  return total<=720?Math.round(total/60*10000)/10000:null
}
