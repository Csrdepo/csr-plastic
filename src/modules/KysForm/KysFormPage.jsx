import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { NumuneFormu, NumuneGorunum } from './NumuneFormu.jsx'
import { DurumBildirimFormu, DurumBildirimGorunum } from './DurumBildirimFormu.jsx'
import { MalzemeFormu, MalzemeGorunum } from './MalzemeFormu.jsx'
import { SikayetFormu, SikayetGorunum } from './SikayetFormu.jsx'
import { SatinAlmaFormu, SatinAlmaGorunum } from './SatinAlmaFormu.jsx'
import { IsKazasiFormu, IsKazasiGorunum } from './IsKazasiFormu.jsx'
import { RamakKalaFormu, RamakKalaGorunum } from './RamakKalaFormu.jsx'
import { KontrolOnayFormu, KontrolOnayGorunum, ayYaz } from './KontrolOnayFormu.jsx'
import { FR014, FR006, FR048, FR020, FR035, FR005, FR007, SONUCLANMIS, kysArsivTumu, DURUM, MALZEME_KARAR, ONCELIKLER, adlar, tarih } from './kysFormKurallari.js'
import '../../formlar/formlar.css'
import '../IK/ik.css'
import '../Uygunsuzluk/uygunsuzluk.css'
import './kysForm.css'

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }

