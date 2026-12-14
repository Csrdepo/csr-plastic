import useIstek from './hooks/useIstek'
import BildirimListesi from './components/BildirimListesi'
import BildirimFormu from './components/BildirimFormu'
import AdminSekmeler from './components/AdminSekmeler'
import BildirimFiltreleri from './components/BildirimFiltreleri'
import { lazy, Suspense, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
const UygunsuzlukPage = lazy(() => import('../Uygunsuzluk/UygunsuzlukPage.jsx'))

export default function IstekPage({ kullanici, oturum, yetkiler = [], geri, arsivModu = false, arsiveGit }) {
  const [uygAcik, setUygAcik] = useState(false)
  const [uygSayi, setUygSayi] = useState(0)
  // Uygunsuzluk (KYS.FR.010): vardiya amiri / kalite için bekleyen sayısı; sunucu rolü kendisi denetler.
  useEffect(() => {
    let aktif = true
    if (!arsivModu && !uygAcik) supabase.rpc('csr_uyg_listesi', { p_mod: 'BEKLEYEN' }).then(({ data, error }) => { if (aktif) setUygSayi(!error && Array.isArray(data) ? data.length : 0) }).catch(() => {})
    return () => { aktif = false }
  }, [arsivModu, uygAcik])
  const {
    tur, setTur,
    konu, setKonu,
    aciklama, setAciklama,
    filtre, setFiltre,
    durumFiltre, setDurumFiltre,
    cevapTaslaklari, setCevapTaslaklari,
    mesaj,
    yukleniyor,
    gonderiliyor,
    islemdekiId,
    acikBildirimler, setAcikBildirimler,
    adminSekme, setAdminSekme,
    kullaniciAdi,
    okuyabilir,
    adminMi,
    durumlar,
    renkler,
    bildirimGonder,
    durumGuncelle,
    cevapKaydet,
    gelenSayisi,
    arsivSayisi,
    gorunenBildirimler,
  } = useIstek({ kullanici, oturum, yetkiler, arsivModu })
  const kendiTakibi = oturum?.user?.id === 'e47305ce-5661-42f6-82af-435e0576d14f'
  const kartStili = {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: 14,
    padding: 18,
  }

  const alanStili = {
    width: '100%',
    padding: '12px 14px',
    border: '1px solid #d1d5db',
    borderRadius: 9,
    fontSize: 14,
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  }

  if (uygAcik && !arsivModu) return <Suspense fallback={<p role="status">Uygunsuzluk formu açılıyor…</p>}><UygunsuzlukPage baslangicSekme={uygSayi > 0 ? 'bekleyen' : 'yeni'} geri={() => { setUygAcik(false); window.scrollTo(0, 0) }} /></Suspense>

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f3f4f6',
      padding: 20,
      fontFamily: "'Segoe UI', sans-serif",
      color: '#1f2937',
    }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        {!arsivModu && <button
          type="button"
          onClick={geri}
          style={{
            border: 'none',
            background: 'transparent',
            color: '#4b5563',
            cursor: 'pointer',
            fontSize: 14,
            marginBottom: 18,
          }}
        >
          ← Ana ekrana dön
        </button>}

        {!arsivModu && <div style={{
          background: okuyabilir
            ? 'linear-gradient(135deg, #164e63, #0f766e)'
            : 'linear-gradient(135deg, #581c87, #7c3aed)',
          color: '#fff',
          padding: '26px 24px',
          borderRadius: 16,
          marginBottom: 22,
        }}>
          <div style={{ fontSize: 13, opacity: 0.85 }}>
            {okuyabilir && !kendiTakibi ? 'PERSONEL BAŞVURULARI' : 'ÇALIŞAN GERİ BİLDİRİM SİSTEMİ'}
          </div>
          <h1 style={{ fontSize: 27, margin: '8px 0' }}>
            İstek • Öneri • Şikâyet
          </h1>
          <p style={{ margin: 0, opacity: 0.9, fontSize: 14 }}>
            Merhaba {kullaniciAdi}.
          </p>
        </div>}

        {!arsivModu && <div style={{ ...kartStili, marginBottom: 22, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', borderLeft: '6px solid #b45309' }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontSize: 18, margin: 0 }}>Uygunsuzluk Formu <span style={{ fontSize: 13, color: '#6b7280', fontWeight: 400 }}>KYS.FR.010</span></h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#4b5563' }}>Tespit ettiğiniz bir uygunsuzluğu bildirin. Önce vardiya amiri onaylar, sonra Kalite değerlendirir.</p>
          </div>
          <button type="button" onClick={() => { setUygAcik(true); window.scrollTo(0, 0) }} style={{ minHeight: 48, padding: '10px 18px', borderRadius: 10, border: 0, background: '#b45309', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
            Uygunsuzluk bildir{uygSayi > 0 ? ` · ${uygSayi} bekleyen` : ''}
          </button>
        </div>}

        {!arsivModu && <BildirimFormu
          kartStili={kartStili}
          alanStili={alanStili}
          tur={tur}
          setTur={setTur}
          konu={konu}
          setKonu={setKonu}
          aciklama={aciklama}
          setAciklama={setAciklama}
          bildirimGonder={bildirimGonder}
          gonderiliyor={gonderiliyor}
          mesaj={mesaj}
        />}
        {arsivModu && mesaj && <p role="status">{mesaj}</p>}
        {okuyabilir && (
          <div style={{ ...kartStili, marginTop: 22 }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}>
              <h2 style={{ fontSize: 19, margin: 0 }}>
                {arsivModu ? 'Sonuçlanan başvurular' : kendiTakibi ? 'Aktif başvurularım' : 'Gelen çalışan bildirimleri'} ({arsivModu ? arsivSayisi : gelenSayisi})
              </h2>

              <BildirimFiltreleri
                filtre={filtre}
                setFiltre={setFiltre}
                adminMi={okuyabilir}
                durumFiltre={durumFiltre}
                setDurumFiltre={setDurumFiltre}
                durumlar={durumlar}
                alanStili={alanStili}
              />
            </div>

            {!arsivModu && <AdminSekmeler
              adminSekme={adminSekme}
              setAdminSekme={setAdminSekme}
              setDurumFiltre={setDurumFiltre}
              gelenSayisi={gelenSayisi}
              arsivSayisi={arsivSayisi}
              arsiveGit={()=>arsiveGit?.('istek','istek_arsiv')}
            />}

            <BildirimListesi
              arsivModu={arsivModu}
              yukleniyor={yukleniyor}
              gorunenBildirimler={gorunenBildirimler}
              adminMi={adminMi}
              renkler={renkler}
              durumlar={durumlar}
              islemdekiId={islemdekiId}
              cevapTaslaklari={cevapTaslaklari}
              setCevapTaslaklari={setCevapTaslaklari}
              acikBildirimler={acikBildirimler}
              setAcikBildirimler={setAcikBildirimler}
              durumGuncelle={durumGuncelle}
              cevapKaydet={cevapKaydet}
              alanStili={alanStili}
            />
          </div>
        )}

        <p style={{
          textAlign: 'center',
          color: '#9ca3af',
          fontSize: 12,
          marginTop: 20,
        }}>
          CSR • İstek, Öneri ve Şikâyet Sistemi
        </p>
      </div>
    </div>
  )
}
