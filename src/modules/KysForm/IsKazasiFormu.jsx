import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR005, tarih, bugun } from './kysFormKurallari.js'
import { ISG_BOLUMLER, SAHIT, BOS_ISG as BOS, isKazasiHatalari } from './isgKurallari.js'

function Alan({ a, deger, set }) {
  const [k, et, tur = 'metin', genis] = a, cls = genis ? 'ik-genis' : undefined
  if (Array.isArray(tur)) return <fieldset className={'ik-secenek ' + (cls || '')}><legend>{et}</legend>
    {tur.map(([d, ad]) => <label key={d}><input type="radio" name={'isg-' + k} checked={deger === d} onChange={() => set(k, d)} />{ad}</label>)}</fieldset>
  if (tur === 'uzun') return <label className={cls}>{et}<textarea rows={3} maxLength={3000} value={deger} onChange={e => set(k, e.target.value)} /></label>
  const tip = { tarih: 'date', saat: 'time', sayi: 'number' }[tur] || 'text'
  return <label className={cls}>{et}<input type={tip} min={tip === 'number' ? 0 : undefined} maxLength={tip === 'text' ? (k === 'tc' ? 11 : 300) : undefined}
    inputMode={k === 'tc' ? 'numeric' : undefined} value={deger} onChange={e => set(k, k === 'tc' ? e.target.value.replace(/\D/g, '') : e.target.value)} /></label>
}

// İSG.FR.005 doldurma: amirler, şefler, İK, Seçil Hanım, Yıldız Hanım.
export function IsKazasiFormu({ mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS(), ...mevcut.veri } : BOS())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const sahit = (i, k, v) => setF(o => ({ ...o, sahitler: o.sahitler.map((s, j) => j === i ? { ...s, [k]: v } : s) }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = isKazasiHatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try { await gonder({ ...f, sigortali_ad: f.sigortali_ad.trim(), sahitler: f.sahitler.filter(s => Object.values(s).some(x => String(x).trim())) }) }
    catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR005} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || 'İK'}): {mevcut.degerlendirme.not}</p>}
    {ISG_BOLUMLER.map(([b, alanlar]) => <section key={b}><h3>{b}</h3><div className="ik-izgara">
      {alanlar.map(a => <Alan key={a[0]} a={a} deger={f[a[0]]} set={set} />)}</div></section>)}
    <h3>Şahitler</h3>
    <div className="kys-kalemler">{f.sahitler.map((s, i) => <fieldset key={i} className="kys-kalem"><legend>Şahit {i + 1}</legend>
      {SAHIT.map(([k, ad]) => <label key={k}>{ad}<input value={s[k] || ''} maxLength={k === 'tc' ? 11 : 300} onChange={e => sahit(i, k, e.target.value)} /></label>)}
      <button type="button" onClick={() => set('sahitler', f.sahitler.filter((_, j) => j !== i))}>Sil</button></fieldset>)}</div>
    {f.sahitler.length < 10 && <button type="button" onClick={() => set('sahitler', [...f.sahitler, Object.fromEntries(SAHIT.map(([k]) => [k, '']))])}>+ Şahit ekle</button>}
    <p className="ik-not">*Tüm bilgiler eksiksiz girilmelidir. Form İK onayına gider (Gülcan Hanım / Seçil Hanım / Yıldız Hanım); onaylayan SGK bildirim tarih-saatini yazar.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

const goster = (a, v) => { const [k, , tur] = a, d = v[k]; if (d === '' || d == null) return '—'
  return Array.isArray(tur) ? (tur.find(x => x[0] === d) || [d, d])[1] : tur === 'tarih' ? tarih(d) : String(d) }

// İSG.FR.005 dolu hali (yazdırılabilir) + İK onayı (SGK bildirim tarihi/saati).
export function IsKazasiGorunum({ k, kararVer, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const [g, setG] = useState({ tarih: bugun(), saat: '' }), [not, setNot] = useState(''), [mesaj, setMesaj] = useState('')
  return <article className="ik-a4">
    <FormBaslik no={FR005} />
    <p className="ik-not">{k.belge_no} · Dolduran: {k.olusturan} · {tarih(k.olusturma_zamani)}</p>
    {ISG_BOLUMLER.map(([b, alanlar]) => <table key={b} className="ik-tablo"><tbody>
      <tr><th colSpan={2}>{b}</th></tr>
      {alanlar.map(a => <tr key={a[0]}><th>{a[1].replace(' *', '')}</th><td style={{ whiteSpace: 'pre-wrap' }}>{goster(a, v)}</td></tr>)}
      {b === 'Tıbbi Müdahale' && <tr><th>İş kazası bildirim tarihi / saati (SGK)</th><td>{d.sgk_bildirim_tarihi ? `${tarih(d.sgk_bildirim_tarihi)} ${d.sgk_bildirim_saati || ''}` : '—'}</td></tr>}
    </tbody></table>)}
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={SAHIT.length}>Şahitler</th></tr>
      <tr>{SAHIT.map(([s, ad]) => <th key={s}>{ad}</th>)}</tr>
      {(v.sahitler || []).length ? v.sahitler.map((s, i) => <tr key={i}>{SAHIT.map(([x]) => <td key={x}>{s[x] || ''}</td>)}</tr>)
        : <tr><td colSpan={SAHIT.length}>—</td></tr>}
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th>Onaylayan</th><td>{k.durum === 'ONAYLANDI' ? `${k.karar_veren || ''} · ${tarih(k.karar_zamani)}` : k.durum === 'DUZELTME' ? 'Düzeltme istendi' : 'İK onayı bekliyor'}</td></tr>
      {d.aciklama && <tr><th>Açıklama</th><td>{d.aciklama}</td></tr>}
    </tbody></table>
    <p className="ik-not">*Tüm bilgiler eksiksiz girilmelidir.</p>
    {d.not && <p className="ik-not"><b>Düzeltme notu:</b> {d.not}</p>}
    {kararVer && k.durum === 'ONAY_BEKLIYOR' && <div className="ik-karar no-print">
      <div className="ik-izgara">
        <label>SGK'ya bildirim tarihi<input type="date" value={g.tarih} onChange={e => setG(o => ({ ...o, tarih: e.target.value }))} /></label>
        <label>SGK'ya bildirim saati<input type="time" value={g.saat} onChange={e => setG(o => ({ ...o, saat: e.target.value }))} /></label>
      </div>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={() => g.tarih && g.saat
        ? cagir('ONAYLA', { sgk_bildirim_tarihi: g.tarih, sgk_bildirim_saati: g.saat }, `${k.belge_no} onaylansın mı? (SGK bildirimi ${tarih(g.tarih)} ${g.saat})`)
        : setMesaj("SGK'ya bildirim tarihini ve saatini girin.")}>Onayla</button></div>
      <label>Düzeltme notu (formu geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
