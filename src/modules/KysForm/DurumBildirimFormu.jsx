import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR036, DURUM, KONULAR, BIRIMLER, ONCELIKLER, BOS_FR036, fr036Hatalari, degerlendirmeHatalari, tarih } from './kysFormKurallari.js'

const kutu = (liste, secili) => liste.map(([k, ad]) => <span key={k} className="uyg-kutu">{(Array.isArray(secili) ? secili.includes(k) : secili === k) ? '☒' : '☐'} {ad}</span>)

// KYS.FR.036 1-2. bölüm: bildirenin doldurduğu kısım.
export function DurumBildirimFormu({ profil, gonder }) {
  const [f, setF] = useState(BOS_FR036), [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const coklu = (k, d) => setF(o => ({ ...o, [k]: o[k].includes(d) ? o[k].filter(x => x !== d) : [...o[k], d] }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = fr036Hatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    const veri = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]))
    try { await gonder(veri) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR036} />
    <h3>1. Bildirim Bilgileri</h3>
    <div className="ik-izgara">
      <label>Bildirim No<input value="Gönderince otomatik verilir" readOnly /></label>
      <label>Bildirim Tarihi<input value={tarih(new Date().toISOString())} readOnly /></label>
      <label>Bildiren adı soyadı<input value={profil?.ad || ''} readOnly /></label>
      <label>Görevi / vardiya<input value={f.bildiren_gorev} maxLength={200} onChange={e => set('bildiren_gorev', e.target.value)} /></label>
      <label>İlgili personel<input value={f.ilgili_personel} maxLength={200} onChange={e => set('ilgili_personel', e.target.value)} required /></label>
      <label>Birimi / görevi<input value={f.ilgili_birim_gorev} maxLength={200} onChange={e => set('ilgili_birim_gorev', e.target.value)} /></label>
      <label>Olay / gözlem tarihi<input type="date" value={f.olay_tarihi} onChange={e => set('olay_tarihi', e.target.value)} /></label>
      <label>Çalışma alanı / bölüm<input value={f.calisma_alani} maxLength={200} onChange={e => set('calisma_alani', e.target.value)} /></label>
    </div>
    <h3>2. Bildirim Konusu ve Talep</h3>
    <div className="ik-izgara">
      <fieldset className="ik-secenek ik-genis"><legend>Bildirim konusu</legend>
        {KONULAR.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.konular.includes(k)} onChange={() => coklu('konular', k)} />{ad}</label>)}</fieldset>
      {f.konular.includes('DIGER') && <label className="ik-genis">Diğer (açıklayın)<input value={f.diger_aciklama} maxLength={300} onChange={e => set('diger_aciklama', e.target.value)} /></label>}
      <fieldset className="ik-secenek ik-genis"><legend>İlgili birim</legend>
        {BIRIMLER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.birimler.includes(k)} onChange={() => coklu('birimler', k)} />{ad}</label>)}</fieldset>
      <fieldset className="ik-secenek ik-genis"><legend>Öncelik</legend>
        {ONCELIKLER.map(([k, ad]) => <label key={k}><input type="radio" name="oncelik" checked={f.oncelik === k} onChange={() => set('oncelik', k)} />{ad}</label>)}</fieldset>
      <label className="ik-genis">Gözlemlenen durum ve etkisi<textarea rows={4} maxLength={4000} value={f.gozlem} onChange={e => set('gozlem', e.target.value)} required /></label>
      <label className="ik-genis">Talep edilen değerlendirme / geçici tedbir<textarea rows={3} maxLength={4000} value={f.talep} onChange={e => set('talep', e.target.value)} /></label>
    </div>
    <p className="ik-not">Gönderdiğiniz bildirim ilgili birimin (Kalite / İnsan Kaynakları) değerlendirmesine gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : 'Bildirimi gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

