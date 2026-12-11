import { useBildirimState } from '../../components/csrBildirim.js'
import { useEffect, useState } from 'react'
import { tumArsivKayitlariniGetir } from '../../components/arsivVerileri.js'
import { bakimBugun, bakimGunlukTarih, bakimYapanAdi, BAKIM_FURKAN_UID, BAKIM_ADMIN_UID } from './bakimYetki.js'
import { raporDonemi, raporHesapla, dakikaMetni } from './bakimRaporHesap.js'

const kart = {border:'1px solid #d7e8d1',borderRadius:14,padding:14,background:'#fff',marginBottom:14}
const btn = {border:'1px solid #b6d7b0',borderRadius:10,padding:'10px 14px',background:'#e8f5e5',color:'#205c29',fontWeight:700,cursor:'pointer'}
const tarih = s => s ? s.split('-').reverse().join('.') : '—'
const saat = s => s && Number.isFinite(Date.parse(s)) ? new Date(s).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}) : '—'
const metin = v => v == null || v === '' ? '—' : String(v)
function Tablo({headers,rows}) {return <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}><thead><tr>{headers.map(h=><th key={h} style={{textAlign:'left',padding:8,background:'#e5f2df',color:'#205c29'}}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} style={{padding:8,borderBottom:'1px solid #dde8d9',verticalAlign:'top',whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{metin(v)}</td>)}</tr>)}</tbody></table>{!rows.length&&<p>Bu dönemde kayıt bulunmuyor.</p>}</div>}
function yazdir(baslik,donem,istatistik,tablolar) {
  // Only text nodes: database content cannot inject HTML or script into the print window.
  const w=window.open('','_blank','width=1000,height=760')
  if(!w)throw new Error('Yazdırma penceresine izin verin.')
  w.opener=null
  const d=w.document
  d.title=baslik
  const ekle=(parent,tag,value)=>{const e=d.createElement(tag);if(value!=null)e.textContent=String(value);parent.appendChild(e);return e}
  ekle(d.head,'style',`@page{size:A4 landscape;margin:12mm}body{font:12px Arial,sans-serif;color:#173c24}h1{font-size:24px}h2{font-size:17px;border-bottom:2px solid #79b66b;padding-bottom:5px}table{width:100%;border-collapse:collapse;margin:8px 0 20px;table-layout:fixed}th,td{padding:7px;border:1px solid #d6e3d3;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#e5f2df}thead{display:table-header-group}tr{break-inside:avoid}p{white-space:pre-wrap} @media print{button{display:none}}`)
  ekle(d.body,'h1','Csr Plastic — '+baslik);ekle(d.body,'p',donem+' | Türkiye saati')
  ekle(d.body,'p',istatistik.map(([k,v])=>`${k}: ${v}`).join('   •   '))
  for(const [name,headers,rows] of tablolar){ekle(d.body,'h2',name);const table=ekle(d.body,'table');const head=ekle(ekle(table,'thead'),'tr');headers.forEach(h=>ekle(head,'th',h));const body=ekle(table,'tbody');rows.forEach(row=>{const tr=ekle(body,'tr');row.forEach(v=>ekle(tr,'td',metin(v)))});if(!rows.length)ekle(d.body,'p','Kayıt yok.')}
  const b=ekle(d.body,'button','Yazdır / PDF olarak kaydet');b.onclick=()=>w.print();w.focus();w.print()
}
export default function BakimRaporu({tur,user}) {
  const yetkili=[BAKIM_FURKAN_UID,BAKIM_ADMIN_UID].includes(user?.id)
  // The earlier approved plan grants Mustafa's existing account report reading, Furkan reading + output.
  const ciktiYetkili=user?.id===BAKIM_FURKAN_UID
  const [secim,setSecim]=useState(bakimBugun())
  const [yenile,setYenile]=useState(0)
  const [sonuc,setSonuc]=useState({key:'',busy:true,error:'',arizalar:[],rutinler:[]})
  const [printError,setPrintError]=useBildirimState('')
  const donem=raporDonemi(secim,tur)
  const key=`${user?.id}:${tur}:${donem.bas}:${donem.son}:${yenile}`
  useEffect(()=>{
    if(!yetkili)return
    let aktif=true
    setSonuc({key,busy:true,error:'',arizalar:[],rutinler:[]});setPrintError('')
    async function oku(){try{
      // Turkey has UTC+3 for the supported dates (2017 and later). Server filters reduce data volume.
      const bas=donem.bas+'T00:00:00+03:00',son=donem.son+'T00:00:00+03:00'
      const [a,r]=await Promise.all([
        tumArsivKayitlariniGetir('bakim_ariza_kayitlari',q=>q.or(`and(created_at.gte.${bas},created_at.lt.${son}),and(kapandi_at.gte.${bas},kapandi_at.lt.${son})`)),
        tumArsivKayitlariniGetir('bakim_gunluk_isler',q=>q.or(`and(bakim_tarihi.gte.${donem.bas},bakim_tarihi.lt.${donem.son}),and(bakim_tarihi.is.null,created_at.gte.${bas},created_at.lt.${son})`))
      ])
      if(a.error||r.error)throw a.error||r.error
      if(aktif)setSonuc({key,busy:false,error:'',arizalar:a.data,rutinler:r.data})
    }catch(e){if(aktif)setSonuc({key,busy:false,error:e.message||'Rapor yüklenemedi.',arizalar:[],rutinler:[]})}}
    oku();return()=>{aktif=false}
  },[key,yetkili])
  if(!yetkili)return null
  const baslik=tur==='haftalik'?'Haftalık Bakım Raporu':'Aylık Bakım Analizi'
  const hazir=sonuc.key===key&&!sonuc.busy&&!sonuc.error
  const data=hazir?raporHesapla(sonuc.arizalar,sonuc.rutinler,donem,bakimBugun,bakimGunlukTarih,bakimYapanAdi):null
  const aralik=`${tarih(donem.bas)} – ${tarih(donem.dahilSon)}`
  const ist=data?[['Bildirilen arıza',data.bildirilen.length],['Kapanan arıza',data.kapanan.length],['Günlük bakım işi',data.rutin.length],['Ort. ilk müdahale',dakikaMetni(data.ortMudahale)],['Ort. kapanış süresi',dakikaMetni(data.ortKapanis)]]:[]
  const tablolar=data?[
    ['Ekipmana göre arıza sayısı',['Ekipman','Bildirilen arıza'],data.makineler],
    ['Personel iş özeti',['Personel','Kapatılan arıza','Günlük bakım işi'],data.personeller],
    ['Günlük bakım işleri',['Tarih','Yapan','Başlık','Açıklama'],data.rutin.map(r=>[tarih(bakimGunlukTarih(r)),bakimYapanAdi(r),r.baslik,r.aciklama])],
    ['Kapanan arızalar',['Ekipman','Kapatan','Kapanış','Çözüm açıklaması'],data.kapanan.map(a=>[a.ekipman,a.kapatan||a.mudahale_eden,saat(a.kapandi_at),a.cozum_aciklamasi])]
  ]:[]
  return <section style={kart}><h3 style={{marginTop:0,color:'#21672c'}}>{baslik}</h3><p>{aralik} · Türkiye saati</p><div style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'end',marginBottom:14}}><label style={{display:'grid',gap:5}}>Dönem seç<input type={tur==='haftalik'?'date':'month'} min={tur==='haftalik'?'2017-01-01':'2017-01'} max={tur==='haftalik'?bakimBugun():bakimBugun().slice(0,7)} value={tur==='haftalik'?secim:secim.slice(0,7)} onChange={e=>{const v=e.target.value;if(v&&v>=(tur==='haftalik'?'2017-01-01':'2017-01')&&v<=(tur==='haftalik'?bakimBugun():bakimBugun().slice(0,7)))setSecim(tur==='haftalik'?v:v+'-01')}} style={btn}/></label><button style={btn} onClick={()=>setYenile(x=>x+1)}>Yenile</button>{ciktiYetkili&&<button style={{...btn,background:'#fce7cc',color:'#984c0d',opacity:hazir?1:.5}} disabled={!hazir} onClick={()=>{try{setPrintError('');yazdir(baslik,aralik,ist,tablolar)}catch(e){setPrintError(e.message)}}}>Yazdır / PDF</button>}</div>{printError&&<p role="alert">{printError}</p>}{sonuc.key!==key||sonuc.busy?<p>Rapor yükleniyor...</p>:sonuc.error?<p role="alert">Rapor yüklenemedi: {sonuc.error}</p>:<><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:8}}>{ist.map(([k,v],i)=><div key={k} style={{...kart,background:i%2?'#fff0dd':'#e7f5e2',marginBottom:0}}><small>{k}</small><div style={{fontSize:21,fontWeight:800,color:'#286d32'}}>{v}</div></div>)}</div><p style={{fontSize:12,color:'#52664d'}}>Kapanan arızalar mevcut kapanış durumuna göre hesaplanır. Yeniden açılan arızaların önceki çevrimleri bu raporda yer almaz. Personel özeti iş adetlerini gösterir, performans puanı değildir.</p>{tablolar.map(([name,headers,rows])=><div key={name} style={{...kart,marginTop:12}}><h4 style={{marginTop:0,color:'#286d32'}}>{name}</h4><Tablo headers={headers} rows={rows}/></div>)}</>}</section>
}
