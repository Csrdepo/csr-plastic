import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import UygunsuzlukFormu from './UygunsuzlukFormu.jsx'
import UygunsuzlukDetay from './UygunsuzlukDetay.jsx'
import { DURUM, surecAdlari, tarih } from './uygunsuzlukKurallari.js'
import '../../formlar/formlar.css'
import '../IK/ik.css'
import './uygunsuzluk.css'

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }
const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// KYS.FR.010 Uygunsuzluk Formu: yeni bildirim, formlarım, onay/değerlendirme bekleyenler, tüm formlar.
export default function UygunsuzlukPage({ geri, baslangicSekme, arsiv = false }) {
  const [profil, setProfil] = useState(null), [hata, setHata] = useState('')
  const [sekme, setSekme] = useState(arsiv ? 'arsiv' : (baslangicSekme || 'yeni')), [secili, setSecili] = useState(null), [duzeltilen, setDuzeltilen] = useState(null)
  const [liste, setListe] = useState(null), [bekSayi, setBekSayi] = useState(0), [mesaj, setMesaj] = useState('')
  const [bas, setBas] = useState(() => gunStr(new Date(Date.now() - 90 * 864e5))), [bit, setBit] = useState(() => gunStr(new Date()))
  const onayci = Boolean(profil?.amir || profil?.kalite || profil?.sorumlu)

  useEffect(() => { rpc('csr_uyg_profilim').then(setProfil).catch(e => setHata(e.message === 'Yetkisiz işlem' ? 'Uygunsuzluk formu için sistemde tanımlı bir personel hesabı gerekir.' : e.message)) }, [])
  const yukle = useCallback(async () => {
    if (!profil || sekme === 'yeni') return
    setListe(null)
    try {
      const l = await rpc('csr_uyg_listesi', (sekme === 'benim' || (sekme === 'arsiv' && !profil.tumu)) ? { p_mod: 'BENIM' } : sekme === 'bekleyen' ? { p_mod: 'BEKLEYEN' } : { p_mod: 'TUMU', p_baslangic: bas, p_bitis: bit })
      setListe(Array.isArray(l) ? (sekme === 'arsiv' ? l.filter(u => u.durum === 'KAPANDI' || u.durum === 'IPTAL') : l) : []); if (sekme === 'bekleyen') setBekSayi(l.length)
    } catch (e) { setListe([]); setHata(e.message) }
  }, [profil, sekme, bas, bit])
  useEffect(() => { yukle() }, [yukle])
  useEffect(() => { if (onayci) rpc('csr_uyg_listesi', { p_mod: 'BEKLEYEN' }).then(l => setBekSayi(Array.isArray(l) ? l.length : 0)).catch(() => {}) }, [onayci])

  const sekmeSec = s => { setSekme(s); setSecili(null); setDuzeltilen(null); setMesaj(''); setHata('') }
  const bekAd = profil?.kalite ? 'Değerlendirme bekleyenler' : profil?.amir ? 'Onay bekleyenler / bana atananlar' : 'Bana atananlar'
  const sekmeler = arsiv ? [] : [['yeni', 'Yeni uygunsuzluk'], ['benim', 'Formlarım'], ...(onayci ? [['bekleyen', `${bekAd}${bekSayi ? ` (${bekSayi})` : ''}`]] : []), ...(profil?.tumu ? [['tumu', 'Tüm formlar']] : [])]

  let icerik
  if (hata) icerik = <p role="alert" className="ik-hata">{hata}</p>
  else if (!profil) icerik = <p role="status">Yükleniyor…</p>
  else if (duzeltilen) icerik = <UygunsuzlukFormu profil={profil} mevcut={duzeltilen} bitti={u => { setDuzeltilen(null); setSecili(u); setMesaj('Form düzeltilip yeniden gönderildi.') }} />
  else if (sekme === 'yeni') icerik = <UygunsuzlukFormu key={mesaj} profil={profil} bitti={u => { setMesaj(`Uygunsuzluk formunuz gönderildi (Rapor No ${u.rapor_no}). Durumunu "Formlarım"dan izleyebilirsiniz.`); setSekme('benim'); setSecili(u) }} />
  else if (secili) icerik = <>
    <div className="ik-arac no-print"><button type="button" onClick={() => { setSecili(null); yukle() }}>← Liste</button><button type="button" onClick={() => window.print()}>Yazdır</button></div>
    <UygunsuzlukDetay u={secili} profil={profil} arsiv={sekme === 'arsiv'} sahip={sekme === 'benim'} mod={sekme === 'bekleyen' ? (profil.kalite ? 'kalite' : secili.durum === 'ATANDI' ? 'sorumlu' : 'amir') : null}
      onDegisti={u => { setSecili(u); setMesaj(`Kaydedildi: ${DURUM[u.durum] || u.durum}.`); if (sekme === 'bekleyen') setBekSayi(n => Math.max(0, n - 1)) }}
      duzelt={sekme === 'benim' ? () => setDuzeltilen(secili) : null} />
  </>
  else icerik = <>
    {(sekme === 'tumu' || (sekme === 'arsiv' && profil.tumu)) && <div className="ik-filtre no-print">
      <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
      <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
    </div>}
    {!liste && <p role="status">Yükleniyor…</p>}
    {liste && !liste.length && <p>{sekme === 'bekleyen' ? 'Bekleyen uygunsuzluk formu yok.' : sekme === 'arsiv' ? 'Arşivde kapanmış form yok.' : 'Kayıt yok.'}</p>}
    <div className="ik-liste">{(liste || []).map(u => <button type="button" key={u.id} className={'ik-kart uyg-' + u.durum} onClick={() => setSecili(u)}>
      <strong>{u.rapor_no} · {tarih(u.uygunsuzluk_tarihi)}{sekme !== 'benim' ? ` · ${u.tespit_eden}` : ''}</strong>
      <span>{surecAdlari(u.surecler)} — {u.tanim.length > 90 ? u.tanim.slice(0, 90) + '…' : u.tanim}</span>
      <span className="ik-durum">{DURUM[u.durum] || u.durum}{u.durum === 'ATANDI' ? ` · ${u.atanan} · termin ${tarih(u.termin)}${u.termin_doldu ? ' — SÜRE DOLDU' : ''}` : ''}</span>
    </button>)}</div>
  </>

  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Uygunsuzluk Formu</h1><span>{profil ? `${profil.ad} · KYS.FR.010` : 'KYS.FR.010'}</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>{arsiv ? '← Arşiv kategorileri' : '← İstek / Öneri'}</button></header>
    <div className="ik-sekmeler csr-sekme-bar no-print" role="tablist">{sekmeler.map(([k, ad]) => <button key={k} role="tab" aria-selected={sekme === k} aria-pressed={sekme === k} onClick={() => sekmeSec(k)}>{ad}</button>)}</div>
    {mesaj && <p role="status" className="ik-basari no-print">{mesaj}</p>}
    {icerik}
  </main>
}
