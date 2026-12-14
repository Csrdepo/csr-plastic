import { useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { IZIN_TURLERI, EKLER, BOS_FORM, sureHesapla, formHatalari } from './izinKurallari.js'

// İK.FR.004 doldurma: yeni talep ya da revize istenen talebin düzeltilmesi.
export default function IzinFormu({ profil, mevcut, bitti }) {
  const [f, setF] = useState(() => mevcut?.form || { ...BOS_FORM, eposta: profil?.eposta || '', gorev: profil?.rol_adi || '' })
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), sureElle = useRef(Boolean(mevcut))
  const kilit = useRef(false)
  const set = (k, v) => setF(o => {
    const n = { ...o, [k]: v }
    if ((k === 'baslangic' || k === 'bitis') && !sureElle.current) {
      const s = sureHesapla(n.baslangic, n.bitis); if (s) { n.sure_gun = String(s.gun); n.sure_saat = String(s.saat) }
    }
    return n
  })
  const ekDegis = k => setF(o => ({ ...o, ekler: o.ekler.includes(k) ? o.ekler.filter(x => x !== k) : [...o.ekler, k] }))
  const alan = (k, ad, tip = 'text', ek = {}) => <label>{ad}<input type={tip} value={f[k]} onChange={e => set(k, e.target.value)} {...ek} /></label>

  async function gonder(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = formHatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const { data, error } = await supabase.rpc('csr_izin_kaydet', { p_veri: f, p_id: mevcut?.id ?? null, p_surum: mevcut?.surum ?? null })
      if (error) throw new Error(error.message)
      if (!data?.id) throw new Error('Kayıt doğrulanamadı')
      bitti(data)
    } catch (er) { setMesaj(er.message) }
    finally { kilit.current = false; setYaz(false) }
  }

  return <form className="ik-a4" onSubmit={gonder}>
    <FormBaslik no="İK.FR.004" />
    {mevcut?.karar_gerekcesi && <p className="ik-uyari">Revize nedeni ({mevcut.karar_veren}): {mevcut.karar_gerekcesi}</p>}
    <div className="ik-izgara">
      <label>Ad Soyad<input value={profil?.ad || ''} readOnly /></label>
      {alan('sicil_no', 'Sicil No')}
      {alan('birim', 'Birim/Departman')}
      {alan('gorev', 'Görevi/Ünvanı')}
      {alan('ise_giris', 'İşe Giriş Tarihi', 'date')}
      {alan('telefon', 'Telefon/Dahili', 'tel')}
      {alan('eposta', 'E-posta', 'email')}
      {alan('lokasyon', 'Çalışma Lokasyonu')}
      {alan('vekil', 'Vekil (İzin Süresince)')}
      {alan('vekil_iletisim', 'Vekil İletişim')}
    </div>
    <h3>İzin Detayları</h3>
    <fieldset className="ik-secenek"><legend>İzin Türü</legend>
      {IZIN_TURLERI.map(([k, ad]) => <label key={k}><input type="radio" name="izin_turu" checked={f.izin_turu === k} onChange={() => set('izin_turu', k)} />{ad}</label>)}
      {f.izin_turu === 'DIGER' && <input aria-label="Diğer izin türü" placeholder="Diğer: yazın" value={f.izin_turu_diger} onChange={e => set('izin_turu_diger', e.target.value)} />}
    </fieldset>
    <div className="ik-izgara">
      {alan('baslangic', 'İzin Başlangıç Tarihi/Saati', 'datetime-local')}
      {alan('bitis', 'İzin Bitiş Tarihi/Saati', 'datetime-local')}
      <label>Toplam Süre<span className="ik-sure">
        <input inputMode="numeric" aria-label="gün" value={f.sure_gun} onChange={e => { sureElle.current = true; set('sure_gun', e.target.value) }} /> gün
        <input inputMode="decimal" aria-label="saat" value={f.sure_saat} onChange={e => { sureElle.current = true; set('sure_saat', e.target.value) }} /> saat</span></label>
      {alan('donus_tarihi', 'Çalışmaya Dönüş Tarihi', 'date')}
    </div>
    <label className="ik-genis">İzin Gerekçesi / Açıklama<textarea rows={3} value={f.gerekce} onChange={e => set('gerekce', e.target.value)} maxLength={2000} /></label>
    <label className="ik-genis">İzin Süresince Ulaşılabilecek İletişim Bilgileri (telefon/e-posta)<input value={f.izin_iletisim} onChange={e => set('izin_iletisim', e.target.value)} maxLength={500} /></label>
    <fieldset className="ik-secenek"><legend>Ek/Belge (varsa)</legend>
      {EKLER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.ekler.includes(k)} onChange={() => ekDegis(k)} />{ad}</label>)}
      {f.ekler.includes('DIGER') && <input aria-label="Diğer ek" placeholder="Diğer: yazın" value={f.ek_diger} onChange={e => set('ek_diger', e.target.value)} />}
    </fieldset>
    <p className="ik-not">Not: Planlı izin taleplerinin, mümkünse en az 3 iş günü önce iletilmesi beklenir. Acil durumlarda ilgili yöneticiye telefonla bilgi verilmelidir.</p>
    <p className="ik-not">Onay sırası: <b>1) Yönetici:</b> {(profil?.ilk_onay_adlari || []).join(' / ') || '—'}{profil?.son_onay_adlari?.length ? <> → <b>2) Mali ve İdari İşler:</b> {profil.son_onay_adlari.join(' / ')}</> : null}</p>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'İzin talebini gönder'}</button>
  </form>
}