// KYS.FR.036 dolu hali (yazdırılabilir) + 3. bölüm değerlendirme.
export function DurumBildirimGorunum({ k, kararVer, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const [g, setG] = useState({ sonuc: d.sonuc || '', sorumlu: d.sorumlu || '', hedef_tarih: d.hedef_tarih || '', durum: 'ACIK' }), [mesaj, setMesaj] = useState('')
  function kaydet() {
    const h = degerlendirmeHatalari(g)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    setMesaj('')
    cagir('DEGERLENDIR', g, g.durum === 'TAMAMLANDI' ? `${k.belge_no} tamamlandı olarak kapatılsın mı?` : null)
  }
  return <article className="ik-a4">
    <FormBaslik no={FR036} />
    <h3>1. Bildirim Bilgileri</h3>
    <table className="ik-tablo"><tbody>
      <tr><th>Bildirim No</th><td>{k.belge_no}</td><th>Bildirim Tarihi</th><td>{tarih(k.olusturma_zamani)}</td></tr>
      <tr><th>Bildiren</th><td>{k.olusturan}</td><th>Görevi / vardiya</th><td>{v.bildiren_gorev || '—'}</td></tr>
      <tr><th>İlgili personel</th><td>{v.ilgili_personel}</td><th>Birimi / görevi</th><td>{v.ilgili_birim_gorev || '—'}</td></tr>
      <tr><th>Olay / gözlem tarihi</th><td>{tarih(v.olay_tarihi)}</td><th>Çalışma alanı</th><td>{v.calisma_alani || '—'}</td></tr>
    </tbody></table>
    <h3>2. Bildirim Konusu ve Talep</h3>
    <table className="ik-tablo"><tbody>
      <tr><th>Bildirim konusu</th><td>{kutu(KONULAR, v.konular)}{v.diger_aciklama ? ` (${v.diger_aciklama})` : ''}</td></tr>
      <tr><th>İlgili birim</th><td>{kutu(BIRIMLER, v.birimler)}</td></tr>
      <tr><th>Öncelik</th><td>{kutu(ONCELIKLER, v.oncelik)}</td></tr>
      <tr><th>Gözlemlenen durum ve etkisi</th><td className="ik-cok">{v.gozlem}</td></tr>
      <tr><th>Talep edilen değerlendirme / geçici tedbir</th><td className="ik-cok">{v.talep || '—'}</td></tr>
    </tbody></table>
    <h3>3. Değerlendirme ve Takip</h3>
    <table className="ik-tablo"><tbody>
      <tr><th>Değerlendirme sonucu / planlanan faaliyet</th><td colSpan={3} className="ik-cok">{d.sonuc || '—'}</td></tr>
      <tr><th>Faaliyet sorumlusu</th><td>{d.sorumlu || '—'}</td><th>Hedef tarih</th><td>{tarih(d.hedef_tarih) || '—'}</td></tr>
      <tr><th>Durum</th><td>{DURUM[k.durum] || k.durum}</td><th>Kapanış tarihi</th><td>{tarih(d.kapanis_tarihi) || '—'}</td></tr>
      <tr><th>Değerlendiren / takip eden</th><td colSpan={3}>{k.karar_veren ? `${k.karar_veren} · ${tarih(k.karar_zamani)}` : 'Değerlendirme bekliyor'}</td></tr>
    </tbody></table>
    {kararVer && k.durum === 'ACIK' && <div className="ik-karar no-print">
      <label>Değerlendirme sonucu / planlanan faaliyet<textarea rows={4} maxLength={4000} value={g.sonuc} onChange={e => setG(o => ({ ...o, sonuc: e.target.value }))} /></label>
      <label>Faaliyet sorumlusu<input value={g.sorumlu} maxLength={200} onChange={e => setG(o => ({ ...o, sorumlu: e.target.value }))} /></label>
      <label>Hedef tarih<input type="date" value={g.hedef_tarih || ''} onChange={e => setG(o => ({ ...o, hedef_tarih: e.target.value }))} /></label>
      <fieldset className="ik-secenek"><legend>Durum</legend>{[['ACIK', 'Açık (takip sürüyor)'], ['TAMAMLANDI', 'Tamamlandı (kapat)']].map(([kd, ad]) =>
        <label key={kd}><input type="radio" name="kys-durum" checked={g.durum === kd} onChange={() => setG(o => ({ ...o, durum: kd }))} />{ad}</label>)}</fieldset>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={kaydet}>Değerlendirmeyi kaydet</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
