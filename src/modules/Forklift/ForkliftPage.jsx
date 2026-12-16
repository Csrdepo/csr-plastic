import { useBildirimState } from '../../components/csrBildirim.js'
import { gorunurYenileme } from '../../components/gorunurYenileme.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { stokRpc, sayi } from '../Hammadde/hammaddeService'
import './ForkliftPage.css'
import { cekilebilirHamStok, hamCekimGecerli, hareketKimligi, acikHamGorev, hamStokAciklama } from './hamCekimKurallari.js'
import TeslimPanel,{tahminiKg} from '../Hammadde/TeslimPanel.jsx'
import KontrolFormu from './KontrolFormu.jsx'
import KontrolOnay from './KontrolOnay.jsx'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
const etiket = v => ({HAM:'HAM MADDE',KULLANIM_DISI:'KULLANIM DIŞI',KULLANIMA_ACIK:'KULLANIMA AÇIK',DURUM_KAYDI_YOK:'DURUM KAYDI YOK',BAKIM_ZAMANI_GELDI:'BAKIM ZAMANI GELDİ',BAKIM_ZAMANI_GELMEDI:'BAKIM ZAMANI GELMEDİ',BELIRSIZ:'BELİRSİZ'}[v] || v || '—')
export default function ForkliftPage({yetki,rol}) {
 const [bilgi,setBilgi]=useState(yetki), [araclar,setAraclar]=useState([]), [bolgeler,setBolgeler]=useState([]), [gorevler,setGorevler]=useState([]), [uretimGorevler,setUretimGorevler]=useState([])
 const [arac,setArac]=useState(''), [sekme,setSekme]=useState('durum'), [hata,setHata]=useBildirimState(''), [yuk,setYuk]=useState(true), [yaz,setYaz]=useState(false)
 const nesil=useRef(0), kilit=useRef(false)
 const [indirme,setIndirme]=useState(null), [indirmeMesaj,setIndirmeMesaj]=useBildirimState(''), bekleyen=useRef(null)
 const [tekrar,setTekrar]=useState(false)
 const yenile=useCallback(async()=>{const n=++nesil.current;setYuk(true);setHata('');try{
  const b=await stokRpc('forklift_menu_yetkisi'); if(n!==nesil.current)return;setBilgi(b); if(!b?.menu)throw Error('Forklift erişimi yok.')
  const calls=[['Araçlar', 'forklift_durumlari',setAraclar]]
  if(b.saha)calls.push(['Stok sahası','bolgeler_agirlikli_oku',setBolgeler]); else setBolgeler([])
  if(b.operator && b.aktif)calls.push(['Çekim listesi','forklift_cekim_coklu',setGorevler],['Üretim çekim listesi','uretim_cekim_listesi',setUretimGorevler]);else {setGorevler([]);setUretimGorevler([])}
  const r=await Promise.allSettled(calls.map(([,rpc])=>stokRpc(rpc)));if(n!==nesil.current)return
  const errs=[];r.forEach((x,i)=>{calls[i][2](x.status==='fulfilled'&&Array.isArray(x.value)?x.value:[]);if(x.status==='rejected')errs.push(calls[i][0]+': '+x.reason.message)});setHata(errs.join(' | '))
 }catch(e){if(n===nesil.current){setAraclar([]);setBolgeler([]);setGorevler([]);setUretimGorevler([]);setHata(e.message)}}finally{if(n===nesil.current)setYuk(false)}},[])
 useEffect(()=>{const stop=gorunurYenileme(()=>{if(!kilit.current)return yenile()},60000);return()=>{stop();nesil.current++}},[yenile])
 async function vardiyaSec(v){if(kilit.current)return;kilit.current=true;setYaz(true);setHata('');try{await stokRpc('vardiya_sec',{p_vardiya:v});await yenile()}catch(e){setHata(e.message)}finally{kilit.current=false;setYaz(false)}}
 async function indirmeKaydet(bitti){
  if(kilit.current||!bilgi?.operator||!bilgi?.aktif||!indirme)return
  let p=bekleyen.current
  if(!p){
   const kgirdi=indirme.balya.trim(), balya=Number(kgirdi)
   if(!indirme.arac||!kgirdi||!Number.isSafeInteger(balya)||balya<0||balya>2147483647||(balya===0&&!indirme.daginik)){setIndirmeMesaj('Forklift ve geçerli balya adedi girin; sıfır balya yalnızca dağınık malzeme varsa kabul edilir.');return}
   if(!globalThis.crypto?.getRandomValues){setIndirmeMesaj('Güvenli işlem kimliği oluşturulamadı.');return}
   const uuid=globalThis.crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),(v,i)=>((i===6?(v&15)|64:i===8?(v&63)|128:v).toString(16).padStart(2,'0'))).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
   p={p_istek_id:uuid,p_kullanim_id:indirme.id,p_forklift_id:Number(indirme.arac),p_balya:balya,p_daginik:indirme.daginik,p_bolge_bitti:bitti};bekleyen.current=p
  }
  kilit.current=true;setYaz(true);setIndirmeMesaj('');
  try{const id=await stokRpc('tir_indir',p);if(id==null)throw Error('Hareket numarası alınamadı');bekleyen.current=null;setTekrar(false);setIndirme(null);setIndirmeMesaj(`Hareket #${id} kaydedildi. ${p.p_bolge_bitti?'Bölge mal kabul onayını bekliyor.':'İndirme devam ediyor.'}`);await yenile()}
  catch(e){setTekrar(true);setIndirmeMesaj('Kayıt doğrulanamadı: '+e.message+' — Aynı işlem kimliğiyle tekrar deneyin. Yeni kayıt açmayın.')}
  finally{kilit.current=false;setYaz(false)}
 }
 const [pres,setPres]=useState({tur:'BALKÖPÜĞÜ',bolge:'',arac:'',balya:'',kg:''}), [presMesaj,setPresMesaj]=useBildirimState(''), [presTekrar,setPresTekrar]=useState(false)
 const presBekleyen=useRef(null)
 const presBolgeler=bolgeler.filter(b=>b.aktif&&b.sabit_tur===pres.tur&&(pres.tur==='BALKÖPÜĞÜ'?['G','H'].includes(b.bolge_adi):pres.tur==='ARAŞEFFAF'?['E','F'].includes(b.bolge_adi):!['E','F','G','H'].includes(b.bolge_adi))&&(b.durum==='BOŞ'||(b.durum==='DOLU'&&b.malzeme_turu===pres.tur)))
 async function presKaydet(){
  if(kilit.current||!bilgi?.operator||!bilgi?.aktif)return
  let p=presBekleyen.current
  if(!p){
   const balya=Number(pres.balya), kg=Number(pres.kg.replace(',','.'))
   const eksik=[!araclar.some(a=>String(a.id)===pres.arac&&a.kullanim_durumu!=='KULLANIM_DISI')&&'forklift seçin',!presBolgeler.some(b=>String(b.bolge_id)===pres.bolge)&&'hedef bölge kartına dokunun',(!Number.isInteger(balya)||balya<=0||balya>2147483647)&&'balya adedini tam sayı girin',(!Number.isFinite(kg)||kg<=0||kg>=100000000000||!/^\d+([.,]\d{1,3})?$/.test(pres.kg.trim()))&&'tartılmış toplam kg girin (en çok 3 ondalık)'].filter(Boolean)
   if(eksik.length){setPresMesaj('Eksik: '+eksik.join(', ')+'.');return}
   if(!globalThis.crypto?.getRandomValues){setPresMesaj('Güvenli işlem kimliği oluşturulamadı.');return}
   const uuid=globalThis.crypto.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),(v,i)=>((i===6?(v&15)|64:i===8?(v&63)|128:v).toString(16).padStart(2,'0'))).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
   p={p_istek_id:uuid,p_forklift_id:Number(pres.arac),p_malzeme_turu:pres.tur,p_balya:balya,p_kg:kg,p_hedef_bolge_id:Number(pres.bolge),p_kaynak_kullanim_id:null,p_is_emri_id:null};presBekleyen.current=p
  }
  kilit.current=true;setYaz(true);setPresMesaj('');try{const id=await stokRpc('ayrismis_hareket',p);if(id==null)throw Error('Hareket numarası alınamadı');presBekleyen.current=null;setPresTekrar(false);setPres(v=>({...v,balya:'',kg:''}));setPresMesaj(`Hareket #${id} kaydedildi.`);await yenile()}catch(e){setPresTekrar(true);setPresMesaj('Kayıt doğrulanamadı: '+e.message+' — Aynı işlemi tekrar deneyin; sayfayı kapatmayın.')}finally{kilit.current=false;setYaz(false)}
 }
 const [cekim,setCekim]=useState(null), [cekimMesaj,setCekimMesaj]=useBildirimState(''), [cekimTekrar,setCekimTekrar]=useState(false)
 const cekimBekleyen=useRef(null)
 const kaynakBul=g=>bolgeler.find(b=>b.aktif&&b.durum==='DOLU'&&b.malzeme_turu==='HAM'&&b.mal_kabul_durumu==='TAMAMLANDI'&&b.bolge_adi===g.bolge_adi&&b.lot_no===g.lot_no&&b.kullanim_id!=null&&g.stok_dogrulandi!==false&&(g.bolge_kullanim_id==null||String(b.kullanim_id)===String(g.bolge_kullanim_id)))
 const emirGecerli=g=>Number.isSafeInteger(Number(g.is_emri_id))&&Number(g.is_emri_id)>0&&Number(g.baglanti_id)>0
 const cekimGorev=cekim?gorevler.find(g=>String(g.baglanti_id)===String(cekim.baglanti)&&String(g.is_emri_id)===String(cekim.emir)):null
 const cekimKaynak=cekimGorev?kaynakBul(cekimGorev):null
 const cekimHazir=!!cekimGorev&&emirGecerli(cekimGorev)&&String(cekimKaynak?.kullanim_id)===String(cekim?.kaynak)&&hamCekimGecerli(cekimKaynak,cekim,araclar)
 const [cekimBasarili,setCekimBasarili]=useState(false)
 async function cekimKaydet(){
  if(kilit.current||!bilgi?.operator||!bilgi?.aktif||!cekim)return
  let p=cekimBekleyen.current
  if(!p){
   const g=gorevler.find(g=>String(g.baglanti_id)===String(cekim.baglanti)&&String(g.is_emri_id)===String(cekim.emir)), b=g&&kaynakBul(g), n=Number(cekim.balya)
   if(!g||!emirGecerli(g)||!b||String(b.kullanim_id)!==String(cekim.kaynak)||!hamCekimGecerli(b,cekim,araclar)){setCekimBasarili(false);setCekimMesaj('İş emri, kaynak stok, forklift veya miktar doğrulanamadı. Yenileyip kontrol edin.');return}
   if(!globalThis.crypto?.getRandomValues){setCekimMesaj('Güvenli işlem kimliği oluşturulamadı.');return}
   const uuid=globalThis.crypto.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),(v,i)=>((i===6?(v&15)|64:i===8?(v&63)|128:v).toString(16).padStart(2,'0'))).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
   p={p_istek_id:uuid,p_kaynak_id:Number(b.kullanim_id),p_forklift_id:Number(cekim.arac),p_balya:n,p_daginik:cekim.daginik,p_daginik_tamami:cekim.daginik===true&&cekim.tamami===true,p_is_emri_id:Number(g.is_emri_id),p_hedef_bolge_id:null};cekimBekleyen.current=p
  }
  kilit.current=true;setYaz(true);setCekimMesaj('');setCekimBasarili(false)
  try {
   let id
   try { id=await stokRpc('ham_hareket',p); if(!hareketKimligi(id))throw Error('Hareket numarası doğrulanamadı') }
   catch(e){setCekimTekrar(true);setCekimMesaj('Kayıt doğrulanamadı: '+e.message+' — Aynı işlem kimliğiyle tekrar deneyin; sayfayı kapatmayın.');return}
   // The write succeeded. Refresh errors must never turn this into a retryable write.
   cekimBekleyen.current=null;setCekimTekrar(false);setCekim(null);setCekimBasarili(true)
   setCekimMesaj(`Malzeme çekimi başarıyla kaydedildi. Hareket #${id}. Ayrıştırma teslim onayı bekleniyor.`)
   try { await yenile() } catch {setHata('Kayıt başarılı; stok listesini Yenile ile güncelleyin.')}
  } finally {kilit.current=false;setYaz(false)}
 }
 const [uretimCekim,setUretimCekim]=useState(null),[uretimCekimMesaj,setUretimCekimMesaj]=useBildirimState(''),[uretimCekimTekrar,setUretimCekimTekrar]=useState(false)
 const uretimBekleyen=useRef(null)
 const uretimKaynakBul=g=>g?.stok_dogrulandi===true&&bolgeler.find(b=>b.aktif&&b.durum==='DOLU'&&String(b.kullanim_id)===String(g.kullanim_id)&&b.malzeme_turu===g.malzeme_turu&&(b.sabit_tur===b.malzeme_turu||(b.malzeme_turu==='RENKLİ'&&!b.sabit_tur))&&Number(b.balya_adedi)>0&&Number(b.kg)>0&&((['E','F'].includes(b.bolge_adi)&&b.malzeme_turu==='ARAŞEFFAF')||(['G','H'].includes(b.bolge_adi)&&b.malzeme_turu==='BALKÖPÜĞÜ')||(b.malzeme_turu==='RENKLİ'&&!['E','F','G','H'].includes(b.bolge_adi))))
 const uretimKaynak=uretimCekim?uretimKaynakBul(uretimGorevler.find(g=>String(g.is_emri_id)===String(uretimCekim.emir)&&String(g.kullanim_id)===String(uretimCekim.kaynak))):null
 async function uretimCekimKaydet(){
  if(kilit.current||!bilgi?.operator||!bilgi?.aktif||!uretimCekim)return
  let p=uretimBekleyen.current
  if(!p){
   const g=uretimGorevler.find(g=>String(g.is_emri_id)===String(uretimCekim.emir)&&String(g.kullanim_id)===String(uretimCekim.kaynak)),b=uretimKaynakBul(g),n=Number(uretimCekim.balya),kg=Number(uretimCekim.kg.trim().replace(',','.'))
   if(!g||!b||!araclar.some(a=>String(a.id)===uretimCekim.arac&&a.kullanim_durumu!=='KULLANIM_DISI')||!/^\d+$/.test(uretimCekim.balya.trim())||!Number.isSafeInteger(n)||n<=0||n>2147483647||n>Number(b.balya_adedi)||!/^\d+([.,]\d{1,3})?$/.test(uretimCekim.kg.trim())||!Number.isFinite(kg)||kg<=0||kg>=100000000000||kg>Number(b.kg)){setUretimCekimMesaj('İş emri, atanmış stok, forklift veya miktar doğrulanamadı. Stokları yenileyin.');return}
   if(!globalThis.crypto?.getRandomValues){setUretimCekimMesaj('Güvenli işlem kimliği oluşturulamadı.');return}
   const uuid=globalThis.crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),(v,i)=>((i===6?(v&15)|64:i===8?(v&63)|128:v).toString(16).padStart(2,'0'))).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
   p={p_istek_id:uuid,p_forklift_id:Number(uretimCekim.arac),p_malzeme_turu:b.malzeme_turu,p_balya:n,p_kg:kg,p_hedef_bolge_id:null,p_kaynak_kullanim_id:Number(b.kullanim_id),p_is_emri_id:Number(g.is_emri_id)};uretimBekleyen.current=p
  }
  kilit.current=true;setYaz(true);setUretimCekimMesaj('')
  try{const id=await stokRpc('ayrismis_hareket',p);if(id==null)throw Error('Hareket numarası alınamadı');uretimBekleyen.current=null;setUretimCekimTekrar(false);setUretimCekim(null);setUretimCekimMesaj(`Hareket #${id} kaydedildi.`);await yenile()}
  catch(e){setUretimCekimTekrar(true);setUretimCekimMesaj('Kayıt doğrulanamadı: '+e.message+' — Aynı işlem kimliğiyle tekrar deneyin; sayfayı kapatmayın.')}
  finally{kilit.current=false;setYaz(false)}
 }
 const secili=araclar.find(a=>String(a.id)===arac)
 const [onaySayi,setOnaySayi]=useState(null)
 const tabs=[['durum','Araç Durumu'],...(rol==='vardiya_amiri'?[['onay','Form Onayı'+(onaySayi?` (${onaySayi})`:'')]]:[]),...(bilgi?.saha?[['saha','Stok Sahası'],['indirme','Tır İndirme']]:[]),...(bilgi?.operator?[['kontrol','Vardiya Kontrol Formu'],['cekim','Malzeme Çekimi'],['teslim','Gönderdiğim Teslimler'],['pres','Presten Balya Taşıma'],['uretimcekim','Üretime Ara Mamul Taşıma']]:[])]
 const kart=b=><article className="fk-card" key={b.bolge_id}><strong>{b.bolge_adi} · {b.durum}</strong><span>{etiket(b.malzeme_turu||b.sabit_tur||'ESNEK BÖLGE')}</span>{b.lot_no&&<span>LOT: {b.lot_no} · {b.hammadde_cinsi} · {b.oran}</span>}{b.arac_plaka&&<span>Plaka: {b.arac_plaka}</span>}{b.kullanim_id&&<span>{sayi(b.balya_adedi)} balya {b.malzeme_turu==='HAM'?(`${b.daginik_malzeme?'· Dağınık var':'· Dağınık yok'} · ${tahminiKg(b.kalan_tahmini_kg)}`):`· ${sayi(b.kg)} kg`}</span>}</article>
 return <main className="fk-page"><header className="fk-head"><div><h1>FORKLİFT</h1><p>Araç durumu, vardiya ve stok görevleri</p></div><button disabled={yuk||yaz} onClick={yenile}>Yenile</button></header>
 {hata&&<p role="alert" className="fk-error">{hata}</p>}{yuk&&<p role="status">Yükleniyor…</p>}
 {bilgi?.operator&&<section className="fk-panel"><strong>Vardiya · {bilgi.uretim_gunu}</strong><p>{bilgi.aktif?'Aktif vardiya seçildi.':'Devam etmek için mevcut vardiyayı seç.'}</p>{bilgi.aktif&&araclar.some(a=>a.kontrol_sablonu_var&&!a.vardiya_kontrolu_var&&a.kullanim_durumu!=='KULLANIM_DISI')&&<p className="fk-error">⚠️ Kontrol formu doldurulmayan araç var: {araclar.filter(a=>a.kontrol_sablonu_var&&!a.vardiya_kontrolu_var&&a.kullanim_durumu!=='KULLANIM_DISI').map(a=>a.arac_adi).join(', ')} · <button onClick={()=>setSekme('kontrol')}>Formu doldur</button></p>}<div className="fk-tabs">{[1,2].map(v=><button key={v} aria-pressed={Boolean(bilgi.aktif&&Number(bilgi.vardiya)===v)} disabled={yuk||yaz||Number(bilgi.vardiya)!==v||bilgi.aktif} onClick={()=>vardiyaSec(v)}>{v}. Vardiya · {v===1?'08:00–20:00':'20:00–08:00'}{bilgi.aktif&&Number(bilgi.vardiya)===v?' ✓':''}</button>)}</div></section>}
 <nav className="fk-tabs csr-sekme-bar">{tabs.map(([k,t])=><button key={k} aria-pressed={sekme===k} onClick={()=>setSekme(k)}>{t}</button>)}</nav>
 {sekme==='durum'&&<><div className="fk-grid">{araclar.map(a=><button className="fk-card fk-vehicle" key={a.id} aria-pressed={arac===String(a.id)} onClick={()=>setArac(String(a.id))}><strong>{a.arac_adi}</strong><span>{etiket(a.kullanim_durumu)}</span><span>{etiket(a.mevcut_atasman)} · {etiket(a.enerji_turu)}</span><span>Son sayaç: {sayi(a.son_saat)} saat</span><span>{etiket(a.bakim_durumu)}</span></button>)}</div>{secili&&<section className="fk-panel"><h2>{secili.arac_adi}</h2><p>Son bakım: {sayi(secili.son_bakim_saati)} saat · Bakıma kalan: {sayi(secili.bakima_kalan_saat)} saat</p><p>{!secili.kontrol_sablonu_var?'Kontrol formu şablonu henüz tanımlanmadı.':secili.vardiya_kontrolu_var?'Bu vardiyanın kontrol formu dolduruldu.':'Bu vardiyanın kontrol formu henüz doldurulmadı.'}</p></section>}</>}
 {sekme==='onay'&&rol==='vardiya_amiri'&&<KontrolOnay onSayi={setOnaySayi}/>}
 {sekme==='kontrol'&&bilgi?.operator&&<KontrolFormu araclar={araclar} aktif={!!bilgi.aktif} yenile={yenile}/>}
 {sekme==='teslim'&&bilgi?.operator&&(bilgi.aktif?<TeslimPanel mod="forklift"/>:<p>Önce aktif vardiyayı seçin.</p>)}
 {sekme==='saha'&&bilgi?.saha&&<div className="fk-grid">{bolgeler.filter(b=>b.aktif).map(kart)}{!yuk&&!bolgeler.length&&!hata&&<p>Stok bölgesi bulunamadı.</p>}</div>}
 {sekme==='indirme'&&bilgi?.saha&&<section className="fk-panel">
  {indirmeMesaj&&<p role="status" className="fk-indirme-mesaj">{indirmeMesaj}</p>}
  {bilgi?.operator&&!bilgi.aktif&&<p>İndirme kaydı için önce aktif vardiyayı seçin.</p>}
  {indirme&&<section className="fk-panel fk-indirme-form"><FormBaslik no="ÜRT.FR.010" /><h2>{indirme.ad} · İndirme kaydı</h2><p>Bu işlemde indirilen miktarı yazın; önceki toplamı tekrar girmeyin.</p>
   <label>Forklift<select disabled={yaz||tekrar} value={indirme.arac} onChange={e=>setIndirme(v=>({...v,arac:e.target.value}))}><option value="">Forklift seçin</option>{araclar.filter(a=>a.kullanim_durumu!=='KULLANIM_DISI').map(a=><option key={a.id} value={a.id}>{a.arac_adi} · {etiket(a.kullanim_durumu)}</option>)}</select></label>
   <label>Bu işlemde indirilen balya<input type="number" min="0" max="2147483647" step="1" value={indirme.balya} disabled={yaz||tekrar} onChange={e=>setIndirme(v=>({...v,balya:e.target.value}))}/></label>
   <label className="fk-check"><input type="checkbox" checked={indirme.daginik} disabled={yaz||tekrar} onChange={e=>setIndirme(v=>({...v,daginik:e.target.checked}))}/> Dağınık malzeme var</label>
   <p>İlk miktar kaydı bölgeyi İNDİRİLİYOR yapar. Son miktarı kaydederken bölgeyi tamamlayın.</p>
   {tekrar?<button disabled={yaz||!bilgi.aktif} onClick={()=>indirmeKaydet(false)}>Aynı işlemi tekrar dene</button>:<div className="fk-tabs"><button disabled={yaz||!bilgi.aktif} onClick={()=>indirmeKaydet(false)}>Miktarı kaydet / devam et</button><button className="fk-primary" disabled={yaz||!bilgi.aktif} onClick={()=>indirmeKaydet(true)}>Son miktarı kaydet ve tamamla</button><button disabled={yaz} onClick={()=>setIndirme(null)}>Vazgeç</button></div>}
  </section>}
  <div className="fk-grid">{bolgeler.filter(b=>b.aktif&&['REZERVE','İNDİRİLİYOR','ONAY BEKLİYOR'].includes(b.durum)).map(b=><div key={b.bolge_id} className="fk-indirme-kart">{kart(b)}{bilgi?.operator&&bilgi.aktif&&b.kullanim_id&&b.malzeme_turu==='HAM'&&b.durum!=='ONAY BEKLİYOR'&&<button className="fk-primary" disabled={yuk||yaz||!!indirme} onClick={()=>{setIndirmeMesaj('');setIndirme({id:b.kullanim_id,ad:b.bolge_adi,arac:'',balya:'',daginik:false})}}>{b.durum==='REZERVE'?'İndirme kaydı aç':'İndirmeye devam et'}</button>}{b.durum==='ONAY BEKLİYOR'&&<p>Mal kabul son onayı bekleniyor.</p>}</div>)}{!yuk&&!hata&&!bolgeler.some(b=>b.aktif&&['REZERVE','İNDİRİLİYOR','ONAY BEKLİYOR'].includes(b.durum))&&<p>İndirme bekleyen bölge yok.</p>}</div>
 </section>}
 {sekme==='pres'&&bilgi?.operator&&<section className="fk-panel fk-indirme-form"><FormBaslik no="ÜRT.FR.012" /><h2>Presten Balya Taşıma</h2>{presMesaj&&<p role="status">{presMesaj}</p>}{!bilgi.aktif?<p>Önce aktif vardiyayı seçin.</p>:<>
 <label>Malzeme türü</label><div className="fk-tabs">{[['BALKÖPÜĞÜ','Bal köpüğü'],['ARAŞEFFAF','Ara şeffaf'],['RENKLİ','Renkli']].map(([t,ad])=><button key={t} disabled={yaz||presTekrar} aria-pressed={pres.tur===t} onClick={()=>setPres(v=>({...v,tur:t,bolge:''}))}>{ad}</button>)}</div>
 <label>Hedef bölge</label><div className="fk-grid">{presBolgeler.map(b=><button key={b.bolge_id} className="fk-card fk-vehicle" aria-pressed={pres.bolge===String(b.bolge_id)} disabled={yaz||presTekrar} onClick={()=>setPres(v=>({...v,bolge:String(b.bolge_id)}))}><strong>{b.bolge_adi} · {b.durum}</strong><span>{sayi(b.balya_adedi)} balya · {sayi(b.kg)} kg</span></button>)}</div>{!presBolgeler.length&&<p>Uygun hedef bölge bulunamadı.</p>}
 <label>Forklift<select value={pres.arac} disabled={yaz||presTekrar} onChange={e=>setPres(v=>({...v,arac:e.target.value}))}><option value="">Forklift seçin</option>{araclar.filter(a=>a.kullanim_durumu!=='KULLANIM_DISI').map(a=><option key={a.id} value={a.id}>{a.arac_adi}</option>)}</select></label>
 <label>Taşınan balya adedi<input type="number" min="1" step="1" value={pres.balya} disabled={yaz||presTekrar} onChange={e=>setPres(v=>({...v,balya:e.target.value}))}/></label><label>Tartılmış toplam kg<input inputMode="decimal" value={pres.kg} disabled={yaz||presTekrar} onChange={e=>setPres(v=>({...v,kg:e.target.value}))}/></label><p>Kaynak LOT kesin değilse sistem belirsiz olarak kaydeder.</p><button className="fk-primary" disabled={yaz||yuk} onClick={presKaydet}>{presTekrar?'Aynı işlemi tekrar dene':'Taşımayı kaydet'}</button></>}</section>}
 {sekme==='cekim'&&bilgi?.operator&&<section className="fk-panel"><FormBaslik no="ÜRT.FR.011" /><h2>İş emrine göre hammadde çekimi</h2>{cekimMesaj&&<p role="status" className={cekimBasarili?"fk-indirme-mesaj":"fk-error"}>{cekimMesaj}</p>}{!bilgi.aktif?<p>Önce vardiya seç.</p>:<>
 {cekim&&<section className="fk-panel fk-indirme-form"><h2>{cekim.ad} · {cekim.bolge}</h2><p>LOT: {cekim.lot} · Hedef: {cekim.hat}</p><p>Mevcut stok: {sayi(cekimKaynak?.balya_adedi)} balya · {tahminiKg(cekimKaynak?.kalan_tahmini_kg)}</p><p>Ortalama balya: {tahminiKg(cekimKaynak?.ortalama_balya_kg)} · Gönderilecek: {tahminiKg(cekim.daginik||cekimKaynak?.daginik_malzeme||cekimKaynak?.ortalama_balya_kg==null||!/^\d+$/.test(cekim.balya.trim())?null:Number(cekim.balya)*Number(cekimKaynak.ortalama_balya_kg))}</p>
 <label>Forklift<select value={cekim.arac} disabled={yaz||cekimTekrar} onChange={e=>setCekim(v=>({...v,arac:e.target.value}))}><option value="">Forklift seçin</option>{araclar.filter(a=>a.kullanim_durumu!=='KULLANIM_DISI').map(a=><option key={a.id} value={a.id}>{a.arac_adi}</option>)}</select></label>
 <label>Bu işlemde taşınan balya<input type="number" min="0" step="1" max={cekimKaynak?.balya_adedi??0} value={cekim.balya} disabled={yaz||cekimTekrar} onChange={e=>setCekim(v=>({...v,balya:e.target.value}))}/></label>
 {cekimKaynak?.daginik_malzeme&&<><label className="fk-check"><input type="checkbox" checked={cekim.daginik} disabled={yaz||cekimTekrar} onChange={e=>setCekim(v=>({...v,daginik:e.target.checked,tamami:null}))}/> Dağınık malzeme de taşındı</label>{cekim.daginik&&<fieldset disabled={yaz||cekimTekrar}><legend>Dağınık malzemenin tamamı alındı mı? (zorunlu)</legend><label className="fk-check"><input type="radio" name="daginik-tamami" checked={cekim.tamami===true} onChange={()=>setCekim(v=>({...v,tamami:true}))}/> Evet, tamamı alındı</label><label className="fk-check"><input type="radio" name="daginik-tamami" checked={cekim.tamami===false} onChange={()=>setCekim(v=>({...v,tamami:false}))}/> Hayır, bölgede kaldı</label></fieldset>}</>}
 <div className="fk-tabs"><button className="fk-primary" disabled={yaz||yuk||(!cekimTekrar&&!cekimHazir)} onClick={cekimKaydet}>{cekimTekrar?'Aynı işlemi tekrar dene':'Malzeme çekimini kaydet'}</button>{!cekimTekrar&&<button disabled={yaz} onClick={()=>setCekim(null)}>Vazgeç</button>}</div></section>}
 <div className="fk-grid">{gorevler.filter(acikHamGorev).map(g=>{const b=kaynakBul(g), uygun=b&&emirGecerli(g), cekilebilir=uygun&&cekilebilirHamStok(b);return <article key={g.baglanti_id} className="fk-card"><strong>{g.is_emri_no} · {g.ayristirma_hatti}</strong><span>LOT: {g.lot_no||'—'}</span><span>Alınacak bölge: {g.bolge_adi||'—'} · Hedef: {g.ayristirma_hatti||'—'}</span><span>{uygun?`${b.hammadde_cinsi||'—'} · ${b.oran||'—'} · ${sayi(b.balya_adedi)} balya`:'Stok veya iş emri bağlantısı doğrulanmadı — amire bildirin.'}</span>{uygun&&<><span>Ortalama balya: {tahminiKg(b.ortalama_balya_kg)}</span><span>Dağınık malzeme: {hamStokAciklama(b)}</span><span>Kalan ağırlık: {b.kalan_tahmini_kg==null?"Ölçülmedi":tahminiKg(b.kalan_tahmini_kg)}</span></>}{uygun&&!cekilebilir&&<span>Çekilebilir malzeme kalmadı.</span>}{cekilebilir&&<button className="fk-primary" disabled={yuk||yaz||!!cekim} onClick={()=>{setCekimMesaj('');setCekimBasarili(false);setCekim({baglanti:g.baglanti_id,emir:g.is_emri_id,kaynak:b.kullanim_id,ad:g.is_emri_no,bolge:b.bolge_adi,lot:b.lot_no,hat:g.ayristirma_hatti,arac:'',balya:Number(b.balya_adedi)===0?'0':'',daginik:Number(b.balya_adedi)===0&&b.daginik_malzeme===true,tamami:null})}}>Malzeme çek</button>}</article>})}{!yuk&&!hata&&!gorevler.some(acikHamGorev)&&<p>Bugün açık çekim görevi bulunmuyor.</p>}</div></>}</section>}
 {sekme==='uretimcekim'&&bilgi?.operator&&<section className="fk-panel"><FormBaslik no="ÜRT.FR.013" /><h2>Üretime Ara Mamul Taşıma</h2><p>Yalnız amirin iş emrine bağladığı stoktan çekim yapılır. Kesin olmayan kaynak LOT, kesinmiş gibi kaydedilmez.</p>{uretimCekimMesaj&&<p role="status">{uretimCekimMesaj}</p>}{!bilgi.aktif?<p>Önce aktif vardiyayı seçin.</p>:<>
 {uretimCekim&&<section className="fk-panel fk-indirme-form"><h2>{uretimCekim.ad} · {uretimCekim.bolge}</h2><p>{etiket(uretimCekim.tur)} · {uretimCekim.hat}</p><p>Mevcut stok: {sayi(uretimKaynak?.balya_adedi)} balya · {sayi(uretimKaynak?.kg)} kg</p>
 <label>Forklift<select value={uretimCekim.arac} disabled={yaz||uretimCekimTekrar} onChange={e=>setUretimCekim(v=>({...v,arac:e.target.value}))}><option value="">Forklift seçin</option>{araclar.filter(a=>a.kullanim_durumu!=='KULLANIM_DISI').map(a=><option key={a.id} value={a.id}>{a.arac_adi}</option>)}</select></label>
 <label>Bu işlemde taşınan balya<input type="number" min="1" step="1" max={uretimKaynak?.balya_adedi??0} value={uretimCekim.balya} disabled={yaz||uretimCekimTekrar} onChange={e=>setUretimCekim(v=>({...v,balya:e.target.value}))}/></label>
 <label>Tartılmış toplam kg<input inputMode="decimal" value={uretimCekim.kg} disabled={yaz||uretimCekimTekrar} onChange={e=>setUretimCekim(v=>({...v,kg:e.target.value}))}/></label>
 <div className="fk-tabs"><button className="fk-primary" disabled={yaz||yuk||(!uretimCekimTekrar&&!uretimKaynak)} onClick={uretimCekimKaydet}>{uretimCekimTekrar?'Aynı işlemi tekrar dene':'Üretim çekimini kaydet'}</button>{!uretimCekimTekrar&&<button disabled={yaz} onClick={()=>setUretimCekim(null)}>Vazgeç</button>}</div></section>}
 <div className="fk-grid">{uretimGorevler.map(g=>{const b=uretimKaynakBul(g);const hat=`${g.yikama_hatti||'—'} / ${g.extruder_hatti||'—'}`;return <article className="fk-card" key={`${g.is_emri_id}-${g.kullanim_id}`}><strong>{g.is_emri_no} · {g.urun_kodu||'—'}</strong><span>Hedef: {hat}</span><span>Amirin atadığı bölge: {g.bolge_adi||'—'}</span><span>{b?`${etiket(b.malzeme_turu)} · ${sayi(b.balya_adedi)} balya · ${sayi(b.kg)} kg`:'Doğrulanmış, kullanılabilir kaynak yok — amire bildirin.'}</span>{b&&<button className="fk-primary" disabled={yaz||yuk||!!uretimCekim} onClick={()=>{setUretimCekimMesaj('');setUretimCekim({emir:g.is_emri_id,kaynak:b.kullanim_id,ad:g.is_emri_no,bolge:b.bolge_adi,tur:b.malzeme_turu,hat,arac:'',balya:'',kg:''})}}>Üretime malzeme çek</button>}</article>})}{!yuk&&!uretimGorevler.length&&<p>Aktif üretim emri bulunamadı.</p>}</div></>}</section>}
</main>
}
