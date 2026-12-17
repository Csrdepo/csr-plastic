import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR007, tarih } from './kysFormKurallari.js'
import { BOS_RK, RISKLER, rkHatalari } from './isgKurallari.js'

// İSG.FR.007 A kısmı: tüm personel doldurur.
export function RamakKalaFormu({ profil, mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS_RK(), ...mevcut.veri } : BOS_RK())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = rkHatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try { await gonder({ ...f, aciklama: f.aciklama.trim(), bolum: f.bolum.trim() }) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR007} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || 'İSG'}): {mevcut.degerlendirme.not}</p>}
    <h3>A. Ramak kala olayı bildiren kişi tarafından doldurulur</h3>
    <div className="ik-izgara">
      <label>Raporlayan<input value={mevcut?.olusturan || profil?.ad || ''} readOnly /></label>
      <label>Tarih<input type="date" value={f.olay_tarihi} onChange={e => set('olay_tarihi', e.target.value)} required /></label>
      <label>Saat<input type="time" value={f.olay_saati} onChange={e => set('olay_saati', e.target.value)} /></label>
      <label>Görevi<input value={f.gorevi} maxLength={200} onChange={e => set('gorevi', e.target.value)} /></label>
      <label className="ik-genis">Görgü tanıklarının isimleri<input value={f.taniklar} maxLength={500} onChange={e => set('taniklar', e.target.value)} /></label>
      <label>Gözlem yapılan bölüm<input value={f.bolum} maxLength={200} onChange={e => set('bolum', e.target.value)} required /></label>
      <label>Bölümden sorumlu yönetici<input value={f.yonetici} maxLength={200} onChange={e => set('yonetici', e.target.value)} /></label>
      <label className="ik-genis">Ramak kala / olay hakkında açıklama<textarea rows={4} maxLength={4000} value={f.aciklama} onChange={e => set('aciklama', e.target.value)} required /></label>
      <label className="ik-genis">Öneriler<textarea rows={3} maxLength={3000} value={f.oneriler} onChange={e => set('oneriler', e.target.value)} /></label>
    </div>
    <p className="ik-not">Form önce vardiya amiri onayına, sonra İSG değerlendirmesine gider (Gülcan Hanım / Seçil Hanım / Yıldız Hanım).</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

const BOS_AKS = () => ({ aksiyon: '', sorumlu: '', hedef_tarih: '', kapanma: '', tarih: '' })
const RENK = { DUSUK: '#2f8f6b', ORTA: '#e3b505', YUKSEK: '#d64545' }

