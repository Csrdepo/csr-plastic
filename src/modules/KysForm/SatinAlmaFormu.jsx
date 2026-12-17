import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR035, DURUM, tarih } from './kysFormKurallari.js'

export const BIRIMLER_SA = [['ARITMA', 'Arıtma'], ['DEPO', 'Depo'], ['BAKIM', 'Bakım'], ['LAB', 'Laboratuvar'], ['URETIM', 'Üretim'], ['OFIS', 'Ofis']]
export const KATEGORILER = [['AMBALAJ', 'Ambalaj (Big Bag, streç, şerit vb.)'], ['KIMYASAL', 'Kimyasal'], ['LAB_SARF', 'Laboratuvar Sarfı'], ['YEDEK_PARCA', 'Yedek Parça'],
  ['URETIM_SARF', 'Üretim Sarfı'], ['KIRTASIYE', 'Kırtasiye'], ['TEMIZLIK', 'Temizlik'], ['DIGER', 'Diğer']]
export const DEPOLAR = [['URETIM', 'Üretim Depo'], ['AYRISTIRMA', 'Ayrıştırma Depo'], ['KIMYASAL', 'Kimyasal Depo'], ['BAKIM', 'Bakım Depo'], ['LAB', 'Laboratuvar'], ['OFIS', 'Ofis Depo']]
export const DOKUMANLAR = [['MSDS', 'MSDS/SDS (Kimyasal ise)'], ['TDS', 'TDS / Teknik Şartname'], ['COA', 'Analiz Sertifikası (COA)'], ['CE', 'CE/EN']]
export const FIZIKSEL = [['AMBALAJ', 'Ambalaj bütünlüğü', 'Yırtık/ezik/akma'], ['ETIKET', 'Etiketleme', 'Ürün adı-kod-lot-SKT'], ['MIKTAR', 'Miktar doğrulama', 'İrsaliye ile uyumlu'],
  ['HASAR', 'Hasar/kırık kontrol', 'Kırık/çatlak/deformasyon'], ['KONTAMINASYON', 'Kontaminasyon', 'Kir/yabancı madde'], ['DOGRU_URUN', 'Doğru ürün', 'Sipariş edilen ürün ile aynı'],
  ['PALET', 'Paletleme/istif', 'Güvenli, uygun palet/streç']]
const KARARLAR = [['KABUL', 'Kabul'], ['SARTLI', 'Şartlı kabul'], ['RED', 'Red']]

const BOS = () => ({ tedarikci: '', belge_no: '', birim: '', malzeme: '', kategoriler: [], kategori_diger: '', skt: '', seri_no: '', depo: '',
  dokumanlar: Object.fromEntries(DOKUMANLAR.map(([k]) => [k, { gerekli: false, var: false, no_tarih: '', uygun: '' }])),
  fiziksel: Object.fromEntries(FIZIKSEL.map(([k]) => [k, ''])), fiziksel_aciklama: Object.fromEntries(FIZIKSEL.map(([k]) => [k, ''])) })

// Zorunlu doküman eksik ya da uygun değil, veya fiziksel kontrolde "uygun değil" varsa → kalite için öneri.
export function kararOnerisi(v) {
  const dok = Object.values(v?.dokumanlar || {}).some(d => d.gerekli && (!d.var || d.uygun === 'DEGIL'))
  const fiz = Object.values(v?.fiziksel || {}).some(s => s === 'DEGIL')
  return fiz ? 'RED' : dok ? 'SARTLI' : 'KABUL'
}

const Secim = ({ ad, deger, sec }) => <span style={{ whiteSpace: 'nowrap' }}>
  <label><input type="radio" name={ad} checked={deger === 'UYGUN'} onChange={() => sec('UYGUN')} />Uygun</label>{' '}
  <label><input type="radio" name={ad} checked={deger === 'DEGIL'} onChange={() => sec('DEGIL')} />Uygun Değil</label></span>

