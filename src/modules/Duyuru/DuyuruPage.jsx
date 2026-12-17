import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { DUYURU_FORM_NO, duyuruTarih, duyuruHatalari } from './duyuruKurallari.js'
import '../../formlar/formlar.css'
import '../IK/ik.css'

async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }
const BOS = () => ({ baslik: '', metin: '', toplanti_tarihi: '', toplanti_saati: '', toplanti_yeri: '', yayin_bitis: '' })

function DuyuruKagidi({ d }) {
  const v = d.veri || {}
  return <article className="ik-a4">
    <FormBaslik no={DUYURU_FORM_NO} />
    <p style={{ textAlign: 'right' }}>{duyuruTarih(d.duyuru_tarihi)}</p>
    <h3 style={{ textAlign: 'center' }}>{d.baslik}</h3>
    {(v.toplanti_tarihi || v.toplanti_saati || v.toplanti_yeri) && <p>
      {v.toplanti_tarihi && <>Tarih: {duyuruTarih(v.toplanti_tarihi)}<br /></>}
      {v.toplanti_yeri && <>Toplantı Yeri: {v.toplanti_yeri}<br /></>}
      {v.toplanti_saati && <>Toplantı Saati: {v.toplanti_saati}</>}</p>}
    <div style={{ whiteSpace: 'pre-wrap', minHeight: 200 }}>{d.metin}</div>
    <table className="ik-tablo"><tbody>
      <tr><th>Kalite Yönetim Sorumlusu</th><th>Mali ve İdari İşler Müdürü / İş Veren Vekili</th></tr>
      <tr><td style={{ height: 60 }}></td><td></td></tr>
    </tbody></table>
    <p className="ik-not no-print">Duyuruyu yapan: {d.olusturan} · {d.belge_no}{d.okuyan_sayisi != null ? ` · Okuyan: ${d.okuyan_sayisi} / ${d.personel_sayisi} kişi` : ''}{d.kaldirildi ? ' · YAYINDAN KALDIRILDI' : ''}</p>
  </article>
}

// İK kartı → Duyurular: duyuru arşivi; yetkililer yeni duyuru yapar (yayınlanınca herkesin önüne pencere olarak çıkar).
export default function DuyuruPage({ geri }) {
  const [veri, setVeri] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [yeni, setYeni] = useState(false), [f, setF] = useState(BOS), [secili, setSecili] = useState(null), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const yukle = useCallback(() => rpc('csr_duyuru_listesi').then(setVeri).catch(e => setHata(/csr_duyuru_listesi/.test(e.message) ? 'Duyurular sunucuda henüz kurulmadı (SQL 19).' : e.message)), [])
  useEffect(() => { yukle() }, [yukle])
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  async function yayinla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = duyuruHatalari(f)
    if (h.length) { setHata('Eksik: ' + h.join(' · ')); return }
    if (!window.confirm('Duyuru yayınlansın mı? Uygulamaya giren herkesin önüne çıkacak.')) return
    kilit.current = true; setYaz(true); setHata('')
    try { const d = await rpc('csr_duyuru_yayinla', { p_veri: f }); setMesaj(`Duyuru yayınlandı (${d.belge_no}).`); setF(BOS()); setYeni(false); setSecili(d); yukle() }
    catch (er) { setHata(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  async function kaldir(d) {
    if (!window.confirm(`"${d.baslik}" yayından kaldırılsın mı?`)) return
    try { const x = await rpc('csr_duyuru_kaldir', { p_id: d.id }); setSecili(x); setMesaj('Duyuru yayından kaldırıldı.'); yukle() } catch (er) { setHata(er.message) }
  }
  let icerik
  if (!veri && !hata) icerik = <p role="status">Yükleniyor…</p>
  else if (yeni) icerik = <form className="ik-a4" onSubmit={yayinla}>
    <FormBaslik no={DUYURU_FORM_NO} />
    <div className="ik-izgara">
      <label className="ik-genis">Duyuru başlığı<input value={f.baslik} maxLength={200} onChange={e => set('baslik', e.target.value)} placeholder="YGG Yönetimi Gözden Geçirme Toplantısı Duyurusu" required /></label>
      <label>Toplantı / etkinlik tarihi (varsa)<input type="date" value={f.toplanti_tarihi} onChange={e => set('toplanti_tarihi', e.target.value)} /></label>
      <label>Saat (varsa)<input type="time" value={f.toplanti_saati} onChange={e => set('toplanti_saati', e.target.value)} /></label>
      <label className="ik-genis">Yer (varsa)<input value={f.toplanti_yeri} maxLength={200} onChange={e => set('toplanti_yeri', e.target.value)} placeholder="CSR Plastic Toplantı Odası" /></label>
      <label className="ik-genis">Duyuru metni<textarea rows={12} maxLength={8000} value={f.metin} onChange={e => set('metin', e.target.value)} required /></label>
      <label>Yayın bitiş tarihi (isteğe bağlı)<input type="date" value={f.yayin_bitis} onChange={e => set('yayin_bitis', e.target.value)} /></label>
    </div>
    <p className="ik-not">Yayınlanınca uygulamaya giren herkesin önüne küçük pencere olarak çıkar; kişi "Okudum" deyince kapanır.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Yayınlanıyor…' : '📢 Duyuruyu yayınla'}</button>
    <button type="button" onClick={() => setYeni(false)} style={{ marginLeft: 8 }}>Vazgeç</button>
  </form>
  else if (secili) icerik = <>
    <div className="ik-arac no-print"><button type="button" onClick={() => setSecili(null)}>← Liste</button><button type="button" onClick={() => window.print()}>Yazdır</button>
      {(secili.benim) && !secili.kaldirildi && <button type="button" onClick={() => kaldir(secili)}>Yayından kaldır</button>}</div>
    <DuyuruKagidi d={secili} />
  </>
  else icerik = <>
    {veri?.yapabilir && <button type="button" className="ik-ana-buton no-print" onClick={() => { setYeni(true); setMesaj('') }}>+ Yeni duyuru</button>}
    {veri && !veri.duyurular.length && <p>Henüz duyuru yok.</p>}
    <div className="ik-liste">{(veri?.duyurular || []).map(d => <button type="button" key={d.id} className="ik-kart" onClick={() => setSecili(d)}>
      <strong>{d.baslik}</strong><span>{duyuruTarih(d.duyuru_tarihi)} · {d.olusturan}{d.okuyan_sayisi != null ? ` · ${d.okuyan_sayisi}/${d.personel_sayisi} okudu` : ''}</span>
      <span className="ik-durum">{d.kaldirildi ? 'Kaldırıldı' : d.okudum ? 'Okundu' : 'Yeni'}</span></button>)}</div>
  </>
  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Duyurular</h1><span>{DUYURU_FORM_NO} · Duyuru Formu</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← İnsan Kaynakları</button></header>
    {mesaj && <p role="status" className="ik-basari no-print">{mesaj}</p>}
    {hata && <p role="alert" className="ik-hata no-print">{hata}</p>}
    {icerik}
  </main>
}
