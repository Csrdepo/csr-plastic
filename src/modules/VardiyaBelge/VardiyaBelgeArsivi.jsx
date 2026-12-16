import { useCallback, useEffect, useState } from 'react'
import { vbApi } from './vbApi.js'
import { BELGE_TURLERI, turAdi, vardiyaAdi, gunYaz, revYaz, zaman } from './vardiyaBelge.js'
import VardiyaBelgeGorunum from './VardiyaBelgeGorunum.jsx'

// V8N: Dijital Arşiv > Vardiya belgeleri. Onaylanmış formlar (salt okunur, yazdırılabilir).
const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

export default function VardiyaBelgeArsivi() {
  const [bas, setBas] = useState(() => gunStr(new Date(Date.now() - 14 * 864e5))), [bit, setBit] = useState(() => gunStr(new Date()))
  const [tur, setTur] = useState(''), [liste, setListe] = useState(null), [hata, setHata] = useState('')
  const [belge, setBelge] = useState(null)

  const getir = useCallback(async () => {
    setHata(''); setListe(null)
    try { const l = await vbApi('arsiv', { bas, bit, tur }); setListe(Array.isArray(l) ? l : []) }
    catch (e) { setListe([]); setHata(e.message) }
  }, [bas, bit, tur])
  useEffect(() => { getir() }, [getir])
  useEffect(() => {
    const temizle = () => document.documentElement.classList.remove('csr-archive-printing')
    window.addEventListener('afterprint', temizle)
    return () => { window.removeEventListener('afterprint', temizle); temizle() }
  }, [])

  async function ac(id) {
    setHata('')
    try { setBelge(await vbApi('belge', { id })) } catch (e) { setHata(e.message) }
  }
  function yazdir() {
    document.documentElement.classList.add('csr-archive-printing')
    try { window.print() } catch { document.documentElement.classList.remove('csr-archive-printing') }
  }

  if (belge) return <section className="csr-archive-data">
    <header className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button type="button" className="csr-archive-action" onClick={() => setBelge(null)}>← Belge listesi</button>
      <button type="button" className="csr-archive-action" onClick={yazdir}>Yazdır</button>
    </header>
    <article id="csr-arsiv-yazdir"><VardiyaBelgeGorunum belge={belge} onay /></article>
  </section>

  return <section className="csr-archive-data">
    <header className="no-print"><h2>Vardiya belgeleri</h2></header>
    <p style={{ fontSize: 13, color: '#475569' }}>Vardiya sonunda amirin (depo stok formunda depo şefinin) onayladığı formlar. Onaydan sonra değişen formun yeni revizyonu ayrıca listelenir.</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 12px' }}>
      <label>Başlangıç <input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
      <label>Bitiş <input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
      <label>Form <select value={tur} onChange={e => setTur(e.target.value)}><option value="">Tümü</option>
        {Object.entries(BELGE_TURLERI).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</select></label>
    </div>
    {hata && <p role="alert" className="csr-notify-error">{hata}</p>}
    {liste === null ? <p role="status">Yükleniyor…</p> : liste.length === 0 ? <p>Bu aralıkta onaylı vardiya belgesi yok.</p>
      : <div style={{ display: 'grid', gap: 8 }}>{liste.map(x => <button key={x.id} type="button" className="csr-archive-record" style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }} onClick={() => ac(x.id)}>
          <b>{turAdi(x.tur)}</b> · {gunYaz(x.uretim_gunu)} · {vardiyaAdi(x.vardiya)}
          <span style={{ display: 'block', fontSize: 12 }}>{x.satir_sayisi} kayıt · Rev. {revYaz(x.revizyon)} · {x.onaylayan} · {zaman(x.onay_zamani)}{x.son_revizyon ? '' : ' · ESKİ REVİZYON'}</span>
        </button>)}</div>}
  </section>
}
