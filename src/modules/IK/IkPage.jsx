import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import IzinFormu from './IzinFormu.jsx'
import IzinDetay from './IzinDetay.jsx'
import { DURUM, turAdi, tarihSaat, talepFormu } from './izinKurallari.js'
import '../../formlar/formlar.css'
import './ik.css'

const KysFormPage = lazy(() => import('../KysForm/KysFormPage.jsx'))
const DuyuruPage = lazy(() => import('../Duyuru/DuyuruPage.jsx'))

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }
const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// İnsan Kaynakları kartı: İzin Talep Formu (İK.FR.004), taleplerim, onay bekleyenler, arşiv.
export default function IkPage({ geri, baslangicSekme }) {
  const [profil, setProfil] = useState(null), [hata, setHata] = useState('')
  const [sekme, setSekme] = useState(baslangicSekme || 'yeni'), [secili, setSecili] = useState(null), [duzeltilen, setDuzeltilen] = useState(null)
  const [liste, setListe] = useState(null), [onaySayi, setOnaySayi] = useState(0), [mesaj, setMesaj] = useState('')
  const [sikayet, setSikayet] = useState(false), [skSayi, setSkSayi] = useState(0), [duyuru, setDuyuru] = useState(false)
  useEffect(() => { if (!sikayet) supabase.rpc('csr_kys_form_profil').then(({ data }) => setSkSayi(Number(data?.sk_bekleyen) || 0), () => {}) }, [sikayet])
  const [bas, setBas] = useState(() => gunStr(new Date(Date.now() - 30 * 864e5))), [bit, setBit] = useState(() => gunStr(new Date(Date.now() + 60 * 864e5)))

  useEffect(() => { if (profil && sekme === 'arsiv' && !profil.arsiv) setSekme('benim') }, [profil, sekme])
  useEffect(() => { rpc('csr_izin_profilim').then(setProfil).catch(e => setHata(e.message === 'Yetkisiz işlem' ? 'İzin formu için sistemde tanımlı bir personel hesabı gerekir.' : e.message)) }, [])
  const yukle = useCallback(async () => {
    if (!profil || sekme === 'yeni' || (sekme === 'arsiv' && !profil.arsiv)) return
    setListe(null)
    try {
      const l = await rpc('csr_izin_listesi', sekme === 'benim' ? { p_mod: 'BENIM' } : sekme === 'onay' ? { p_mod: 'ONAY' } : { p_mod: 'ARSIV', p_baslangic: bas, p_bitis: bit })
      setListe(Array.isArray(l) ? l : []); if (sekme === 'onay') setOnaySayi(l.length)
    } catch (e) { setListe([]); setHata(e.message) }
  }, [profil, sekme, bas, bit])
  useEffect(() => { yukle() }, [yukle])
  useEffect(() => { if (profil?.onayci) rpc('csr_izin_listesi', { p_mod: 'ONAY' }).then(l => setOnaySayi(Array.isArray(l) ? l.length : 0)).catch(() => {}) }, [profil])

  const sekmeSec = s => { setSekme(s); setSecili(null); setDuzeltilen(null); setMesaj(''); setHata('') }
  const sekmeler = [['yeni', 'Yeni izin talebi'], ['benim', 'Taleplerim'], ...(profil?.onayci ? [['onay', `Onay bekleyenler${onaySayi ? ` (${onaySayi})` : ''}`]] : []), ...(profil?.arsiv ? [['arsiv', 'Tüm talepler']] : [])]

  let icerik
  if (hata) icerik = <p role="alert" className="ik-hata">{hata}</p>
  else if (!profil) icerik = <p role="status">Yükleniyor…</p>
  else if (duzeltilen) icerik = <IzinFormu profil={profil} mevcut={{ ...duzeltilen, form: talepFormu(duzeltilen) }} bitti={t => { setDuzeltilen(null); setSecili(t); setMesaj('Talep düzeltilip yeniden gönderildi.') }} />
  else if (sekme === 'yeni') icerik = <IzinFormu key={mesaj} profil={profil} bitti={t => { setMesaj('İzin talebiniz gönderildi. Durumunu "Taleplerim"den izleyebilirsiniz.'); setSekme('benim'); setSecili(t) }} />
  else if (secili) icerik = <>
    <div className="ik-arac no-print"><button type="button" onClick={() => { setSecili(null); yukle() }}>← Liste</button><button type="button" onClick={() => window.print()}>Yazdır</button></div>
    <IzinDetay t={secili} kararVerebilir={sekme === 'onay' && ['ILK_ONAY', 'SON_ONAY'].includes(secili.durum)}
      onDegisti={t => { setSecili(t); setMesaj(`Karar kaydedildi: ${DURUM[t.durum] || t.durum}.`); if (sekme === 'onay') setOnaySayi(n => Math.max(0, n - 1)) }}
      duzelt={sekme === 'benim' ? () => setDuzeltilen(secili) : null}
      geriCekildi={sekme === 'benim' ? () => { setSecili(null); setMesaj('İzin talebi geri çekildi.'); yukle() } : null} />
  </>
  else icerik = <>
    {sekme === 'arsiv' && <div className="ik-filtre no-print">
      <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
      <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
    </div>}
    {!liste && <p role="status">Yükleniyor…</p>}
    {liste && !liste.length && <p>{sekme === 'onay' ? 'Onayınızı bekleyen izin talebi yok.' : 'Kayıt yok.'}</p>}
    <div className="ik-liste">{(liste || []).map(t => <button type="button" key={t.id} className={'ik-kart ik-' + t.durum} onClick={() => setSecili(t)}>
      <strong>{sekme !== 'benim' ? `${t.ad_soyad} · ` : ''}{turAdi(t.izin_turu)} izin</strong>
      <span>{tarihSaat(t.baslangic)} → {tarihSaat(t.bitis)} · {t.sure_gun} gün{Number(t.sure_saat) ? ` ${Number(t.sure_saat)} saat` : ''}</span>
      <span className="ik-durum">{DURUM[t.durum] || t.durum}</span>
    </button>)}</div>
  </>

  if (duyuru) return <Suspense fallback={<p role="status">Duyurular açılıyor…</p>}><DuyuruPage geri={() => { setDuyuru(false); window.scrollTo(0, 0) }} /></Suspense>
  if (sikayet) return <Suspense fallback={<p role="status">Şikâyet formu açılıyor…</p>}><KysFormPage form="İK.FR.048" geriAd="← İnsan Kaynakları" geri={() => { setSikayet(false); window.scrollTo(0, 0) }} /></Suspense>

  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>İnsan Kaynakları</h1><span>{profil ? `${profil.ad} · ${profil.rol_adi || profil.rol}` : 'İzin talepleri'}</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div className="ik-sekmeler csr-sekme-bar no-print" role="tablist">{sekmeler.map(([k, ad]) => <button key={k} role="tab" aria-selected={sekme === k} aria-pressed={sekme === k} onClick={() => sekmeSec(k)}>{ad}</button>)}
      <button type="button" onClick={() => { setSikayet(true); window.scrollTo(0, 0) }}>📝 Şikâyet Kayıt Formu{skSayi ? ` (${skSayi} bekliyor)` : ''}</button>
      <button type="button" onClick={() => { setDuyuru(true); window.scrollTo(0, 0) }}>📢 Duyurular</button></div>
    {mesaj && <p role="status" className="ik-basari no-print">{mesaj}</p>}
    {icerik}
  </main>
}
