import { useCallback, useEffect, useRef, useState } from 'react'
import { stokRpc, sayi } from '../Hammadde/hammaddeService'
import './ForkliftPage.css'
const etiket = v => ({HAM:'HAM MADDE',KULLANIM_DISI:'KULLANIM DIŞI',KULLANIMA_ACIK:'KULLANIMA AÇIK',DURUM_KAYDI_YOK:'DURUM KAYDI YOK',BAKIM_ZAMANI_GELDI:'BAKIM ZAMANI GELDİ',BAKIM_ZAMANI_GELMEDI:'BAKIM ZAMANI GELMEDİ',BELIRSIZ:'BELİRSİZ'}[v] || v || '—')
export default function ForkliftPage({yetki}) {
 const [bilgi,setBilgi]=useState(yetki), [araclar,setAraclar]=useState([]), [bolgeler,setBolgeler]=useState([]), [gorevler,setGorevler]=useState([])
 const [arac,setArac]=useState(''), [sekme,setSekme]=useState('durum'), [hata,setHata]=useState(''), [yuk,setYuk]=useState(true), [yaz,setYaz]=useState(false)
 const nesil=useRef(0), kilit=useRef(false)
 const yenile=useCallback(async()=>{const n=++nesil.current;setYuk(true);setHata('');try{
  const b=await stokRpc('forklift_menu_yetkisi'); if(n!==nesil.current)return;setBilgi(b); if(!b?.menu)throw Error('Forklift erişimi yok.')
  const calls=[['Araçlar', 'forklift_durumlari',setAraclar]]
  if(b.saha)calls.push(['Stok sahası','bolgeler_oku',setBolgeler]); else setBolgeler([])
  if(b.operator && b.aktif)calls.push(['Çekim listesi','forklift_cekim_listesi',setGorevler]);else setGorevler([])
  const r=await Promise.allSettled(calls.map(([,rpc])=>stokRpc(rpc)));if(n!==nesil.current)return
  const errs=[];r.forEach((x,i)=>{calls[i][2](x.status==='fulfilled'&&Array.isArray(x.value)?x.value:[]);if(x.status==='rejected')errs.push(calls[i][0]+': '+x.reason.message)});setHata(errs.join(' | '))
 }catch(e){if(n===nesil.current){setAraclar([]);setBolgeler([]);setGorevler([]);setHata(e.message)}}finally{if(n===nesil.current)setYuk(false)}},[])
 useEffect(()=>{yenile();const t=setInterval(yenile,60000);return()=>{clearInterval(t);nesil.current++}},[yenile])
 async function vardiyaSec(v){if(kilit.current)return;kilit.current=true;setYaz(true);setHata('');try{await stokRpc('vardiya_sec',{p_vardiya:v});await yenile()}catch(e){setHata(e.message)}finally{kilit.current=false;setYaz(false)}}
 const secili=araclar.find(a=>String(a.id)===arac)
 const tabs=[['durum','Araç Durumu'],...(bilgi?.saha?[['saha','Stok Sahası'],['indirme','Tır İndirme']]:[]),...(bilgi?.operator?[['cekim','Malzeme Çekimi']]:[])]
 const kart=b=><article className="fk-card" key={b.bolge_id}><strong>{b.bolge_adi} · {b.durum}</strong><span>{etiket(b.malzeme_turu||b.sabit_tur||'ESNEK BÖLGE')}</span>{b.lot_no&&<span>LOT: {b.lot_no} · {b.hammadde_cinsi} · {b.oran}</span>}{b.arac_plaka&&<span>Plaka: {b.arac_plaka}</span>}{b.kullanim_id&&<span>{sayi(b.balya_adedi)} balya {b.malzeme_turu==='HAM'?(b.daginik_malzeme?'· Dağınık var':'· Dağınık yok'):`· ${sayi(b.kg)} kg`}</span>}</article>
 return <main className="fk-page"><header className="fk-head"><div><h1>FORKLİFT</h1><p>Araç durumu, vardiya ve stok görevleri</p></div><button disabled={yuk||yaz} onClick={yenile}>Yenile</button></header>
 {hata&&<p role="alert" className="fk-error">{hata}</p>}{yuk&&<p role="status">Yükleniyor…</p>}
 {bilgi?.operator&&<section className="fk-panel"><strong>Vardiya · {bilgi.uretim_gunu}</strong><p>{bilgi.aktif?'Aktif vardiya seçildi.':'Devam etmek için mevcut vardiyayı seç.'}</p><div className="fk-tabs">{[1,2].map(v=><button key={v} disabled={yuk||yaz||bilgi.vardiya!==v||bilgi.aktif} onClick={()=>vardiyaSec(v)}>{v}. Vardiya · {v===1?'08:00–20:00':'20:00–08:00'}{bilgi.aktif&&bilgi.vardiya===v?' ✓':''}</button>)}</div></section>}
 <nav className="fk-tabs">{tabs.map(([k,t])=><button key={k} aria-pressed={sekme===k} onClick={()=>setSekme(k)}>{t}</button>)}</nav>
 {sekme==='durum'&&<><div className="fk-grid">{araclar.map(a=><button className="fk-card fk-vehicle" key={a.id} aria-pressed={arac===String(a.id)} onClick={()=>setArac(String(a.id))}><strong>{a.arac_adi}</strong><span>{etiket(a.kullanim_durumu)}</span><span>{etiket(a.mevcut_atasman)} · {etiket(a.enerji_turu)}</span><span>Son sayaç: {sayi(a.son_saat)} saat</span><span>{etiket(a.bakim_durumu)}</span></button>)}</div>{secili&&<section className="fk-panel"><h2>{secili.arac_adi}</h2><p>Son bakım: {sayi(secili.son_bakim_saati)} saat · Bakıma kalan: {sayi(secili.bakima_kalan_saat)} saat</p><p>{!secili.kontrol_sablonu_var?'Kontrol formu şablonu henüz tanımlanmadı.':secili.vardiya_kontrolu_var?'Vardiya kontrol kaydı mevcut (güvenlik onayı değildir).':'Vardiya kontrol kaydı bulunmuyor.'}</p></section>}</>}
 {sekme==='saha'&&bilgi?.saha&&<div className="fk-grid">{bolgeler.filter(b=>b.aktif).map(kart)}{!yuk&&!bolgeler.length&&!hata&&<p>Stok bölgesi bulunamadı.</p>}</div>}
 {sekme==='indirme'&&bilgi?.saha&&<div className="fk-grid">{bolgeler.filter(b=>b.aktif&&['REZERVE','İNDİRİLİYOR'].includes(b.durum)).map(kart)}{!yuk&&!hata&&!bolgeler.some(b=>b.aktif&&['REZERVE','İNDİRİLİYOR'].includes(b.durum))&&<p>İndirme bekleyen bölge yok.</p>}</div>}
 {sekme==='cekim'&&bilgi?.operator&&<section className="fk-panel">{!bilgi.aktif?<p>Önce vardiya seç.</p>:<div className="fk-grid">{gorevler.map(g=><article key={g.baglanti_id} className="fk-card"><strong>{g.is_emri_no} · {g.ayristirma_hatti}</strong><span>{g.bolge_adi} · {g.lot_no}</span><span>{g.hammadde_cinsi} · {g.oran}</span></article>)}{!yuk&&!hata&&!gorevler.length&&<p>Bugün çekim görevi bulunmuyor.</p>}</div>}</section>}
 <p className="fk-note">Bu ilk sürümde taşıma kaydı, bakım ve kontrol formları henüz açılmadı.</p></main>
}
