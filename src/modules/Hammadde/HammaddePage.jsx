import { useBildirimState } from '../../components/csrBildirim.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { stokRpc, bugun, sayi, TUR, CINS, ORAN } from './hammaddeService'
import { supabase } from '../../supabaseClient'
import KaliteOnayPanel from './KaliteOnayPanel.jsx'
import './HammaddePage.css'
import TeslimPanel,{tahminiKg} from './TeslimPanel.jsx'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import KabulEtiketi from './KabulEtiketi.jsx'

const bosTedarikci = () => ({p_id:null,p_firma:'',p_kisaltma:'',p_mensei:'',p_aktif:true})
const bosKabul = () => ({p_tedarikci_id:'',p_giris_tarihi:bugun(),p_kantar_fis_no:'',p_yurtdisi:false,p_konteyner_no:'',p_hammadde_cinsi:'',p_oran:'',p_net_kg:'',p_balya_adedi:'',p_karar:'KABUL',p_bolge_ids:[],p_aciklama:'',p_siparis_no:'',p_arac_plaka:'',p_mensei:'',p_nakliye_firmasi:'',p_navlun_tipi:''})
const alanlar = [['p_siparis_no','Sipariş no'],['p_arac_plaka','Araç plakası'],['p_mensei','Menşei'],['p_nakliye_firmasi','Nakliye firması'],['p_navlun_tipi','Navlun tipi']]
function Alan({etiket, children}) { return <label className="hs-alan"><span>{etiket}</span>{children}</label> }
const turEtiketi = v => v === 'HAM' ? 'HAM MADDE' : v
function Secenek({deger,degistir,liste,bos='Seçiniz',zorunlu=false}) { return <select value={deger ?? ''} required={zorunlu} onChange={e=>degistir(e.target.value)}><option value="">{bos}</option>{liste.map(v=><option key={v} value={v}>{turEtiketi(v)}</option>)}</select> }
function BolgeKart({b}) { return <article className="hs-bolge"><div className="hs-satir"><strong>{b.bolge_adi}</strong><span className={'hs-durum '+(!b.aktif?'hs-pasif':b.durum==='BOŞ'?'hs-bos':b.durum==='DOLU'?'hs-dolu':'hs-bekliyor')}>{!b.aktif?'PASİF':b.durum}</span></div><small>{turEtiketi(b.malzeme_turu || b.sabit_tur || 'ESNEK BÖLGE')}</small>{b.lot_no && <><b className="hs-lot">{b.lot_no}</b><small>{b.hammadde_cinsi} · {b.oran}</small></>}{b.kullanim_id && <div className="hs-satir"><span>{sayi(b.balya_adedi)} balya</span>{b.malzeme_turu==='HAM'?<span>{b.daginik_malzeme?'Dağınık var':'Dağınık yok'}</span>:<span>{sayi(b.kg)} kg</span>}</div>}{b.arac_plaka && <small>Araç: {b.arac_plaka}</small>}</article> }

