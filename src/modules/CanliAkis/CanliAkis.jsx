import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { KATEGORILER, kategori, birlestir, gunlereBol, saatYaz, olayAnahtari } from './canliAkis.js'

// V8O: Canlı akış — fabrikada girilen her kayıt saat sırasıyla (yönetim + amirler). Salt okunur, 30 sn'de bir yenilenir.
async function getir(veri = {}) {
  const { data, error } = await supabase.rpc('csr_canli_akis', { p_veri: veri })
  if (error) throw new Error(error.message === 'Yetkisiz işlem' ? 'Canlı akışı yalnız yönetim ve amirler görebilir.' : error.message)
  return Array.isArray(data?.olaylar) ? data.olaylar : []
}
const YENILEME_MS = 30000

export default function CanliAkis({ geri }) {
  const [olaylar, setOlaylar] = useState(null), [hata, setHata] = useState('')
  const [filtre, setFiltre] = useState(''), [eskiYukleniyor, setEskiYukleniyor] = useState(false), [eskiBitti, setEskiBitti] = useState(false)
  const [yeniler, setYeniler] = useState(() => new Set()), [sonYenileme, setSonYenileme] = useState(null)
  const ilk = useRef(true)

  const yenile = useCallback(async () => {
    try {
      const l = await getir()
      setHata(''); setSonYenileme(new Date())
      setOlaylar(onceki => {
        if (!ilk.current && onceki) {
          const eski = new Set(onceki.map(olayAnahtari))
          setYeniler(new Set(l.map(olayAnahtari).filter(k => !eski.has(k))))
        }
        ilk.current = false
        return birlestir(onceki || [], l)
      })
    } catch (e) { setHata(e.message); setOlaylar(o => o || []) }
  }, [])

  useEffect(() => {
    yenile()
    const t = setInterval(() => { if (document.visibilityState === 'visible') yenile() }, YENILEME_MS)
    const gorunur = () => { if (document.visibilityState === 'visible') yenile() }
    document.addEventListener('visibilitychange', gorunur)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', gorunur) }
  }, [yenile])

  async function dahaEski() {
    if (!olaylar?.length) return
    setEskiYukleniyor(true)
    try {
      const l = await getir({ ust: olaylar[olaylar.length - 1].zaman })
      if (!l.length) setEskiBitti(true)
      setOlaylar(o => birlestir(o || [], l))
    } catch (e) { setHata(e.message) } finally { setEskiYukleniyor(false) }
  }

  const gorunen = (olaylar || []).filter(o => !filtre || o.kategori === filtre)
  const varKategoriler = Object.keys(KATEGORILER).filter(k => (olaylar || []).some(o => o.kategori === k))
  const chip = (k, ad) => <button key={k || 'hepsi'} type="button" onClick={() => setFiltre(k)} aria-pressed={filtre === k}
    style={{ padding: '6px 10px', borderRadius: 20, border: '1px solid ' + (filtre === k ? '#15803d' : '#cbd5e1'), background: filtre === k ? '#15803d' : '#fff', color: filtre === k ? '#fff' : '#1f2937', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>{ad}</button>

  return <main className="csr-formlar">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Canlı Akış</h1><span>Fabrikada olan her şey, saat sırasıyla</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div style={{ padding: '10px 4px' }}>
      <p style={{ fontSize: 12, color: '#475569', margin: '0 0 8px' }}>
        <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: '#16a34a', marginRight: 6 }} />
        Canlı · 30 saniyede bir yenilenir{sonYenileme ? ` · son: ${saatYaz(sonYenileme)}` : ''}
        <button type="button" onClick={yenile} style={{ marginLeft: 8, fontSize: 12, padding: '3px 8px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>Şimdi yenile</button>
      </p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {chip('', 'Hepsi')}{varKategoriler.map(k => chip(k, `${KATEGORILER[k].ikon} ${KATEGORILER[k].ad}`))}
      </div>
      {hata && <p role="alert" style={{ padding: 10, background: '#fef2f2', color: '#991b1b', borderRadius: 8 }}>{hata}</p>}
      {olaylar === null ? <p role="status">Akış yükleniyor…</p>
        : gorunen.length === 0 ? <p style={{ padding: 10, background: '#f8fafc', borderRadius: 8 }}>Son 2 günde kayıt yok.</p>
        : gunlereBol(gorunen).map(g => <section key={g.anahtar} style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: 14, color: '#334155', margin: '6px 0', textTransform: 'capitalize' }}>{g.baslik}</h2>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, borderLeft: '2px solid #e2e8f0', marginLeft: 22 }}>
              {g.olaylar.map(o => { const k = kategori(o.kategori), yeni = yeniler.has(olayAnahtari(o))
                return <li key={olayAnahtari(o)} style={{ position: 'relative', padding: '6px 8px 8px 24px', background: yeni ? '#fefce8' : undefined, borderRadius: 8 }}>
                  <span aria-hidden="true" style={{ position: 'absolute', left: -13, top: 6, width: 24, height: 24, borderRadius: 12, background: '#fff', border: `2px solid ${k.renk}`, display: 'grid', placeItems: 'center', fontSize: 12 }}>{k.ikon}</span>
                  <div style={{ fontSize: 12, color: '#64748b' }}><b style={{ color: k.renk }}>{saatYaz(o.zaman)}</b> · {k.ad}{o.kisi ? ` · ${o.kisi}` : ''}{yeni ? ' · YENİ' : ''}</div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a', overflowWrap: 'anywhere' }}>{o.baslik}</div>
                  {o.detay && <div style={{ fontSize: 13, color: '#334155', overflowWrap: 'anywhere' }}>{o.detay}</div>}
                </li> })}
            </ol>
          </section>)}
      {olaylar?.length > 0 && !eskiBitti && <button type="button" onClick={dahaEski} disabled={eskiYukleniyor}
        style={{ width: '100%', padding: 10, borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>{eskiYukleniyor ? 'Yükleniyor…' : 'Daha eski olaylar'}</button>}
    </div>
  </main>
}
