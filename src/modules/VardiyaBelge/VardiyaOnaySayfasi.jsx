import { useCallback, useEffect, useRef, useState } from 'react'
import { vbApi } from './vbApi.js'
import { turAdi, vardiyaAdi, gunYaz, revYaz, zaman } from './vardiyaBelge.js'
import VardiyaBelgeGorunum from './VardiyaBelgeGorunum.jsx'

// V8N: Vardiya sonu onayı. Amir kendi vardiyasının forklift taşıma + BigBag teslim formunu,
// depo şefi depo stok kayıt formunu onaylar; onaylanan form Dijital Arşiv > Vardiya belgeleri'ne düşer.
const S = {
  kart: { background: '#fff', border: '1px solid #d1d5db', borderRadius: 12, padding: 12, marginBottom: 10, width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: '#1f2937' },
  btn: { padding: '11px 16px', borderRadius: 9, border: 'none', fontWeight: 800, cursor: 'pointer', fontSize: 14 },
  hata: { padding: 10, background: '#fef2f2', color: '#991b1b', borderRadius: 8, marginBottom: 10 },
  mesaj: { padding: 10, background: '#f0fdf4', color: '#14532d', borderRadius: 8, marginBottom: 10 },
}

export function VardiyaOnayPanel() {
  const [liste, setListe] = useState(null)
  const [secili, setSecili] = useState(null), [belge, setBelge] = useState(null)
  const [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [yaz, setYaz] = useState(false), kilit = useRef(false)

  const yukle = useCallback(async () => {
    setHata('')
    try { const l = await vbApi('bekleyenler'); setListe(Array.isArray(l) ? l : []) }
    catch (e) { setListe([]); setHata(e.message) }
  }, [])
  useEffect(() => { yukle() }, [yukle])

  async function ac(x) {
    setSecili(x); setBelge(null); setHata(''); setMesaj('')
    try { setBelge(await vbApi('canli', { tur: x.tur, uretim_gunu: x.uretim_gunu, vardiya: x.vardiya })) }
    catch (e) { setHata(e.message) }
  }

  async function onayla() {
    if (!belge || kilit.current) return
    kilit.current = true; setYaz(true); setHata('')
    try {
      const r = await vbApi('onayla', { tur: belge.tur, uretim_gunu: belge.uretim_gunu, vardiya: belge.vardiya, ozet: belge.ozet })
      setMesaj(`${turAdi(belge.tur)} onaylandı (revizyon ${revYaz(r?.revizyon)}). Dijital Arşiv > Vardiya belgeleri'nde.`)
      setSecili(null); setBelge(null); await yukle()
    } catch (e) {
      setHata(e.message)
      if (/değişti/.test(e.message) && secili) await ac(secili)
    } finally { kilit.current = false; setYaz(false) }
  }

  if (secili) return <div>
    <button type="button" className="csr-archive-action no-print" onClick={() => { setSecili(null); setBelge(null); setHata('') }}>← Bekleyen formlar</button>
    {hata && <p role="alert" style={S.hata}>{hata}</p>}
    {!belge ? (!hata && <p role="status">Form hazırlanıyor…</p>) : <>
      {belge.son_revizyon != null && <p role="note" style={{ ...S.hata, background: '#fff7ed', color: '#9a3412' }}>
        Bu form daha önce {belge.son_onaylayan} tarafından onaylanmıştı (revizyon {revYaz(belge.son_revizyon)}, {zaman(belge.son_onay_zamani)}). Sonra kayıtlar değişti; yeniden onay gerekiyor.</p>}
      <div style={{ background: '#fff', border: '1px solid #d1d5db', borderRadius: 12, padding: 12 }}><VardiyaBelgeGorunum belge={belge} /></div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <button type="button" disabled={yaz} onClick={onayla} style={{ ...S.btn, background: '#15803d', color: '#fff' }}>{yaz ? 'Onaylanıyor…' : 'Kontrol ettim, onayla'}</button>
      </div>
      <p style={{ fontSize: 12, color: '#475569' }}>Onay kayıtları değiştirmez; formun o anki hâli arşive kopyalanır. Sonradan bir kayıt düzeltilirse form yeniden onaya düşer.</p>
    </>}
  </div>

  return <div>
    {hata && <p role="alert" style={S.hata}>{hata}</p>}
    {mesaj && <p role="status" style={S.mesaj}>{mesaj}</p>}
    {liste === null ? <p role="status">Yükleniyor…</p>
      : liste.length === 0 ? <p style={S.mesaj}>Onay bekleyen vardiya formu yok.</p>
      : liste.map(x => <button key={x.tur + x.uretim_gunu + x.vardiya} type="button" style={S.kart} onClick={() => ac(x)}>
          <b>{turAdi(x.tur)}</b>
          <span style={{ display: 'block', fontSize: 13 }}>{gunYaz(x.uretim_gunu)} · {vardiyaAdi(x.vardiya)} · {x.satir_sayisi} kayıt</span>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: x.durum === 'DEGISTI' ? '#b45309' : '#1d4ed8' }}>
            {x.durum === 'DEGISTI' ? `Onaydan sonra değişti (son revizyon ${revYaz(x.son_revizyon)}) · yeniden onay` : 'Onay bekliyor'}
            {x.devam_ediyor ? ' · vardiya devam ediyor' : ''}</span>
        </button>)}
  </div>
}

export default function VardiyaOnaySayfasi({ geri }) {
  return <main className="csr-formlar">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Vardiya Onayı</h1><span>Vardiya sonu formları · onaydan sonra arşive düşer</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div style={{ padding: '12px 4px' }}><VardiyaOnayPanel /></div>
  </main>
}
