import { useRef, useState } from 'react'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { FR020, DURUM, tarih } from './kysFormKurallari.js'

export const KONTROLLER = [['EKSIK', 'Eksik doküman kontrolü'], ['YAZIM', 'Yazım/doldurma hataları'], ['UYGUNSUZLUK', 'Uygunsuzluk ya da düzeltme gerektiren kayıtlar'],
  ['IMZA', 'Formların imza/tarih uygunluğu'], ['BUTUNLUK', 'Doküman bütünlüğü ve dosyalama']]
const KLASORLER = ['ÜRETİM ve AYRIŞTIRMA FORMLARI', 'DEPO ve SEVKİYAT FORMLARI', 'ARITMA FORMLARI', 'BAKIM FORMLARI', 'HAMMADDE FORMLARI']
const AYLAR = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK']
export const ayYaz = a => { const m = /^(\d{4})-(\d{2})$/.exec(a || ''); return m ? `${AYLAR[Number(m[2]) - 1]}/${m[1]}` : (a || '') }
const buAy = () => { const d = new Date(); d.setDate(0); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const BOS_SATIR = () => ({ tarih: '', is_emri: '', not: '' })
const BOS = () => ({ klasor: KLASORLER[0], ay: buAy(), kontroller: KONTROLLER.map(([k]) => k), sonuc: '', hatalar: [], aciklama: '' })

// KYS.FR.020 Kontrol Onay Formu: Kalite ay sonu klasör kontrolü (yeni ya da düzeltme istenen).
export function KontrolOnayFormu({ mevcut, gonder }) {
  const [f, setF] = useState(() => mevcut ? { ...BOS(), ...mevcut.veri } : BOS())
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const set = (k, v) => setF(o => ({ ...o, [k]: v }))
  const satir = (i, k, v) => setF(o => ({ ...o, hatalar: o.hatalar.map((x, j) => j === i ? { ...x, [k]: v } : x) }))
  async function gonderTikla(e) {
    e.preventDefault()
    if (kilit.current) return
    const h = [String(f.klasor).trim().length < 2 && 'Klasör adı', !f.ay && 'Ay/yıl', !f.sonuc && 'İnceleme sonucu'].filter(Boolean)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    kilit.current = true; setYaz(true); setMesaj('')
    const hatalar = f.hatalar.map(x => ({ tarih: x.tarih, is_emri: x.is_emri.trim(), not: x.not.trim() })).filter(x => x.tarih || x.is_emri || x.not)
    try { await gonder({ ...f, klasor: f.klasor.trim(), aciklama: f.aciklama.trim(), hatalar }) } catch (er) { setMesaj(er.message) } finally { kilit.current = false; setYaz(false) }
  }
  return <form className="ik-a4" onSubmit={gonderTikla}>
    <FormBaslik no={FR020} />
    {mevcut?.degerlendirme?.not && <p className="ik-uyari">Düzeltme istendi ({mevcut.karar_veren || ''}): {mevcut.degerlendirme.not}</p>}
    <div className="ik-izgara">
      <label>Klasör adı<input list="kys-klasorler" value={f.klasor} maxLength={200} onChange={e => set('klasor', e.target.value)} required />
        <datalist id="kys-klasorler">{KLASORLER.map(k => <option key={k} value={k} />)}</datalist></label>
      <label>Ay / Yıl<input type="month" value={f.ay} onChange={e => set('ay', e.target.value)} required /></label>
      <fieldset className="ik-secenek ik-genis"><legend>Gerçekleştirilen kontroller</legend>
        {KONTROLLER.map(([k, ad]) => <label key={k}><input type="checkbox" checked={f.kontroller.includes(k)}
          onChange={() => set('kontroller', f.kontroller.includes(k) ? f.kontroller.filter(x => x !== k) : [...f.kontroller, k])} />{ad}</label>)}</fieldset>
      <fieldset className="ik-secenek ik-genis"><legend>İnceleme sonucu</legend>
        <label><input type="radio" name="ko-sonuc" checked={f.sonuc === 'UYGUN'} onChange={() => set('sonuc', 'UYGUN')} />Uygun (açıklamadaki dokümanlar düzenlendikten sonra tekrar kontrol edilecek)</label>
        <label><input type="radio" name="ko-sonuc" checked={f.sonuc === 'UYGUNSUZ'} onChange={() => set('sonuc', 'UYGUNSUZ')} />Uygunsuz</label></fieldset>
    </div>
    <h3>Hatalı / düzeltilecek formlar</h3>
    <div className="kys-kalemler">
      {f.hatalar.map((x, i) => <fieldset key={i} className="kys-kalem"><legend>{i + 1}</legend>
        <label>Tarih<input type="date" value={x.tarih} onChange={e => satir(i, 'tarih', e.target.value)} /></label>
        <label>İş emri / form<input value={x.is_emri} maxLength={100} onChange={e => satir(i, 'is_emri', e.target.value)} placeholder="L-081-2026" /></label>
        <label style={{ gridColumn: '1 / -1' }}>Ne hatalı / ne yapılmalı<input value={x.not} maxLength={500} onChange={e => satir(i, 'not', e.target.value)} placeholder="Üst bilgi kısmı eksik, form tekrar düzenlenmeli" /></label>
        <button type="button" onClick={() => set('hatalar', f.hatalar.filter((_, j) => j !== i))}>Satırı sil</button>
      </fieldset>)}
      <button type="button" onClick={() => set('hatalar', [...f.hatalar, BOS_SATIR()])}>+ Hatalı form ekle</button>
    </div>
    <div className="ik-izgara"><label className="ik-genis">Açıklama (varsa)<textarea rows={3} maxLength={4000} value={f.aciklama} onChange={e => set('aciklama', e.target.value)} /></label></div>
    <p className="ik-not">Gönderdiğiniz form Operasyon Müdürü (Ulaş Bey) onayına gider.</p>
    <button type="submit" className="ik-ana-buton" disabled={yaz}>{yaz ? 'Gönderiliyor…' : mevcut ? 'Düzeltip yeniden gönder' : 'Formu gönder'}</button>
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </form>
}

// KYS.FR.020 dolu hali (yazdırılabilir) + Operasyon Müdürü onayı.
export function KontrolOnayGorunum({ k, kararVer, cagir }) {
  const v = k.veri || {}, [not, setNot] = useState('')
  return <article className="ik-a4">
    <FormBaslik no={FR020} />
    <table className="ik-tablo"><tbody>
      <tr><th>Klasör Adı</th><td>{v.klasor}</td></tr>
      <tr><th>Ay/Yıl</th><td>{ayYaz(v.ay)}</td></tr>
    </tbody></table>
    <p>Bu klasörde yer alan sürece ait günlük formlar, kalite ve operasyon müdürlüğü tarafından belirtilen ay dönemine ait olarak incelenmiştir. Aşağıdaki kontroller gerçekleştirilmiştir:</p>
    <p>{KONTROLLER.map(([kd, ad]) => <span key={kd} className="uyg-kutu" style={{ display: 'block' }}>{(v.kontroller || []).includes(kd) ? '☑' : '☐'} {ad}</span>)}</p>
    <h3>SONUÇ</h3>
    <p>({v.sonuc === 'UYGUN' ? '✓' : ' '}) Uygun: Açıklama kısmında yazılan dokümanlar düzenlendikten sonra tekrar kontrol edilecektir.<br />({v.sonuc === 'UYGUNSUZ' ? '✓' : ' '}) Uygunsuz</p>
    {(v.hatalar || []).length > 0 && <table className="ik-tablo"><tbody>
      <tr><th>Tarih</th><th>İş emri / form</th><th>Açıklama</th></tr>
      {v.hatalar.map((x, i) => <tr key={i}><td>{tarih(x.tarih)}</td><td>{x.is_emri}</td><td>{x.not}</td></tr>)}
    </tbody></table>}
    {v.aciklama && <p><b>Açıklama:</b> {v.aciklama}</p>}
    <table className="ik-tablo"><tbody>
      <tr><th colSpan={2}>Kontrol Edenler</th></tr>
      <tr><td>Kalite Yönetim Sorumlusu: {k.olusturan}</td><td>✓ {tarih(k.olusturma_zamani)}</td></tr>
      <tr><td>Operasyon Müdürü: Bahri Ulaş BİNGÖL</td><td>{k.durum === 'ONAYLANDI' ? `✓ ${k.karar_veren || ''} · ${tarih(k.karar_zamani)}` : DURUM[k.durum]}</td></tr>
      <tr><td>Kontrol Tarihi</td><td>{tarih(k.olusturma_zamani)}</td></tr>
    </tbody></table>
    {k.degerlendirme?.not && <p className="ik-not"><b>Düzeltme notu:</b> {k.degerlendirme.not}</p>}
    {kararVer && k.durum === 'ONAY_BEKLIYOR' && <div className="ik-karar no-print">
      <label>Düzeltme notu (düzeltme isterken zorunlu)<textarea rows={2} maxLength={2000} value={not} onChange={e => setNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar">
        <button type="button" className="ik-ana-buton" onClick={() => cagir('ONAYLA', {}, `${ayYaz(v.ay)} kontrol formu onaylansın mı?`)}>Onayla</button>
        <button type="button" onClick={() => not.trim() ? cagir('DUZELTME', { gerekce: not.trim() }) : window.alert('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button>
      </div>
    </div>}
  </article>
}
