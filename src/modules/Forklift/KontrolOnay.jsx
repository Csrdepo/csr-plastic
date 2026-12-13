import { useCallback, useEffect, useRef, useState } from 'react'
import { stokRpc } from '../Hammadde/hammaddeService'
import KontrolFormDetay from './KontrolFormDetay.jsx'
import { yeniKimlik } from './kontrolFormKurallari.js'

// Vardiya amiri: kendi vardiyasındaki bekleyen forklift kontrol formlarını onaylar ya da gerekçeyle geri gönderir.
export default function KontrolOnay({ onSayi }) {
  const [liste, setListe] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [geri, setGeri] = useState(null), [yaz, setYaz] = useState(false)
  const bekleyen = useRef(null), kilit = useRef(false)

  const yukle = useCallback(async () => {
    setHata('')
    try { const d = await stokRpc('forklift_kontrol_listesi', { p_mod: 'ONAY' }); const l = Array.isArray(d) ? d : []; setListe(l); onSayi?.(l.length) }
    catch (e) { setListe([]); setHata(e.message === 'Yetkisiz işlem' ? 'Form onayı yalnız vardiya amirlerine açıktır.' : e.message) }
  }, [onSayi])
  useEffect(() => { yukle() }, [yukle])

  async function karar(form, onay) {
    if (kilit.current) return
    const gerekce = onay ? null : (geri?.metin || '').trim()
    if (!onay && !gerekce) { setMesaj('Geri göndermek için gerekçe yazın.'); return }
    let p = bekleyen.current
    if (!p || p.p_form_id !== form.id || p.p_onay !== onay) {
      if (!globalThis.crypto?.getRandomValues) { setMesaj('Güvenli işlem kimliği oluşturulamadı.'); return }
      p = { p_istek_id: yeniKimlik(), p_form_id: form.id, p_onay: onay, p_gerekce: gerekce }
      bekleyen.current = p
    }
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const r = await stokRpc('forklift_kontrol_onay', p)
      bekleyen.current = null; setGeri(null)
      setMesaj(`${form.arac_adi}: ${r?.durum === 'ONAYLANDI' ? 'form onaylandı ve arşive kaydedildi.' : 'form operatöre geri gönderildi.'}`)
      await yukle()
    } catch (e) { setMesaj('İşlem doğrulanamadı: ' + e.message + ' — Aynı düğmeye tekrar basın.') }
    finally { kilit.current = false; setYaz(false) }
  }

  if (!liste) return <p role="status">Bekleyen formlar yükleniyor…</p>
  return <section className="fk-panel">
    <div className="fk-head"><h2>Forklift Kontrol Formu Onayı</h2><button disabled={yaz} onClick={yukle}>Yenile</button></div>
    <p className="fk-note">Yalnız planlı olduğunuz vardiyaların formları gösterilir. Onaylanan form Dijital Arşiv'e geçer.</p>
    {hata && <p role="alert" className="fk-error">{hata}</p>}
    {mesaj && <p role="status" className="fk-indirme-mesaj">{mesaj}</p>}
    {!hata && !liste.length && <p>Onay bekleyen form yok.</p>}
    {liste.map(f => <div key={f.id} className="fk-onay-kart">
      <KontrolFormDetay form={f} />
      {geri?.id === f.id
        ? <div className="fk-indirme-form"><label>Geri gönderme gerekçesi (zorunlu)<textarea rows="2" maxLength="1000" value={geri.metin} disabled={yaz} onChange={e => setGeri({ id: f.id, metin: e.target.value })} /></label>
          <div className="fk-tabs"><button className="fk-primary" disabled={yaz || !geri.metin.trim()} onClick={() => karar(f, false)}>Geri gönder</button><button disabled={yaz} onClick={() => { setGeri(null); bekleyen.current = null }}>Vazgeç</button></div></div>
        : <div className="fk-tabs"><button className="fk-primary" disabled={yaz} onClick={() => karar(f, true)}>✓ Onayla</button><button disabled={yaz} onClick={() => { setGeri({ id: f.id, metin: '' }); bekleyen.current = null }}>↩ Geri gönder</button></div>}
    </div>)}
  </section>
}
