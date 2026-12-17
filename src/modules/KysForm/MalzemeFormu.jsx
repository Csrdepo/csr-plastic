import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR006, DURUM, MALZEME_BOLUMLER, MALZEME_KARAR, SARTLI_TUR, BOS_FR006, fr006Hatalari, malzemeKararHatalari, tarih } from './kysFormKurallari.js'

const ONAYLAYANLAR = [['Ulaş BİNGÖL', 'Operasyon Müdürü'], ['Yıldız BÜYÜKTÜRK', 'Kalite Yönetim Sorumlusu'], ['Seçil SOYLU', 'Mali ve İdari İşler Müdürü']]

// KYS.FR.006 doldurma (yeni ya da düzeltme istenen form).
export function MalzemeFormu({ profil, mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS_FR006(), ...mevcut.veri } : BOS_FR006())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const bolum = k => setF(o => ({ ...o, bolumler: o.bolumler.includes(k) ? o.bolumler.filter(x => x !== k) : [...o.bolumler, k] }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = fr006Hatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    const veri = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
    try { await gonder(veri) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR006} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || 'Kalite'}): {mevcut.degerlendirme.not}</p>}
    <div className="ik-izgara">
      <label>Rapor No<input value={mevcut?.belge_no || 'Gönderince otomatik (ay/yıl/sıra)'} readOnly /></label>
      <label>Uygunsuzluk Tarihi<input type="date" value={f.uygunsuzluk_tarihi} onChange={e => set('uygunsuzluk_tarihi', e.target.value)} /></label>
      <label>Lot Numarası<input value={f.lot} maxLength={100} onChange={e => set('lot', e.target.value)} /></label>
      <label>Ürün Kodu<input value={f.urun_kodu} maxLength={100} onChange={e => set('urun_kodu', e.target.value)} /></label>
      <label className="ik-genis">Uygunsuzluğun Tanımı<textarea rows={4} maxLength={4000} value={f.tanim} onChange={e => set('tanim', e.target.value)} required /></label>
      <fieldset className="ik-secenek ik-genis"><legend>Tespit Yapılan Bölüm</legend>
        {MALZEME_BOLUMLER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.bolumler.includes(k)} onChange={() => bolum(k)} />{ad}</label>)}</fieldset>
      <label className="ik-genis">Önerilen Düzeltici Faaliyetler<textarea rows={3} maxLength={4000} value={f.duzeltici} onChange={e => set('duzeltici', e.target.value)} /></label>
      <label>DÖF No<input value={f.dof_no} maxLength={100} onChange={e => set('dof_no', e.target.value)} /></label>
      <label>Tespit Eden<input value={mevcut?.olusturan || profil?.ad || ''} readOnly /></label>
    </div>
    <p className="ik-not">Gönderdiğiniz form Kalite Yönetim Sorumlusunun (Yıldız Hanım) kararına gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

