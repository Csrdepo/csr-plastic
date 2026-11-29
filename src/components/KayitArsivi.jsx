import { useState } from 'react'
import './KayitArsivi.css'

const months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık']
const norm = v => String(v ?? '').toLocaleLowerCase('tr-TR').trim()
function dateKey(value) {
  const s = String(value ?? '')
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const d = s.match(/^(\d{2})[./](\d{2})[./](\d{4})$/)
  const key = m ? s : d ? `${d[3]}-${d[2]}-${d[1]}` : ''
  if (key) {
    const parsed = new Date(key + 'T00:00:00Z')
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === key ? key : ''
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(s)) return ''
  const parsed = new Date(s)
  if (!Number.isFinite(parsed.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(parsed)
  const part = t => parts.find(p=>p.type===t)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}
function group(rows, keyFn) {
  const groups = new Map()
  for (const row of rows) { const key = keyFn(row); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(row) }
  return [...groups].sort(([a],[b]) => !a ? 1 : !b ? -1 : b.localeCompare(a,'tr'))
}
function Folder({label,count,children,initialOpen=false,date,icon='▤'}) {
  const [open,setOpen]=useState(initialOpen)
  return <section className={date?'ka-day':'ka-group'}><button type="button" className="ka-fold" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
    {date?<span className="ka-date"><strong>{date.slice(8,10)}</strong><small>{months[Number(date.slice(5,7))-1]}</small></span>:<span className="ka-symbol" aria-hidden="true">{icon}</span>}
    <span className="ka-label"><strong>{label}</strong>{date&&<small>{date.split('-').reverse().join('.')}</small>}</span><span className="ka-count">{count} kayıt</span><span aria-hidden="true">{open?'⌄':'›'}</span>
  </button>{open&&<div className="ka-content">{children}</div>}</section>
}
export default function KayitArsivi({records,renderRecord,getDate=r=>r.tarih,getGroup=r=>r.vardiya_tipi || r.vardiya || '',searchText=r=>[r.tarih,r.vardiya,r.vardiya_tipi,r.is_emri_no,r.urun_kodu,r.uretilen_urun,r.formu_dolduran,r.kontrol_eden,r.yapan,r.uretim_lot_no,r.ayristirma_lot_no].join(' '),groupLabel='Vardiya'}) {
  const [query,setQuery]=useState('')
  const [year,setYear]=useState('')
  const [month,setMonth]=useState('')
  const [day,setDay]=useState('')
  const [grup,setGrup]=useState('')
  const rows=records.map((record,index)=>({record,index,date:dateKey(getDate(record))}))
  const years=[...new Set(rows.map(r=>r.date.slice(0,4)).filter(Boolean))].sort().reverse()
  const gruplar=[...new Set(rows.map(r=>String(getGroup(r.record)||'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'))
  const filtered=rows.filter(r=>(!year||r.date.startsWith(year))&&(!month||r.date.slice(5,7)===month)&&(!day||r.date.slice(8,10)===day)&&(!grup||String(getGroup(r.record)||'')===grup)&&(!norm(query)||norm([searchText(r.record),r.date,r.date.split('-').reverse().join('.')].join(' ')).includes(norm(query))))
  const expand=Boolean(query||year||month||day||grup)
  const renderRows=rs=>rs.map(r=><div key={r.record.id||r.record.yerel_id||r.index} style={{minWidth:0}}>{renderRecord(r.record,r.index)}</div>)
  const dates=group(filtered.filter(r=>r.date),r=>r.date)
  const unknown=filtered.filter(r=>!r.date)
  const input={}
  const renderGroups=dr=>group(dr,r=>String(getGroup(r.record)||'')).map(([g,gr])=>g?<Folder key={g} label={`${groupLabel}: ${g}`} count={gr.length} initialOpen={expand} icon={groupLabel==='Vardiya'?(norm(g).includes('gece')?'☾':norm(g).includes('gündüz')?'☀':'◷'):'▤'}>{renderRows(gr)}</Folder>:<div key="none" className="ka-content">{renderRows(gr)}</div>)
  return <div className="ka-root">
    <header className="ka-hero"><span aria-hidden="true">▣</span><div><h2>Dijital Arşiv</h2><p>Geçmiş kayıtlar • Merkezi arşiv</p></div></header>
    <div className="ka-stats">{[{label:'Toplam kayıt',value:records.length,icon:'▤'},{label:'Son kayıt günü',value:dates[0]?.[1].length??0,icon:'▦'},{label:'Kayıtlı gün',value:dates.length,icon:'◷'}].map(x=><div key={x.label}><span aria-hidden="true">{x.icon}</span><strong>{x.value.toLocaleString('tr-TR')}</strong><small>{x.label}</small></div>)}</div>
    <div className="ka-filters">
    <input aria-label="Arşivde ara" placeholder="Tarih, personel, iş emri veya kayıt ara…" value={query} onChange={e=>setQuery(e.target.value)} style={input}/>
    <div className="ka-selects"><select aria-label="Yıl" value={year} onChange={e=>setYear(e.target.value)} style={input}><option value="">Tüm yıllar</option>{years.map(y=><option key={y}>{y}</option>)}</select><select aria-label="Ay" value={month} onChange={e=>setMonth(e.target.value)} style={input}><option value="">Tüm aylar</option>{months.map((m,i)=><option key={m} value={String(i+1).padStart(2,'0')}>{m}</option>)}</select></div>
    <div className="ka-selects"><select aria-label="Gün" value={day} onChange={e=>setDay(e.target.value)} style={input}><option value="">Tüm günler</option>{Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')).map(d=><option key={d} value={d}>{d}</option>)}</select>{gruplar.length>0&&<select aria-label={groupLabel} value={grup} onChange={e=>setGrup(e.target.value)} style={input}><option value="">Tümü ({groupLabel})</option>{gruplar.map(g=><option key={g} value={g}>{g}</option>)}</select>}</div>
    <div className="ka-filter-status">{filtered.length} / {records.length} kayıt {expand&&<button type="button" onClick={()=>{setQuery('');setYear('');setMonth('');setDay('');setGrup('')}} style={{marginLeft:8}}>Filtreyi temizle</button>}</div>
    </div>
    {!filtered.length && <div className="ka-empty" role="status">Eşleşen kayıt bulunamadı.</div>}
    {group(filtered.filter(r=>r.date),r=>r.date.slice(0,7)).map(([m,mr],mi)=><section key={m} className="ka-month"><div className="ka-month-title"><h3>{months[Number(m.slice(5,7))-1]} {m.slice(0,4)}</h3><span>{mr.length} kayıt</span></div>{group(mr,r=>r.date).map(([d,dr],di)=><Folder key={`${d}-${expand}`} date={d} label={new Date(d+'T00:00:00Z').toLocaleDateString('tr-TR',{weekday:'long',timeZone:'UTC'})} count={dr.length} initialOpen={expand||(mi===0&&di===0)}>{renderGroups(dr)}</Folder>)}</section>)}
    {unknown.length>0&&<Folder key={`unknown-${expand}`} label="Tarihi belirtilmemiş kayıtlar" count={unknown.length} initialOpen={expand||!dates.length}>{renderGroups(unknown)}</Folder>}
  </div>
}
