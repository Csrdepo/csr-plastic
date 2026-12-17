import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR014, EN_FAZLA_KALEM, EN_FAZLA_FOTO, DURUM, BOS_KALEM, BOS_FR014, fr014Hatalari, fr014Veri, kalemBigbagtan, fotoKucult, tarih } from './kysFormKurallari.js'

const SUTUNLAR = [['urun', 'Ürün bilgisi'], ['is_emri', 'İş emri no'], ['bigbag_no', 'BigBag numarası'], ['uretim_tarihi', 'BigBag üretim tarihi'],
  ['bigbag_kg', 'BigBag miktarı (kg)'], ['numune_sayisi', 'Numune sayısı'], ['numune_miktari', 'Numune miktarı']]

// KYS.FR.014 doldurma (yeni ya da düzeltme istenen form). bigbagBul(seri) → BigBag kaydı (otomatik doldurma).
export function NumuneFormu({ profil, mevcut, gonder, bigbagBul }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS_FR014(), ...mevcut.veri, kalemler: mevcut.veri?.kalemler?.length ? mevcut.veri.kalemler : [BOS_KALEM()] } : BOS_FR014())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const kalemSet = (i, k, v) => setF(o => ({ ...o, kalemler: o.kalemler.map((x, j) => j === i ? { ...x, [k]: v } : x) }))
  function bigbagDoldur(i) {
    const seri = String(f.kalemler[i]?.bigbag_no || '').trim()
    if (!seri || !bigbagBul) return
    const b = bigbagBul(seri)
    if (b) setF(o => ({ ...o, kalemler: o.kalemler.map((x, j) => j === i ? kalemBigbagtan(x, b) : x) }))
  }
  async function fotoEkle(e) {
    const dosyalar = [...(e.target.files || [])]; e.target.value = ''
    for (const d of dosyalar) {
      if ((f.fotograflar || []).length >= EN_FAZLA_FOTO) { setMesaj(`En fazla ${EN_FAZLA_FOTO} fotoğraf eklenir.`); break }
      try { const u = await fotoKucult(d); setF(o => o.fotograflar.length >= EN_FAZLA_FOTO ? o : { ...o, fotograflar: [...o.fotograflar, u] }) } catch (er) { setMesaj(er.message) }
    }
  }
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = fr014Hatalari(f)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try { await gonder(fr014Veri(f)) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR014} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || 'Kalite'}): {mevcut.degerlendirme.not}</p>}
    <div className="ik-izgara">
      <label className="ik-genis">Firma bilgisi<input value={f.firma} maxLength={300} onChange={e => setF(o => ({ ...o, firma: e.target.value }))} required /></label>
    </div>
    <p className="ik-not no-print">BigBag numarasını (CSR…) yazıp alandan çıkınca ürün, iş emri, üretim tarihi ve kg otomatik dolar.</p>
    <div className="kys-kalemler">
      {f.kalemler.map((k, i) => <fieldset key={i} className="kys-kalem"><legend>Ürün {i + 1}</legend>
        {SUTUNLAR.map(([a, ad]) => <label key={a}>{ad}<input value={k[a] || ''} maxLength={200} type={a === 'uretim_tarihi' ? 'date' : 'text'}
          inputMode={['bigbag_kg', 'numune_sayisi'].includes(a) ? 'decimal' : undefined}
          onChange={e => kalemSet(i, a, a === 'bigbag_no' ? e.target.value.toUpperCase() : e.target.value)} onBlur={a === 'bigbag_no' ? () => bigbagDoldur(i) : undefined} /></label>)}
        {f.kalemler.length > 1 && <button type="button" onClick={() => setF(o => ({ ...o, kalemler: o.kalemler.filter((_, j) => j !== i) }))}>Satırı sil</button>}
      </fieldset>)}
      {f.kalemler.length < EN_FAZLA_KALEM && <button type="button" onClick={() => setF(o => ({ ...o, kalemler: [...o.kalemler, BOS_KALEM()] }))}>+ Ürün ekle</button>}
    </div>
    <div className="kys-foto">
      <label>Fotoğraf ({(f.fotograflar || []).length}/{EN_FAZLA_FOTO})<input type="file" accept="image/*" capture="environment" multiple onChange={fotoEkle} disabled={(f.fotograflar || []).length >= EN_FAZLA_FOTO} /></label>
      <div className="kys-foto-liste">{(f.fotograflar || []).map((u, i) => <figure key={i}><img src={u} alt={`Numune fotoğrafı ${i + 1}`} />
        <button type="button" onClick={() => setF(o => ({ ...o, fotograflar: o.fotograflar.filter((_, j) => j !== i) }))}>Kaldır</button></figure>)}</div>
    </div>
    <div className="ik-izgara">
      <label className="ik-genis">Açıklama<textarea rows={3} maxLength={3000} value={f.aciklama} onChange={e => setF(o => ({ ...o, aciklama: e.target.value }))} /></label>
      <label>Tarih<input type="date" value={f.tarih} onChange={e => setF(o => ({ ...o, tarih: e.target.value }))} /></label>
      <label>Formu dolduran kişi<input value={mevcut?.olusturan || profil?.ad || ''} readOnly /></label>
    </div>
    <p className="ik-not">Gönderdiğiniz form Kalite onayına gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

// KYS.FR.014 dolu hali (yazdırılabilir) + Kalite kararı.
export function NumuneGorunum({ k, kararVer, cagir }) {
  const [not, setNot] = useState(''), v = k.veri || {}
  const kalemler = v.kalemler || []
  return <article className="ik-a4">
    <FormBaslik no={FR014} />
    <table className="ik-tablo"><tbody>
      <tr><th>Belge No</th><td>{k.belge_no}</td><th>Tarih</th><td>{tarih(v.tarih)}</td></tr>
      <tr><th>Firma bilgisi</th><td colSpan={3}>{v.firma}</td></tr>
    </tbody></table>
    <table className="ik-tablo kys-dikey"><tbody>
      <tr><th></th>{kalemler.map((_, i) => <th key={i}>Ürün {i + 1}</th>)}</tr>
      {SUTUNLAR.map(([a, ad]) => <tr key={a}><th>{ad}</th>{kalemler.map((x, i) => <td key={i}>{a === 'uretim_tarihi' ? tarih(x[a]) : x[a] || '—'}</td>)}</tr>)}
    </tbody></table>
    {(v.fotograflar || []).length > 0 && <div className="kys-foto-liste kys-foto-baski">{v.fotograflar.map((u, i) => <figure key={i}><img src={u} alt={`Numune fotoğrafı ${i + 1}`} /></figure>)}</div>}
    <table className="ik-tablo"><tbody>
      <tr><th>Açıklama</th><td colSpan={3} className="ik-cok">{v.aciklama || '—'}</td></tr>
      <tr><th>Formu dolduran kişi</th><td>{k.olusturan}</td><th>Kalite</th><td>{k.durum === 'ONAYLANDI' ? `${k.karar_veren || ''} · ${tarih(k.karar_zamani)}` : DURUM[k.durum]}</td></tr>
      {k.degerlendirme?.not && <tr><th>Kalite notu</th><td colSpan={3}>{k.degerlendirme.not}</td></tr>}
    </tbody></table>
    {kararVer && k.durum === 'ONAY_BEKLIYOR' && <div className="ik-karar no-print">
      <label>Düzeltme notu (düzeltme isterken zorunlu)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar">
        <button type="button" className="ik-ana-buton" onClick={() => cagir('ONAYLA', {}, `${k.belge_no} onaylansın mı?`)}>Onayla</button>
        <button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : window.alert('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button>
      </div>
    </div>}
  </article>
}
