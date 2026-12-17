import { lazy, Suspense, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import '../../formlar/formlar.css'
import '../IK/ik.css'

const KysFormPage = lazy(() => import('../KysForm/KysFormPage.jsx'))

// İSG kartı: İş Kazası Bildirim (İSG.FR.005) ve Ramak Kala Olay Bildirim (İSG.FR.007).
export default function IsgPage({ geri }) {
  const [form, setForm] = useState(null), [p, setP] = useState(null)
  useEffect(() => { if (!form) supabase.rpc('csr_kys_form_profil').then(({ data }) => setP(data || {}), () => setP({})) }, [form])
  if (form) return <Suspense fallback={<p role="status">Form açılıyor…</p>}><KysFormPage form={form} geriAd="← İSG" geri={() => { setForm(null); window.scrollTo(0, 0) }} /></Suspense>
  const ac = f => { setForm(f); window.scrollTo(0, 0) }
  const rk = Number(p?.rk_bekleyen) || 0, kz = Number(p?.isg_bekleyen) || 0
  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>İSG</h1><span>{p?.ad ? `${p.ad} · İş Sağlığı ve Güvenliği` : 'İş Sağlığı ve Güvenliği'}</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div className="ik-sekmeler csr-sekme-bar no-print">
      <button type="button" onClick={() => ac('İSG.FR.007')}>⚠️ Ramak Kala Olay Bildirim Formu{rk ? ` (${rk} bekliyor)` : ''}</button>
      {(p?.isg_olustur || p?.isg_onay) && <button type="button" onClick={() => ac('İSG.FR.005')}>🚑 İş Kazası Bildirim Formu{kz ? ` (${kz} bekliyor)` : ''}</button>}
    </div>
  </main>
}