// KYS.FR.035 doldurma: teslim alan personel.
export function SatinAlmaFormu({ profil, mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS(), ...mevcut.veri } : BOS())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const dok = (k, a, v) => setF(o => ({ ...o, dokumanlar: { ...o.dokumanlar, [k]: { ...o.dokumanlar[k], [a]: v } } }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = [String(f.tedarikci).trim().length < 2 && 'Tedarikçi adı', String(f.malzeme).trim().length < 2 && 'Malzeme adı', !f.birim && 'Birim',
      FIZIKSEL.some(([k]) => !f.fiziksel[k]) && 'Fiziksel/görsel kontrol (tüm satırlar)'].filter(Boolean)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    try { await gonder({ ...f, tedarikci: f.tedarikci.trim(), malzeme: f.malzeme.trim() }) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR035} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || 'Kalite'}): {mevcut.degerlendirme.not}</p>}
    <div className="ik-izgara">
      <label>Tedarikçi Adı<input value={f.tedarikci} maxLength={200} onChange={e => set('tedarikci', e.target.value)} required /></label>
      <label>Belge No (irsaliye/fatura)<input value={f.belge_no} maxLength={100} onChange={e => set('belge_no', e.target.value)} /></label>
      <label>Teslim Alan<input value={mevcut?.olusturan || profil?.ad || ''} readOnly /></label>
      <fieldset className="ik-secenek"><legend>Birim</legend>{BIRIMLER_SA.map(([k, ad]) => <label key={k}><input type="radio" name="sa-birim" checked={f.birim === k} onChange={() => set('birim', k)} />{ad}</label>)}</fieldset>
      <label className="ik-genis">Malzeme Adı<input value={f.malzeme} maxLength={300} onChange={e => set('malzeme', e.target.value)} required /></label>
      <fieldset className="ik-secenek ik-genis"><legend>Kategori</legend>{KATEGORILER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.kategoriler.includes(k)}
        onChange={() => set('kategoriler', f.kategoriler.includes(k) ? f.kategoriler.filter(x => x !== k) : [...f.kategoriler, k])} />{ad}</label>)}</fieldset>
      {f.kategoriler.includes('DIGER') && <label className="ik-genis">Diğer kategori<input value={f.kategori_diger} maxLength={200} onChange={e => set('kategori_diger', e.target.value)} /></label>}
      <label>SKT (varsa)<input type="date" value={f.skt} onChange={e => set('skt', e.target.value)} /></label>
      <label>Seri No (varsa)<input value={f.seri_no} maxLength={100} onChange={e => set('seri_no', e.target.value)} /></label>
      <fieldset className="ik-secenek ik-genis"><legend>Depolama</legend>{DEPOLAR.map(([k, ad]) => <label key={k}><input type="radio" name="sa-depo" checked={f.depo === k} onChange={() => set('depo', k)} />{ad}</label>)}</fieldset>
    </div>
    <h3>Zorunlu Doküman / Sertifika Kontrolü</h3>
    <div className="hs-tablewrap"><table className="ik-tablo"><tbody>
      <tr><th>Doküman</th><th>Gerekli mi?</th><th>Var mı?</th><th>No / Tarih</th><th>Uygunluk</th></tr>
      {DOKUMANLAR.map(([k, ad]) => { const d = f.dokumanlar[k]; return <tr key={k}><td>{ad}</td>
        <td><input type="checkbox" checked={d.gerekli} onChange={e => dok(k, 'gerekli', e.target.checked)} aria-label={ad + ' gerekli'} /></td>
        <td><input type="checkbox" checked={d.var} onChange={e => dok(k, 'var', e.target.checked)} aria-label={ad + ' var'} /></td>
        <td><input value={d.no_tarih} maxLength={100} onChange={e => dok(k, 'no_tarih', e.target.value)} /></td>
        <td><Secim ad={'sa-dok-' + k} deger={d.uygun} sec={v => dok(k, 'uygun', v)} /></td></tr> })}
    </tbody></table></div>
    <p className="ik-not">Not: Zorunlu doküman eksikse karar kutusunda "Şartlı Kabul" seçilir.</p>
    <h3>Fiziksel / Görsel Kontrol</h3>
    <div className="hs-tablewrap"><table className="ik-tablo"><tbody>
      <tr><th>Kontrol Kalemi</th><th>Kabul Kriteri</th><th>Sonuç</th><th>Açıklama</th></tr>
      {FIZIKSEL.map(([k, ad, kriter]) => <tr key={k}><td>{ad}</td><td>{kriter}</td>
        <td><Secim ad={'sa-fiz-' + k} deger={f.fiziksel[k]} sec={v => set('fiziksel', { ...f.fiziksel, [k]: v })} /></td>
        <td><input value={f.fiziksel_aciklama[k]} maxLength={300} onChange={e => set('fiziksel_aciklama', { ...f.fiziksel_aciklama, [k]: e.target.value })} /></td></tr>)}
    </tbody></table></div>
    <p className="ik-not">Gönderdiğiniz form Kalite (Yıldız Hanım) kararına gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

const ad = (liste, k) => (liste.find(x => x[0] === k) || [k, k || '—'])[1]
const kutu = (deger, k) => deger === k ? '☒' : '☐'

