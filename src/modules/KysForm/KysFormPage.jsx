import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { NumuneFormu, NumuneGorunum } from './NumuneFormu.jsx'
import { DurumBildirimFormu, DurumBildirimGorunum } from './DurumBildirimFormu.jsx'
import { FR014, DURUM, ONCELIKLER, adlar, tarih } from './kysFormKurallari.js'
import '../../formlar/formlar.css'
import '../IK/ik.css'
import '../Uygunsuzluk/uygunsuzluk.css'
import './kysForm.css'

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }

// KYS.FR.014 (Numune Gönderim) ve KYS.FR.036 (Durum Bildirim) ortak sayfası: yeni / formlarım / bekleyen / tümü.
export default function KysFormPage({ form, geri, bigbagBul }) {
  const fr014 = form === FR014
  const [profil, setProfil] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [sekme, setSekme] = useState(null), [liste, setListe] = useState(null), [secili, setSecili] = useState(null), [duzeltilen, setDuzeltilen] = useState(null)
  const kilit = useRef(false)
  const yetki = profil ? {
    olustur: Boolean(fr014 ? profil.fr014_olustur : profil.fr036_olustur),
    karar: Boolean(fr014 ? profil.fr014_onay : profil.fr036_degerlendir),
    tumu: Boolean(profil.tumu || (fr014 ? profil.fr014_onay : profil.fr036_degerlendir)),
  } : null
  const bekSayi = profil ? Number(fr014 ? profil.fr014_bekleyen : profil.fr036_acik) || 0 : 0

  const profilYukle = useCallback(() => rpc('csr_kys_form_profil').then(p => {
    setProfil(p)
    setSekme(s => s || ((fr014 ? p.fr014_onay && p.fr014_bekleyen : p.fr036_degerlendir && p.fr036_acik) ? 'bekleyen' : (fr014 ? p.fr014_olustur : p.fr036_olustur) ? 'yeni' : 'benim'))
  }).catch(e => setHata(e.message === 'Yetkisiz işlem' ? 'Bu form için sistemde tanımlı bir personel hesabı gerekir.'
    : /csr_kys_form_profil/.test(e.message) ? 'Form sunucuda henüz kurulmadı (SQL 13).' : e.message)), [fr014])
  useEffect(() => { profilYukle() }, [profilYukle])

  const yukle = useCallback(async () => {
    if (!profil || !sekme || sekme === 'yeni') return
    setListe(null)
    try { const l = await rpc('csr_kys_form_listesi', { p_form: form, p_mod: { benim: 'BENIM', bekleyen: 'BEKLEYEN', tumu: 'TUMU' }[sekme] }); setListe(Array.isArray(l) ? l : []) }
    catch (e) { setListe([]); setHata(e.message) }
  }, [profil, sekme, form])
  useEffect(() => { yukle() }, [yukle])

  async function ac(k) {
    setMesaj('')
    try { setSecili(await rpc('csr_kys_form_getir', { p_id: k.id })) } catch (e) { setHata(e.message) }
  }
  async function gonder(veri) {
    const k = await rpc('csr_kys_form_kaydet', { p_form: form, p_veri: veri, p_id: duzeltilen?.id ?? null, p_surum: duzeltilen?.surum ?? null })
    if (!k?.id) throw new Error('Kayıt doğrulanamadı')
    setMesaj(duzeltilen ? 'Form düzeltilip yeniden gönderildi.' : `Form gönderildi (No ${k.belge_no}). Durumunu "Formlarım"dan izleyebilirsiniz.`)
    setDuzeltilen(null); setSekme('benim'); setSecili(k)
  }
  async function cagir(islem, veri, onayMetni) {
    if (kilit.current || (onayMetni && !window.confirm(onayMetni))) return
    kilit.current = true; setHata('')
    try { const k = await rpc('csr_kys_form_karar', { p_id: secili.id, p_surum: secili.surum, p_islem: islem, p_veri: veri || {} }); setSecili(k); setMesaj(`Kaydedildi: ${DURUM[k.durum] || k.durum}.`); profilYukle() }
    catch (e) { setHata(e.message) } finally { kilit.current = false }
  }

  const sekmeSec = s => { setSekme(s); setSecili(null); setDuzeltilen(null); setMesaj(''); setHata('') }
  const sekmeler = yetki ? [...(yetki.olustur ? [['yeni', fr014 ? 'Yeni numune formu' : 'Yeni bildirim']] : []), ['benim', 'Formlarım'],
    ...(yetki.karar ? [['bekleyen', `${fr014 ? 'Onay bekleyenler' : 'Açık bildirimler'}${bekSayi ? ` (${bekSayi})` : ''}`]] : []), ...(yetki.tumu ? [['tumu', 'Tüm formlar']] : [])] : []

  let icerik
  if (!profil && hata) icerik = <p role="alert" className="ik-hata">{hata}</p>
  else if (!profil || !sekme) icerik = <p role="status">Yükleniyor…</p>
  else if (duzeltilen) icerik = <NumuneFormu profil={profil} mevcut={duzeltilen} gonder={gonder} bigbagBul={bigbagBul} />
  else if (sekme === 'yeni') icerik = fr014 ? <NumuneFormu key={mesaj} profil={profil} gonder={gonder} bigbagBul={bigbagBul} /> : <DurumBildirimFormu key={mesaj} profil={profil} gonder={gonder} />
  else if (secili) {
    const kararVer = yetki.karar && (secili.olusturan_uid !== profil.uid || profil.rol === 'sistem_sahibi')
    icerik = <>
      <div className="ik-arac no-print"><button type="button" onClick={() => { setSecili(null); yukle() }}>← Liste</button><button type="button" onClick={() => window.print()}>Yazdır</button></div>
      {fr014 ? <NumuneGorunum k={secili} kararVer={kararVer} cagir={cagir} /> : <DurumBildirimGorunum key={secili.surum} k={secili} kararVer={kararVer} cagir={cagir} />}
      {fr014 && sekme === 'benim' && secili.durum === 'DUZELTME' && <button type="button" className="ik-ana-buton no-print" onClick={() => setDuzeltilen(secili)}>Düzelt ve yeniden gönder</button>}
      {(secili.gecmis || []).length > 0 && <details className="ik-gecmis no-print"><summary>İşlem geçmişi</summary><ul>
        {secili.gecmis.map((g, i) => <li key={i}>{new Date(g.zaman).toLocaleString('tr-TR')} · {g.islem} · {g.yapan || '—'}{g.gerekce ? ` — ${g.gerekce}` : ''}</li>)}</ul></details>}
    </>
  } else icerik = <>
    {!liste && <p role="status">Yükleniyor…</p>}
    {liste && !liste.length && <p>{sekme === 'bekleyen' ? 'Bekleyen form yok.' : 'Kayıt yok.'}</p>}
    <div className="ik-liste">{(liste || []).map(k => <button type="button" key={k.id} className="ik-kart" onClick={() => ac(k)}>
      <strong>{k.belge_no} · {tarih(k.olusturma_zamani)}{sekme !== 'benim' ? ` · ${k.olusturan}` : ''}</strong>
      <span>{fr014 ? `${k.veri?.firma || ''} — ${(k.veri?.kalemler || []).map(x => x.urun).join(', ')}`
        : `${k.veri?.ilgili_personel || ''} — ${adlar(ONCELIKLER, [k.veri?.oncelik])} — ${String(k.veri?.gozlem || '').slice(0, 80)}`}</span>
      <span className="ik-durum">{DURUM[k.durum] || k.durum}</span>
    </button>)}</div>
  </>

  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div>
      <h1>{fr014 ? 'Numune Gönderim Formu' : 'Durum Bildirim Formu'}</h1><span>{profil ? `${profil.ad} · ${form}` : form}</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Kalite</button></header>
    {sekmeler.length > 0 && <div className="ik-sekmeler csr-sekme-bar no-print" role="tablist">{sekmeler.map(([k, ad]) => <button key={k} role="tab" aria-selected={sekme === k} aria-pressed={sekme === k} onClick={() => sekmeSec(k)}>{ad}</button>)}</div>}
    {mesaj && <p role="status" className="ik-basari no-print">{mesaj}</p>}
    {profil && hata && <p role="alert" className="ik-hata no-print">{hata}</p>}
    {icerik}
  </main>
}
