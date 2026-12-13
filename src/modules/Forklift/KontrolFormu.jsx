import { useEffect, useRef, useState } from 'react'
import { stokRpc, sayi } from '../Hammadde/hammaddeService'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { KAFALAR, etkinKafa, aracMaddeleri, formDurumu, gonderilecekCevaplar, sorunlu, yeniKimlik, aracFormDurumu, kafaAdi } from './kontrolFormKurallari.js'

// Vardiya başı forklift kontrol formu (ÜRT.FR.009). Yalnız aktif vardiyadaki forklift operatörü doldurur.
export default function KontrolFormu({ araclar, aktif, yenile }) {
  const [sablon, setSablon] = useState(null), [sablonHata, setSablonHata] = useState('')
  const [aracId, setAracId] = useState(''), [kafa, setKafa] = useState(''), [cevaplar, setCevaplar] = useState({}), [saat, setSaat] = useState(''), [not, setNot] = useState('')
  const [yaz, setYaz] = useState(false), [mesaj, setMesaj] = useState(null), [tekrar, setTekrar] = useState(false)
  const [benim, setBenim] = useState([])
  const bekleyen = useRef(null), kilit = useRef(false)

  useEffect(() => {
    if (!aktif) return
    let canli = true
    stokRpc('forklift_sablonlari_oku').then(d => { if (canli) setSablon((Array.isArray(d) ? d : []).find(s => s.tur === 'VARDIYA_KONTROL') || null) })
      .catch(e => { if (canli) setSablonHata(e.message) })
    return () => { canli = false }
  }, [aktif])
  // Bu vardiyada doldurduğum formların onay durumu (araç değişince / kayıttan sonra yenilenir).
  useEffect(() => {
    if (!aktif) return
    let canli = true
    stokRpc('forklift_kontrol_listesi', { p_mod: 'BENIM' }).then(d => { if (canli) setBenim(Array.isArray(d) ? d : []) }).catch(() => {})
    return () => { canli = false }
  }, [aktif, araclar])

  if (!aktif) return <p>Önce aktif vardiyayı seçin.</p>
  if (sablonHata) return <p role="alert" className="fk-error">Form yüklenemedi: {sablonHata}</p>
  if (!sablon) return <p role="status">Form yükleniyor…</p>

  const arac = araclar.find(a => String(a.id) === aracId)
  const k = etkinKafa(arac, kafa)
  const maddeler = aracMaddeleri(sablon, arac, k)
  const d = formDurumu(maddeler, cevaplar, saat)
  const kilitli = yaz || tekrar

  function aracSec(a) {
    if (kilitli) return
    setAracId(String(a.id)); setKafa(a.degisebilir_atasman ? '' : (a.mevcut_atasman || '')); setCevaplar({}); setSaat(''); setNot(''); setMesaj(null); bekleyen.current = null
  }
  async function kaydet() {
    if (kilit.current) return
    let p = bekleyen.current
    if (!p) {
      if (!arac || !k || !d.hazir) { setMesaj({ hata: true, metin: 'Tüm soruları cevaplayın ve saat sayacını yazın.' }); return }
      if (!globalThis.crypto?.getRandomValues) { setMesaj({ hata: true, metin: 'Güvenli işlem kimliği oluşturulamadı.' }); return }
      p = { p_istek_id: yeniKimlik(), p_forklift_id: Number(arac.id), p_atasman: k, p_cevaplar: gonderilecekCevaplar(maddeler, cevaplar), p_saat_sayaci: d.saat, p_notlar: not.trim() || null }
      bekleyen.current = p
    }
    kilit.current = true; setYaz(true); setMesaj(null)
    try {
      const r = await stokRpc('forklift_kontrol_kaydet', p)
      if (!r?.id) throw Error('Kayıt numarası alınamadı')
      bekleyen.current = null; setTekrar(false); setAracId(''); setCevaplar({}); setSaat(''); setNot('')
      setMesaj(r.sonuc === 'UYGUN'
        ? { metin: `Form #${r.id} kaydedildi. Sonuç: UYGUNDUR. Vardiya amirinin onayına gönderildi.` }
        : { hata: true, metin: `Form #${r.id} kaydedildi. Sonuç: UYGUN DEĞİLDİR. Sorunlu maddeler kayda geçti ve amir onayına gönderildi. Amirine haber ver; gerekiyorsa Bakım ekranından arıza bildir.` })
      try { await yenile() } catch { /* kayıt başarılı; liste Yenile ile güncellenir */ }
    } catch (e) {
      setTekrar(true); setMesaj({ hata: true, metin: 'Kayıt doğrulanamadı: ' + e.message + ' — Aynı formu tekrar deneyin; yeni form açmayın.' })
    } finally { kilit.current = false; setYaz(false) }
  }
  function vazgec() { bekleyen.current = null; setTekrar(false); setAracId(''); setMesaj(null) }

  return <section className="fk-panel fk-kontrol">
    <FormBaslik no="ÜRT.FR.009" />
    <p className="fk-note">Her vardiya başında, aracı kullanmadan önce doldurulur.</p>
    {mesaj && <p role="status" className={mesaj.hata ? 'fk-error' : 'fk-indirme-mesaj'}>{mesaj.metin}</p>}
    <div className="fk-grid">{araclar.map(a => <button key={a.id} className="fk-card fk-vehicle" aria-pressed={aracId === String(a.id)} disabled={kilitli || a.vardiya_kontrolu_var} onClick={() => aracSec(a)}>
      <strong>{a.arac_adi}</strong><span>{a.enerji_turu === 'MAZOT' ? 'Mazotlu' : 'Elektrikli'} · {a.degisebilir_atasman ? 'Kafa değişebilir' : kafaAdi(a.mevcut_atasman)}</span>
      {(() => { const d = aracFormDurumu(benim, a.id); return d.tur === 'ONAYLANDI' ? <span>✓ Dolduruldu · amir onayladı</span> : d.tur === 'BEKLIYOR' || a.vardiya_kontrolu_var ? <span>⏳ Dolduruldu · amir onayı bekliyor</span> : d.tur === 'GERI' ? <span className="fk-geri">↩ Amir geri gönderdi{d.kim ? ` (${d.kim})` : ''}: {d.gerekce} — yeniden doldurun</span> : <span>⚠️ Bu vardiya doldurulmadı</span> })()}</button>)}</div>
    {arac && <div className="fk-indirme-form">
      <h2>{arac.arac_adi}</h2>
      {arac.degisebilir_atasman && <><label>Şu an takılı kafa (zorunlu)</label><div className="fk-tabs">{KAFALAR.map(x => <button key={x} aria-pressed={kafa === x} disabled={kilitli} onClick={() => { setKafa(x); setCevaplar({}) }}>{kafaAdi(x)}</button>)}</div></>}
      {k && <>
        <ol className="fk-sorular">{maddeler.map(m => { const c = cevaplar[m.kod]; return <li key={m.kod} className={sorunlu(m, c) ? 'fk-sorun' : ''}>
          <span>{m.etiket}</span>
          <div className="fk-evethayir">{[[true, 'EVET'], [false, 'HAYIR']].map(([v, t]) => <button key={t} aria-pressed={c === v} disabled={kilitli} onClick={() => setCevaplar(x => ({ ...x, [m.kod]: v }))}>{t}</button>)}</div>
        </li> })}</ol>
        <label>Saat sayacı (zorunlu){arac.son_saat != null && <small> · son kayıt: {sayi(arac.son_saat)} saat</small>}<input inputMode="decimal" value={saat} disabled={kilitli} onChange={e => setSaat(e.target.value)} placeholder="ör. 1250,5" /></label>
        <label>Notlar<textarea rows="3" maxLength="2000" value={not} disabled={kilitli} onChange={e => setNot(e.target.value)} /></label>
        <div className={d.sorunlar.length ? 'fk-error' : 'fk-indirme-mesaj'}>
          <strong>KONTROL SONUCU: {d.eksik ? `${d.eksik} soru cevaplanmadı` : d.sorunlar.length ? 'UYGUN DEĞİLDİR' : 'UYGUNDUR'}</strong>
          {d.sorunlar.length > 0 && <p>{d.sorunlar.length} sorunlu madde kayda geçecek. Otomatik arıza açılmaz; gerekiyorsa amirine haber ver ve Bakım ekranından arıza bildir.</p>}
        </div>
        <div className="fk-tabs"><button className="fk-primary" disabled={yaz || (!tekrar && !d.hazir)} onClick={kaydet}>{tekrar ? 'Aynı formu tekrar dene' : 'Formu kaydet'}</button><button disabled={yaz} onClick={vazgec}>Vazgeç</button></div>
      </>}
    </div>}
  </section>
}