// KYS.FR.014 (Numune Gönderim) ve KYS.FR.036 (Durum Bildirim) ortak sayfası: yeni / formlarım / bekleyen / tümü.
export default function KysFormPage({ form, geri, bigbagBul, geriAd = '← Kalite', arsiv = false }) {
  const fr014 = form === FR014, fr006 = form === FR006, fr048 = form === FR048, fr020 = form === FR020, fr035 = form === FR035, fr005 = form === FR005, fr007 = form === FR007
  // Form → profil anahtarları (sunucu csr_kys.kf_yetki ile aynı)
  const A = fr007 ? { o: 'rk_olustur', k: 'rk_karar', b: 'rk_bekleyen' } : fr005 ? { o: 'isg_olustur', k: 'isg_onay', b: 'isg_bekleyen' } : fr035 ? { o: 'fr035_olustur', k: 'fr035_onay', b: 'fr035_bekleyen' } : fr020 ? { o: 'fr020_olustur', k: 'fr020_onay', b: 'fr020_bekleyen' } : fr048 ? { o: 'sk_olustur', k: 'sk_karar', b: 'sk_bekleyen' } : fr006 ? { o: 'fr006_olustur', k: 'fr006_onay', b: 'fr006_bekleyen' } : fr014 ? { o: 'fr014_olustur', k: 'fr014_onay', b: 'fr014_bekleyen' } : { o: 'fr036_olustur', k: 'fr036_degerlendir', b: 'fr036_acik' }
  const onayli = fr007 || fr005 || fr014 || fr006 || fr048 || fr020 || fr035
  const [profil, setProfil] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [sekme, setSekme] = useState(null), [liste, setListe] = useState(null), [secili, setSecili] = useState(null), [duzeltilen, setDuzeltilen] = useState(null)
  const kilit = useRef(false)
  const gun = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const [bas, setBas] = useState(() => gun(new Date(Date.now() - 90 * 864e5))), [bit, setBit] = useState(() => gun(new Date()))
  const durumAd = d => fr005 || fr007 ? ({ AMIR_ONAYI: 'Vardiya amiri onayı bekliyor', ONAY_BEKLIYOR: fr007 ? 'İSG değerlendirmesi bekliyor' : 'İK onayı bekliyor', ONAYLANDI: fr007 ? 'Değerlendirildi' : 'Onaylandı' })[d] || DURUM[d] || d : DURUM[d] || d
  const yetki = profil ? {
    olustur: Boolean(profil[A.o]), karar: Boolean(profil[A.k]), tumu: Boolean(fr007 ? profil.rk_karar : fr005 ? profil.isg_onay : fr048 ? profil.sk_tumu : (profil.tumu || profil[A.k])),
  } : null
  const bekSayi = profil ? Number(profil[A.b]) || 0 : 0

  const profilYukle = useCallback(() => rpc('csr_kys_form_profil').then(p0 => {
    const p = { ...p0, sk_karar: Boolean(p0.sk_amir || p0.sk_ik) }
    setProfil(p)
    setSekme(s => s || (arsiv ? 'arsiv' : (p[A.k] && p[A.b]) ? 'bekleyen' : p[A.o] ? 'yeni' : 'benim'))
  }).catch(e => setHata(e.message === 'Yetkisiz işlem' ? 'Bu form için sistemde tanımlı bir personel hesabı gerekir.'
    : /csr_kys_form_profil/.test(e.message) ? 'Form sunucuda henüz kurulmadı (SQL 13).' : e.message)), [A.o, A.k, A.b, arsiv])
  useEffect(() => { profilYukle() }, [profilYukle])

  const yukle = useCallback(async () => {
    if (!profil || !sekme || sekme === 'yeni') return
    setListe(null)
    try {
      let l
      if (sekme === 'arsiv') {
        // SQL 24 (tarih aralıklı arşiv); kurulu değilse son 200 kayıttan süzülür.
        try { l = await rpc('csr_kys_form_arsiv', { p_form: form, p_baslangic: bas, p_bitis: bit }) }
        catch (e) { if (!/csr_kys_form_arsiv/.test(e.message)) throw e; l = await rpc('csr_kys_form_listesi', { p_form: form, p_mod: kysArsivTumu(form, profil) ? 'TUMU' : 'BENIM' }) }
      } else l = await rpc('csr_kys_form_listesi', { p_form: form, p_mod: { benim: 'BENIM', bekleyen: 'BEKLEYEN', tumu: 'TUMU' }[sekme] })
      setListe(Array.isArray(l) ? (sekme === 'arsiv' ? l.filter(k => SONUCLANMIS.includes(k.durum)) : l) : [])
    }
    catch (e) { setListe([]); setHata(e.message) }
  }, [profil, sekme, form, bas, bit])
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
    try { const k = await rpc('csr_kys_form_karar', { p_id: secili.id, p_surum: secili.surum, p_islem: islem, p_veri: veri || {} }); setSecili(k); setMesaj(`Kaydedildi: ${durumAd(k.durum)}.`); profilYukle() }
    catch (e) { setHata(e.message) } finally { kilit.current = false }
  }

  const [iptalNot, setIptalNot] = useState('')
  async function iptalEt(sahip) {
    if (iptalNot.trim().length < 3) { setHata(sahip ? 'Geri çekme gerekçesini yazın.' : 'Ret gerekçesini yazın.'); return }
    if (kilit.current || !window.confirm(`${secili.belge_no} ${sahip ? 'geri çekilip iptal edilsin' : 'reddedilsin'} mi? Form arşive "İptal / Red" olarak düşer.`)) return
    kilit.current = true; setHata('')
    try { const k = await rpc('csr_kys_form_iptal', { p_id: secili.id, p_surum: secili.surum, p_gerekce: iptalNot.trim() }); setSecili(k); setIptalNot(''); setMesaj('Form iptal edildi ve arşive düştü.'); profilYukle() }
    catch (e) { setHata(e.message) } finally { kilit.current = false }
  }
  const sekmeSec = s => { setSekme(s); setSecili(null); setDuzeltilen(null); setMesaj(''); setHata('') }
  const sekmeler = arsiv ? [] : yetki ? [...(yetki.olustur ? [['yeni', fr007 ? 'Yeni ramak kala bildirimi' : fr005 ? 'Yeni kaza bildirimi' : fr035 ? 'Yeni giriş kontrolü' : fr020 ? 'Yeni kontrol formu' : fr048 ? 'Yeni şikâyet' : fr006 ? 'Yeni form' : fr014 ? 'Yeni numune formu' : 'Yeni bildirim']] : []), ['benim', 'Formlarım'],
    ...(yetki.karar ? [['bekleyen', `${(fr048 || fr005) ? 'Onay bekleyenler' : fr007 ? 'Değerlendirme bekleyenler' : (fr006 || fr035) ? 'Karar bekleyenler' : fr014 ? 'Onay bekleyenler' : 'Açık bildirimler'}${bekSayi ? ` (${bekSayi})` : ''}`]] : []), ...(yetki.tumu ? [['tumu', 'Tüm formlar']] : [])] : []

  let icerik
  if (!profil && hata) icerik = <p role="alert" className="ik-hata">{hata}</p>
  else if (!profil || !sekme) icerik = <p role="status">Yükleniyor…</p>
  else if (duzeltilen) icerik = fr007 ? <RamakKalaFormu profil={profil} mevcut={duzeltilen} gonder={gonder} /> : fr005 ? <IsKazasiFormu mevcut={duzeltilen} gonder={gonder} /> : fr035 ? <SatinAlmaFormu profil={profil} mevcut={duzeltilen} gonder={gonder} /> : fr020 ? <KontrolOnayFormu mevcut={duzeltilen} gonder={gonder} /> : fr048 ? <SikayetFormu profil={profil} mevcut={duzeltilen} gonder={gonder} /> : fr006 ? <MalzemeFormu profil={profil} mevcut={duzeltilen} gonder={gonder} /> : <NumuneFormu profil={profil} mevcut={duzeltilen} gonder={gonder} bigbagBul={bigbagBul} />
  else if (sekme === 'yeni') icerik = fr007 ? <RamakKalaFormu key={mesaj} profil={profil} gonder={gonder} /> : fr005 ? <IsKazasiFormu key={mesaj} gonder={gonder} /> : fr035 ? <SatinAlmaFormu key={mesaj} profil={profil} gonder={gonder} /> : fr020 ? <KontrolOnayFormu key={mesaj} gonder={gonder} /> : fr048 ? <SikayetFormu key={mesaj} profil={profil} gonder={gonder} /> : fr006 ? <MalzemeFormu key={mesaj} profil={profil} gonder={gonder} /> : fr014 ? <NumuneFormu key={mesaj} profil={profil} gonder={gonder} bigbagBul={bigbagBul} /> : <DurumBildirimFormu key={mesaj} profil={profil} gonder={gonder} />
  else if (secili) {
    const kararVer = !arsiv && yetki.karar && (fr006 || fr035 || secili.olusturan_uid !== profil.uid || profil.rol === 'sistem_sahibi')
    icerik = <>
      <div className="ik-arac no-print"><button type="button" onClick={() => { setSecili(null); yukle() }}>← Liste</button><button type="button" onClick={() => window.print()}>Yazdır</button></div>
      {fr007 ? <RamakKalaGorunum key={secili.surum} k={secili} profil={profil} cagir={cagir} /> : fr005 ? <IsKazasiGorunum key={secili.surum} k={secili} kararVer={kararVer} cagir={cagir} /> : fr035 ? <SatinAlmaGorunum key={secili.surum} k={secili} kararVer={kararVer} cagir={cagir} /> : fr020 ? <KontrolOnayGorunum k={secili} kararVer={kararVer} cagir={cagir} /> : fr048 ? <SikayetGorunum key={secili.surum} k={secili} profil={profil} cagir={cagir} /> : fr006 ? <MalzemeGorunum key={secili.surum} k={secili} kararVer={kararVer} cagir={cagir} /> : fr014 ? <NumuneGorunum k={secili} kararVer={kararVer} cagir={cagir} /> : <DurumBildirimGorunum key={secili.surum} k={secili} kararVer={kararVer} cagir={cagir} />}
      {secili.durum === 'IPTAL' && <p className="ik-uyari"><b>{secili.degerlendirme?.iptal_tur === 'GERI_CEKILDI' ? 'Dolduran tarafından geri çekildi' : 'Reddedildi'}</b> · {secili.degerlendirme?.iptal_eden} · {secili.degerlendirme?.iptal_tarih} — {secili.degerlendirme?.iptal_gerekce}</p>}
      {!arsiv && !SONUCLANMIS.includes(secili.durum) && (secili.olusturan_uid === profil.uid || yetki.karar) && <details className="ik-karar no-print"><summary>{secili.olusturan_uid === profil.uid ? 'Formu geri çek / iptal et' : 'Formu reddet (iptal)'}</summary>
        <label>Gerekçe<textarea rows={2} maxLength={2000} value={iptalNot} onChange={e => setIptalNot(e.target.value)} /></label>
        <div className="ik-karar-butonlar"><button type="button" onClick={() => iptalEt(secili.olusturan_uid === profil.uid)}>{secili.olusturan_uid === profil.uid ? 'Geri çek ve iptal et' : 'Reddet'}</button></div>
      </details>}
      {onayli && sekme === 'benim' && secili.durum === 'DUZELTME' && <button type="button" className="ik-ana-buton no-print" onClick={() => setDuzeltilen(secili)}>Düzelt ve yeniden gönder</button>}
      {(secili.gecmis || []).length > 0 && <details className="ik-gecmis no-print"><summary>İşlem geçmişi</summary><ul>
        {secili.gecmis.map((g, i) => <li key={i}>{new Date(g.zaman).toLocaleString('tr-TR')} · {g.islem} · {g.yapan || '—'}{g.gerekce ? ` — ${g.gerekce}` : ''}</li>)}</ul></details>}
    </>
  } else icerik = <>
    {!liste && <p role="status">Yükleniyor…</p>}
    {sekme === 'arsiv' && <div className="ik-filtre no-print">
      <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
      <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
    </div>}
    {sekme === 'arsiv' && <p className="ik-not no-print">Sonuçlanmış (onaylanmış / kapanmış) formlar. Açık formlar kendi sayfasındadır.</p>}
    {liste && !liste.length && <p>{sekme === 'bekleyen' ? 'Bekleyen form yok.' : sekme === 'arsiv' ? 'Arşivde form yok.' : 'Kayıt yok.'}</p>}
    <div className="ik-liste">{(liste || []).map(k => <button type="button" key={k.id} className="ik-kart" onClick={() => ac(k)}>
      <strong>{k.belge_no} · {tarih(k.olusturma_zamani)}{sekme !== 'benim' ? ` · ${k.olusturan}` : ''}</strong>
      <span>{fr007 ? `${k.veri?.bolum || ''} — ${tarih(k.veri?.olay_tarihi)} — ${String(k.veri?.aciklama || '').slice(0, 80)}${k.degerlendirme?.risk ? ` — Risk: ${({ DUSUK: 'Düşük', ORTA: 'Orta', YUKSEK: 'Yüksek' })[k.degerlendirme.risk]}` : ''}` : fr005 ? `${k.veri?.sigortali_ad || ''} — ${tarih(k.veri?.kaza_tarihi)} — ${String(k.veri?.olay || '').slice(0, 80)}` : fr035 ? `${k.veri?.tedarikci || ''} — ${k.veri?.malzeme || ''}${k.degerlendirme?.karar ? ` — ${({ KABUL: 'Kabul', SARTLI: 'Şartlı kabul', RED: 'Red' })[k.degerlendirme.karar]}` : ''}` : fr020 ? `${k.veri?.klasor || ''} · ${ayYaz(k.veri?.ay)} — ${k.veri?.sonuc === 'UYGUN' ? 'Uygun' : 'Uygunsuz'}${(k.veri?.hatalar || []).length ? ` — ${k.veri.hatalar.length} hatalı form` : ''}` : fr048 ? String(k.veri?.konu || '').slice(0, 100) : fr006 ? `${[k.veri?.lot, k.veri?.urun_kodu].filter(Boolean).join(' · ')} — ${String(k.veri?.tanim || '').slice(0, 80)}${k.degerlendirme?.karar ? ` — ${MALZEME_KARAR[k.degerlendirme.karar] || ''}` : ''}`
        : fr014 ? `${k.veri?.firma || ''} — ${(k.veri?.kalemler || []).map(x => x.urun).join(', ')}`
        : `${k.veri?.ilgili_personel || ''} — ${adlar(ONCELIKLER, [k.veri?.oncelik])} — ${String(k.veri?.gozlem || '').slice(0, 80)}`}</span>
      <span className="ik-durum">{durumAd(k.durum)}</span>
    </button>)}</div>
  </>

  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div>
      <h1>{fr007 ? 'Ramak Kala Olay Bildirim Formu' : fr005 ? 'İş Kazası Bildirim Formu' : fr035 ? 'Satın Alınan Malzeme Giriş Kontrolü' : fr020 ? 'Kontrol Onay Formu' : fr048 ? 'Şikâyet Kayıt Formu' : fr006 ? 'Uygun Olmayan Malzeme Kontrol Formu' : fr014 ? 'Numune Gönderim Formu' : 'Durum Bildirim Formu'}</h1><span>{profil ? `${profil.ad} · ${form}` : form}</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>{geriAd}</button></header>
    {sekmeler.length > 0 && <div className="ik-sekmeler csr-sekme-bar no-print" role="tablist">{sekmeler.map(([k, ad]) => <button key={k} role="tab" aria-selected={sekme === k} aria-pressed={sekme === k} onClick={() => sekmeSec(k)}>{ad}</button>)}</div>}
    {mesaj && <p role="status" className="ik-basari no-print">{mesaj}</p>}
    {profil && hata && <p role="alert" className="ik-hata no-print">{hata}</p>}
    {icerik}
  </main>
}