// İSG.FR.007 dolu hali + B kısmı (İSG değerlendirmesi).
export function RamakKalaGorunum({ k, profil, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const baskasi = k.olusturan_uid !== profil?.uid || profil?.rol === 'sistem_sahibi'
  const amirAsama = baskasi && k.durum === 'AMIR_ONAYI' && profil?.rk_amir, kararVer = baskasi && k.durum === 'ONAY_BEKLIYOR' && profil?.isg_onay
  const [amirNot, setAmirNot] = useState('')
  const [g, setG] = useState({ risk: '', acil_faaliyet: '', arastirma: '', aksiyonlar: [BOS_AKS()] }), [not, setNot] = useState(''), [mesaj, setMesaj] = useState('')
  const aks = (i, a, x) => setG(o => ({ ...o, aksiyonlar: o.aksiyonlar.map((s, j) => j === i ? { ...s, [a]: x } : s) }))
  const liste = d.aksiyonlar || []
  return <article className="ik-a4">
    <FormBaslik no={FR007} />
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={4}>A. Ramak kala olayı bildiren kişi tarafından doldurulur</th></tr>
      <tr><th>Raporlayan</th><td>{k.olusturan}</td><th>Tarih / Saat</th><td>{tarih(v.olay_tarihi)} {v.olay_saati || ''}</td></tr>
      <tr><th>Görevi</th><td>{v.gorevi || '—'}</td><th>Görgü tanıkları</th><td>{v.taniklar || '—'}</td></tr>
      <tr><th>Gözlem yapılan bölüm</th><td>{v.bolum}</td><th>Sorumlu yönetici</th><td>{v.yonetici || '—'}</td></tr>
      <tr><th>Açıklama</th><td colSpan={3} style={{ whiteSpace: 'pre-wrap' }}>{v.aciklama}</td></tr>
      <tr><th>Öneriler</th><td colSpan={3} style={{ whiteSpace: 'pre-wrap' }}>{v.oneriler || '—'}</td></tr>
      <tr><th>Vardiya amiri onayı</th><td colSpan={3}>{d.amir ? `${d.amir} · ${tarih(d.amir_tarih)}${d.amir_not ? ` — ${d.amir_not}` : ''}` : k.durum === 'AMIR_ONAYI' ? 'Bekliyor' : '—'}</td></tr>
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={6}>B. İSG değerlendirmesi</th></tr>
      <tr><th>Risk derecelendirme</th><td colSpan={5}>{RISKLER.map(([r, a]) => <span key={r} className="uyg-kutu"><span style={{ display: 'inline-block', width: 14, height: 14, background: RENK[r], marginRight: 4, verticalAlign: 'middle' }} />{d.risk === r ? '☒' : '☐'} {a}</span>)}</td></tr>
      <tr><th>Acil önleyici faaliyet(ler)</th><td colSpan={5} style={{ whiteSpace: 'pre-wrap' }}>{d.acil_faaliyet || '—'}</td></tr>
      <tr><th>No</th><th>Aksiyon</th><th>Sorumlu</th><th>Hedef tarih</th><th>Kapanma onayı</th><th>Tarih</th></tr>
      {liste.length ? liste.map((a, i) => <tr key={i}><td>{i + 1}</td><td>{a.aksiyon}</td><td>{a.sorumlu}</td><td>{tarih(a.hedef_tarih)}</td><td>{a.kapanma}</td><td>{tarih(a.tarih)}</td></tr>)
        : <tr><td colSpan={6}>—</td></tr>}
      <tr><th>Araştırma formu gerekli mi?</th><td colSpan={5}>{d.arastirma === 'EVET' ? '☒' : '☐'} Evet {d.arastirma === 'HAYIR' ? '☒' : '☐'} Hayır</td></tr>
      <tr><th>İSG değerlendiren</th><td colSpan={5}>{k.durum === 'ONAYLANDI' ? `${d.isg_uzmani || k.karar_veren || ''} · ${tarih(d.tarih || k.karar_zamani)}` : k.durum === 'DUZELTME' ? 'Düzeltme istendi' : 'İSG değerlendirmesi bekliyor'}</td></tr>
    </tbody></table>
    <p className="ik-not">Tamamlanan formun orijinali İK'da tutulur. * Kapanma onayı ilgili dept. / bölüm yöneticisi tarafından verilir.</p>
    {d.not && <p className="ik-not"><b>Düzeltme notu:</b> {d.not}</p>}
    {amirAsama && <div className="ik-karar no-print">
      <label>Amir notu (isteğe bağlı)<textarea rows={2} maxLength={2000} value={amirNot} onChange={e => setAmirNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={() => cagir('ONAYLA', { amir_not: amirNot.trim() }, `${k.belge_no} onaylanıp İSG değerlendirmesine gönderilsin mi?`)}>Onayla → İSG'ye gönder</button></div>
      <label>Düzeltme notu (formu geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
    {kararVer && <div className="ik-karar no-print">
      <fieldset className="ik-secenek"><legend>Risk derecelendirme</legend>{RISKLER.map(([r, a]) => <label key={r}><input type="radio" name="rk-risk" checked={g.risk === r} onChange={() => setG(o => ({ ...o, risk: r }))} />{a}</label>)}</fieldset>
      <label>Acil önleyici faaliyet(ler)<textarea rows={2} maxLength={3000} value={g.acil_faaliyet} onChange={e => setG(o => ({ ...o, acil_faaliyet: e.target.value }))} /></label>
      <div className="kys-kalemler">{g.aksiyonlar.map((a, i) => <fieldset key={i} className="kys-kalem"><legend>Düzeltici / önleyici faaliyet {i + 1}</legend>
        <label>Aksiyon<input value={a.aksiyon} maxLength={500} onChange={e => aks(i, 'aksiyon', e.target.value)} /></label>
        <label>Sorumlu<input value={a.sorumlu} maxLength={200} onChange={e => aks(i, 'sorumlu', e.target.value)} /></label>
        <label>Hedef tarih<input type="date" value={a.hedef_tarih} onChange={e => aks(i, 'hedef_tarih', e.target.value)} /></label>
        <label>Kapanma onayı<input value={a.kapanma} maxLength={200} onChange={e => aks(i, 'kapanma', e.target.value)} /></label>
        <label>Tarih<input type="date" value={a.tarih} onChange={e => aks(i, 'tarih', e.target.value)} /></label>
        <button type="button" onClick={() => setG(o => ({ ...o, aksiyonlar: o.aksiyonlar.filter((_, j) => j !== i) }))}>Sil</button></fieldset>)}</div>
      {g.aksiyonlar.length < 10 && <button type="button" onClick={() => setG(o => ({ ...o, aksiyonlar: [...o.aksiyonlar, BOS_AKS()] }))}>+ Faaliyet ekle</button>}
      <fieldset className="ik-secenek"><legend>Araştırma formu doldurulması gerekiyor mu?</legend>
        {[['EVET', 'Evet'], ['HAYIR', 'Hayır']].map(([r, a]) => <label key={r}><input type="radio" name="rk-ar" checked={g.arastirma === r} onChange={() => setG(o => ({ ...o, arastirma: r }))} />{a}</label>)}</fieldset>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={() => !g.risk || !g.arastirma ? setMesaj('Risk derecesini ve araştırma gerekli mi? sorusunu seçin.')
        : cagir('ONAYLA', { ...g, acil_faaliyet: g.acil_faaliyet.trim(), aksiyonlar: g.aksiyonlar.filter(a => a.aksiyon.trim()) }, `${k.belge_no} değerlendirmesi kaydedilsin mi?`)}>Değerlendir ve onayla</button></div>
      <label>Düzeltme notu (formu geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
