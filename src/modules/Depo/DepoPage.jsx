import { useBildirimState } from '../../components/csrBildirim.js'
import KameraCekim from '../../components/KameraCekim.jsx'
import AraSiloDepo from '../../components/AraSiloDepo.jsx'
import AlanEtiketi from '../../components/AlanEtiketi.jsx'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { gorunurYenileme } from '../../components/gorunurYenileme.js'
const UrunGrafigi = lazy(() => import('./DepoGrafikleri.jsx').then(m=>({default:m.UrunGrafigi})))
const DurumGrafigi = lazy(() => import('./DepoGrafikleri.jsx').then(m=>({default:m.DurumGrafigi})))
import BigBagYonetim from '../../components/BigBagYonetim.jsx'
import { B5_AKTIF, b5Rpc } from '../../components/bigbagB5.js'
import { CSR_URETIM_PILOT } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
// QR cuval aciksa ara urun cuvallari (eski acik cuvallar dahil) Uretim > QR Cuval'da yonetilir; depo yalniz Fiziksel Teslim'de bolge verir.
const QR_CUVAL_ACIK = !CSR_URETIM_PILOT && import.meta.env.VITE_CSR_QR_CUVAL === '1'

// Depo ekranının sunum katmanı. Veri/oturum denetleyicisi App.jsx içinde kalır.
export default function DepoPage({ context, onStockRefresh }) {
  const printLock=useRef(false)
  const [printBusy,setPrintBusy]=useState(false)
  const [printError,setPrintError]=useBildirimState('')
  const [labelRefresh,setLabelRefresh]=useState(0)
  const {
    depoIzin, depoDurumIzni, depoGeriAlmaIzni, geriAlmaAc, geriAlmaKayit, setGeriAlmaKayit, geriAlmaGerekce, setGeriAlmaGerekce, geriAlmaBekliyor, geriAlmaKaydet,
    DURUM_RENKLERI,
    HAMMADDE_KAYNAKLARI,
    HAT_SECENEKLERI,
    MUSTERI_LISTESI,
    
    URUN_KODLARI,
    aciklama,
    agromelStok,
    aktifFiltreEtiketleri,
    aktifKullaniciAdi,
    aktifListeBasligi,
    arama,
    backFlushFiltre, lazerFiltre, setLazerFiltre, filtreMesaj, numuneTekrarYukle, yeniBigBagKaydediliyor, detayBigBagKaydediliyor,
    bigbagBolgesi,
    bosSevkiyatFormuOlustur,
    bugunTarih,
    buyukGorsel,
    depoStok,
    detayGecmisi,
    detayGorselSecildi, detayAnalizGorseliSecildi, analizTekrarYukle,
    detayGuncelle,
    detayKayit,
    durum,
    durumButonStil,
    durumDegisikligiYonet,
    durumPastaVerisi,
    filtreSayim,
    filtrelenmisKayitlar,
    formTekliCsrEkle,
    genelFiltreliKayitlar,
    gorunenHepsiSecili,
    gorunenlerinTumunuSecVeyaKaldir,
    gunlukIsEmirleri,
    gunlukIsEmirleriniTemizle,
    gunlukIsEmriEkle,
    gunlukIsEmriSil,
    gunlukIsEmriYukleniyor,
    hatSecimi,
    hizliSayimDegistir,
    hizliSayimModu,
    inputStil,
    isEmri,
    kartGrubunaGit,
    kayitSil,
    kayitTarihiniAl,
    kayitliListedenSevkiyatFormunuDoldur,
    kayitliSevkiyatListeleri,
    kayitliSevkiyatListeleriniGetir,
    kaynak,
    kilitliInputStil,
    kopyalandiBilgi,
    kulOrani,
    labYetkisiVar,
    labelStil,
    listeKayitDurumu,
    manuelCsrArama,
    manuelCsrSorgula,
    manuelIsEmriMesaj,
    meltFlowIndex,
    miktar,
    miniInputStil,
    modalMusteri,
    modalSatisTarihi,
    musteri,
    numuneGorsel,
    qrLinkiOlustur,
    qrSayimModu,
    rLdpeKodNormalizeEt,
    referansSeri,
    satilanStok,
    satisBilgisiKaydet,
    satisModaliKayit,
    satisTarihi,
    sayilmamisGrupKayitlari,
    sayilmamisToplamKg,
    sayilmisGrupKayitlari,
    sayilmisToplamKg,
    sayimDurumu,
    seciliEtiket,
    seciliHazirListeId,
    seciliListeFiltre,
    seciliSevkiyatIdler,
    seciliSevkiyatKayitlari,
    seciliSevkiyatToplamKg,
    sekme,
    setAciklama,
    setArama,
    setBackFlushFiltre,
    setBigbagBolgesi,
    setBuyukGorsel,
    setDetayKayit,
    setDurum,
    setFiltreSayim,
    setFormTekliCsrEkle,
    setHatSecimi,
    setHizliSayimModu,
    setIsEmri,
    setKaynak,
    setKulOrani,
    setManuelCsrArama,
    setManuelIsEmriMesaj,
    setMeltFlowIndex,
    setMiktar,
    setModalMusteri,
    setModalSatisTarihi,
    setMusteri,
    setNumuneGorsel,
    setQrSayimModu,
    setReferansSeri,
    setSatisModaliKayit,
    setSatisTarihi,
    setSayimDurumu,
    setSeciliEtiket,
    setSeciliHazirListeId,
    setSeciliListeFiltre,
    setSeciliSevkiyatIdler,
    setSekme,
    setSevkiyatAracPlaka,
    setSevkiyatFormu,
    setSevkiyatMesaji,
    setSevkiyatModalAcik,
    setSevkiyatMusteriNotu,
    setSevkiyatNot,
    setSonSayimBildirimi,
    setUretimTarihi,
    setUrunKodu,
    sevkiyatAracPlaka,
    sevkiyatFormu,
    sevkiyatFormunuKaydet,
    sevkiyatKaydediliyor,
    sevkiyatKontrolGuncelle,
    sevkiyatListesiniKaydet,
    sevkiyatMesaji,
    sevkiyatMetniKopyala,
    sevkiyatModalAcik,
    sevkiyatMusteriNotu,
    sevkiyatNot,
    sevkiyatSatirGuncelle,
    sevkiyatSecimDegistir,
    sevkiyatYetkisiVar,
    sonSayimBildirimi,
    tekliCsrIleFormaSatirEkle,
    toplamAgromelKg,
    karantinaStok = [],
    toplamDepoKg,
    toplamSatilanKg,
    toplamTumKg,
    tumFiltreleriSifirla,
    tumUrunGruplari,
    uretimTarihi,
    urunGrafikVerisi,
    urunKodu,
    urunRengiGetir,
    yeniGorselSecildi,
    yeniKayitEkle
  } = context

  const [depoB5Yetki,setDepoB5Yetki]=useState(null)
  const [depoB5Hata,setDepoB5Hata]=useBildirimState('')
  useEffect(()=>{if(!B5_AKTIF)return;let alive=true;const load=()=>b5Rpc('csr_b5_yetki').then(p=>{if(alive){setDepoB5Yetki(p);setDepoB5Hata('')}}).catch(e=>{if(alive)setDepoB5Hata(e.message)});const stop=gorunurYenileme(load,30000);return()=>{alive=false;stop()}},[])
  const siloYetki=Boolean(depoIzin.liste&&depoB5Yetki?.aktif&&(depoB5Yetki.rapor||depoB5Yetki.teslim))
  const teslimYetki=Boolean(depoB5Yetki?.aktif&&depoB5Yetki.teslim)
  const raporYetki=Boolean(depoB5Yetki?.aktif&&depoB5Yetki.rapor)
  useEffect(()=>{if(!depoB5Yetki)return;if((['silo','ara'].includes(sekme)&&!siloYetki)||(sekme==='teslim'&&!teslimYetki)||(sekme==='rapor'&&!raporYetki))setSekme(depoIzin.liste?'dashboard':depoIzin.ekle?'ekle':depoIzin.qr?'qr':'sevkiyat')},[depoB5Yetki,sekme,siloYetki,teslimYetki,raporYetki,depoIzin.liste,depoIzin.ekle,depoIzin.qr,setSekme])
  async function etiketiYazdir(){
    if(printLock.current||!seciliEtiket)return
    if(!B5_AKTIF){if(depoIzin.yazdir)window.print();return}
    printLock.current=true;setPrintBusy(true);setPrintError('')
    try{
      const k=seciliEtiket
      const status=await b5Rpc('csr_b5_etiket_durum',{p_bigbag_id:k.id})
      if(status?.basarili!==true)throw Error('Etiket durumu doğrulanamadı.')
      if(status.bagli){
        const same=x=>x.seri_no===k.seri_no&&Number(x.kg)===Number(k.miktar)&&rLdpeKodNormalizeEt(x.urun_kodu)===rLdpeKodNormalizeEt(k.urun_kodu)
        if(!same(status))throw Error('Etiket bilgisi değişmiş. Kapatıp güncel BigBag kaydını açın.')
        const result=await b5Rpc('csr_bigbag_qr_yazdir',{p_bigbag_id:k.id,p_surum:status.surum})
        if(result?.basarili!==true||!same(result))throw Error('QR bilgisi doğrulanamadı; etiketi yenileyin.')
      } else if(!depoIzin.yazdir)throw Error('Eski etiket yazdırma yetkiniz yok.')
      window.print()
      setLabelRefresh(v=>v+1)
      try{await onStockRefresh?.()}catch{}
    }catch(e){setPrintError(e.message)}finally{printLock.current=false;setPrintBusy(false)}
  }
  return (
    <>
          {B5_AKTIF && depoIzin.sevkEkle && genelFiltreliKayitlar.some(k=>k.durum==='DEPO SEVK'&&typeof k.b5_sevkiyata_hazir!=='boolean') && <div className="no-print" style={{padding:10,background:'#fffbeb',color:'#92400e',borderRadius:8}}>Teslim durumları henüz okunamadı. Sevkiyat seçimi kapalı. <button type="button" onClick={onStockRefresh}>Stoku yenile</button></div>}
          {aktifFiltreEtiketleri.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#bbf7d0',
                border: '1px solid #4ade80',
                color: '#14532d',
                padding: '8px 12px',
                borderRadius: '10px',
                marginBottom: '12px',
                fontSize: '12px',
                fontWeight: 'bold'
              }}
            >
              <span style={{ lineHeight: '1.4' }}>Aktif Filtre: {aktifFiltreEtiketleri.join(' • ')}</span>
              <button
                type="button"
                onClick={tumFiltreleriSifirla}
                style={{ background: 'none', border: 'none', color: '#14532d', textDecoration: 'underline', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer', flexShrink: 0 }}
              >
                Sıfırla
              </button>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '6px',
              marginBottom: '14px',
              backgroundColor: '#bbf7d0',
              padding: '5px',
              borderRadius: '12px'
            }}
          >
            {[
              { id: 'dashboard', label: 'Depo Ana Sayfa', icon:'⌂', activeBg: '#15803d' },
              { id: 'ekle', label: 'Yeni Giriş', icon:'＋', activeBg: '#15803d' },
              { id: 'qr', label: 'QR / Kod Sorgu', icon:'▦', activeBg: '#16a34a' },
              { id: 'liste', label: `BigBag Listesi (${genelFiltreliKayitlar.length})`, icon:'▤', activeBg: '#15803d' },
              ...(depoIzin.sevkOku
                ? [{ id: 'sevkiyat', label: 'Sevkiyat Formu', icon:'🚚', activeBg: '#0f766e' }]
                : []),
              {id:'teslim',label:'Fiziksel Teslim / QR',icon:'✓',activeBg:'#15803d'},
              {id:'silo',label:'Homojenizasyon Silosu',icon:'▥',activeBg:'#15803d'},
              ...(QR_CUVAL_ACIK?[]:[{id:'ara',label:'Ara Ürün Çuvalları',icon:'▣',activeBg:'#15803d'}]),
              {id:'rapor',label:'Stok Raporları',icon:'▥',activeBg:'#15803d'}
            ].filter(t => ({dashboard: depoIzin.liste, liste: depoIzin.liste, ekle: depoIzin.ekle, qr: depoIzin.qr, sevkiyat: depoIzin.sevkOku,teslim:teslimYetki,silo:siloYetki,ara:siloYetki,rapor:raporYetki})[t.id]).map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'ekle') setReferansSeri('')
                  if (t.id === 'liste') {
                    setSeciliListeFiltre(null)
                    setArama('')
                  }
                  if (t.id === 'sevkiyat') {
                    setSevkiyatMesaji('')
                    kayitliSevkiyatListeleriniGetir()
                  }
                  setSekme(t.id)
                }}
                style={{
                  padding: '12px 8px',
                  borderRadius: '9px',
                  border: '1px solid #a7d6b5',
                  display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:5,minHeight:66,
                  fontWeight: 'bold',
                  fontSize: '12px',
                  cursor: 'pointer',
                  backgroundColor: sekme === t.id ? t.activeBg : '#fff',
                  color: sekme === t.id ? '#f0fdf4' : '#14532d',
                  boxShadow: sekme === t.id ? '0 4px 10px rgba(22, 163, 74, 0.25)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <span aria-hidden="true" style={{fontSize:21,lineHeight:1}}>{t.icon}</span>{t.label}
              </button>
            ))}
          </div>

          {depoB5Hata&&<div className="no-print" role="alert" style={{color:'#991b1b',padding:8}}>Yeni depo bölümlerinin yetkisi okunamadı: {depoB5Hata}</div>}
          {B5_AKTIF && siloYetki && <AraSiloDepo section={sekme} qrModu={QR_CUVAL_ACIK} onStockRefresh={onStockRefresh} onBag={k=>{setPrintError('');setDetayKayit(null);setSeciliEtiket({...k,_b5:true})}} onSiloBag={depoIzin.ekle?kod=>{setKaynak('HOMOJENİZASYON SİLOSU');setUrunKodu(kod);setMiktar('');setSekme('ekle')}:undefined} />}
          {B5_AKTIF && (teslimYetki||raporYetki) && <BigBagYonetim section={sekme} mode="depo" onStockRefresh={onStockRefresh} refreshKey={labelRefresh} onLabel={k=>{setPrintError('');setDetayKayit(null);setSeciliEtiket({...k,_b5:true})}} />}

          {sevkiyatModalAcik && depoIzin.sevkEkle && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(5, 46, 22, 0.72)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1350,
                padding: '12px',
                overflowY: 'auto'
              }}
            >
              <div
                id="yazdirilacak-sevkiyat-listesi"
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '16px',
                  width: '100%',
                  maxWidth: '640px',
                  maxHeight: '92vh',
                  overflowY: 'auto',
                  padding: '20px',
                  border: '2px solid #15803d',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                  color: '#0f172a'
                }}
              >
                <FormBaslik no="DPL.FR.003" ad="Sevkiyat Hazırlama Listesi" />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #15803d', paddingBottom: '12px', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#16a34a', letterSpacing: '0.6px' }}>CSR PLASTIC DEPO OPERASYON</div>
                    <h3 style={{ margin: '2px 0 0 0', fontSize: '19px', fontWeight: 800, color: '#14532d' }}>
                      SEVKİYAT HAZIRLAMA LİSTESİ
                    </h3>
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                      Oluşturma: {new Date().toLocaleString('tr-TR')} {aktifKullaniciAdi ? `• Hazırlayan: ${aktifKullaniciAdi}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="no-print"
                    onClick={() => setSevkiyatModalAcik(false)}
                    style={{ padding: '7px 12px', backgroundColor: '#dcfce7', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    X
                  </button>
                </div>

                {listeKayitDurumu && (
                  <div
                    className="no-print"
                    role="status"
                    style={{
                      marginTop: '10px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: listeKayitDurumu.tur === 'basarili' ? '#dcfce7' : '#fef3c7',
                      border: '1px solid currentColor',
                      color: listeKayitDurumu.tur === 'basarili' ? '#14532d' : '#78350f',
                      fontSize: '12px',
                      fontWeight: 800
                    }}
                  >
                    {listeKayitDurumu.mesaj}
                  </div>
                )}

                <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px', padding: '10px', backgroundColor: '#f0fdf4', borderRadius: '10px', border: '1px solid #86efac' }}>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>SEVK EDİLECEK MÜŞTERİ</div>
                    <select
                      value={sevkiyatMusteriNotu}
                      onChange={e => setSevkiyatMusteriNotu(e.target.value)}
                      style={miniInputStil}
                    >
                      <option value="">-- İsteğe Bağlı Seçin --</option>
                      {MUSTERI_LISTESI.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>ARAÇ PLAKA / İRSALİYE</div>
                    <input
                      type="text"
                      value={sevkiyatAracPlaka}
                      onChange={e => setSevkiyatAracPlaka(e.target.value)}
                      placeholder="Örn: 54 ABC 123"
                      style={miniInputStil}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>DEPOCUYA NOT</div>
                    <input
                      type="text"
                      value={sevkiyatNot}
                      onChange={e => setSevkiyatNot(e.target.value)}
                      placeholder="Örn: Ön rampadan yüklenecek, etiketleri kontrol edilsin..."
                      style={miniInputStil}
                    />
                  </div>
                </div>

                {(sevkiyatMusteriNotu || sevkiyatAracPlaka || sevkiyatNot) && (
                  <div style={{ marginTop: '10px', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}>
                    {sevkiyatMusteriNotu && <div><b>Müşteri / Firma:</b> {sevkiyatMusteriNotu}</div>}
                    {sevkiyatAracPlaka && <div><b>Araç Plaka:</b> {sevkiyatAracPlaka}</div>}
                    {sevkiyatNot && <div><b>Depo Notu:</b> {sevkiyatNot}</div>}
                  </div>
                )}

                <div style={{ marginTop: '12px', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14532d', color: '#ffffff', textAlign: 'left' }}>
                        <th style={{ padding: '8px 6px' }}>#</th>
                        <th style={{ padding: '8px 6px' }}>Kimlik (CSR)</th>
                        <th style={{ padding: '8px 6px' }}>Ürün Kodu</th>
                        <th style={{ padding: '8px 6px' }}>Bölge</th>
                        <th style={{ padding: '8px 6px' }}>MFI / Kül</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Net Kg</th>
                        <th style={{ padding: '8px 6px', textAlign: 'center' }}>Kontrol</th>
                        <th className="no-print" style={{ padding: '8px 6px', textAlign: 'center' }}>Çıkar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {seciliSevkiyatKayitlari.map((k, idx) => (
                        <tr key={k.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                          <td style={{ padding: '8px 6px', fontWeight: 'bold' }}>{idx + 1}</td>
                          <td style={{ padding: '8px 6px', fontWeight: 800, color: '#14532d' }}>
                            {k.seri_no} <span style={{ fontSize: '10px', color: '#64748b' }}>(#{k.bigbag_no})</span>
                          </td>
                          <td style={{ padding: '8px 6px', fontWeight: 700 }}>{rLdpeKodNormalizeEt(k.urun_kodu)}</td>
                          <td style={{ padding: '8px 6px', fontWeight: 700, color: '#0369a1' }}>{k.bigbag_bolgesi || '-'}</td>
                          <td style={{ padding: '8px 6px', fontSize: '11px' }}>
                            {k.melt_flow_index || '-'} / {k.kul_orani || '-'}
                          </td>
                          <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 800 }}>
                            {Number(k.miktar || 0).toLocaleString('tr-TR')} kg
                          </td>
                          <td style={{ padding: '8px 6px', textAlign: 'center' }}>
                            <span style={{ display: 'inline-block', width: '14px', height: '14px', border: '1.5px solid #0f172a', borderRadius: '3px' }} />
                          </td>
                          <td className="no-print" style={{ padding: '8px 6px', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => sevkiyatSecimDegistir(k.id)}
                              style={{ background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '5px', padding: '3px 7px', fontWeight: 'bold', cursor: 'pointer' }}
                            >
                              Sil
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: '14px', padding: '12px 14px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, color: '#14532d', fontSize: '14px' }}>
                  <span>TOPLAM ADET: {seciliSevkiyatKayitlari.length} BigBag</span>
                  <span>TOPLAM NET AĞIRLIK: {seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '18px', paddingTop: '12px', borderTop: '1px dashed #94a3b8', fontSize: '12px', color: '#334155' }}>
                  <div>
                    <b>Listeyi Hazırlayan:</b>
                    <div style={{ marginTop: '22px', borderBottom: '1px solid #94a3b8', width: '80%' }} />
                  </div>
                  <div>
                    <b>Depo Teslim / Yükleyen:</b>
                    <div style={{ marginTop: '22px', borderBottom: '1px solid #94a3b8', width: '80%' }} />
                  </div>
                </div>

                <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '16px' }}>
                  <button
                    type="button"
                    onClick={sevkiyatListesiniKaydet}
                    disabled={listeKayitDurumu?.tur === 'bekliyor'}
                    style={{ padding: '12px 8px', backgroundColor: '#0f766e', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                  >
                    💾 Listeyi Kaydet
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ padding: '12px 8px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    🖨️ Listeyi Yazdır
                  </button>
                  <button
                    type="button"
                    onClick={sevkiyatMetniKopyala}
                    style={{ padding: '12px 8px', backgroundColor: '#0284c7', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    {kopyalandiBilgi ? '✓ Kopyalandı!' : '📋 WhatsApp / Kopyala'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSeciliSevkiyatIdler([])
                      setSevkiyatModalAcik(false)
                    }}
                    style={{ padding: '12px 8px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Seçimi Temizle
                  </button>
                </div>
              </div>
            </div>
          )}

          {buyukGorsel && (
            <div
              onClick={() => setBuyukGorsel(null)}
              style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', zIndex: 1300, padding: '16px' }}
            >
              <img src={buyukGorsel} alt="Numune Büyük" style={{ maxWidth: '100%', maxHeight: '82vh', borderRadius: '10px', border: '2px solid white' }} />
              <button
                type="button"
                onClick={() => setBuyukGorsel(null)}
                style={{ marginTop: '14px', padding: '10px 24px', backgroundColor: 'white', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                Kapat
              </button>
            </div>
          )}

          {detayKayit && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1150, padding: '12px', overflowY: 'auto' }}>
              <form onSubmit={detayGuncelle} style={{ backgroundColor: 'white', padding: '18px', borderRadius: '14px', width: '100%', maxWidth: '460px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>KALICI KİMLİK NO (T.C.)</div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#14532d', letterSpacing: '1px' }}>
                      {detayKayit.seri_no}
                    </div>
                    <div style={{ fontSize: '12px', color: '#4b5563' }}>
                      Oluşturma: {detayKayit.created_at ? new Date(detayKayit.created_at).toLocaleString('tr-TR') : '-'}
                    </div>
                  </div>
                  <button type="button" onClick={() => setDetayKayit(null)} style={{ padding: '8px 14px', backgroundColor: '#dcfce7', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    X
                  </button>
                </div>

                <div style={{ padding: '11px 12px', borderRadius: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#0f172a' }}>
                    🕒 SON İŞLEM & KAYIT GEÇMİŞİ
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.45 }}>
                    <div>
                      <b>Son İşlemi Yapan:</b> {detayKayit.son_islem_yapan || detayGecmisi[0]?.kullanici || 'Kayıtlı bilgi yok'}
                    </div>
                    <div>
                      <b>Son İşlem Zamanı:</b>{' '}
                      {detayKayit.son_islem_zamani
                        ? new Date(detayKayit.son_islem_zamani).toLocaleString('tr-TR')
                        : detayGecmisi[0]?.zaman
                        ? new Date(detayGecmisi[0].zaman).toLocaleString('tr-TR')
                        : '-'}
                    </div>
                  </div>

                  {detayGecmisi.length > 0 && (
                    <div style={{ maxHeight: '130px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                      {detayGecmisi.map((g, idx) => (
                        <div key={g.id || idx} style={{ fontSize: '11px', padding: '6px 8px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', fontWeight: 700, color: '#14532d' }}>
                            <span>{g.ozet}</span>
                            <span style={{ color: '#64748b', fontWeight: 500, fontSize: '10px' }}>
                              {g.zaman ? new Date(g.zaman).toLocaleString('tr-TR') : ''}
                            </span>
                          </div>
                          <div style={{ color: '#475569', marginTop: '2px' }}>Kullanıcı: {g.kullanici}</div>
                          {Array.isArray(g.detaylar) && g.detaylar.length > 0 && (
                            <div style={{ color: '#1e40af', marginTop: '2px', fontWeight: 600 }}>
                              {g.detaylar.join(' • ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔢" baslik="GÜNLÜK BİGBAG NO *" />
                    <input disabled={!(depoIzin.genel)} type="number" value={detayKayit.bigbag_no || ''} onChange={e => setDetayKayit({ ...detayKayit, bigbag_no: e.target.value })} required style={inputStil} />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="⚖️" baslik="NET MİKTAR (KG) *" />
                    <input disabled={!(depoIzin.genel || depoIzin.sinirli)} type="number" value={detayKayit.miktar || ''} onChange={e => setDetayKayit({ ...detayKayit, miktar: e.target.value })} required style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏷️" baslik="ÜRÜN KODU" />
                    <select disabled={!(depoIzin.genel || depoIzin.sinirli)}
                      value={rLdpeKodNormalizeEt(detayKayit.urun_kodu) || 'r-LDPE 1000'}
                      onChange={e => setDetayKayit({ ...detayKayit, urun_kodu: rLdpeKodNormalizeEt(e.target.value) })}
                      style={inputStil}
                    >
                      {!URUN_KODLARI.includes(rLdpeKodNormalizeEt(detayKayit.urun_kodu)) && detayKayit.urun_kodu && (
                        <option value={rLdpeKodNormalizeEt(detayKayit.urun_kodu)}>{rLdpeKodNormalizeEt(detayKayit.urun_kodu)}</option>
                      )}
                      {URUN_KODLARI.map(kod => (
                        <option key={kod} value={kod}>{kod}</option>
                      ))}
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📅" baslik="ÜRETİM TARİHİ" />
                    <input disabled={!(depoIzin.genel)}
                      type="date"
                      value={kayitTarihiniAl(detayKayit) || bugunTarih}
                      onChange={e => setDetayKayit({ ...detayKayit, uretim_tarihi: e.target.value })}
                      style={inputStil}
                    />
                  </label>
                </div>

                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                  <label style={labelStil}>LAZER FİLTRE ELEK (µ)<input disabled={!depoIzin.genel} value={detayKayit.lazer_filtre_elek || ''} onChange={e=>setDetayKayit({...detayKayit,lazer_filtre_elek:e.target.value})} style={inputStil}/></label>
                  <label style={labelStil}>{detayKayit.lazer_filtre_elek ? 'MESH FİLTRE ELEK TİP' : 'KAYITLI FİLTRE (ESKİ / MESH)'}<input disabled={!depoIzin.genel} value={detayKayit.back_flush_filtre || ''} onChange={e=>setDetayKayit({...detayKayit,back_flush_filtre:e.target.value})} style={inputStil}/></label>
                </div>

                <label style={labelStil}>
                  <AlanEtiketi ikon="⚙️" baslik="HAT SEÇİMİ" />
                  <select disabled={!(depoIzin.genel)} value={detayKayit.hat_secimi || '1.YIKAMA 1.EXTRUDER'} onChange={e => setDetayKayit({ ...detayKayit, hat_secimi: e.target.value })} style={inputStil}>
                    {!HAT_SECENEKLERI.includes(detayKayit.hat_secimi) && detayKayit.hat_secimi && (
                      <option value={detayKayit.hat_secimi}>{detayKayit.hat_secimi}</option>
                    )}
                    {HAT_SECENEKLERI.map(hat => (
                      <option key={hat} value={hat}>{hat}</option>
                    ))}
                  </select>
                </label>

                <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: labYetkisiVar ? '#eef2ff' : '#f8fafc', border: labYetkisiVar ? '1.5px solid #818cf8' : '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#1e1b4b' }}>🔬 LABORATUVAR ANALİZ BİLGİLERİ</span>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: labYetkisiVar ? '#4f46e5' : '#e2e8f0', color: labYetkisiVar ? '#ffffff' : '#475569' }}>
                      {labYetkisiVar ? 'Düzenlenebilir' : 'Laboratuvar yetkisi gerekli'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <label style={labelStil}>
                      MELT FLOW İNDEX(g/10min)
                      <input
                        type="text"
                        value={detayKayit.melt_flow_index || ''}
                        readOnly={!labYetkisiVar}
                        disabled={!labYetkisiVar}
                        onChange={e => setDetayKayit({ ...detayKayit, melt_flow_index: e.target.value })}
                        placeholder="Örn: 2.4"
                        style={labYetkisiVar ? inputStil : kilitliInputStil}
                      />
                    </label>

                    <label style={labelStil}>
                      KÜL ORANI (%)
                      <input
                        type="text"
                        value={detayKayit.kul_orani || ''}
                        readOnly={!labYetkisiVar}
                        disabled={!labYetkisiVar}
                        onChange={e => setDetayKayit({ ...detayKayit, kul_orani: e.target.value })}
                        placeholder="Örn: %1.2"
                        style={labYetkisiVar ? inputStil : kilitliInputStil}
                      />
                    </label>
                  </div>

                  <label style={labelStil}>
                    ACIKLAMA
                    <input
                      type="text"
                      value={detayKayit.aciklama || ''}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setDetayKayit({ ...detayKayit, aciklama: e.target.value })}
                      placeholder="Laboratuvar açıklaması..."
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>

                  {detayKayit._koku_gaz_yuklendi && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {[['koku','KOKU'],['gaz','GAZ']].map(([alan, baslik]) => <label key={alan} style={labelStil}>
                      {baslik}
                      <select value={detayKayit[alan] || ''} disabled={!labYetkisiVar} onChange={e => setDetayKayit({ ...detayKayit, [alan]: e.target.value })} style={labYetkisiVar ? inputStil : kilitliInputStil}>
                        <option value="">Girilmedi</option>
                        <option value="YOK">Yok</option>
                        <option value="HAFIF">Hafif</option>
                        <option value="VAR">Var</option>
                      </select>
                    </label>)}
                  </div>}
                </div>

                <div>
                  <span style={labelStil}><AlanEtiketi ikon="📦" baslik="DURUM" /></span>
                  {(detayKayit.durum === 'KARANTINA' || karantinaStok.some(x => x.id === detayKayit.id)) ? <div role="note" style={{ marginTop: '6px', padding: '10px', borderRadius: '10px', backgroundColor: '#ede9fe', color: '#5b21b6', fontWeight: 'bold', fontSize: '13px' }}>KARANTİNA — Müşteri iadesi. Satış, sevkiyat ve Agromel kapalı. Durum yalnız "BigBag İadeleri" ekranında Kalite kararıyla değişir.</div> : <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                    {(detayKayit.durum === 'DEPO SEVK' || depoGeriAlmaIzni(detayKayit)) && (<button type="button" onClick={() => { if (detayKayit.durum !== 'DEPO SEVK') geriAlmaAc(detayKayit) }} style={durumButonStil('DEPO SEVK', detayKayit.durum)}>
                      {detayKayit.durum === 'DEPO SEVK' ? 'DEPO SEVK' : 'Depoya geri al'}
                    </button>)}
                    {depoIzin.sat && (<button type="button" onClick={() => setDetayKayit({ ...detayKayit, durum: 'SATILDI', satis_tarihi: detayKayit.satis_tarihi || bugunTarih })} style={durumButonStil('SATILDI', detayKayit.durum)}>
                      SATILDI
                    </button>)}
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    {depoIzin.agro && (<button type="button" onClick={() => setDetayKayit({ ...detayKayit, durum: 'AGROMELDEN BESLEME' })} style={{ ...durumButonStil('AGROMELDEN BESLEME', detayKayit.durum), width: '100%' }}>
                      AGROMELDEN BESLEME
                    </button>)}
                  </div></>}
                </div>

                {detayKayit.durum === 'SATILDI' ? (
                  <div style={{ padding: '12px', backgroundColor: '#fef2f2', border: '2px solid #dc2626', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#991b1b' }}>SATIŞ DETAYLARI</div>
                    <label style={labelStil}>SATILAN MÜŞTERİ *
                      <select disabled={!(depoIzin.genel || depoIzin.sat)} value={detayKayit.musteri || ''} onChange={e => setDetayKayit({ ...detayKayit, musteri: e.target.value })} required style={inputStil}>
                        <option value="">-- Müşteri Seçiniz --</option>
                        {MUSTERI_LISTESI.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </label>

                    <label style={labelStil}>SATIŞ TARİHİ *
                      <input disabled={!(depoIzin.genel || depoIzin.sat)} type="date" value={detayKayit.satis_tarihi || bugunTarih} onChange={e => setDetayKayit({ ...detayKayit, satis_tarihi: e.target.value })} required style={inputStil} />
                    </label>
                  </div>
                ) : null}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>SAYIM DURUMU
                    <select disabled={!(depoIzin.sayim)} value={detayKayit.sayim_durumu || 'Sayılmadı'} onChange={e => setDetayKayit({ ...detayKayit, sayim_durumu: e.target.value })} style={inputStil}>
                      <option value="Sayılmadı">Sayılmadı</option>
                      <option value="Sayıldı">Sayıldı</option>
                    </select>
                  </label>

                  <label style={labelStil}>BİGBAG BÖLGESİ
                    <input disabled={!(depoIzin.genel || depoIzin.sinirli)} type="text" value={detayKayit.bigbag_bolgesi || ''} onChange={e => setDetayKayit({ ...detayKayit, bigbag_bolgesi: e.target.value })} placeholder="Örn: A-1" style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>İŞ EMRİ NO
                    <input disabled={!(depoIzin.genel)} type="text" value={detayKayit.is_emri || ''} onChange={e => setDetayKayit({ ...detayKayit, is_emri: e.target.value })} placeholder="-" style={inputStil} />
                  </label>

                  <label style={labelStil}>HAMMADDE KAYNAĞI
                    <select disabled={!(depoIzin.genel)} value={detayKayit.kaynak || 'HOMOJENİZASYON SİLOSU'} onChange={e => setDetayKayit({ ...detayKayit, kaynak: e.target.value })} style={inputStil}>
                      {!HAMMADDE_KAYNAKLARI.includes(detayKayit.kaynak) && detayKayit.kaynak && (
                        <option value={detayKayit.kaynak}>{detayKayit.kaynak}</option>
                      )}
                      {HAMMADDE_KAYNAKLARI.map(k => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <span style={labelStil}>NUMUNE ÜRÜN GÖRSELİ</span>
                  <div style={{ marginTop: '6px', padding: '12px', border: '1px solid #86efac', borderRadius: '8px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                    {detayKayit._numune_durum === 'hata' ? <div role="alert">Fotoğraf yüklenemedi. <button type="button" onClick={numuneTekrarYukle}>Tekrar dene</button></div> : detayKayit._numune_durum !== 'hazir' ? <div role="status">Numune fotoğrafı yükleniyor…</div> : <>
                      {detayKayit._numune_src && <><img src={detayKayit._numune_src} alt="Numune" onClick={()=>setBuyukGorsel(detayKayit._numune_src)} style={{width:'100%',maxHeight:240,objectFit:'contain',cursor:'zoom-in'}}/><small>Fotoğrafa dokunarak büyütün.</small></>}
                      {(depoIzin.genel || depoIzin.sinirli || depoIzin.foto) && <>
                        <KameraCekim disabled={detayBigBagKaydediliyor} onCapture={detayGorselSecildi} label={detayKayit._numune_src?'Fotoğrafı değiştir':'Numune fotoğrafı çek'}/>
                        {detayKayit._numune_src && <button type="button" disabled={detayBigBagKaydediliyor} onClick={()=>setDetayKayit(prev=>({...prev,numune_gorsel:null,_numune_src:null,_numune_dosya:null,_numune_degisti:true}))}>Fotoğrafı kaldır</button>}
                      </>}
                    </>}
                  </div>
                </div>

                {detayKayit._analiz_durum && detayKayit._analiz_durum !== 'yok' && (detayKayit._analiz_src || (labYetkisiVar && depoIzin.lab) || detayKayit._analiz_durum !== 'hazir') && <div>
                  <span style={labelStil}>LABORATUVAR ANALİZ GÖRSELİ</span>
                  <div style={{ marginTop: '6px', padding: '12px', border: '1px solid #93c5fd', borderRadius: '8px', backgroundColor: '#eff6ff', textAlign: 'center' }}>
                    {detayKayit._analiz_durum === 'hata' ? <div role="alert">Analiz görseli yüklenemedi. <button type="button" onClick={analizTekrarYukle}>Tekrar dene</button></div> : detayKayit._analiz_durum !== 'hazir' ? <div role="status">Analiz görseli yükleniyor…</div> : <>
                      {detayKayit._analiz_src && <><img src={detayKayit._analiz_src} alt="Laboratuvar analiz görseli" onClick={()=>setBuyukGorsel(detayKayit._analiz_src)} style={{width:'100%',maxHeight:240,objectFit:'contain',cursor:'zoom-in'}}/><small>Fotoğrafa dokunarak büyütün.</small></>}
                      {labYetkisiVar && depoIzin.lab && <>
                        <KameraCekim disabled={detayBigBagKaydediliyor} onCapture={detayAnalizGorseliSecildi} label={detayKayit._analiz_src?'Analiz görselini değiştir':'Analiz görseli ekle'}/>
                        {detayKayit._analiz_src && <button type="button" disabled={detayBigBagKaydediliyor} onClick={()=>setDetayKayit(prev=>({...prev,analiz_gorsel:null,_analiz_src:null,_analiz_dosya:null,_analiz_degisti:true}))}>Analiz görselini kaldır</button>}
                        <small style={{display:'block',marginTop:4}}>Numune fotoğrafından ayrıdır; kaydetmek için alttaki "Kaydet"e basın.</small>
                      </>}
                    </>}
                  </div>
                </div>}

                <div>
                  <span style={labelStil}>QR & KİMLİK KODU</span>
                  <div style={{ marginTop: '6px', padding: '12px', border: '1px solid #86efac', borderRadius: '8px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                    <QRCodeSVG value={qrLinkiOlustur(detayKayit.seri_no)} size={110} />
                    <div style={{ marginTop: '6px', fontWeight: 'bold', fontSize: '15px', color: '#14532d', letterSpacing: '1px' }}>
                      {detayKayit.seri_no}
                    </div>
                    <div style={{ fontSize: '11px', color: '#15803d' }}>Günlük BigBag No: #{detayKayit.bigbag_no}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  {depoIzin.detay && (<button type="submit" disabled={detayBigBagKaydediliyor} style={{ flex: 2, padding: '14px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Değişiklikleri Kaydet
                  </button>)}
                  {depoIzin.etiket && (<button type="button" onClick={() => { const k = { ...detayKayit }; setDetayKayit(null); setSeciliEtiket(k) }} style={{ flex: 1, padding: '14px', backgroundColor: '#14532d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Etiket
                  </button>)}
                  {depoIzin.sil && (<button type="button" onClick={() => kayitSil(detayKayit.id)} style={{ flex: 1, padding: '14px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Sil
                  </button>)}
                </div>
              </form>
            </div>
          )}

          {geriAlmaKayit && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1300, padding: '16px' }}>
              <form onSubmit={geriAlmaKaydet} style={{ background: 'white', color: '#14532d', padding: '20px', borderRadius: '14px', width: '100%', maxWidth: '420px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <strong>BigBag stok geri alma — {geriAlmaKayit.seri_no}</strong>
                <div>Mevcut durum: <b>{geriAlmaKayit.durum}</b></div>
                <div>Yeni durum: <b>DEPO SEVK</b></div>
                <label style={labelStil}>Geri alma gerekçesi *
                  <textarea required maxLength={1000} rows={4} value={geriAlmaGerekce} onChange={e => setGeriAlmaGerekce(e.target.value)} disabled={geriAlmaBekliyor} placeholder="Geri alma nedenini yazınız..." style={{ ...inputStil, resize: 'vertical' }} />
                </label>
                <small>Yalnız stok durumu geri alınır. Satış tarihi ve müşteri temizlenir; geçmişte saklanır. Sevkiyat kayıtları değişmez. Detay formundaki kaydedilmemiş değişiklikler uygulanmaz.</small>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="submit" disabled={geriAlmaBekliyor || !geriAlmaGerekce.trim()} style={{ flex: 1, padding: '12px', background: '#15803d', color: 'white', border: 0, borderRadius: '8px', fontWeight: 'bold' }}>{geriAlmaBekliyor ? 'Kaydediliyor...' : 'Depoya geri al'}</button>
                  <button type="button" disabled={geriAlmaBekliyor} onClick={() => { setGeriAlmaKayit(null); setGeriAlmaGerekce('') }} style={{ flex: 1, padding: '12px', background: '#64748b', color: 'white', border: 0, borderRadius: '8px' }}>İptal</button>
                </div>
              </form>
            </div>
          )}

          {satisModaliKayit && depoIzin.sat && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '16px' }}>
              <form onSubmit={satisBilgisiKaydet} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '14px', width: '100%', maxWidth: '380px', border: '2px solid #dc2626', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#dc2626' }}>SATIŞ BİLGİSİ GİRİŞİ</div>
                  <div style={{ fontSize: '13px', color: '#334155', marginTop: '4px' }}>
                    <b>{satisModaliKayit.seri_no}</b> (BigBag #{satisModaliKayit.bigbag_no} - {rLdpeKodNormalizeEt(satisModaliKayit.urun_kodu)})
                  </div>
                </div>

                <label style={labelStil}>SATILAN MÜŞTERİ *
                  <select value={modalMusteri} onChange={e => setModalMusteri(e.target.value)} required style={inputStil}>
                    <option value="">-- Müşteri Seçiniz --</option>
                    {MUSTERI_LISTESI.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>

                <label style={labelStil}>SATIŞ TARİHİ *
                  <input type="date" value={modalSatisTarihi} onChange={e => setModalSatisTarihi(e.target.value)} required style={inputStil} />
                </label>

                <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                  <button type="submit" style={{ flex: 1, padding: '12px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Satışı Kaydet
                  </button>
                  <button type="button" onClick={() => setSatisModaliKayit(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    İptal
                  </button>
                </div>
              </form>
            </div>
          )}

          {seciliEtiket && (depoIzin.etiket || (B5_AKTIF && seciliEtiket._b5)) && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '16px' }}>
              <div id="yazdirilacak-etiket" style={{ backgroundColor: 'white', padding: '24px', borderRadius: '14px', width: '320px', textAlign: 'center', border: '2px solid #15803d' }}>
                <QRCodeSVG value={qrLinkiOlustur(seciliEtiket.seri_no)} size={160} />

                <div style={{ fontSize: '26px', fontWeight: 'bold', marginTop: '12px', letterSpacing: '2px', color: '#14532d' }}>
                  {seciliEtiket.seri_no}
                </div>

                <div style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '8px', color: urunRengiGetir(seciliEtiket.urun_kodu) }}>
                  {rLdpeKodNormalizeEt(seciliEtiket.urun_kodu)}
                </div>

                <div style={{ fontSize: '22px', fontWeight: 'bold', marginTop: '10px', padding: '8px', backgroundColor: '#f0fdf4', borderRadius: '8px', color: '#14532d' }}>
                  NET: {seciliEtiket.miktar} KG
                </div>

                <div className="no-print" style={{ display: 'flex', gap: '8px', marginTop: '18px' }}>
                  {(depoIzin.yazdir || (B5_AKTIF && seciliEtiket._b5)) && (<button disabled={printBusy} onClick={etiketiYazdir} style={{ flex: 1, padding: '12px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    {printBusy ? 'İşleniyor…' : 'Etiketi Yazdır'}
                  </button>)}
                  <button disabled={printBusy} onClick={() => {setPrintError('');setSeciliEtiket(null)}} style={{ flex: 1, padding: '12px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Kapat
                  </button>
                </div>
                {printError && <div className="no-print" role="alert" style={{padding:8,background:'#fef2f2',color:'#991b1b'}}>{printError}</div>}
              </div>
            </div>
          )}

          {sekme === 'dashboard' && depoIzin.gunlukOku && !depoIzin.ekle && (
            <div style={{ border: '1px solid #86efac', borderRadius: '10px', padding: '9px', background: '#f0fdf4', marginBottom: '10px' }}>
              <FormBaslik no="DPL.FR.005" /><AlanEtiketi ikon="📄" baslik="GÜNLÜK ORTAK İŞ EMİRLERİ" />
              <div style={{ fontSize: '11px', color: '#166534', margin: '4px 0' }}>{bugunTarih} · Yalnız görüntüleme</div>
              {gunlukIsEmriYukleniyor ? <div>Yükleniyor...</div> : gunlukIsEmirleri.length ? gunlukIsEmirleri.map(ie => <div key={ie.id} style={{ padding: '5px', color: '#14532d' }}>{ie.is_emri_no}</div>) : <div>Bugünün listesi boş.</div>}
            </div>
          )}
          {sekme === 'dashboard' && depoIzin.liste && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    background: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 100%)',
                    padding: '18px',
                    borderRadius: '16px',
                    border: '1.5px solid #22c55e',
                    boxShadow: '0 6px 16px -4px rgba(22, 163, 74, 0.2)',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                      DEPO SEVK TOPLAM KG
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>Listeye Git →</span>
                  </div>
                  <div style={{ fontSize: '25px', fontWeight: 800, color: '#14532d', marginTop: '6px' }}>
                    {toplamDepoKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
                    padding: '18px',
                    borderRadius: '16px',
                    border: '1.5px solid #4ade80',
                    boxShadow: '0 6px 16px -4px rgba(34, 197, 94, 0.18)',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                      DEPODAKİ BİGBAG
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>Listeye Git →</span>
                  </div>
                  <div style={{ fontSize: '25px', fontWeight: 800, color: '#14532d', marginTop: '6px' }}>
                    {depoStok.length} Adet
                  </div>
                </button>
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '14px 16px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#14532d' }}>
                    r-LDPE Ürün Grupları (Tıklayıp Listeye Geçin)
                  </span>
                  <button
                    type="button"
                    onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'TUMU' })}
                    style={{ background: 'none', border: 'none', color: '#16a34a', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}
                  >
                    Tümünü Gör →
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {tumUrunGruplari.map(g => (
                    <button
                      key={g.kod}
                      type="button"
                      onClick={() => kartGrubunaGit({ tip: 'urun', deger: g.kod })}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: `1.5px solid ${g.renk}`,
                        backgroundColor: `${g.renk}14`,
                        color: g.renk,
                        fontSize: '12px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: g.renk }} />
                      <span>{g.kod}</span>
                      <span
                        style={{
                          padding: '2px 6px',
                          borderRadius: '999px',
                          backgroundColor: g.adet > 0 ? g.renk : '#e2e8f0',
                          color: g.adet > 0 ? 'white' : '#334155',
                          fontSize: '10px'
                        }}
                      >
                        {g.adet}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '18px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)',
                  height: '295px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                  <h4 style={{ margin: 0, color: '#14532d', fontSize: '14px' }}>r-LDPE Ürün Bazlı Stok Dağılımı (Kg)</h4>
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
                    {aktifFiltreEtiketleri.length > 0 ? aktifFiltreEtiketleri[0] : 'Tüm r-LDPE Kayıtlar'}
                  </span>
                </div>
                {urunGrafikVerisi.length > 0 ? (
                  <Suspense fallback={<p role="status">Grafik yükleniyor…</p>}><UrunGrafigi urunGrafikVerisi={urunGrafikVerisi}/></Suspense>
                ) : (
                  <p style={{ color: '#15803d', textAlign: 'center', marginTop: '80px', fontSize: '13px' }}>
                    Seçili tarih veya filtre aralığında r-LDPE kayıt bulunamadı.
                  </p>
                )}
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '18px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)',
                  height: '280px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <h4 style={{ margin: 0, color: '#14532d', fontSize: '14px' }}>Durum Bazlı Ağırlık Dağılımı (Kg)</h4>
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
                    Toplam: {toplamTumKg.toLocaleString('tr-TR')} kg
                  </span>
                </div>
                {durumPastaVerisi.length > 0 ? (
                  <Suspense fallback={<p role="status">Grafik yükleniyor…</p>}><DurumGrafigi durumPastaVerisi={durumPastaVerisi}/></Suspense>
                ) : (
                  <p style={{ color: '#15803d', textAlign: 'center', marginTop: '80px', fontSize: '13px' }}>
                    Seçili filtreye göre grafik verisi bulunamadı.
                  </p>
                )}
              </div>
            </div>
          )}

          {sekme === 'ekle' && depoIzin.ekle && (
            <form
              onSubmit={yeniKayitEkle}
              style={{
                background: 'linear-gradient(180deg, #ffffff 0%, #f8fff9 100%)',
                padding: '18px',
                borderRadius: '18px',
                border: '1.5px solid #4ade80',
                boxShadow: '0 10px 24px -8px rgba(22, 163, 74, 0.16)',
                display: 'flex',
                flexDirection: 'column',
                gap: '15px'
              }}
            >
              <FormBaslik no="DPL.FR.001" />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  paddingBottom: '12px',
                  borderBottom: '1px solid #dcfce7'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, color: '#14532d', fontSize: '18px', fontWeight: 800 }}>Yeni BigBag Kaydı</h3>
                  <small style={{ color: '#15803d', fontSize: '12px' }}>Operatör üretim ve depo giriş formu</small>
                </div>
                <span
                  style={{
                    padding: '6px 12px',
                    backgroundColor: '#14532d',
                    color: '#dcfce7',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '12px',
                    letterSpacing: '0.5px'
                  }}
                >
                  {'Kayıt sonrası atanır'}
                </span>
              </div>

              {referansSeri && (
                <div style={{ padding: '10px 12px', backgroundColor: '#dcfce7', border: '1px solid #16a34a', borderRadius: '10px', color: '#14532d', fontSize: '13px', fontWeight: 'bold' }}>
                  Referans Alındı ({referansSeri}) — Sıradaki BigBag No ve ürün bilgileri getirildi!
                </div>
              )}

              <div style={{ padding: '14px', borderRadius: '14px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔢" baslik="GÜNLÜK BİGBAG NO *" />
                    <input type="text" value="Otomatik" readOnly style={{...inputStil, background:"#f0fdf4"}} />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="⚖️" baslik="NET MİKTAR (KG) *" />
                    <input type="number" value={miktar} onChange={e => setMiktar(e.target.value)} placeholder="Örn: 1150" required autoFocus={Boolean(referansSeri)} style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏷️" baslik="ÜRÜN KODU" />
                    <select value={urunKodu} onChange={e => setUrunKodu(rLdpeKodNormalizeEt(e.target.value))} style={inputStil}>
                      {URUN_KODLARI.map(kod => (
                        <option key={kod} value={kod}>{kod}</option>
                      ))}
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📅" baslik="ÜRETİM TARİHİ" />
                    <input
                      type="date"
                      value={uretimTarihi}
                      onChange={e => setUretimTarihi(e.target.value)}
                      style={inputStil}
                    />
                  </label>
                </div>

                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
                  <label style={labelStil}>LAZER FİLTRE ELEK (µ)<input value={lazerFiltre} readOnly={kaynak==='HOMOJENİZASYON SİLOSU'||gunlukIsEmirleri.length>0||gunlukIsEmriYukleniyor} onChange={e=>setLazerFiltre(e.target.value)} placeholder="İş emrinden otomatik" style={inputStil}/></label>
                  <label style={labelStil}>MESH FİLTRE ELEK TİP<input value={backFlushFiltre} readOnly={kaynak==='HOMOJENİZASYON SİLOSU'||gunlukIsEmirleri.length>0||gunlukIsEmriYukleniyor} onChange={e=>setBackFlushFiltre(e.target.value)} placeholder="İş emrinden otomatik" style={inputStil}/></label>
                </div>
                {filtreMesaj && <small role="alert" style={{color:'#991b1b'}}>{filtreMesaj}</small>}
                {!gunlukIsEmirleri.length && kaynak==='DOLUM İSTASYONU' && <small>İş emri olmayan eski stok girişi: varsa kayıtlı filtreleri manuel girin.</small>}

                <label style={labelStil}>
                  <AlanEtiketi ikon="⚙️" baslik="HAT SEÇİMİ" />
                  <select value={hatSecimi} onChange={e => setHatSecimi(e.target.value)} style={inputStil}>
                    {HAT_SECENEKLERI.map(hat => (
                      <option key={hat} value={hat}>{hat}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div
                style={{
                  padding: '14px',
                  borderRadius: '14px',
                  background: labYetkisiVar
                    ? 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)'
                    : 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                  border: labYetkisiVar ? '1.5px solid #6366f1' : '1.5px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span style={{ fontSize: '16px' }}>🔬</span>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#1e1b4b' }}>LABORATUVAR GİRİŞ ALANLARI</span>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      backgroundColor: labYetkisiVar ? '#4f46e5' : '#e2e8f0',
                      color: labYetkisiVar ? '#ffffff' : '#475569'
                    }}
                  >
                    {labYetkisiVar ? 'Lab Girişi Aktif' : 'Laboratuvar yetkisi gerekli'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="💧" baslik="MELT FLOW İNDEX(g/10min)" />
                    <input
                      type="text"
                      value={meltFlowIndex}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setMeltFlowIndex(e.target.value)}
                      placeholder={labYetkisiVar ? 'Örn: 2.35' : 'Sadece Lab'}
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔥" baslik="KÜL ORANI (%)" />
                    <input
                      type="text"
                      value={kulOrani}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setKulOrani(e.target.value)}
                      placeholder={labYetkisiVar ? 'Örn: %1.15' : 'Sadece Lab'}
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>
                </div>

                <label style={labelStil}>
                  <AlanEtiketi ikon="📝" baslik="ACIKLAMA" />
                  <input
                    type="text"
                    value={aciklama}
                    readOnly={!labYetkisiVar}
                    disabled={!labYetkisiVar}
                    onChange={e => setAciklama(e.target.value)}
                    placeholder={labYetkisiVar ? 'Laboratuvar notu veya açıklama girin...' : 'Laboratuvar yetkisi gerekli girebilir'}
                    style={labYetkisiVar ? inputStil : kilitliInputStil}
                  />
                </label>
              </div>

              <div style={{ padding: '14px', borderRadius: '14px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <span style={labelStil}><AlanEtiketi ikon="📦" baslik="DURUM" /></span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '7px' }}>
                    <button type="button" onClick={() => setDurum('DEPO SEVK')} style={durumButonStil('DEPO SEVK', durum)}>
                      DEPO SEVK
                    </button>
                    {depoIzin.sat && (<button type="button" onClick={() => setDurum('SATILDI')} style={durumButonStil('SATILDI', durum)}>
                      SATILDI
                    </button>)}
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    {depoIzin.agro && (<button type="button" onClick={() => setDurum('AGROMELDEN BESLEME')} style={{ ...durumButonStil('AGROMELDEN BESLEME', durum), width: '100%' }}>
                      AGROMELDEN BESLEME
                    </button>)}
                  </div>
                </div>

                {durum === 'SATILDI' ? (
                  <div style={{ padding: '14px', backgroundColor: '#fef2f2', border: '2px solid #dc2626', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#991b1b' }}>SATIŞ DETAYLARI</div>
                    <label style={labelStil}>SATILAN MÜŞTERİ *
                      <select value={musteri} onChange={e => setMusteri(e.target.value)} required style={inputStil}>
                        <option value="">-- Müşteri Seçiniz --</option>
                        {MUSTERI_LISTESI.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </label>

                    <label style={labelStil}>SATIŞ TARİHİ *
                      <input type="date" value={satisTarihi} onChange={e => setSatisTarihi(e.target.value)} required style={inputStil} />
                    </label>
                  </div>
                ) : null}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="✅" baslik="SAYIM DURUMU" />
                    <select disabled={!(depoIzin.sayim)} value={sayimDurumu} onChange={e => setSayimDurumu(e.target.value)} style={inputStil}>
                      <option value="Sayılmadı">Sayılmadı</option>
                      <option value="Sayıldı">Sayıldı</option>
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📍" baslik="BİGBAG BÖLGESİ" />
                    <input type="text" value={bigbagBolgesi} onChange={e => setBigbagBolgesi(e.target.value)} placeholder="Örn: A-1" style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {depoIzin.gunlukOku && <div style={{ ...labelStil, border: '1px solid #86efac', borderRadius: '10px', padding: '9px', background: '#f0fdf4' }}>
                    <AlanEtiketi ikon="📄" baslik="GÜNLÜK ORTAK İŞ EMİRLERİ" />
                    <div style={{ fontSize: '11px', color: '#166534', margin: '4px 0 7px' }}>Depocu gün başında iş emirlerini bir kez ekler. Bu BigBag kaydedilirken günlük listedeki iş emirlerinin tamamı kayda bağlanır. Liste gün temizlenene kadar ortak kullanılır.</div>
                    <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #bbf7d0', borderRadius: '8px', background: 'white', padding: '7px' }}>
                      {gunlukIsEmriYukleniyor ? <div style={{ fontSize: '11px', padding: '6px' }}>Günlük liste yükleniyor...</div> : gunlukIsEmirleri.length ? gunlukIsEmirleri.map(ie => (
                        <div key={ie.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '6px 3px', fontSize: '12px', color: '#14532d' }}>
                          <strong>{ie.is_emri_no}</strong>
                          {depoIzin.gunlukSil && <button type="button" onClick={() => gunlukIsEmriSil(ie.id)} style={{ border: 'none', background: '#fee2e2', color: '#991b1b', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer' }}>Sil</button>}
                        </div>
                      )) : <div style={{ fontSize: '11px', color: '#64748b', padding: '6px' }}>Bugün ortak liste boş. İş emirlerini aşağıdan ekleyin.</div>}
                    </div>
                    {depoIzin.gunlukEkle && <input type="text" value={isEmri} onChange={e => { setIsEmri(e.target.value); setManuelIsEmriMesaj('') }} placeholder="İş emri no (örn. L-184-2026)" style={{ ...inputStil, marginTop: '7px' }} />}
                    {depoIzin.gunlukEkle && <button type="button" onClick={gunlukIsEmriEkle} style={{ marginTop: '5px', padding: '6px 10px', border: 'none', borderRadius: '7px', background: '#15803d', color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '11px' }}>+ Doğrula ve günlük listeye ekle</button>}
                    {depoIzin.gunlukTemizle && <button type="button" onClick={gunlukIsEmirleriniTemizle} disabled={!gunlukIsEmirleri.length} style={{ marginTop: '7px', padding: '6px 10px', border: '1px solid #b91c1c', borderRadius: '7px', background: gunlukIsEmirleri.length ? '#fee2e2' : '#f1f5f9', color: gunlukIsEmirleri.length ? '#991b1b' : '#94a3b8', fontWeight: 'bold', cursor: gunlukIsEmirleri.length ? 'pointer' : 'not-allowed', fontSize: '11px', width: '100%' }}>🧹 Günü temizle</button>}
                    {manuelIsEmriMesaj && <div style={{ marginTop: '6px', fontSize: '11px', fontWeight: 'bold', color: manuelIsEmriMesaj.includes('bulunamadı') || manuelIsEmriMesaj.includes('yazın') || manuelIsEmriMesaj.includes('Kaydedilemedi') ? '#b91c1c' : '#166534' }}>{manuelIsEmriMesaj}</div>}
                  </div>}
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏭" baslik="HAMMADDE KAYNAĞI" />
                    <select value={kaynak} onChange={e => setKaynak(e.target.value)} style={inputStil}>
                      {HAMMADDE_KAYNAKLARI.map(k => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div>
                <span style={labelStil}><AlanEtiketi ikon="📷" baslik="NUMUNE ÜRÜN GÖRSELİ (FOTOĞRAF)" /></span>
                <div style={{ marginTop: '7px', padding: '14px', border: '2px dashed #4ade80', borderRadius: '12px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                  {numuneGorsel && <><img src={numuneGorsel} alt="Numune önizleme" onClick={()=>setBuyukGorsel(numuneGorsel)} style={{width:'100%',maxHeight:240,objectFit:'contain',cursor:'zoom-in'}}/><button type="button" disabled={yeniBigBagKaydediliyor} onClick={()=>setNumuneGorsel('')}>Fotoğrafı kaldır</button></>}
                  <KameraCekim disabled={yeniBigBagKaydediliyor} onCapture={yeniGorselSecildi} label={numuneGorsel?'Yeniden çek':'Numune fotoğrafı çek'}/>
                </div>
              </div>

              <div>
                <span style={labelStil}><AlanEtiketi ikon="🔲" baslik="QR & KALICI KİMLİK KODU (T.C.) *" /></span>
                <div style={{ marginTop: '7px', padding: '16px', border: '1px solid #86efac', borderRadius: '12px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                  <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#14532d' }}>QR kodu kayıt tamamlandıktan sonra oluşturulur.</div>
                  <div style={{ marginTop: '8px', fontWeight: 'bold', fontSize: '18px', color: '#14532d', letterSpacing: '1.5px' }}>
                    {'Kayıt sonrası atanır'}
                  </div>
                  <div style={{ fontSize: '11px', color: '#15803d', marginTop: '2px' }}>
                    Günlük BigBag No her gün 1'den başlasa bile bu kimlik kodu her çuvala özel atanır
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={yeniBigBagKaydediliyor}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #15803d 0%, #16a34a 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  marginTop: '4px',
                  boxShadow: '0 8px 18px -6px rgba(22, 163, 74, 0.45)'
                }}
              >
                Kaydet & Etiket Oluştur
              </button>
            </form>
          )}

          {sekme === 'qr' && depoIzin.qr && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', border: '1px solid #86efac', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0, color: '#14532d' }}>BigBag QR Kod Okut</h3>
                  {depoIzin.qrSayim && (<button
                    type="button"
                    onClick={() => {
                      setQrSayimModu(prev => !prev)
                      setSonSayimBildirimi('')
                    }}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border: qrSayimModu ? '2px solid #0284c7' : '1px solid #86efac',
                      backgroundColor: qrSayimModu ? '#0284c7' : '#f0fdf4',
                      color: qrSayimModu ? '#ffffff' : '#14532d',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    {qrSayimModu ? '✓ QR Sayım Modu AÇIK' : '☐ QR Okutunca "Sayıldı" Yap'}
                  </button>)}
                </div>

                <p style={{ fontSize: '13px', color: '#15803d', marginTop: '0' }}>
                  {qrSayimModu
                    ? 'QR Sayım Modu aktif: Okuttuğunuz BigBag otomatik Sayıldı yapılır ve kamera sıradaki BigBag için hazır kalır.'
                    : (depoIzin.ekle ? 'QR kodu okuttuğunuzda Yeni BigBag Girişi ekranına aktarılırsınız.' : 'QR kodu okuttuğunuzda kayıt detayını görüntülersiniz.')}
                </p>

                {sonSayimBildirimi && (
                  <div style={{ padding: '10px 12px', marginBottom: '10px', borderRadius: '10px', backgroundColor: '#e0f2fe', border: '1px solid #0284c7', color: '#0c4a6e', fontSize: '12px', fontWeight: 800 }}>
                    {sonSayimBildirimi}
                  </div>
                )}

                <div id="qr-okuyucu" style={{ width: '100%' }}></div>
              </div>

              <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)', border: '1.5px solid #22c55e' }}>
                <h4 style={{ margin: 0, color: '#15803d' }}>QR Okunamıyor mu? Kimlik No ile Bul</h4>
                <p style={{ fontSize: '12px', color: '#15803d', marginTop: '4px' }}>
                  Etiketin altındaki <b>CSR0001</b> kodunu (veya sadece <b>1</b>) yazarak BigBag bilgilerine ulaşabilirsiniz.
                </p>
                <input
                  type="text"
                  value={manuelCsrArama}
                  onChange={e => setManuelCsrArama(e.target.value)}
                  placeholder="Örn: CSR0001 veya 1"
                  style={inputStil}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => manuelCsrSorgula('detay')}
                    style={{ padding: '11px 8px', backgroundColor: '#14532d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    {depoIzin.detay ? "Detay / Düzenle" : "Detay Görüntüle"}
                  </button>
                  {depoIzin.sayim && (<button
                    type="button"
                    onClick={() => manuelCsrSorgula('sayim')}
                    style={{ padding: '11px 8px', backgroundColor: '#0284c7', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Sayıldı Yap
                  </button>)}
                  {depoIzin.ekle && (<button
                    type="button"
                    onClick={() => manuelCsrSorgula('kopyala')}
                    style={{ padding: '11px 8px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Yeni Giriş
                  </button>)}
                </div>
              </div>
            </div>
          )}

          {sekme === 'sevkiyat' && depoIzin.sevkOku && <div className="csr-archive-shortcut no-print"><span>Geçmiş sevkiyat kayıtları Dijital Arşiv'de.</span><div><button type="button" onClick={()=>context.arsiveGit('depo','sevkiyat')}>Sevkiyat listeleri ›</button><button type="button" onClick={()=>context.arsiveGit('depo','sevkiyat_form')}>Sevkiyat formları ›</button></div></div>}
          {sekme === 'sevkiyat' && sevkiyatYetkisiVar && (
            <form
              id="yazdirilacak-sevkiyat-formu"
              onSubmit={sevkiyatFormunuKaydet}
              style={{
                backgroundColor: '#ffffff',
                padding: '18px',
                borderRadius: '16px',
                border: '1.5px solid #0f766e',
                boxShadow: '0 6px 18px -6px rgba(15, 118, 110, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                color: '#0f172a'
              }}
            >
              <FormBaslik no="DPL.FR.004" />
              <div style={{ fontSize: '11px', color: '#475569' }}>Yetkili: {aktifKullaniciAdi}</div>
              <div className="no-print" role="note" style={{ fontSize: '12px', padding: '8px 10px', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #f59e0b', color: '#92400e', fontWeight: 700 }}>
                Form kaydedilince Kalite onayına gider. BigBag'ler Yıldız Hanım (veya üst yönetim) onayladıktan sonra SATILDI olur ve stoktan düşer. Her satır CSR numarasıyla (listeden veya tekli ekleme ile) eklenmelidir.
              </div>

              <div
                className="no-print"
                style={{
                  padding: '12px',
                  borderRadius: '12px',
                  backgroundColor: '#f0fdfa',
                  border: '1.5px solid #14b8a6',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f766e' }}>
                  ⚡ KAYITLI SEVKİYAT LİSTESİNDEN OTOMATİK DOLDUR
                </div>

                <select
                  value={seciliHazirListeId}
                  onChange={e => kayitliListedenSevkiyatFormunuDoldur(e.target.value)}
                  style={{ ...inputStil, marginTop: 0, borderColor: '#14b8a6', fontSize: '13px' }}
                >
                  <option value="">
                    {kayitliSevkiyatListeleri.length > 0
                      ? `-- Kayıtlı Sevkiyat Listesi Seçin (${kayitliSevkiyatListeleri.length} Liste) --`
                      : '-- Henüz Kayıtlı Sevkiyat Listesi Yok (Liste sekmesinden kaydedin) --'}
                  </option>
                  {kayitliSevkiyatListeleri.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.baslik} • {new Date(l.olusturmaZamani).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </option>
                  ))}
                </select>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={formTekliCsrEkle}
                    onChange={e => setFormTekliCsrEkle(e.target.value)}
                    placeholder="Tekli Kimlik No ile satıra ekle (Örn: CSR0001 veya 1)"
                    style={{ ...miniInputStil, borderColor: '#14b8a6' }}
                  />
                  <button
                    type="button"
                    onClick={tekliCsrIleFormaSatirEkle}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#0f766e',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    + Satıra Ekle
                  </button>
                </div>
              </div>

              {sevkiyatMesaji && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #16a34a',
                    color: '#14532d',
                    fontSize: '12px',
                    fontWeight: 700
                  }}
                >
                  {sevkiyatMesaji}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label style={labelStil}>
                  FİRMA
                  <input
                    type="text"
                    value={sevkiyatFormu.firma}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, firma: e.target.value })}
                    list="csr-sevkiyat-musteriler"
                    required
                    placeholder="Müşteri seçin veya yazın"
                    style={inputStil}
                  />
                  <datalist id="csr-sevkiyat-musteriler">{MUSTERI_LISTESI.map(m => <option key={m} value={m} />)}</datalist>
                </label>

                <label style={labelStil}>
                  SEVK ADRESİ
                  <input
                    type="text"
                    value={sevkiyatFormu.sevkAdresi}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, sevkAdresi: e.target.value })}
                    placeholder="Sevk adresi"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  ARAÇ PLAKA
                  <input
                    type="text"
                    value={sevkiyatFormu.aracPlaka}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, aracPlaka: e.target.value })}
                    placeholder="Örn: 54 ABC 123"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  ÜRÜN KODU
                  <input
                    type="text"
                    value={sevkiyatFormu.urunKodu}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, urunKodu: e.target.value })}
                    placeholder="Örn: r-LDPE 2000"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  TARİH
                  <input
                    type="date"
                    value={sevkiyatFormu.tarih}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, tarih: e.target.value })}
                    style={inputStil}
                  />
                </label>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #94a3b8', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '640px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#e2e8f0', color: '#0f172a' }}>
                      <th style={{ border: '1px solid #94a3b8', padding: '7px 5px', width: '54px' }}>Sıra No</th>
                      <th style={{ border: '1px solid #94a3b8', padding: '7px 6px' }}>Ürün</th>
                      <th style={{ border: '1px solid #94a3b8', padding: '7px 6px' }}>İş Emri</th>
<th style={{ border: '1px solid #94a3b8', padding: '7px 8px', minWidth: '240px', width: '260px' }}>Lot No</th>                      <th style={{ border: '1px solid #94a3b8', padding: '7px 6px' }}>Üretim Tarihi / Dolum Tarihi</th>
                      <th style={{ border: '1px solid #94a3b8', padding: '7px 6px' }}>Big Bag No</th>
                      <th style={{ border: '1px solid #94a3b8', padding: '7px 6px' }}>Miktar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sevkiyatFormu.satirlar.map((satir, idx) => (
                      <tr key={satir.siraNo}>
                        <td style={{ border: '1px solid #cbd5e1', padding: '5px', textAlign: 'center', fontWeight: 700, backgroundColor: '#f8fafc' }}>
                          {satir.siraNo}
                          {satir.seriNo && <div style={{ fontSize: '9px', fontWeight: 600, color: '#0f766e', whiteSpace: 'nowrap' }}>{satir.seriNo}</div>}
                          {satir.seriNo && <button type="button" className="no-print" title="Satırı temizle" aria-label={`${satir.siraNo}. satırı temizle`} onClick={() => { for (const alan of ['urun', 'isEmri', 'lotNo', 'uretimDolumTarihi', 'bigBagNo', 'miktar', 'seriNo']) sevkiyatSatirGuncelle(idx, alan, '') }} style={{ border: 'none', background: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: '11px', padding: 0 }}>✕</button>}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '3px' }}>
                          <input
                            type="text"
                            value={satir.urun}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'urun', e.target.value)}
                            style={{ width: '100%', border: 'none', padding: '4px', fontSize: '12px', boxSizing: 'border-box' }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '3px' }}>
                          <input
                            type="text"
                            value={satir.isEmri}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'isEmri', e.target.value)}
                            style={{ width: '100%', border: 'none', padding: '4px', fontSize: '12px', boxSizing: 'border-box' }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '4px', minWidth: '250px', verticalAlign: 'top' }}>
                          <textarea
                            rows={3}
                            value={satir.lotNo}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'lotNo', e.target.value)}
                            placeholder="RPX2026011212-1253, RPX2026011212-1254..."
                            style={{
                              width: '100%',
                              minHeight: '58px',
                              border: '1px solid #e2e8f0',
                              borderRadius: '4px',
                              padding: '4px 6px',
                              fontSize: '11px',
                              lineHeight: 1.35,
                              resize: 'vertical',
                              boxSizing: 'border-box',
                              fontFamily: 'inherit'
                            }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '3px' }}>
                          <input
                            type="text"
                            value={satir.uretimDolumTarihi}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'uretimDolumTarihi', e.target.value)}
                            style={{ width: '100%', border: 'none', padding: '4px', fontSize: '12px', boxSizing: 'border-box' }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '3px' }}>
                          <input
                            type="text"
                            value={satir.bigBagNo}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'bigBagNo', e.target.value)}
                            style={{ width: '100%', border: 'none', padding: '4px', fontSize: '12px', boxSizing: 'border-box' }}
                          />
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '3px' }}>
                          <input
                            type="text"
                            value={satir.miktar}
                            onChange={e => sevkiyatSatirGuncelle(idx, 'miktar', e.target.value)}
                            style={{ width: '100%', border: 'none', padding: '4px', fontSize: '12px', boxSizing: 'border-box' }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '10px', backgroundColor: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a' }}>*Araç Kontrol</div>
                {sevkiyatFormu.aracKontrol.map((item, idx) => (
                  <div key={item.madde} style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.7fr 1.1fr', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>{item.madde}</span>
                    <select
                      value={item.durum}
                      onChange={e => sevkiyatKontrolGuncelle(idx, 'durum', e.target.value)}
                      style={miniInputStil}
                    >
                      <option value="Uygun">Uygun</option>
                      <option value="Uygun Değil">Uygun Değil</option>
                    </select>
                    <input
                      type="text"
                      value={item.aciklama}
                      onChange={e => sevkiyatKontrolGuncelle(idx, 'aciklama', e.target.value)}
                      placeholder="Açıklama"
                      style={miniInputStil}
                    />
                  </div>
                ))}
              </div>

              <label style={labelStil}>
                AÇIKLAMALAR
                <textarea
                  rows={3}
                  value={sevkiyatFormu.aciklamalar}
                  onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, aciklamalar: e.target.value })}
                  placeholder="Açıklamalar..."
                  style={{ ...inputStil, resize: 'vertical' }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label style={labelStil}>
                  SEVKİ YAPAN PERSONEL (ADI-SOYADI, İMZA)
                  <input
                    type="text"
                    value={sevkiyatFormu.sevkiYapanPersonel}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, sevkiYapanPersonel: e.target.value })}
                    placeholder="Adı-Soyadı, İmza"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  TESLİM ALAN (KURUM, ADI-SOYADI, İMZA, KAŞE)
                  <input
                    type="text"
                    value={sevkiyatFormu.teslimAlan}
                    onChange={e => setSevkiyatFormu({ ...sevkiyatFormu, teslimAlan: e.target.value })}
                    placeholder="Kurum, Adı-Soyadı, İmza, Kaşe"
                    style={inputStil}
                  />
                </label>
              </div>

              <div className="no-print" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{ flex: 1, minWidth: '140px', padding: '13px', backgroundColor: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '10px', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}
                >
                  🖨️ Yazdır / PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSevkiyatFormu(bosSevkiyatFormuOlustur(bugunTarih))
                    setSeciliHazirListeId('')
                    setSevkiyatMesaji('')
                  }}
                  style={{ padding: '13px 16px', backgroundColor: '#e2e8f0', color: '#1e293b', border: 'none', borderRadius: '10px', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}
                >
                  Temizle
                </button>
                <button
                  type="submit"
                  disabled={sevkiyatKaydediliyor}
                  style={{ flex: 2, minWidth: '180px', padding: '13px', backgroundColor: '#15803d', color: '#ffffff', border: 'none', borderRadius: '10px', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}
                >
                  {sevkiyatKaydediliyor ? 'Gönderiliyor...' : 'Kalite Onayına Gönder'}
                </button>
              </div>
            </form>
          )}

          {sekme === 'liste' && depoIzin.liste && !seciliListeFiltre && (
            <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', border: '1px solid #86efac', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)' }}>
              <h3 style={{ margin: '0 0 6px 0', color: '#14532d', textAlign: 'center' }}>Hangi Listeyi Görmek İstiyorsunuz?</h3>
              <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: '#15803d', textAlign: 'center' }}>
                Önce durum grubunu veya doğrudan r-LDPE ürün kodunu seçin:
              </p>

              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '8px', letterSpacing: '0.5px', textAlign: 'center' }}>
                DURUM GRUPLARI
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '18px' }}>
                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #16a34a',
                    background: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 100%)',
                    color: '#14532d',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>DEPODAKİ TÜM ÜRÜNLER</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{depoStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamDepoKg.toLocaleString('tr-TR')} kg</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'SATILDI' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #ef4444',
                    background: 'linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)',
                    color: '#991b1b',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>SATILAN ÜRÜNLER</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{satilanStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamSatilanKg.toLocaleString('tr-TR')} kg</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'AGROMELDEN BESLEME' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #f59e0b',
                    background: 'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)',
                    color: '#92400e',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>AGROMELDEN BESLENEN</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{agromelStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamAgromelKg.toLocaleString('tr-TR')} kg</div>
                </button>

                {karantinaStok.length > 0 && <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'KARANTINA' })}
                  style={{ padding: '14px', borderRadius: '12px', border: '1.5px solid #7c3aed', background: 'linear-gradient(135deg, #ffffff 0%, #f5f3ff 100%)', color: '#5b21b6', textAlign: 'left', cursor: 'pointer' }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>KARANTİNA (İADE)</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{karantinaStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{karantinaStok.reduce((t, x) => t + Number(x.miktar || 0), 0).toLocaleString('tr-TR')} kg</div>
                </button>}

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'TUMU' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #15803d',
                    background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
                    color: '#14532d',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>TÜM r-LDPE KAYITLAR</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{genelFiltreliKayitlar.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamTumKg.toLocaleString('tr-TR')} kg</div>
                </button>
              </div>

              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '8px', letterSpacing: '0.5px', textAlign: 'center' }}>
                r-LDPE ÜRÜN GRUPLARI (AYRI RENKLER)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {tumUrunGruplari.map(g => (
                  <button
                    key={g.kod}
                    type="button"
                    onClick={() => setSeciliListeFiltre({ tip: 'urun', deger: g.kod })}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: `1.5px solid ${g.renk}`,
                      background: `linear-gradient(135deg, #ffffff 0%, ${g.renk}18 100%)`,
                      color: g.renk,
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', fontSize: '13px' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '999px', backgroundColor: g.renk }} />
                      <span>{g.kod}</span>
                    </div>
                    <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px', color: '#0f172a' }}>{g.adet} BigBag</div>
                    <div style={{ fontSize: '12px', color: g.renk, fontWeight: 700, marginTop: '2px' }}>{g.toplamKg.toLocaleString('tr-TR')} kg</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sekme === 'liste' && depoIzin.liste && seciliListeFiltre && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => { setSeciliListeFiltre(null); setArama('') }}
                  style={{ padding: '9px 12px', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                >
                  ← Grup Seçimi
                </button>
                <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#14532d' }}>
                  {aktifListeBasligi} ({filtrelenmisKayitlar.length})
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                <button
                  type="button"
                  onClick={() => setFiltreSayim(prev => (prev === 'Sayıldı' ? 'TUMU' : 'Sayıldı'))}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '11px',
                    border: filtreSayim === 'Sayıldı' ? '2px solid #0284c7' : '1px solid #7dd3fc',
                    backgroundColor: filtreSayim === 'Sayıldı' ? '#e0f2fe' : '#ffffff',
                    color: '#0369a1',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800 }}>SAYIM TAMAMLANAN (SAYILDI)</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '2px' }}>
                    {sayilmisGrupKayitlari.length} Adet • {sayilmisToplamKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltreSayim(prev => (prev === 'Sayılmadı' ? 'TUMU' : 'Sayılmadı'))}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '11px',
                    border: filtreSayim === 'Sayılmadı' ? '2px solid #d97706' : '1px solid #fcd34d',
                    backgroundColor: filtreSayim === 'Sayılmadı' ? '#fef3c7' : '#ffffff',
                    color: '#92400e',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800 }}>SAYIM BEKLEYEN (SAYILMADI)</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '2px' }}>
                    {sayilmamisGrupKayitlari.length} Adet • {sayilmamisToplamKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '9px 12px',
                  marginBottom: '10px',
                  borderRadius: '11px',
                  backgroundColor: hizliSayimModu ? '#e0f2fe' : '#ffffff',
                  border: hizliSayimModu ? '1.5px solid #0284c7' : '1px solid #86efac'
                }}
              >
                {depoIzin.sayim && (<button
                  type="button"
                  onClick={() => {
                    setHizliSayimModu(prev => !prev)
                    setSonSayimBildirimi('')
                  }}
                  style={{
                    padding: '7px 11px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: hizliSayimModu ? '#0284c7' : '#15803d',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  {hizliSayimModu ? '✓ Hızlı Sayım Modu AÇIK (Tek Dokunuş)' : '📊 Hızlı Sayım Modunu Aç'}
                </button>)}

                <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1' }}>
                  {sonSayimBildirimi || (hizliSayimModu ? 'Satırdaki sayım rozetine dokunarak Sayıldı/Sayılmadı yapın' : 'Detay veya sayım için satıra tıklayın')}
                </span>
              </div>

              <input
                type="text"
                value={arama}
                onChange={e => setArama(e.target.value)}
                placeholder="Kimlik No (CSR0001), Ürün Kodu, MFI, Bölge veya Müşteri Ara..."
                style={{ ...inputStil, marginBottom: '10px', marginTop: 0 }}
              />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  marginBottom: '10px',
                  borderRadius: '12px',
                  backgroundColor: seciliSevkiyatIdler.length > 0 ? '#fef9c3' : '#ffffff',
                  border: seciliSevkiyatIdler.length > 0 ? '1.5px solid #eab308' : '1px solid #86efac'
                }}
              >
                {depoIzin.sevkEkle && (<button
                  type="button"
                  onClick={gorunenlerinTumunuSecVeyaKaldir}
                  style={{
                    padding: '7px 11px',
                    borderRadius: '8px',
                    border: '1px solid #15803d',
                    backgroundColor: gorunenHepsiSecili ? '#15803d' : '#f0fdf4',
                    color: gorunenHepsiSecili ? '#ffffff' : '#14532d',
                    fontWeight: 'bold',
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  {gorunenHepsiSecili ? '✓ Görünenlerin Seçimini Kaldır' : '☐ Görünenlerin Tümünü Seç'}
                </button>)}

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {seciliSevkiyatIdler.length > 0 && (
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#854d0e' }}>
                      {seciliSevkiyatIdler.length} Seçili ({seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg)
                    </span>
                  )}
                  {depoIzin.sevkEkle && (<button
                    type="button"
                    disabled={seciliSevkiyatIdler.length === 0}
                    onClick={() => setSevkiyatModalAcik(true)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: seciliSevkiyatIdler.length > 0 ? '#ca8a04' : '#cbd5e1',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: seciliSevkiyatIdler.length > 0 ? 'pointer' : 'not-allowed'
                    }}
                  >
                    🚚 Sevkiyat Listesi Çıkart ({seciliSevkiyatIdler.length})
                  </button>)}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {filtrelenmisKayitlar.length > 0 ? (
                  filtrelenmisKayitlar.map(k => {
                    const normKod = rLdpeKodNormalizeEt(k.urun_kodu)
                    const uRenk = urunRengiGetir(normKod)
                    const seciliMi = seciliSevkiyatIdler.includes(k.id)
                    const sayildiMi = (k.sayim_durumu || 'Sayılmadı') === 'Sayıldı'
                    const sonIslemKisa = k.son_islem_yapan ? k.son_islem_yapan.split(' ')[0] : ''

                    return (
                      <div
                        key={k.id}
                        onClick={() => {
                          if (hizliSayimModu) {
                            hizliSayimDegistir(k)
                          } else {
                            setDetayKayit({ ...k, urun_kodu: normKod })
                          }
                        }}
                        style={{
                          backgroundColor: seciliMi ? '#fefce8' : 'white',
                          padding: '12px 14px',
                          borderRadius: '12px',
                          boxShadow: '0 2px 6px rgba(22, 163, 74, 0.08)',
                          border: seciliMi ? '1.5px solid #eab308' : hizliSayimModu ? '1px solid #bae6fd' : '1px solid transparent',
                          borderLeft: `5px solid ${DURUM_RENKLERI[k.durum] || '#16a34a'}`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          {depoIzin.sevkEkle && (<input
                            type="checkbox"
                            checked={seciliMi}
                            disabled={B5_AKTIF && k.b5_sevkiyata_hazir!==true && !seciliMi}
                            onClick={e => e.stopPropagation()}
                            onChange={() => sevkiyatSecimDegistir(k.id)}
                            title="Sevkiyat listesine ekle"
                            style={{ width: '19px', height: '19px', accentColor: '#ca8a04', cursor: 'pointer', flexShrink: 0 }}
                          />)}

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#14532d' }}>{k.seri_no}</span>
                              {B5_AKTIF && k.b5_teslim_durumu==='TESLIM_BEKLIYOR' && <span style={{fontSize:11,color:'#92400e',background:'#fef3c7',padding:'2px 5px',borderRadius:4}}>Teslim bekliyor</span>}
                              <span
                                style={{
                                  padding: '3px 8px',
                                  backgroundColor: `${uRenk}18`,
                                  color: uRenk,
                                  border: `1px solid ${uRenk}66`,
                                  borderRadius: '6px',
                                  fontWeight: 'bold',
                                  fontSize: '12px'
                                }}
                              >
                                {normKod}
                              </span>
                              <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                                {k.miktar} kg
                              </span>

                              <button disabled={!(depoIzin.sayim)}
                                type="button"
                                onClick={e => {
                                  e.stopPropagation()
                                  hizliSayimDegistir(k)
                                }}
                                title="Sayım durumunu değiştirmek için dokunun"
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  border: sayildiMi ? '1px solid #0284c7' : '1px solid #cbd5e1',
                                  backgroundColor: sayildiMi ? '#e0f2fe' : '#f1f5f9',
                                  color: sayildiMi ? '#0369a1' : '#475569',
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  cursor: 'pointer'
                                }}
                              >
                                {sayildiMi ? '✓ Sayıldı' : '○ Sayılmadı'}
                              </button>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: '#475569' }}>
                              {k.bigbag_bolgesi && (
                                <span style={{ fontWeight: 700, color: '#0369a1' }}>📍 {k.bigbag_bolgesi}</span>
                              )}
                              {k.melt_flow_index && (
                                <span style={{ padding: '1px 6px', borderRadius: '5px', backgroundColor: '#eef2ff', color: '#3730a3', fontWeight: 700 }}>
                                  MFI: {k.melt_flow_index}
                                </span>
                              )}
                              {k.kul_orani && (
                                <span style={{ padding: '1px 6px', borderRadius: '5px', backgroundColor: '#eef2ff', color: '#3730a3', fontWeight: 700 }}>
                                  Kül: {k.kul_orani}
                                </span>
                              )}
                              {sonIslemKisa && (
                                <span style={{ color: '#64748b' }}>
                                  Son: <b>{sonIslemKisa}</b>
                                  {k.son_islem_zamani ? ` (${new Date(k.son_islem_zamani).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })})` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                          {k.durum === 'KARANTINA' ? <span title="İade: yalnız Kalite kararıyla değişir" style={{ padding: '6px 8px', borderRadius: '7px', fontWeight: 'bold', fontSize: '11px', backgroundColor: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd' }}>KARANTİNA</span> : <select disabled={!(depoIzin.genel || depoIzin.sat || depoIzin.agro)}
                            value={k.durum}
                            onChange={e => durumDegisikligiYonet(k, e.target.value)}
                            style={{
                              padding: '6px',
                              borderRadius: '7px',
                              fontWeight: 'bold',
                              fontSize: '11px',
                              border: '1px solid #86efac',
                              backgroundColor: k.durum === 'DEPO SEVK' ? '#dcfce7' : k.durum === 'SATILDI' ? '#fee2e2' : '#fef3c7',
                              color: k.durum === 'DEPO SEVK' ? '#14532d' : k.durum === 'SATILDI' ? '#991b1b' : '#92400e'
                            }}
                          >
                            <option disabled={k.durum !== "DEPO SEVK" && !depoGeriAlmaIzni(k)} value="DEPO SEVK">{k.durum === "DEPO SEVK" ? "DEPO SEVK" : "Depoya geri al"}</option>
                            <option disabled={!(depoDurumIzni("SATILDI"))} value="SATILDI">SATILDI</option>
                            <option disabled={!(depoDurumIzni("AGROMELDEN BESLEME"))} value="AGROMELDEN BESLEME">AGROMELDEN BESLEME</option>
                          </select>}

                          {depoIzin.etiket && (<button
                            type="button"
                            onClick={() => setSeciliEtiket(k)}
                            style={{ padding: '6px 10px', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '7px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}
                          >
                            QR
                          </button>)}
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', textAlign: 'center', color: '#15803d', fontSize: '13px' }}>
                    Bu grupta ve seçili filtrede r-LDPE kayıt bulunamadı.
                  </div>
                )}
              </div>
            </div>
          )}
        </>
  )
}