// KYS.FR.035 dolu hali (yazdırılabilir) + Kalite kararı.
export function SatinAlmaGorunum({ k, kararVer, cagir }) {
  const v = k.veri || {}, d = k.degerlendirme || {}
  const [g, setG] = useState({ karar: kararOnerisi(v), aciklama: '' }), [not, setNot] = useState(''), [mesaj, setMesaj] = useState('')
  return <article className="ik-a4">
    <FormBaslik no={FR035} />
    <table className="ik-tablo"><tbody>
      <tr><th>Tedarikçi Adı</th><td>{v.tedarikci}</td><th>Belge No</th><td>{v.belge_no || '—'}</td></tr>
      <tr><th>Teslim Alan</th><td>{k.olusturan} · {tarih(k.olusturma_zamani)}</td><th>Belge</th><td>{k.belge_no}</td></tr>
      <tr><th>Birim</th><td colSpan={3}>{BIRIMLER_SA.map(([b, a]) => <span key={b} className="uyg-kutu">{kutu(v.birim, b)} {a}</span>)}</td></tr>
      <tr><th>Malzeme Adı</th><td colSpan={3}>{v.malzeme}</td></tr>
      <tr><th>Kategori</th><td colSpan={3}>{KATEGORILER.map(([b, a]) => <span key={b} className="uyg-kutu">{(v.kategoriler || []).includes(b) ? '☒' : '☐'} {a}</span>)}{v.kategori_diger ? ` (${v.kategori_diger})` : ''}</td></tr>
      <tr><th>SKT (varsa)</th><td>{tarih(v.skt) || '—'}</td><th>Seri No (varsa)</th><td>{v.seri_no || '—'}</td></tr>
      <tr><th>Depolama</th><td colSpan={3}>{DEPOLAR.map(([b, a]) => <span key={b} className="uyg-kutu">{kutu(v.depo, b)} {a}</span>)}</td></tr>
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={5}>Zorunlu Doküman / Sertifika Kontrolü</th></tr>
      <tr><th>Doküman</th><th>Gerekli mi?</th><th>Var mı?</th><th>No / Tarih</th><th>Uygunluk</th></tr>
      {DOKUMANLAR.map(([b, a]) => { const x = v.dokumanlar?.[b] || {}; return <tr key={b}><td>{a}</td><td>{x.gerekli ? '☒' : '☐'}</td><td>{x.var ? '☒' : '☐'}</td><td>{x.no_tarih || ''}</td>
        <td>{kutu(x.uygun, 'UYGUN')} Uygun {kutu(x.uygun, 'DEGIL')} Uygun Değil</td></tr> })}
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={4}>Fiziksel / Görsel Kontrol</th></tr>
      <tr><th>Kontrol Kalemi</th><th>Kabul Kriteri</th><th>Sonuç</th><th>Açıklama</th></tr>
      {FIZIKSEL.map(([b, a, kr]) => <tr key={b}><td>{a}</td><td>{kr}</td><td>{kutu(v.fiziksel?.[b], 'UYGUN')} Uygun {kutu(v.fiziksel?.[b], 'DEGIL')} Uygun Değil</td><td>{v.fiziksel_aciklama?.[b] || ''}</td></tr>)}
    </tbody></table>
    <table className="ik-tablo"><tbody>
      <tr><th>Karar</th><td>{KARARLAR.map(([b, a]) => <span key={b} className="uyg-kutu">{kutu(d.karar, b)} {a}</span>)}{d.aciklama ? ` — ${d.aciklama}` : ''}</td></tr>
      <tr><th>Kontrol Eden</th><td>{k.olusturan}</td></tr>
      <tr><th>Onaylayan</th><td>{k.durum === 'ONAYLANDI' ? `${k.karar_veren || ''} · ${tarih(k.karar_zamani)}` : DURUM[k.durum]}</td></tr>
    </tbody></table>
    {d.not && <p className="ik-not"><b>Düzeltme notu:</b> {d.not}</p>}
    {kararVer && k.durum === 'ONAY_BEKLIYOR' && <div className="ik-karar no-print">
      <p className="ik-not">Sistem önerisi: <b>{ad(KARARLAR, kararOnerisi(v))}</b> (zorunlu doküman eksikse şartlı kabul, fiziksel kontrolde uygunsuzluk varsa red).</p>
      <fieldset className="ik-secenek"><legend>Karar</legend>{KARARLAR.map(([b, a]) => <label key={b}><input type="radio" name="sa-karar" checked={g.karar === b} onChange={() => setG(o => ({ ...o, karar: b }))} />{a}</label>)}</fieldset>
      <label>Açıklama (isteğe bağlı)<textarea rows={2} maxLength={3000} value={g.aciklama} onChange={e => setG(o => ({ ...o, aciklama: e.target.value }))} /></label>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" onClick={() => cagir('ONAYLA', { karar: g.karar, aciklama: g.aciklama.trim() }, `${k.belge_no}: ${ad(KARARLAR, g.karar)} kararı kaydedilsin mi?`)}>Kararı kaydet</button></div>
      <label>Düzeltme notu (formu geri göndermek için)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button></div>
      {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
    </div>}
  </article>
}
