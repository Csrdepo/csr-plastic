import { useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { SURECLER, BOS_FORM, kayittanForm, formHatalari, bugun } from './uygunsuzlukKurallari.js'

// KYS.FR.010 1. sayfa: personelin doldurduğu kısım (yeni ya da düzeltme istenen formun düzeltilmesi).
export default function UygunsuzlukFormu({ profil, mevcut, bitti }) {
  const [f, setF] = useState(() => mevcut ? kayittanForm(mevcut) : BOS_FORM())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const surecDegis = k => setF(o => ({ ...o, surecler: o.surecler.includes(k) ? o.surecler.filter(x => x !== k) : [...o.surecler, k] }))
  async function gonder(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = formHatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const { data, error } = await supabase.rpc('csr_uyg_kaydet', { p_veri: f, p_id: mevcut?.id ?? null, p_surum: mevcut?.surum ?? null })
      if (error) throw new Error(error.message)
      if (!data?.id) throw new Error('Kayıt doğrulanamadı')
      bitti(data)
    } catch (er) { setMesaj(er.message) }
    finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonder}>
    <FormBaslik no="KYS.FR.010" />
    {mevcut?.duzeltme_gerekcesi && <p className="ik-uyari">Düzeltme istendi ({mevcut.duzeltme_isteyen}): {mevcut.duzeltme_gerekcesi}</p>}
    <div className="ik-izgara">
      <label>Uygunsuzluk Rapor No<input value={mevcut?.rapor_no || 'Gönderince otomatik verilir'} readOnly /></label>
      <label>Uygunsuzluk Tarihi<input type="date" value={f.uygunsuzluk_tarihi} max={bugun()} onChange={e => set('uygunsuzluk_tarihi', e.target.value)} required /></label>
      <fieldset className="ik-secenek ik-genis"><legend>Uygunsuzluğun Tespit Edildiği Süreç</legend>
        {SURECLER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.surecler.includes(k)} onChange={() => surecDegis(k)} />{ad}</label>)}
      </fieldset>
      <label className="ik-genis">Uygunsuzluk Tanımı<textarea rows={5} maxLength={4000} value={f.tanim} onChange={e => set('tanim', e.target.value)} required /></label>
      <label className="ik-genis">Uygunsuzluğu Tespit Eden<input value={profil?.ad || ''} readOnly /></label>
      <label className="ik-genis">Önerilen Düzeltici Faaliyet<textarea rows={4} maxLength={4000} value={f.duzeltici_faaliyet} onChange={e => set('duzeltici_faaliyet', e.target.value)} /></label>
    </div>
    <p className="ik-not">Gönderdiğiniz form önce vardiya amirinin onayına, ardından Kalite sorumlusunun değerlendirmesine gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}
