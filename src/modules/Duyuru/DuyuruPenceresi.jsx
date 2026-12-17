import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { duyuruTarih } from './duyuruKurallari.js'
import TelefonBildirimleri from '../../components/TelefonBildirimleri.jsx'

// Uygulamaya giren her personelin önüne yayındaki okunmamış duyuruları sırayla getirir (İDA.FR.001).
// "Okudum" deyince sunucuya işlenir ve bir daha çıkmaz. Sunucu kurulmamışsa ya da oturum yoksa sessizce hiçbir şey göstermez.
export default function DuyuruPenceresi() {
  const [liste, setListe] = useState([]), [uid, setUid] = useState(null), [yaz, setYaz] = useState(false), [pushVar, setPushVar] = useState(true), kilit = useRef(false)
  const oturumVar = Boolean(uid)
  const yukle = useCallback(() => {
    supabase.rpc('csr_duyuru_okunmamis').then(({ data, error }) => { if (!error && Array.isArray(data)) setListe(data) }, () => {})
  }, [])
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data?.session?.user?.id || null), () => {})
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_o, s) => setUid(s?.user?.id || null))
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!oturumVar) { setListe([]); return }
    yukle()
    const t = setInterval(yukle, 5 * 60 * 1000)
    const odak = () => { if (document.visibilityState === 'visible') yukle() }
    document.addEventListener('visibilitychange', odak)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', odak) }
  }, [oturumVar, yukle])

  // Bu cihazda telefon bildirimi kapalıysa pencerede "aç" düğmesi gösterilir.
  useEffect(() => {
    if (!liste.length || !('serviceWorker' in navigator) || !('PushManager' in window)) return
    navigator.serviceWorker.getRegistration('/').then(r => r?.pushManager?.getSubscription()).then(s => setPushVar(Boolean(s)), () => {})
  }, [liste.length])
  const d = liste[0]
  if (!d) return null
  async function okudum() {
    if (kilit.current) return
    kilit.current = true; setYaz(true)
    try { const { error } = await supabase.rpc('csr_duyuru_okudum', { p_id: d.id }); if (!error) setListe(l => l.filter(x => x.id !== d.id)) }
    finally { kilit.current = false; setYaz(false) }
  }
  const v = d.veri || {}
  return <div className="no-print" role="dialog" aria-modal="true" aria-labelledby="csr-duyuru-baslik"
    style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
    <div style={{ background: '#fff', borderRadius: 16, maxWidth: 520, width: '100%', maxHeight: '85vh', overflow: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,.3)', borderTop: '6px solid #16a34a' }}>
      <div style={{ padding: '16px 18px 8px' }}>
        <div style={{ fontSize: 13, color: '#15803d', fontWeight: 700 }}>📢 DUYURU{liste.length > 1 ? ` · 1 / ${liste.length}` : ''}</div>
        <h2 id="csr-duyuru-baslik" style={{ margin: '6px 0 4px', fontSize: 20, color: '#14532d' }}>{d.baslik}</h2>
        <div style={{ fontSize: 13, color: '#475569' }}>{duyuruTarih(d.duyuru_tarihi)} · {d.olusturan}</div>
      </div>
      <div style={{ padding: '6px 18px', whiteSpace: 'pre-wrap', fontSize: 15, lineHeight: 1.5, color: '#0f172a' }}>{d.metin}</div>
      {(v.toplanti_tarihi || v.toplanti_saati || v.toplanti_yeri) && <div style={{ margin: '8px 18px', padding: 10, background: '#f0fdf4', borderRadius: 10, fontSize: 14 }}>
        {v.toplanti_tarihi && <div><b>Tarih:</b> {duyuruTarih(v.toplanti_tarihi)}</div>}
        {v.toplanti_saati && <div><b>Saat:</b> {v.toplanti_saati}</div>}
        {v.toplanti_yeri && <div><b>Yer:</b> {v.toplanti_yeri}</div>}
      </div>}
      {!pushVar && uid && <div style={{ margin: '8px 18px 0', padding: 10, background: '#fefce8', borderRadius: 10, fontSize: 14 }}>
        🔔 Duyuruları ve iş emirlerini telefonunuza bildirim olarak almak için:<TelefonBildirimleri uid={uid} /></div>}
      <div style={{ padding: '12px 18px 18px', display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" disabled={yaz} onClick={okudum} autoFocus
          style={{ background: '#16a34a', color: '#fff', border: 0, borderRadius: 10, padding: '10px 22px', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>
          {yaz ? '…' : '✓ Okudum'}</button>
      </div>
    </div>
  </div>
}
