import { useCallback, useEffect, useState } from 'react'
import { stokRpc, sayi } from '../Hammadde/hammaddeService'
import KontrolFormDetay from './KontrolFormDetay.jsx'
import { gunYaz } from './kontrolFormKurallari.js'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import HareketArsivi from './HareketArsivi.jsx'
import './ForkliftPage.css'

const SAYFA = 50
const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// Dijital Arşiv > Forklift: kontrol formları ve taşıma hareketleri sekmeleri.
export default function ForkliftArsiv() {
  const [sekme, setSekme] = useState('form')
  return <main className="fk-page">
    <div className="fk-tabs" role="tablist">
      <button role="tab" aria-selected={sekme === 'form'} aria-pressed={sekme === 'form'} onClick={() => setSekme('form')}>Kontrol formları</button>
      <button role="tab" aria-selected={sekme === 'hareket'} aria-pressed={sekme === 'hareket'} onClick={() => setSekme('hareket')}>Taşıma hareketleri</button>
    </div>
    {sekme === 'form' ? <KontrolArsivi /> : <HareketArsivi />}
  </main>
}

// Amirin onayladığı vardiya kontrol formları (salt okunur).
function KontrolArsivi() {
  const [bas, setBas] = useState(() => gunStr(new Date(Date.now() - 6 * 864e5))), [bit, setBit] = useState(() => gunStr(new Date()))
  const [liste, setListe] = useState([]), [devam, setDevam] = useState(false), [yuk, setYuk] = useState(false), [hata, setHata] = useState('')
  const [arac, setArac] = useState(''), [acik, setAcik] = useState(null)

  const getir = useCallback(async (onceki) => {
    setYuk(true); setHata('')
    try {
      const d = await stokRpc('forklift_kontrol_listesi', { p_mod: 'ARSIV', p_baslangic: bas, p_bitis: bit, p_limit: SAYFA, p_onceki_id: onceki ?? null })
      const l = Array.isArray(d) ? d : []
      setListe(v => onceki ? [...v, ...l] : l); setDevam(l.length === SAYFA)
    } catch (e) { if (!onceki) setListe([]); setHata(e.message === 'Yetkisiz işlem' ? 'Bu arşive erişim yetkiniz yok.' : e.message) }
    finally { setYuk(false) }
  }, [bas, bit])
  useEffect(() => { setAcik(null); getir(null) }, [getir])

  const araclar = [...new Set(liste.map(f => f.arac_adi))].sort()
  const gorunen = liste.filter(f => !arac || f.arac_adi === arac)
  return <>
    <section className="fk-panel fk-indirme-form">
      <FormBaslik no="ÜRT.FR.009" />
      <h2>Forklift Kontrol Formları</h2>
      <p className="fk-note">Vardiya amirinin onayladığı formlar. Salt okunur.</p>
      <div className="fk-arsiv-filtre">
        <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
        <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
        <label>Araç<select value={arac} onChange={e => setArac(e.target.value)}><option value="">Tümü</option>{araclar.map(a => <option key={a}>{a}</option>)}</select></label>
      </div>
    </section>
    {hata && <p role="alert" className="fk-error">{hata}</p>}
    {yuk && <p role="status">Yükleniyor…</p>}
    {!yuk && !hata && !gorunen.length && <p>Bu tarih aralığında onaylanmış form yok.</p>}
    <div className="fk-arsiv-liste">{gorunen.map(f => <div key={f.id}>
      <button className={'fk-card fk-vehicle fk-arsiv-satir' + (f.sonuc === 'UYGUN' ? '' : ' fk-arsiv-sorun')} aria-expanded={acik === f.id} onClick={() => setAcik(acik === f.id ? null : f.id)}>
        <strong>{gunYaz(f.uretim_gunu)} · {f.vardiya}. vardiya · {f.arac_adi}</strong>
        <span>{f.sonuc === 'UYGUN' ? '✓ UYGUNDUR' : '✗ UYGUN DEĞİLDİR'} · Saat: {sayi(f.saat_sayaci)} · Dolduran: {f.yapan || '—'} · Onaylayan: {f.onaylayan || '—'}</span>
      </button>
      {acik === f.id && <KontrolFormDetay form={f} />}
    </div>)}</div>
    {devam && !arac && <button disabled={yuk} onClick={() => getir(liste[liste.length - 1]?.id)}>Daha fazla göster</button>}
  </>
}