// KYS.FR.006 dolu hali (yazdırılabilir) + Kalite kararı.
export function MalzemeGorunum({ k, kararVer, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const [g, setG] = useState({ karar: '', sartli_tur: '', yeni_urun_kodu: '', aciklama: '' }), [not, setNot] = useState(''), [mesaj, setMesaj] = useState('')
  const isaret = x => d.karar === x ? '☒' : '☐'
  function karar() {
    const h = malzemeKararHatalari(g)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    setMesaj('')
    cagir('ONAYLA', { ...g, yeni_urun_kodu: g.yeni_urun_kodu.trim(), aciklama: g.aciklama.trim() }, `${k.belge_no} için karar: ${MALZEME_KARAR[g.karar]}. Kaydedilsin mi?`)
  }
  return <article className="ik-a4">
    <FormBaslik no={FR006} />
    <table className="ik-tablo"><tbody>
      <tr><th>Rapor No</th><th>Lot Numarası</th><th>Ürün Kodu</th><th>Uygunsuzluk Tarihi</th></tr>
      <tr><td>{k.belge_no}</td><td>{v.lot || '—'}</td><td>{v.urun_kodu || '—'}</td><td>{tarih(v.uygunsuzluk_tarihi)}</td></tr>
      <tr><th colSpan={4}>Uygunsuzluğun Tanımı</th></tr>
      <tr><td colSpan={4} className="ik-cok">{v.tanim}</td></tr>
      <tr><th colSpan={4}>Tespit Yapılan Bölüm</th></tr>
      <tr><td colSpan={4}>{MALZEME_BOLUMLER.map(([b, ad]) => <span key={b} className="uyg-kutu">{(v.bolumler || []).includes(b) ? '☒' : '☐'} {ad}</span>)}</td></tr>
      <tr><th colSpan={3}>Önerilen Düzeltici Faaliyetler</th><th>DÖF No</th></tr>
      <tr><td colSpan={3} className="ik-cok">{v.duzeltici || '—'}</td><td>{v.dof_no || '—'}</td></tr>
      <tr><th>Tespit Eden</th><th colSpan={2}>Kalite Yönetim Temsilcisi</th><th>İlgili Bölüm Yöneticisi</th></tr>
      <tr><td>{k.olusturan}</td><td colSpan={2}>{k.durum === 'ONAYLANDI' ? k.karar_veren : ''}</td><td></td></tr>
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={2}>Değerlendirme</th><th>Tarih: {tarih(d.tarih) || ''}</th></tr>
      <tr><td>{isaret('KABUL')} KABUL — olduğu gibi kullan</td><td>{isaret('RED')} RED — zayi</td>
        <td>{isaret('SARTLI')} ŞARTLI KABUL{d.karar === 'SARTLI' ? ` — ${d.sartli_tur === 'URUN_KODU' ? `Ürün kodu değişikliği: ${d.yeni_urun_kodu || ''}` : 'Yeniden işlem'}` : ''}</td></tr>
      {d.aciklama && <tr><td colSpan={3} className="ik-cok">{d.aciklama}</td></tr>}
      <tr><th colSpan={3}>Kararı Onaylayanlar</th></tr>
      {ONAYLAYANLAR.map(([ad, gorev]) => <tr key={ad}><td>{ad}</td><td>{gorev}</td>
        <td>{gorev.startsWith('Kalite') && k.durum === 'ONAYLANDI' ? `✓ ${k.karar_veren || ''} · ${tarih(k.karar_zamani)}` : ''}</td></tr>)}
    </tbody></table>
    <p className="ik-not"><b>Durum:</b> {k.durum === 'ONAYLANDI' ? 'Karar verildi' : DURUM[k.durum] || k.durum}{k.durum === 'DUZELTME' && d.not ? ` — ${d.not}` : ''}</p>
    {kararVer && k.durum === 'ONAY_BEKLIYOR' && <div className="ik-karar no-print">
      <fieldset className="ik-secenek"><legend>Karar</legend>{Object.entries(MALZEME_KARAR).map(([kd, ad]) =>
        <label key={kd}><input type="radio" name="um-karar" checked={g.karar === kd} onChange={() => setG(o => ({ ...o, karar: kd }))} />{ad}</label>)}</fieldset>
      {g.karar === 'SARTLI' && <fieldset className="ik-secenek"><legend>Şartlı kabul</legend>{SARTLI_TUR.map(([kd, ad]) =>
        <label key={kd}><input type="radio" name="um-sartli" checked={g.sartli_tur === kd} onChange={() => setG(o => ({ ...o, sartli_tur: kd }))} />{ad}</label>)}</fieldset>}
      {g.karar === 'SARTLI' && g.sartli_tur === 'URUN_KODU' && <label>Yeni ürün kodu<input value={g.yeni_urun_kodu} maxLength={100} onChange={e => setG(o => ({ ...o, yeni_urun_kodu: e.target.value }))} /></label>}
      <label>Açıklama (isteğe bağlı)<textarea rows={2} maxLength={3000} value={g.aciklama} onChange={e => setG(o => ({ ...o, aciklama: e.target.value }))} /></label>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={karar}>Kararı kaydet</button></div>
      <label>Düzeltme notu (formu geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