const sahaSirala = (a,b) => String(a.bolge_adi).localeCompare(String(b.bolge_adi),'tr-TR',{numeric:true,sensitivity:'base'})
const sahaTurler = [['bos','Boş'],['ham','Hammadde'],['ara','Ara şeffaf'],['bal','Bal köpüğü'],['renk','Renkli'],['bekle','İşlem bekliyor'],['pasif','Pasif'],['diger','Diğer / tür belirsiz']]
function sahaRenk(b) {
  if (!b.aktif) return 'pasif'
  if (b.durum==='BOŞ') return 'bos'
  if (b.durum!=='DOLU') return 'bekle'
  return ({HAM:'ham',ARAŞEFFAF:'ara',BALKÖPÜĞÜ:'bal',RENKLİ:'renk'})[b.malzeme_turu] || 'diger'
}
function SahaHaritasi({bolgeler,arsiv}) {
  const [secili,setSecili] = useState(null)
  const sirali = [...bolgeler].sort(sahaSirala)
  const gruplar = new Map()
  for (const b of sirali) {
    const g = String(b.bolge_adi).match(/^\d+/)?.[0] || 'Diğer'
    if (!gruplar.has(g)) gruplar.set(g,[])
    gruplar.get(g).push(b)
  }
  const b = sirali.find(x=>x.bolge_id===secili) || null
  const kabul = b?.lot_no ? arsiv.find(x=>x.lot_no===b.lot_no) : null
  return <div className="hs-saha-wrap">
    <div className="hs-saha-legend" aria-label="Bölge renkleri">{sahaTurler.map(([k,ad])=><span key={k}><i className={'hs-saha-renk hs-saha-'+k}/>{ad}</span>)}</div>
    <div className="hs-saha-map" aria-label="Numaraya göre gruplandırılmış stok bölgeleri">
      {[...gruplar].map(([g,items])=><section key={g} className={'hs-saha-grup'+(items.length>4?' hs-saha-genis':'')}>
        <div className="hs-saha-grupbaslik"><strong>{g==='Diğer'?g:'BÖLGE '+g}</strong><span>{items.filter(x=>x.aktif&&x.durum==='DOLU').length}/{items.filter(x=>x.aktif).length} dolu</span></div>
        <div className="hs-saha-hucreler">{items.map(x=><button type="button" key={x.bolge_id} className={'hs-saha-hucre hs-saha-'+sahaRenk(x)} aria-pressed={b?.bolge_id===x.bolge_id} title={x.bolge_adi+' · '+(!x.aktif?'PASİF':x.durum)} onClick={()=>setSecili(x.bolge_id)}>
          <strong>{x.bolge_adi}</strong><span>{!x.aktif?'PASİF':x.durum==='DOLU'?turEtiketi(x.malzeme_turu)||'DOLU':x.durum}</span>{x.aktif&&x.durum==='BOŞ'&&<small>0 kg · 0 balya</small>}{x.aktif&&x.durum==='DOLU'&&<small>{sayi(x.balya_adedi)} balya · {x.malzeme_turu==='HAM'?tahminiKg(x.kalan_tahmini_kg):`${sayi(x.kg)} kg`}</small>}
        </button>)}</div>
      </section>)}
    </div>
    {b?<section className="hs-saha-detay" aria-live="polite"><div className="hs-satir"><h2>Bölge {b.bolge_adi}</h2><button type="button" className="hs-ikincil" onClick={()=>setSecili(null)}>Kapat</button></div>
      <dl>{[['Durum',b.aktif?b.durum:'PASİF'],['Malzeme',turEtiketi(b.malzeme_turu||b.sabit_tur||'ESNEK BÖLGE')],['LOT',b.lot_no],['Hammadde cinsi',b.hammadde_cinsi],['Oran',b.oran],['Bölge kilosu',b.durum==='BOŞ'?'0 kg':b.malzeme_turu==='HAM'?tahminiKg(b.kalan_tahmini_kg):b.kg==null?null:sayi(b.kg)+' kg'],['Ortalama balya kg',b.malzeme_turu==='HAM'?tahminiKg(b.ortalama_balya_kg):null],['Balya adedi',b.balya_adedi==null?null:sayi(b.balya_adedi)],['Dağınık malzeme',b.malzeme_turu==='HAM'&&b.kullanim_id? (b.daginik_malzeme?'Var':'Yok'):null],['Araç plakası',b.arac_plaka],['Tedarikçi',b.firma_adi||kabul?.firma_adi],['Mal kabul tarihi',b.giris_tarihi||kabul?.giris_tarihi]].map(([ad,v])=><div key={ad}><dt>{ad}</dt><dd>{v??'—'}</dd></div>)}</dl>
      <p className="hs-not">Ham madde kg değerleri tahminidir. Dağınık malzeme ağırlığı bilinmiyorsa kg belirsiz gösterilir.</p>
    </section>:<p className="hs-not hs-saha-ipucu">LOT ve stok ayrıntıları için bir bölgeye tıklayın.</p>}
    <p className="hs-not">Numaraya göre gruplandırılmış görünüm; fiziksel saha krokisi değildir.</p>
  </div>
}

