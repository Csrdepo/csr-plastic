import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR048, DURUM, tarih } from './kysFormKurallari.js'

const BOS = () => ({ konu: '', olay_yeri: '', neden: '' })

// İK.FR.048 Şikayet Kayıt Formu: personelin doldurduğu kısım (yeni ya da düzeltme istenen).
export function SikayetFormu({ profil, mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS(), ...mevcut.veri } : BOS())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    if (String(f.konu).trim().length < 3) { setMesaj('Eksik: Şikayetin konusu'); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try { await gonder({ konu: f.konu.trim(), olay_yeri: f.olay_yeri.trim(), neden: f.neden.trim() }) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR048} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || ''}): {mevcut.degerlendirme.not}</p>}
    <div className="ik-izgara">
      <label>Şikâyet No<input value={mevcut?.belge_no || 'Gönderince otomatik verilir'} readOnly /></label>
      <label>Şikâyet Tarihi<input value={tarih(mevcut?.olusturma_zamani || new Date().toISOString())} readOnly /></label>
      <label className="ik-genis">Şikâyet Sahibi Adı / Soyadı<input value={mevcut?.olusturan || profil?.ad || ''} readOnly /></label>
      <label className="ik-genis">Şikâyetin Konusu<textarea rows={4} maxLength={4000} value={f.konu} onChange={e => set('konu', e.target.value)} required /></label>
      <label className="ik-genis">Olayın Yeri<input value={f.olay_yeri} maxLength={300} onChange={e => set('olay_yeri', e.target.value)} /></label>
      <label className="ik-genis">Şikâyet Nedeni<textarea rows={3} maxLength={4000} value={f.neden} onChange={e => set('neden', e.target.value)} /></label>
    </div>
    <p className="ik-not">Şikâyetiniz önce vardiya amirine, sonra İnsan Kaynaklarına gider. Yalnız yetkililer görür.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Şikâyeti gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

// İK.FR.048 dolu hali (yazdırılabilir). Vardiya amiri: yapılacak işlem; İK (Gülcan / Seçil): sonuç → arşiv.
export function SikayetGorunum({ k, profil, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const [metin, setMetin] = useState(''), [not, setNot] = useState(''), [mesaj, setMesaj] = useState('')
  const kendi = k.olusturan_uid === profil?.uid && profil?.rol !== 'sistem_sahibi'
  const asama = k.durum === 'AMIR_ONAYI' && profil?.sk_amir && !kendi ? 'amir' : k.durum === 'IK_ONAYI' && profil?.sk_ik ? 'ik' : null
  function onayla() {
    if (metin.trim().length < 3) { setMesaj(asama === 'amir' ? 'Yapılacak işlemi yazın.' : 'Sonucu yazın.'); return }
    setMesaj('')
    cagir('ONAYLA', asama === 'amir' ? { yapilacak_islem: metin.trim() } : { sonuc: metin.trim() },
      asama === 'amir' ? `${k.belge_no} onaylanıp İnsan Kaynaklarına gönderilsin mi?` : `${k.belge_no} onaylanıp arşive alınsın mı?`)
  }
  return <article className="ik-a4">
    <FormBaslik no={FR048} />
    <table className="ik-tablo"><tbody>
      <tr><th>Şikâyet No</th><td>{k.belge_no}</td><th>Şikâyet Tarihi</th><td>{tarih(k.olusturma_zamani)}</td></tr>
      <tr><th>Şikâyet Sahibi Adı / Soyadı</th><td colSpan={3}>{k.olusturan}</td></tr>
      <tr><th>Şikâyetin Konusu</th><td colSpan={3} className="ik-cok">{v.konu}</td></tr>
      <tr><th>Olayın Yeri</th><td colSpan={3}>{v.olay_yeri || '—'}</td></tr>
      <tr><th>Şikâyet Nedeni</th><td colSpan={3} className="ik-cok">{v.neden || '—'}</td></tr>
      <tr><th>Yapılacak İşlem</th><td colSpan={3} className="ik-cok">{d.yapilacak_islem ? `${d.yapilacak_islem} (${d.amir} · ${tarih(d.amir_tarih)})` : '—'}</td></tr>
      <tr><th>Sonuç</th><td colSpan={3} className="ik-cok">{d.sonuc ? `${d.sonuc} (${d.ik_onaylayan})` : '—'}</td></tr>
      <tr><th>Onay Tarihi</th><td colSpan={3}>{tarih(d.onay_tarihi) || '—'}</td></tr>
      <tr><th colSpan={4}>Etik Kurul Onayı</th></tr>
      {[0, 1, 2].map(i => <tr key={i}><td colSpan={2} style={{ height: 28 }}></td><td colSpan={2}></td></tr>)}
    </tbody></table>
    <p className="ik-not"><b>Durum:</b> {DURUM[k.durum] || k.durum}{k.durum === 'DUZELTME' && d.not ? ` — ${d.not}` : ''}</p>
    {asama && <div className="ik-karar no-print">
      <label>{asama === 'amir' ? 'Yapılacak işlem' : 'Sonuç'}<textarea rows={3} maxLength={4000} value={metin} onChange={e => setMetin(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={onayla}>{asama === 'amir' ? 'Onayla → İnsan Kaynaklarına gönder' : 'Onayla → Arşive al'}</button></div>
      <label>Düzeltme notu (geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
