import { useBildirimState } from './csrBildirim.js'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import KayitArsivi from './KayitArsivi.jsx'
import { bakimYenidenAcabilir, bakimGunlukDuzenleyebilir, bakimGunlukTarih, bakimYapanAdi } from '../modules/Bakim/bakimYetki.js'
import { tumArsivKayitlariniGetir } from './arsivVerileri.js'

const bilgi = v => v == null || v === '' ? '—' : String(v)
const tarihSaat = v => { const d=new Date(v); return v && Number.isFinite(d.getTime()) ? d.toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}) : '—' }
const dizi = v => Array.isArray(v) ? v : []
const mudahaleSuresi = r => { const ms=Date.parse(r.mudahale_baslangic)-Date.parse(r.created_at); if(!Number.isFinite(ms)||ms<0)return '—'; const dk=Math.floor(ms/60000); return `${Math.floor(dk/60)} sa ${dk%60} dk` }
const basliklar = {sevkiyat:'Sevkiyat listeleri',sevkiyat_form:'Sevkiyat formları',arsiv:'Kapanan arızalar',gunluk_arsiv:'Günlük bakım kayıtları',kendi_arsiv:'Kapanan arıza bildirimlerim'}
const kayitMetni = values => values.map(bilgi).join(' ')
function Alanlar({fields}) { return <dl>{fields.map(([label,value])=><div key={label} style={{display:'contents'}}><dt>{label}</dt><dd>{bilgi(value)}</dd></div>)}</dl> }
function Tablo({headers,rows}) { return <div className="csr-archive-table"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{bilgi(v)}</td>)}</tr>)}</tbody></table></div> }
function listeFormat(r) {
  return {id:`db-${r.id}`,dbId:r.id,baslik:r.baslik || `${r.musteri||'Müşteri belirtilmedi'} (${dizi(r.seri_nolar).length} BigBag)`,musteri:r.musteri||'',aracPlaka:r.arac_plaka||'',depoNotu:r.depo_notu||'',hazirlayan:r.hazirlayan||'',olusturmaZamani:r.created_at||'',seriNolar:dizi(r.seri_nolar),kalemler:dizi(r.kalemler),toplamKg:Number(r.toplam_kg||0)}
}
function SevkiyatFormDetayi({r}) {
  return <article className="csr-archive-record" id="csr-arsiv-yazdir"><h2>Sevkiyat Formu</h2><Alanlar fields={[[ 'Doküman no',r.dokuman_no],['İlk yayın',r.ilk_yayin_tarihi],['Revizyon',r.revizyon_tarihi_no],['Tarih',r.tarih],['Firma',r.firma],['Sevk adresi',r.sevk_adresi],['Plaka',r.arac_plaka],['Ürün kodu',r.urun_kodu],['Sevki yapan',r.sevki_yapan_personel],['Teslim alan',r.teslim_alan]]}/><h3>Sevkiyat kalemleri</h3><Tablo headers={['Sıra','Ürün','İş emri','Lot no','Üretim / dolum','BigBag','Miktar']} rows={dizi(r.satirlar).map(s=>[s.siraNo,s.urun,s.isEmri,s.lotNo,s.uretimDolumTarihi,s.bigBagNo,s.miktar])}/><h3>Araç kontrolü</h3><Tablo headers={['Madde','Durum','Açıklama']} rows={dizi(r.arac_kontrol).map(s=>[s.madde,s.durum,s.aciklama])}/><h3>Açıklamalar</h3><p>{bilgi(r.aciklamalar)}</p></article>
}
export default function MerkeziArsivKayitlari({hedef,sevkForm,admin,formaAktar,user,onSevkiyatTamamlandi}) {
  const [records,setRecords]=useState([])
  const [busy,setBusy]=useState(true)
  const [hata,setHata]=useBildirimState('')
  const [mesaj,setMesaj]=useBildirimState('')
  const [detay,setDetay]=useState(null)
  const [yenile,setYenile]=useState(0)
  const [sevkiyatBekliyor,setSevkiyatBekliyor]=useState(false)
  const sevkiyatKilidi=useRef(false)
  const sevkiyatTamamlamaYetkisi=[
    '3d563e47-49f5-4738-871f-e27dcf6f3716',
    'ec343d03-cdb8-4bbd-b669-9bcc83ddbc02',
    '46b96ea8-e258-46eb-afcf-3e9a69bf3a49',
    '744f2732-48ce-48ff-9580-c280507fcc10',
    '6b295e4d-585c-441f-acfb-d9f6b4484375',
    '1d17a3a7-f4b6-4ae1-8aed-8741c2cb2675',
    '56def887-4840-400a-9815-cefc09e6687d'
  ].includes(user?.id)
  const sevkiyatTamamla=async r=>{
    if(hedef!=='sevkiyat'||!sevkiyatTamamlamaYetkisi||r.sevkiyat_durumu!=='Hazırlanıyor'||sevkiyatKilidi.current)return
    if(!String(r.musteri||'').trim()||!dizi(r.seri_nolar).length){setMesaj('Müşteri ve BigBag listesi zorunludur.');return}
    if(!window.confirm(`Sevkiyat #${r.id}: ${dizi(r.seri_nolar).length} BigBag, ${r.musteri} müşterisine SATILDI olarak kaydedilecek. Yalnız gerçek sevkiyat için onaylayın. Devam edilsin mi?`))return
    sevkiyatKilidi.current=true;setSevkiyatBekliyor(true);setMesaj('')
    try{
      const {data,error}=await supabase.rpc('csr_sevkiyat_tamamla',{p_liste_id:r.id})
      if(error)throw error
      if(data?.basarili!==true)throw new Error('Sunucu işlemi doğrulayamadı. Yenileyip durumu kontrol edin.')
      setRecords(old=>old.map(x=>x.id===r.id?{...x,sevkiyat_durumu:'Tamamlandı'}:x))
      setYenile(n=>n+1)
      setMesaj(`Sevkiyat tamamlandı: ${data.bigbag_adedi} BigBag stoktan düşüldü.`)
      try{if(onSevkiyatTamamlandi&&!(await onSevkiyatTamamlandi()))setMesaj('Sevkiyat tamamlandı; depo görünümü yenilenemedi. Sayfayı yenileyin.')}catch{setMesaj('Sevkiyat tamamlandı; depo görünümü yenilenemedi. Sayfayı yenileyin.')}
    }catch(e){setMesaj('Sevkiyat işlemi doğrulanamadı: '+(e?.message||'Bilinmeyen hata')+'. Tekrar denemeden önce listeyi yenileyin.');setYenile(n=>n+1)}
    finally{sevkiyatKilidi.current=false;setSevkiyatBekliyor(false)}
  }

  const [aciliyor,setAciliyor]=useState(false)
  const [rutinDuzenleme,setRutinDuzenleme]=useState(null)
  const [rutinKayit,setRutinKayit]=useState(false)
  const yenidenAc=async r=>{
    if(aciliyor||hedef!=='arsiv'||!bakimYenidenAcabilir(user,r)||!window.confirm('Bu arıza yeniden açılacak. Devam edilsin mi?'))return
    setAciliyor(true)
    try{const {data,error}=await supabase.from('bakim_ariza_kayitlari').update({durum:'Açık'}).eq('id',r.id).eq('durum','Kapandı').select('id').maybeSingle();if(error||!data)throw new Error(error?.message||'Kayıt değişmiş veya yetkiniz yok.');setRecords(old=>old.filter(x=>x.id!==r.id));setMesaj('Arıza yeniden açıldı. Açık arızalar ekranından takip edebilirsiniz.')}
    catch(e){setMesaj('Arıza açılamadı: '+e.message)}finally{setAciliyor(false)}
  }
  useEffect(()=>{
    let aktif=true
    setBusy(true);setHata('');setRecords([]);setDetay(null)
    async function oku(){
      try {
        let result
        if(hedef==='sevkiyat') result=await tumArsivKayitlariniGetir('sevkiyat_listeleri')
        else if(hedef==='sevkiyat_form') result=await tumArsivKayitlariniGetir('sevkiyat_formlari')
        else if(hedef==='arsiv') result=await tumArsivKayitlariniGetir('bakim_ariza_kayitlari',q=>q.eq('durum','Kapandı'))
        else if(hedef==='gunluk_arsiv') result=await tumArsivKayitlariniGetir('bakim_gunluk_isler')
        else if(hedef==='kendi_arsiv') result=await supabase.rpc('csr_bakim_kendi_bildirimlerim')
        else throw new Error('Bilinmeyen arşiv')
        if(!aktif)return
        if(result.error)throw result.error
        const rows=dizi(result.data)
        setRecords(hedef==='kendi_arsiv'?rows.filter(r=>r.durum==='Kapandı'):rows)
      }catch{if(aktif)setHata('Kayıtlar yüklenemedi. Erişiminizi kontrol edin veya Yenile ile tekrar deneyin.')}
      finally{if(aktif)setBusy(false)}
    }
    oku();return()=>{aktif=false}
  },[hedef,yenile])
  useEffect(()=>{const temizle=()=>document.documentElement.classList.remove('csr-archive-printing');window.addEventListener('afterprint',temizle);return()=>{window.removeEventListener('afterprint',temizle);temizle()}},[])
  const yazdir=()=>{if(!sevkForm||!detay)return;document.documentElement.classList.add('csr-archive-printing');try{window.print()}catch{document.documentElement.classList.remove('csr-archive-printing');setMesaj('Yazdırma açılamadı.')}}
  const fotoAc=async path=>{if(hedef!=='arsiv'||!path)return;const {data,error}=await supabase.storage.from('bakim-ariza-gorselleri').createSignedUrl(path,3600);if(error)setMesaj('Fotoğraf açılamadı.');else window.open(data.signedUrl,'_blank','noopener,noreferrer')}
  const rutinSil=async id=>{if(hedef!=='gunluk_arsiv'||!admin||!window.confirm('Bu günlük iş kaydını silmek istiyor musunuz?'))return;const {data,error}=await supabase.from('bakim_gunluk_isler').delete().eq('id',id).select('id').maybeSingle();if(error||!data)setMesaj('Kayıt silinemedi veya yetkiniz yok.');else{setRecords(old=>old.filter(r=>r.id!==id));setMesaj('Kayıt silindi.')}}
  const rutinGuncelle=async (event,r)=>{
    event.preventDefault()
    if(rutinKayit||hedef!=='gunluk_arsiv'||!bakimGunlukDuzenleyebilir(user,r)||rutinDuzenleme?.id!==r.id)return
    if(!rutinDuzenleme.baslik.trim()){setMesaj('İş başlığı zorunludur.');return}
    setRutinKayit(true)
    try {
      const {data,error}=await supabase.from('bakim_gunluk_isler').update({baslik:rutinDuzenleme.baslik.trim(),aciklama:rutinDuzenleme.aciklama.trim()}).eq('id',r.id).select('*').maybeSingle()
      if(error||!data)throw new Error(error?.message||'Kayıt bulunamadı veya yetkiniz yok.')
      setRecords(old=>old.map(x=>x.id===r.id?data:x));setRutinDuzenleme(null);setMesaj('Günlük bakım kaydı güncellendi.')
    }catch(e){setMesaj('Kayıt güncellenemedi: '+e.message)}finally{setRutinKayit(false)}
  }
  const kopyala=async r=>{try{const l=listeFormat(r);await navigator.clipboard.writeText([l.baslik,l.musteri,l.aracPlaka,l.seriNolar.join(', '),`${l.toplamKg} kg`].join('\n'));setMesaj('Liste kopyalandı.')}catch{setMesaj('Liste kopyalanamadı.')}}
  const getDate=r=>hedef==='arsiv'||hedef==='kendi_arsiv'?r.kapandi_at||r.created_at:hedef==='sevkiyat_form'?r.tarih||r.created_at:hedef==='gunluk_arsiv'?bakimGunlukTarih(r):r.created_at
  const getGroup=r=>hedef==='sevkiyat'?r.musteri||'Müşteri belirtilmemiş':hedef==='sevkiyat_form'?r.firma||'Firma belirtilmemiş':hedef==='gunluk_arsiv'?bakimYapanAdi(r):hedef==='arsiv'?r.mudahale_eden||'':''
  const searchText=r=>kayitMetni([r.baslik,r.musteri,r.firma,r.arac_plaka,r.hazirlayan,r.depo_notu,r.ekipman,r.konum,r.mudahale_eden,r.ekleyen,r.ekleyen_email,hedef==='gunluk_arsiv'?bakimYapanAdi(r):'',r.aciklama,r.aciklamalar,r.sevki_yapan_personel,r.teslim_alan,r.urun_kodu,r.dokuman_no,...dizi(r.seri_nolar),...dizi(r.satirlar).flatMap(s=>[s.isEmri,s.lotNo,s.bigBagNo,s.urun])])
  function renderRecord(r){
    if(hedef==='sevkiyat_form')return <button className="csr-archive-record" type="button" onClick={()=>setDetay(r)} style={{width:'100%',textAlign:'left',cursor:'pointer'}}><b>{bilgi(r.firma)} · {bilgi(r.arac_plaka)}</b><div>{bilgi(r.tarih)} · {bilgi(r.sevki_yapan_personel)} · Detay ›</div></button>
    if(hedef==='sevkiyat') {const l=listeFormat(r);return <details className="csr-archive-record"><summary>{l.baslik} · {l.seriNolar.length} BigBag</summary><Alanlar fields={[[ 'Müşteri',l.musteri],['Plaka',l.aracPlaka],['Hazırlayan',l.hazirlayan],['Tarih',tarihSaat(l.olusturmaZamani)],['Toplam kg',l.toplamKg.toLocaleString('tr-TR')],['Depo notu',l.depoNotu],['CSR numaraları',l.seriNolar.join(', ')],['Sevkiyat durumu',r.sevkiyat_durumu||'Eski kayıt — doğrulama gerekli'],['Tamamlayan',r.tamamlayan_personel],['Tamamlanma zamanı',tarihSaat(r.tamamlanma_zamani)]]}/><div className="csr-archive-shortcut">{sevkiyatTamamlamaYetkisi&&r.sevkiyat_durumu==='Hazırlanıyor'&&<button type="button" disabled={sevkiyatBekliyor} onClick={()=>sevkiyatTamamla(r)}>{sevkiyatBekliyor?'İşlem yapılıyor…':'Sevkiyatı tamamla'}</button>}<button type="button" onClick={()=>kopyala(r)}>Listeyi kopyala</button>{sevkForm&&<button type="button" onClick={()=>{if(window.confirm('Bu liste sevkiyat formuna aktarılacak. Mevcut form alanları değişebilir. Devam edilsin mi?'))formaAktar(l)}}>Formu bu listeden doldur</button>}</div></details>}
    if(hedef==='gunluk_arsiv')return <details className="csr-archive-record"><summary>{bilgi(r.baslik)} · {bakimGunlukTarih(r).split('-').reverse().join('.')||'Tarihsiz'}</summary><p>{bilgi(r.aciklama)}</p><Alanlar fields={[[ 'Yapan',bakimYapanAdi(r)],['Bakım tarihi',bakimGunlukTarih(r).split('-').reverse().join('.')+(r.bakim_tarihi?'':' (eski kayıt: oluşturma tarihi)')],['Kaydı giren',r.ekleyen||r.ekleyen_email],['Kayıt zamanı',tarihSaat(r.created_at)]]}/>{bakimGunlukDuzenleyebilir(user,r)&&(rutinDuzenleme?.id===r.id?<form onSubmit={e=>rutinGuncelle(e,r)} style={{display:'grid',gap:8,marginTop:12}}><label>İş başlığı<input required value={rutinDuzenleme.baslik} onChange={e=>setRutinDuzenleme(f=>({...f,baslik:e.target.value}))}/></label><label>Açıklama<textarea rows={3} value={rutinDuzenleme.aciklama} onChange={e=>setRutinDuzenleme(f=>({...f,aciklama:e.target.value}))}/></label><div><button type="submit" className="csr-archive-action" disabled={rutinKayit}>Kaydet</button> <button type="button" className="csr-archive-action" disabled={rutinKayit} onClick={()=>setRutinDuzenleme(null)}>Vazgeç</button></div></form>:<button type="button" className="csr-archive-action" disabled={rutinKayit} onClick={()=>setRutinDuzenleme({id:r.id,baslik:r.baslik||'',aciklama:r.aciklama||''})}>Kaydı düzenle</button>)}{admin&&<button type="button" className="csr-archive-action" onClick={()=>rutinSil(r.id)}>Kaydı sil</button>}</details>
    return <details className="csr-archive-record"><summary>{bilgi(r.ekipman)} · Kapandı</summary><Alanlar fields={[[ 'Konum',r.konum],['Öncelik',r.oncelik],['Bildirim',tarihSaat(r.created_at)],['Kapanış',tarihSaat(r.kapandi_at)],...(hedef==='arsiv'?[['Müdahale eden',r.mudahale_eden],['Müdahale başlangıcı',tarihSaat(r.mudahale_baslangic)],['Müdahaleye kadar',mudahaleSuresi(r)],['Kapatan',r.kapatan]]:[])]}/><p>{bilgi(r.aciklama)}</p>{hedef==='arsiv'&&r.mudahale_notu&&<p><b>Müdahale notu:</b> {r.mudahale_notu}</p>}{hedef==='arsiv'&&bakimYenidenAcabilir(user,r)&&<button type="button" className="csr-archive-action" disabled={aciliyor} onClick={()=>yenidenAc(r)}>Arızayı yeniden aç</button>}{hedef==='arsiv'&&r.cozum_aciklamasi&&<p><b>Çözüm açıklaması:</b> {r.cozum_aciklamasi}</p>}{hedef==='arsiv'&&r.kapanis_gorsel_yolu&&<button type="button" className="csr-archive-action" onClick={()=>fotoAc(r.kapanis_gorsel_yolu)}>Kapanış fotoğrafı</button>}{hedef==='arsiv'&&r.gorsel_yolu&&<button type="button" className="csr-archive-action" onClick={()=>fotoAc(r.gorsel_yolu)}>Fotoğrafı aç</button>}</details>
  }
  return <section className="csr-archive-data"><header className="no-print"><h2>{basliklar[hedef]}</h2><button type="button" className="csr-archive-action" onClick={()=>{setMesaj('');setYenile(n=>n+1)}}>Yenile</button></header>{mesaj&&<p role="status">{mesaj}</p>}{busy?<p role="status">Arşiv kayıtları yükleniyor…</p>:hata?<p role="alert">{hata}</p>:detay?<><div className="csr-archive-shortcut no-print"><button type="button" onClick={()=>setDetay(null)}>← Kayıtlara dön</button>{sevkForm&&<button type="button" onClick={yazdir}>Yazdır / PDF</button>}</div><SevkiyatFormDetayi r={detay}/></>:<KayitArsivi records={records} getDate={getDate} getGroup={getGroup} groupLabel={hedef==='sevkiyat'?'Müşteri':hedef==='sevkiyat_form'?'Firma':'Personel'} searchText={searchText} renderRecord={renderRecord}/>}</section>
}
