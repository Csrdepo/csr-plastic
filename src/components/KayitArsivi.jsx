import { useState } from 'react'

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
const folderStyle = {border:'1px solid #bbdfc6',borderRadius:9,background:'#fff',padding:'8px',margin:'6px 0',minWidth:0}
function Folder({label,count,children,initialOpen=false}) {
  return <details style={folderStyle} open={initialOpen || undefined}><summary style={{cursor:'pointer',fontWeight:750,color:'#14532d',fontSize:13,padding:5,overflowWrap:'anywhere'}}>{label} <span style={{fontWeight:500,color:'#475569'}}>({count})</span></summary><div style={{paddingLeft:6,display:'grid',gap:5,marginTop:6}}>{children}</div></details>
}
export default function KayitArsivi({records,renderRecord,getDate=r=>r.tarih,getGroup=r=>r.vardiya_tipi || r.vardiya || '',searchText=r=>[r.tarih,r.vardiya,r.vardiya_tipi,r.is_emri_no,r.urun_kodu,r.uretilen_urun,r.formu_dolduran,r.kontrol_eden,r.yapan,r.uretim_lot_no,r.ayristirma_lot_no].join(' '),groupLabel='Vardiya'}) {
  const [query,setQuery]=useState('')
  const [year,setYear]=useState('')
  const [month,setMonth]=useState('')
  const rows=records.map((record,index)=>({record,index,date:dateKey(getDate(record))}))
  const years=[...new Set(rows.map(r=>r.date.slice(0,4)).filter(Boolean))].sort().reverse()
  const filtered=rows.filter(r=>(!year||r.date.startsWith(year))&&(!month||r.date.slice(5,7)===month)&&(!norm(query)||norm([searchText(r.record),r.date,r.date.split('-').reverse().join('.')].join(' ')).includes(norm(query))))
  const expand=Boolean(query||year||month)
  const renderRows=rs=>rs.map(r=><div key={r.record.id||r.record.yerel_id||r.index} style={{minWidth:0}}>{renderRecord(r.record,r.index)}</div>)
  const input={border:'1px solid #86c99e',borderRadius:8,padding:'9px',minWidth:0,width:'100%',boxSizing:'border-box',background:'white',color:'#14532d',fontSize:13}
  return <div style={{display:'grid',gap:8,minWidth:0}}>
    <input aria-label="Arşivde ara" placeholder="Tarih, personel, iş emri veya kayıt ara…" value={query} onChange={e=>setQuery(e.target.value)} style={input}/>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}><select aria-label="Yıl" value={year} onChange={e=>setYear(e.target.value)} style={input}><option value="">Tüm yıllar</option>{years.map(y=><option key={y}>{y}</option>)}</select><select aria-label="Ay" value={month} onChange={e=>setMonth(e.target.value)} style={input}><option value="">Tüm aylar</option>{months.map((m,i)=><option key={m} value={String(i+1).padStart(2,'0')}>{m}</option>)}</select></div>
    <div style={{fontSize:12,color:'#475569'}}>{filtered.length} / {records.length} kayıt {expand&&<button type="button" onClick={()=>{setQuery('');setYear('');setMonth('')}} style={{marginLeft:8}}>Filtreyi temizle</button>}</div>
    {!filtered.length && <div role="status" style={{fontSize:13,color:'#475569'}}>Eşleşen kayıt bulunamadı.</div>}
    {group(filtered,r=>r.date.slice(0,4)).map(([y,yr],yi)=><Folder key={`${y}-${expand}`} label={y||'Tarihi belirtilmemiş kayıtlar'} count={yr.length} initialOpen={expand||yi===0}>
      {!y?renderRows(yr):group(yr,r=>r.date.slice(5,7)).map(([m,mr],mi)=><Folder key={m} label={months[Number(m)-1]||m} count={mr.length} initialOpen={expand||mi===0}>
        {group(mr,r=>r.date).map(([d,dr],di)=><Folder key={d} label={d.split('-').reverse().join('.')} count={dr.length} initialOpen={expand||di===0}>
          {group(dr,r=>String(getGroup(r.record)||'')).map(([g,gr])=>g?<Folder key={g} label={`${groupLabel}: ${g}`} count={gr.length} initialOpen={expand}>{renderRows(gr)}</Folder>:<div key="none" style={{display:'grid',gap:5}}>{renderRows(gr)}</div>)}
        </Folder>)}
      </Folder>)}
    </Folder>)}
  </div>
}
