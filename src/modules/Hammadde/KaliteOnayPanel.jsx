import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { bugun, sayi } from './hammaddeService.js'

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }
const zaman = s => s ? new Date(s).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

// V8G8: Mal kabul (HMD.FR.001) son onayından sonra Kalite onayı. kalite=true → bekleyenleri onaylar; diğerleri yalnız görür.
// Kalite onayı stok kullanımını engellemez; malzeme amir / depo şefi son onayıyla kullanıma açılır.
export default function KaliteOnayPanel({ kalite, onSayi }) {
  const [mod, setMod] = useState(kalite ? 'BEKLEYEN' : 'TUMU')
  const [bas, setBas] = useState(() => bugun().slice(0, 7) + '-01'), [bit, setBit] = useState(bugun())
  const [liste, setListe] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [notlar, setNotlar] = useState({}), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const yukle = useCallback(async () => {
    setListe(null); setHata('')
    try {
      const l = await rpc('csr_mkk_liste', mod === 'BEKLEYEN' ? { p_mod: 'BEKLEYEN' } : { p_mod: 'TUMU', p_baslangic: bas, p_bitis: bit })
      setListe(Array.isArray(l) ? l : []); if (mod === 'BEKLEYEN') onSayi?.(Array.isArray(l) ? l.length : 0)
    } catch (e) { setListe([]); setHata(e.message) }
  }, [mod, bas, bit, onSayi])
  useEffect(() => { yukle() }, [yukle])
  async function onayla(m) {
    if (kilit.current || !window.confirm(`${m.lot_no} için kalite onayı verilsin mi?`)) return
    kilit.current = true; setYaz(true); setHata(''); setMesaj('')
    try { await rpc('csr_mkk_onayla', { p_mal_kabul_id: m.id, p_not: (notlar[m.id] || '').trim() || null }); setMesaj(`${m.lot_no} kalite onayı kaydedildi.`); await yukle() }
    catch (e) { setHata(e.message) }
    finally { kilit.current = false; setYaz(false) }
  }
  const kaliteDurum = m => m.kalite_onaylayan ? `Onaylandı: ${m.kalite_onaylayan} · ${zaman(m.kalite_onay_zamani)}${m.kalite_notu ? ` — ${m.kalite_notu}` : ''}` : m.kalite_bekliyor ? 'Kalite onayı bekliyor' : '—'
  return <section className="hs-panel">
    <h2>Mal kabul — Kalite onayı</h2>
    <p className="hs-not">Son onayı (vardiya amiri / depo şefi) verilmiş mal kabuller Kalite onayına düşer. Kalite onayı malzemenin kullanımını durdurmaz; kalite imzası olarak kayda geçer.</p>
    {kalite && <nav className="hs-tabs" aria-label="Kalite onayı">{[['BEKLEYEN', 'Onay bekleyenler'], ['TUMU', 'Tüm kayıtlar']].map(([k, ad]) => <button key={k} aria-pressed={mod === k} className={mod === k ? 'secili' : ''} onClick={() => { setMod(k); setMesaj('') }}>{ad}</button>)}</nav>}
    {mod === 'TUMU' && <div className="hs-filtre">
      <label>Başlangıç <input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
      <label>Bitiş <input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
    </div>}
    {hata && <div role="alert" className="hs-hata">{hata}</div>}{mesaj && <div role="status" className="hs-mesaj">{mesaj}</div>}
    {!liste && <p role="status">Yükleniyor…</p>}
    {liste && !liste.length && <p>{mod === 'BEKLEYEN' ? 'Kalite onayı bekleyen mal kabul yok.' : 'Seçilen tarihlerde kayıt yok.'}</p>}
    {liste && liste.length > 0 && <div className="hs-kalite-liste">
      {liste.map(m => <article key={m.id} className={'hs-kalite-kart' + (m.kalite_onaylayan ? ' onayli' : m.kalite_bekliyor ? ' bekliyor' : '')}>
        <strong>{m.lot_no} · {m.firma_adi || '—'}</strong>
        <span>Giriş {m.giris_tarihi} · {m.hammadde_cinsi} / {m.oran} · {sayi(m.net_kg)} kg · {sayi(m.balya_adedi)} balya</span>
        <span>Karar: <b>{m.karar}</b>{m.aciklama ? ` — ${m.aciklama}` : ''}</span>
        <span>Son onay: {m.onaylayan || '—'} · {zaman(m.onay_zamani)}</span>
        {kalite && m.kalite_bekliyor ? <div className="hs-kalite-onay">
          <input aria-label={`${m.lot_no} kalite notu`} placeholder="Not (isteğe bağlı)" maxLength={2000} value={notlar[m.id] || ''} onChange={e => setNotlar(o => ({ ...o, [m.id]: e.target.value }))} />
          <button className="hs-birincil" disabled={yaz} onClick={() => onayla(m)}>Kalite onayı ver</button>
        </div> : <span>Kalite: <b>{kaliteDurum(m)}</b></span>}
      </article>)}
    </div>}
  </section>
}
