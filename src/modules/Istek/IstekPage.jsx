import useIstek from './hooks/useIstek'
import BildirimListesi from './components/BildirimListesi'
import BildirimFormu from './components/BildirimFormu'
import AdminSekmeler from './components/AdminSekmeler'
import BildirimFiltreleri from './components/BildirimFiltreleri'

export default function IstekPage({ kullanici, oturum, yetkiler = [], geri, arsivModu = false, arsiveGit }) {
  const {
    tur, setTur,
    konu, setKonu,
    aciklama, setAciklama,
    filtre, setFiltre,
    durumFiltre, setDurumFiltre,
    bildirimler,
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
