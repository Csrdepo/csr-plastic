import { useBildirimState } from '../../components/csrBildirim.js'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { vardiyaAnahtari } from '../../components/vardiyaZamani.js'
import { EMIR_DUZENLE_ALANLARI, EMIR_DUZENLE_SECIM, emirDuzenlenebilir, emirDuzenlemeDegerleri, emirDuzenlemePatch, emirDuzenlemeKosullari } from './isEmriDuzenlemeKurallari.js'

export default function IsEmriDuzenle({ uid, onSaved, kartStil, inputStil, etiketStil }) {
  const [acik,setAcik]=useState(false)
  const [liste,setListe]=useState([])
  const [eski,setEski]=useState(null)
  const [deger,setDeger]=useState({})
  const [mesaj,setMesaj]=useBildirimState('')
  const [yukleniyor,setYukleniyor]=useState(false)
  const [kaydediliyor,setKaydediliyor]=useState(false)
  const [yenile,setYenile]=useState(0)
  const kilit=useRef(false)
  const alive=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{
    if (!acik || !uid) return
    let aktif=true
    setYukleniyor(true);setListe([]);setEski(null);setDeger({});setMesaj('')
    const gun=vardiyaAnahtari().gun
    ;(async()=>{
      try {
        const {data,error}=await supabase.from('is_emirleri').select(EMIR_DUZENLE_SECIM)
          .eq('tarih',gun).or('uretim_aktif.eq.true,ayristirma_aktif.eq.true').order('id',{ascending:false})
        if (!aktif) return
        if (error || !Array.isArray(data)) throw Error('Aktif iş emirleri alınamadı.')
        setListe(data.filter(e=>emirDuzenlenebilir(e,gun)))
      } catch(e) { if(aktif)setMesaj(e.message||'İş emirleri alınamadı.') }
      finally { if(aktif)setYukleniyor(false) }
    })()
    return()=>{aktif=false}
  },[acik,uid,yenile])
  const dirty=!!eski && EMIR_DUZENLE_ALANLARI.some(([k])=>String(eski[k]??'')!==String(deger[k]??''))
  function sec(id) {
    if(kilit.current || (dirty&&!window.confirm('Kaydedilmemiş düzenleme var. Vazgeçilsin mi?')))return
    const e=liste.find(x=>String(x.id)===id)||null
    setEski(e);setDeger(e?emirDuzenlemeDegerleri(e):{});setMesaj('')
  }
  function kapat() {
    if(kilit.current || (dirty&&!window.confirm('Kaydedilmemiş düzenleme var. Vazgeçilsin mi?')))return
    setAcik(false);setEski(null);setListe([]);setMesaj('')
  }
  async function kaydet(e) {
    e.preventDefault()
    if(kilit.current||!uid||!eski)return
    let patch
    try {patch=emirDuzenlemePatch(eski,deger,vardiyaAnahtari().gun)}
    catch(err){setMesaj(err.message);return}
    if(!Object.keys(patch).length){setMesaj('Değiştirilen alan yok.');return}
    if(!window.confirm(`${eski.is_emri_no} güncellensin mi? Önceki BigBag ve onaylı formlar değiştirilmez.`))return
    kilit.current=true;setKaydediliyor(true);setMesaj('')
    try {
      const sorgu=emirDuzenlemeKosullari(supabase.from('is_emirleri').update(patch),eski)
      const {data,error}=await sorgu.select(EMIR_DUZENLE_SECIM).maybeSingle()
      if(error)throw Error('İş emri kaydedilemedi. Yetkinizi veya bağlantıyı kontrol edin; yeniden açıp doğrulayın.')
      if(!data||String(data.id)!==String(eski.id))throw Error('Emir değişmiş, kapanmış veya güncelleme yetkisi yok. Yenileyip yeniden seçin.')
      if(alive.current){
        setListe(xs=>xs.map(x=>String(x.id)===String(data.id)?data:x))
        setEski(data);setDeger(emirDuzenlemeDegerleri(data));setMesaj(`✓ ${data.is_emri_no} güncellendi. Açık operatör formunu güvenle kapatıp yeniden açın.`)
      }
      try {await onSaved?.()} catch {if(alive.current)setMesaj(`✓ ${data.is_emri_no} güncellendi. Listeyi yeniden açarak yenileyin.`)}
    } catch(err){if(alive.current)setMesaj(err.message||'Güncelleme sonucu doğrulanamadı. Yenileyin.')}
    finally{kilit.current=false;if(alive.current)setKaydediliyor(false)}
  }
  const btn={padding:'11px',borderRadius:9,border:'none',background:'#0f766e',color:'#fff',fontWeight:800,cursor:'pointer'}
  return <section style={kartStil}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <div><strong style={{color:'#134e4a'}}>Yayımlanmış İş Emirleri</strong><div style={{fontSize:12,color:'#475569'}}>Bugünkü aktif iş emrinin plan bilgilerini düzeltin.</div></div>
      <button type="button" style={btn} disabled={kaydediliyor} onClick={()=>acik?kapat():setAcik(true)}>{acik?'Kapat':'İş Emri Düzenle'}</button>
    </div>
    {acik&&<>
      <div style={{display:'flex',alignItems:'end',gap:8}}>
        <label style={{...etiketStil,flex:1,minWidth:0}}>AKTİF İŞ EMRİ
          <select style={inputStil} disabled={yukleniyor||kaydediliyor} value={eski?String(eski.id):''} onChange={e=>sec(e.target.value)}>
            <option value="">{yukleniyor?'Yükleniyor…':'İş emri seçiniz'}</option>
            {liste.map(x=><option key={x.id} value={String(x.id)}>{x.is_emri_no} · {x.urun_kodu||'–'} · {x.extruder_hatti||x.ayristirma_hatti||'–'}{x.uretim_aktif&&(!x.lazer_filtre_elek_tipi||!x.mesh_filtre_elek_tipi)?' · Filtre eksik':''}</option>)}
          </select>
        </label>
        <button type="button" style={btn} disabled={yukleniyor||kaydediliyor} onClick={()=>{if(!dirty||window.confirm('Kaydedilmemiş düzenleme silinsin mi?'))setYenile(v=>v+1)}}>Yenile</button>
      </div>
      {!yukleniyor&&!liste.length&&!mesaj&&<p style={{fontSize:12,color:'#475569'}}>Bugünün aktif iş emri yok.</p>}
      {eski&&<form onSubmit={kaydet} style={{display:'grid',gap:10}}>
        <div style={{background:'#f1f5f9',padding:10,borderRadius:8,fontSize:12,color:'#334155'}}>
          <strong>{eski.is_emri_no} · {eski.tarih}</strong><div>Ürün: {eski.urun_kodu||'–'} · Hat: {eski.extruder_hatti||'–'} / {eski.yikama_hatti||'–'}</div>
          <div>Üretim LOT: {eski.uretim_lot_no||'–'} · Ayrıştırma LOT: {eski.ayristirma_lot_no||'–'}</div>
          <div>Besleme: {eski.besleme_sekli||'–'} · Dolum: {eski.dolum_tipi||'–'}</div>
          <small>İş emri kimliği, kaynak, LOT, ürün, besleme, dolum, tarih ve hat bu ekranda değiştirilmez.</small>
        </div>
        <fieldset disabled={kaydediliyor} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:10,border:0,padding:0,margin:0,minWidth:0}}>
          {EMIR_DUZENLE_ALANLARI.map(([k,etiket])=><label key={k} style={{...etiketStil,...(k==='not_aciklama'?{gridColumn:'1 / -1'}:{})}}>{etiket}
            {k==='not_aciklama'?<textarea style={inputStil} rows={3} maxLength={2000} value={deger[k]??''} onChange={e=>setDeger(v=>({...v,[k]:e.target.value}))}/>:<input style={inputStil} maxLength={150} required={eski.uretim_aktif&&['lazer_filtre_elek_tipi','mesh_filtre_elek_tipi'].includes(k)} value={deger[k]??''} onChange={e=>setDeger(v=>({...v,[k]:e.target.value}))}/>}
          </label>)}
        </fieldset>
        <small style={{color:'#92400e'}}>Gerçek filtre değişimi üretim sırasında yapılmışsa eski üretim kayıtlarını değiştirmeyin. Bu işlem yayımlanmış planı düzeltir; geçmiş kayıtlar korunur.</small>
        <button type="submit" style={btn} disabled={kaydediliyor||!dirty}>{kaydediliyor?'Kaydediliyor…':'İş Emrini Güncelle'}</button>
      </form>}
      {mesaj&&<div role="status" style={{fontSize:13,color:mesaj.startsWith('✓')?'#166534':'#b91c1c'}}>{mesaj}</div>}
    </>}
  </section>
}