export default function HammaddePage({yetki, baslangic}) {
  // V8G8: kalite rolü (bekleyen listesi açılırsa) Kalite onayı sekmesini görür; son onay yetkilileri kalite onaylarını izler.
  const [kaliteSayi,setKaliteSayi] = useState(null)
  useEffect(()=>{let aktif=true;supabase.rpc('csr_mkk_liste',{p_mod:'BEKLEYEN'}).then(({data,error})=>{if(aktif&&!error&&Array.isArray(data))setKaliteSayi(data.length)}).catch(()=>{});return()=>{aktif=false}},[])
  const kaliteRol = kaliteSayi!==null
  const [sekme,setSekme] = useState(baslangic || (yetki.saha?'saha':'arsiv'))
  const [bolgeler,setBolgeler] = useState([]), [tedarikciler,setTedarikciler] = useState([]), [arsiv,setArsiv] = useState([])
  const [filtre,setFiltre] = useState({p_baslangic:bugun().slice(0,7)+'-01',p_bitis:bugun()})
  const [sorgu,setSorgu] = useState(filtre), [arama,setArama] = useState(''), [durum,setDurum] = useState('')
  const [ted,setTed] = useState(bosTedarikci), [kabul,setKabul] = useState(bosKabul), [bolge,setBolge] = useState({p_ad:'',p_sabit_tur:''})
  const [etiketAcik,setEtiketAcik] = useState(false)
  const [detay,setDetay] = useState(null), [yukleniyor,setYukleniyor] = useState(true), [mesaj,setMesaj] = useBildirimState(''), [hata,setHata] = useBildirimState(''), [yaziyor,setYaziyor] = useState(false)
  const kilit = useRef(false), nesil = useRef(0), mounted = useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;nesil.current++}},[])
  const yenile = useCallback(async()=>{
    const n=++nesil.current;setYukleniyor(true);setHata('')
    const isler=[['arşiv','mal_kabulleri_balyali_oku',{...sorgu,p_limit:100,p_onceki_id:null},setArsiv]]
    if(yetki.kabul||yetki.tedarikci)isler.push(['tedarikci','tedarikciler_oku',{},setTedarikciler])
    if(yetki.saha)isler.push(['stok bölgeleri','bolgeler_agirlikli_oku',{},setBolgeler])
    const r=await Promise.allSettled(isler.map(([,ad,p])=>stokRpc(ad,p)))
    if(!mounted.current||n!==nesil.current)return
    const hatalar=[];r.forEach((x,i)=>{if(x.status==='fulfilled')isler[i][3](Array.isArray(x.value)?x.value:[]);else{isler[i][3]([]);hatalar.push(isler[i][0]+': '+x.reason.message)}})
    setHata(hatalar.join(' | '));setYukleniyor(false)
  },[sorgu,yetki.saha,yetki.kabul,yetki.tedarikci])
  useEffect(()=>{yenile()},[yenile])
  async function kaydet(ad,p,sonra,bildirim='İşlem kaydedildi.') {
    if(kilit.current||yukleniyor)return;kilit.current=true;setYaziyor(true);setHata('');setMesaj('')
    try{await stokRpc(ad,p);if(mounted.current){sonra?.();setMesaj(bildirim);await yenile()}}
    catch(e){if(mounted.current)setHata(e.message+' — Sonucu doğrulamadan tekrar kayıt göndermeyin. Yenile ile kontrol edin.')}
    finally{kilit.current=false;if(mounted.current)setYaziyor(false)}
  }
  // CSR module exit: filters are not edits; actual unsaved forms are protected.
  useEffect(()=>{
    const check=e=>{e.detail.push(()=>{
      if(kilit.current)return false;
      return JSON.stringify(kabul)===JSON.stringify(bosKabul()) &&
        JSON.stringify(ted)===JSON.stringify(bosTedarikci()) &&
        JSON.stringify(bolge)===JSON.stringify({p_ad:'',p_sabit_tur:''});
    })};
    window.addEventListener('csr:before-module-exit',check);
    return()=>window.removeEventListener('csr:before-module-exit',check);
  });
  const sec = (k,v)=>setKabul(o=>({...o,[k]:v}))
  const tsec = (k,v)=>setTed(o=>({...o,[k]:v}))
  const bosBolgeler=bolgeler.filter(b=>b.aktif&&b.durum==='BOŞ'&&(!b.sabit_tur||b.sabit_tur==='HAM'))
  const gosterilen=bolgeler.filter(b=>(!durum||b.durum===durum)&&[b.bolge_adi,b.lot_no,b.malzeme_turu,b.sabit_tur,turEtiketi(b.malzeme_turu),turEtiketi(b.sabit_tur)].some(x=>(x||'').toLocaleLowerCase('tr-TR').includes(arama.toLocaleLowerCase('tr-TR'))))
  const sekmeler=[...(yetki.saha?[['saha','Stok Sahası'],['teslim','Teslim Takibi']]:[]),...(yetki.kabul?[['kabul','Mal Kabul']]:[]),...(yetki.bolge?[['bolge','Bölge Yönetimi']]:[]),['arsiv','Mal Kabul Arşivi'],...(kaliteRol?[['kalite',`Kalite onayı${kaliteSayi?` (${kaliteSayi})`:''}`]]:yetki.onay?[['kalite','Kalite onayları']]:[]),...(yetki.tedarikci?[['tedarikci','Tedarikçiler']]:[])]
  const pasif=yaziyor||yukleniyor
  return <main className="hs-page">
    <div className="hs-baslik"><div><h1>Hammadde Stok</h1><p>Mal kabul, LOT ve fiziksel stok yönetimi</p></div><button className="hs-ikincil" disabled={pasif} onClick={yenile}>↻ Yenile</button></div>
    <nav className="hs-tabs csr-sekme-bar" aria-label="Hammadde menüsü">{sekmeler.map(([k,ad])=><button key={k} aria-pressed={sekme===k} className={sekme===k?'secili':''} onClick={()=>{setSekme(k);setDetay(null)}}>{ad}</button>)}</nav>
    {hata&&<div role="alert" className="hs-hata">{hata}</div>}{mesaj&&<div role="status" className="hs-mesaj">{mesaj}</div>}{yukleniyor&&<p role="status">Veriler yükleniyor…</p>}
    {sekme==='saha'&&yetki.saha&&<><div className="hs-ozet">{[['Aktif bölge',bolgeler.filter(b=>b.aktif).length],['Boş bölge',bolgeler.filter(b=>b.aktif&&b.durum==='BOŞ').length],['Dolu bölge',bolgeler.filter(b=>b.aktif&&b.durum==='DOLU').length],['İşlem bekleyen',bolgeler.filter(b=>b.aktif&&!['BOŞ','DOLU'].includes(b.durum)).length]].map(([ad,n])=><div key={ad}><small>{ad}</small><strong>{yukleniyor||hata.includes('stok bölgeleri:')?'—':n}</strong></div>)}</div><div className="hs-filtre"><input placeholder="Bölge, LOT veya malzeme ara" aria-label="Stok bölgesi ara" value={arama} onChange={e=>setArama(e.target.value)}/><Secenek deger={durum} degistir={setDurum} liste={['BOŞ','REZERVE','İNDİRİLİYOR','ONAY BEKLİYOR','DOLU']} bos="Tüm durumlar"/></div>{!yukleniyor&&!hata.includes('stok bölgeleri:')&&gosterilen.length>0&&<SahaHaritasi bolgeler={gosterilen} arsiv={arsiv}/>}{!yukleniyor&&!gosterilen.length&&!hata&&<p className="hs-bosmetin">{bolgeler.length?'Filtreye uygun bölge yok.':'Henüz stok bölgesi tanımlanmamış. Gerçek bölge isimleri Bölge Yönetimi üzerinden girilecek.'}</p>}</>}
    {sekme==='kalite'&&(kaliteRol||yetki.onay)&&<KaliteOnayPanel kalite={kaliteRol} onSayi={setKaliteSayi}/>}
    {sekme==='teslim'&&yetki.saha&&<TeslimPanel mod="amir" onChange={yenile}/>}
    {sekme==='bolge'&&yetki.bolge&&<section className="hs-panel"><FormBaslik no="HMD.FR.002" /><h2>Yeni stok bölgesi</h2><form onSubmit={e=>{e.preventDefault();kaydet('bolge_ekle',{...bolge,p_sabit_tur:bolge.p_sabit_tur||null},()=>setBolge({p_ad:'',p_sabit_tur:''}))}}><fieldset disabled={pasif}><div className="hs-formgrid"><Alan etiket="Bölge adı"><input required value={bolge.p_ad} onChange={e=>setBolge(o=>({...o,p_ad:e.target.value}))}/></Alan><Alan etiket="Sabit malzeme türü"><Secenek deger={bolge.p_sabit_tur} degistir={v=>setBolge(o=>({...o,p_sabit_tur:v}))} liste={TUR} bos="ESNEK BÖLGE"/></Alan></div><button className="hs-birincil">Bölge ekle</button></fieldset></form><div className="hs-grid">{bolgeler.map(b=><BolgeKart key={b.bolge_id} b={b}/>)}</div><p className="hs-not">Mevcut bölgelerin tür değişikliği ve pasife alma sonraki güvenlik paketinde açılacak.</p></section>}
    {sekme==='tedarikci'&&yetki.tedarikci&&<section className="hs-panel"><FormBaslik no="HMD.FR.003" /><h2>{ted.p_id?'Tedarikçiyi düzenle':'Yeni tedarikçi'}</h2><form onSubmit={e=>{e.preventDefault();kaydet('tedarikci_kaydet',{...ted,p_kisaltma:ted.p_kisaltma.trim().toUpperCase()},()=>setTed(bosTedarikci()))}}><fieldset disabled={pasif}><div className="hs-formgrid"><Alan etiket="Firma adı"><input required value={ted.p_firma} onChange={e=>tsec('p_firma',e.target.value)}/></Alan><Alan etiket="LOT firma kısaltması"><input required pattern="[A-Za-z0-9]+" value={ted.p_kisaltma} onChange={e=>tsec('p_kisaltma',e.target.value)}/></Alan><Alan etiket="Menşei"><input value={ted.p_mensei||''} onChange={e=>tsec('p_mensei',e.target.value)}/></Alan><label className="hs-check"><input type="checkbox" checked={ted.p_aktif} onChange={e=>tsec('p_aktif',e.target.checked)}/> Aktif tedarikçi</label></div><button className="hs-birincil">Kaydet</button> <button type="button" className="hs-ikincil" onClick={()=>setTed(bosTedarikci())}>Temizle</button></fieldset></form><div className="hs-tablewrap"><table><thead><tr><th>Firma</th><th>Kısaltma</th><th>Menşei</th><th>Durum</th><th></th></tr></thead><tbody>{tedarikciler.map(t=><tr key={t.id}><td>{t.firma_adi}</td><td>{t.kisaltma}</td><td>{t.mensei||'—'}</td><td>{t.aktif?'Aktif':'Pasif'}</td><td><button className="hs-ikincil" disabled={pasif} onClick={()=>setTed({p_id:t.id,p_firma:t.firma_adi,p_kisaltma:t.kisaltma,p_mensei:t.mensei,p_aktif:t.aktif})}>Düzenle</button></td></tr>)}</tbody></table></div>{!tedarikciler.length&&!yukleniyor&&!hata&&<p>Henüz tedarikçi yok.</p>}</section>}
    {sekme==='kabul'&&yetki.kabul&&<section className="hs-panel"><FormBaslik no="HMD.FR.001" /><h2>Yeni mal kabul</h2><form onSubmit={e=>{e.preventDefault();if(kabul.p_karar!=='RET'&&(!kabul.p_bolge_ids.length||kabul.p_bolge_ids.some(id=>!bosBolgeler.some(b=>b.bolge_id===id)))){setHata('En az bir uygun boş bölge seçilmeli.');return}if(!/^\d+$/.test(kabul.p_balya_adedi)||!Number.isSafeInteger(Number(kabul.p_balya_adedi))||Number(kabul.p_balya_adedi)>2147483647){setHata('Geçerli balya adedi girin.');return}kaydet('mal_kabul_balyali_ac',{...kabul,p_balya_adedi:Number(kabul.p_balya_adedi),p_tedarikci_id:Number(kabul.p_tedarikci_id),p_net_kg:Number(kabul.p_net_kg),p_konteyner_no:kabul.p_yurtdisi?kabul.p_konteyner_no:null,p_siparis_no:kabul.p_yurtdisi?(kabul.p_siparis_no||'').trim():null,p_bolge_ids:kabul.p_karar==='RET'?[]:kabul.p_bolge_ids},()=>{setKabul(bosKabul());setSekme('arsiv')},kabul.p_yurtdisi?'Mal kabul kaydedildi. LOT sunucuda oluşturuldu.':'Mal kabul kaydedildi. LOT ve sipariş no sunucuda verildi (arşivde görünür).')}}><fieldset disabled={pasif}><div className="hs-formgrid"><Alan etiket="Tedarikçi"><select required value={kabul.p_tedarikci_id} onChange={e=>sec('p_tedarikci_id',e.target.value)}><option value="">Seçiniz</option>{tedarikciler.filter(t=>t.aktif).map(t=><option key={t.id} value={t.id}>{t.firma_adi} ({t.kisaltma})</option>)}</select></Alan><Alan etiket="Giriş tarihi"><input type="date" required max={bugun()} value={kabul.p_giris_tarihi} onChange={e=>sec('p_giris_tarihi',e.target.value)}/></Alan><Alan etiket="Kantar fiş no"><input required value={kabul.p_kantar_fis_no} onChange={e=>sec('p_kantar_fis_no',e.target.value)}/></Alan><Alan etiket="Net kantar kg"><input type="number" required min="0.001" step="0.001" value={kabul.p_net_kg} onChange={e=>sec('p_net_kg',e.target.value)}/></Alan><Alan etiket="Balya adedi"><input type="number" required min="0" max="2147483647" step="1" value={kabul.p_balya_adedi} onChange={e=>sec('p_balya_adedi',e.target.value)}/></Alan><Alan etiket="Hammadde cinsi"><Secenek zorunlu deger={kabul.p_hammadde_cinsi} degistir={v=>sec('p_hammadde_cinsi',v)} liste={CINS}/></Alan><Alan etiket="Oran"><Secenek zorunlu deger={kabul.p_oran} degistir={v=>sec('p_oran',v)} liste={ORAN}/></Alan>{alanlar.map(([k,ad])=>k==='p_siparis_no'?<Alan key={k} etiket={kabul.p_yurtdisi?'Sipariş no (yurt dışı, elle)':'Sipariş no'}>{kabul.p_yurtdisi?<input required maxLength={100} value={kabul[k]} onChange={e=>sec(k,e.target.value)} placeholder="Yurt dışı sipariş no"/>:<input disabled value="" placeholder="Otomatik verilir (1, 2, 3 …)"/>}</Alan>:<Alan key={k} etiket={ad}><input value={kabul[k]} onChange={e=>sec(k,e.target.value)}/></Alan>)}<label className="hs-check"><input type="checkbox" checked={kabul.p_yurtdisi} onChange={e=>sec('p_yurtdisi',e.target.checked)}/> Yurt dışı giriş</label>{kabul.p_yurtdisi&&<Alan etiket="Konteyner no"><input required value={kabul.p_konteyner_no} onChange={e=>sec('p_konteyner_no',e.target.value)}/></Alan>}<Alan etiket="Karar"><Secenek zorunlu deger={kabul.p_karar} degistir={v=>{sec('p_karar',v);if(v==='RET')sec('p_bolge_ids',[])}} liste={['KABUL','ŞARTLI KABUL','RET']}/></Alan></div><Alan etiket={kabul.p_karar==='KABUL'?'Açıklama':'Gerekçe (zorunlu)'}><textarea required={kabul.p_karar!=='KABUL'} value={kabul.p_aciklama} onChange={e=>sec('p_aciklama',e.target.value)}/></Alan>{kabul.p_karar!=='RET'&&<><h3>Rezervasyon yapılacak bölgeler</h3><div className="hs-secimler">{bosBolgeler.map(b=><label key={b.bolge_id} className="hs-check"><input type="checkbox" checked={kabul.p_bolge_ids.includes(b.bolge_id)} onChange={e=>setKabul(o=>({...o,p_bolge_ids:e.target.checked?[...o.p_bolge_ids,b.bolge_id]:o.p_bolge_ids.filter(x=>x!==b.bolge_id)}))}/>{b.bolge_adi}</label>)}</div>{!bosBolgeler.length&&<p>Uygun boş ham stok bölgesi bulunmuyor.</p>}</>}<p className="hs-not">LOT numarası sunucu tarafından oluşturulur. Kabul edilen malzeme indirme ve son onaydan sonra kullanıma açılır.</p><button className="hs-birincil" disabled={pasif||!tedarikciler.some(t=>t.aktif)||(kabul.p_karar!=='RET'&&!bosBolgeler.length)}>Mal kabul kaydet</button></fieldset></form></section>}
    {sekme==='arsiv'&&<section className="hs-panel"><h2>Mal kabul arşivi</h2><form className="hs-filtre" onSubmit={e=>{e.preventDefault();setDetay(null);setSorgu({...filtre})}}><Alan etiket="Başlangıç"><input type="date" required value={filtre.p_baslangic} onChange={e=>setFiltre(o=>({...o,p_baslangic:e.target.value}))}/></Alan><Alan etiket="Bitiş"><input type="date" required min={filtre.p_baslangic} value={filtre.p_bitis} onChange={e=>setFiltre(o=>({...o,p_bitis:e.target.value}))}/></Alan><button className="hs-birincil" disabled={pasif}>Sorgula</button></form><p className="hs-not">Son 100 kayıt gösterilir. Daha eski kayıtlar için tarih aralığını daraltın.</p><div className="hs-tablewrap"><table><thead><tr><th>LOT</th><th>Sipariş no</th><th>Firma</th><th>Tarih</th><th>Net kg</th><th>Balya adedi</th><th>Karar / Durum</th><th>İşlem</th></tr></thead><tbody>{arsiv.map(m=><tr key={m.id}><td>{m.lot_no}</td><td>{m.siparis_no||'—'}</td><td>{m.firma_adi}</td><td>{m.giris_tarihi}</td><td>{sayi(m.net_kg)}</td><td>{sayi(m.kabul_balya_adedi)}</td><td>{m.karar}<br/>{m.durum}</td><td><button className="hs-ikincil" onClick={()=>{setEtiketAcik(false);setDetay(m)}}>Detay</button>{yetki.onay&&(m.durum==='İNDİRİLDİ'||(m.karar==='RET'&&m.durum==='BEKLİYOR'))&&<button className="hs-birincil" disabled={pasif} onClick={()=>{if(window.confirm(m.lot_no+' için son onayı veriyor musunuz?'))kaydet('mal_kabul_onayla',{p_mal_kabul_id:m.id},()=>setDetay(null),'Mal kabul onaylandı.')}}>Son onay</button>}</td></tr>)}</tbody></table></div>{!arsiv.length&&!yukleniyor&&!hata&&<p>Seçilen tarihlerde kayıt yok.</p>}{detay&&<div className="hs-detay"><div className="hs-satir"><h3>{detay.lot_no}</h3><div style={{display:'flex',gap:8}}>{detay.karar!=='RET'&&<button className="hs-ikincil" onClick={()=>setEtiketAcik(v=>!v)}>🏷 Kabul etiketi (KYS.FR.012)</button>}<button className="hs-ikincil no-print" onClick={()=>window.print()}>Yazdır</button><button className="hs-ikincil" onClick={()=>{setEtiketAcik(false);setDetay(null)}}>Kapat</button></div></div>{etiketAcik&&detay.karar!=='RET'&&<KabulEtiketi malKabul={detay} bolgeler={bolgeler} kapat={()=>setEtiketAcik(false)} />}<dl>{[['Firma','firma_adi'],['Giriş tarihi','giris_tarihi'],['Kantar fişi','kantar_fis_no'],['Konteyner','konteyner_no'],['Cins','hammadde_cinsi'],['Oran','oran'],['Net kg','net_kg'],['Balya adedi','kabul_balya_adedi'],...alanlar.map(([k,v])=>[v,k.slice(2)]),['Karar','karar'],['Durum','durum'],['Açıklama','aciklama'],['Oluşturan','olusturan'],['Onaylayan','onaylayan']].map(([ad,k])=><div key={k}><dt>{ad}</dt><dd>{detay[k]??'—'}</dd></div>)}</dl></div>}</section>}
  </main>
}
