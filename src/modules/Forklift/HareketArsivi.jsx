import { useCallback, useEffect, useState } from 'react'
import { stokRpc, sayi } from '../Hammadde/hammaddeService'
import { HAREKET_TURLERI, turAdi, malzemeAdi, hareketToplamlari, saatYaz } from './hareketKurallari.js'

const SAYFA = 200, AZAMI_SAYFA = 10
const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// Dijital Arşiv > Forklift > Taşıma hareketleri: forkliftçilerin stok hareketleri (salt okunur).
export default function HareketArsivi() {
  const [bas, setBas] = useState(() => gunStr(new Date())), [bit, setBit] = useState(() => gunStr(new Date()))
  const [tur, setTur] = useState('PRES_GIRIS'), [kisi, setKisi] = useState('')
  const [liste, setListe] = useState([]), [eksik, setEksik] = useState(false), [yuk, setYuk] = useState(false), [hata, setHata] = useState('')

  const getir = useCallback(async () => {
    setYuk(true); setHata('')
    try {
      let hepsi = [], onceki = null, sayfa = 0, l
      do {
        const d = await stokRpc('hareket_arsivi', { p_baslangic: bas, p_bitis: bit, p_limit: SAYFA, p_onceki_id: onceki })
        l = Array.isArray(d) ? d : []
        hepsi = hepsi.concat(l); onceki = l[l.length - 1]?.id; sayfa += 1
      } while (l.length === SAYFA && sayfa < AZAMI_SAYFA)
      setListe(hepsi); setEksik(l.length === SAYFA)
    } catch (e) { setListe([]); setHata(e.message === 'Yetkisiz işlem' ? 'Taşıma hareketlerini yalnız vardiya amiri görebilir.' : e.message) }
    finally { setYuk(false) }
  }, [bas, bit])
  useEffect(() => { getir() }, [getir])

  const kisiler = [...new Set(liste.map(r => r.yapan).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'))
  const gorunen = liste.filter(r => (!tur || r.tur === tur) && (!kisi || r.yapan === kisi))
  const toplam = hareketToplamlari(gorunen)
  return <>
    <section className="fk-panel fk-indirme-form">
      <h2>Taşıma Hareketleri</h2>
      <p className="fk-note">Forkliftçilerin kaydettiği stok hareketleri (presten taşıma, tır indirme, çekimler). Salt okunur.</p>
      <div className="fk-arsiv-filtre">
        <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
        <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
        <label>İşlem<select value={tur} onChange={e => setTur(e.target.value)}><option value="">Tümü</option>{Object.entries(HAREKET_TURLERI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Personel<select value={kisi} onChange={e => setKisi(e.target.value)}><option value="">Tümü</option>{kisiler.map(k => <option key={k}>{k}</option>)}</select></label>
      </div>
      <p className="fk-note">Tarihler üretim günüdür (08:00'den ertesi gün 08:00'e).</p>
    </section>
    {hata && <p role="alert" className="fk-error">{hata}</p>}
    {yuk && <p role="status">Yükleniyor…</p>}
    {eksik && <p role="status" className="fk-error">Çok fazla kayıt var; yalnız son {SAYFA * AZAMI_SAYFA} hareket gösteriliyor. Tarih aralığını daraltın.</p>}
    {!yuk && !hata && !gorunen.length && <p>Bu filtrelerle hareket yok.</p>}
    {!yuk && gorunen.length > 0 && <section className="fk-panel fk-hareket-toplam" aria-label="Toplamlar">
      <strong>Toplam</strong>
      <table><thead><tr><th>İşlem</th><th>Malzeme</th><th>Sefer</th><th>Balya</th><th>Kg</th></tr></thead>
        <tbody>{toplam.map(t => <tr key={t.tur + t.malzeme_turu}><td>{turAdi(t.tur)}</td><td>{malzemeAdi(t.malzeme_turu)}</td><td>{t.adet}</td><td>{sayi(t.balya)}</td><td>{t.kgBilinmeyen === t.adet ? 'belirsiz' : sayi(t.kg) + (t.kgBilinmeyen ? ` (+${t.kgBilinmeyen} sefer kg'sız)` : '')}</td></tr>)}</tbody></table>
      {toplam.some(t => t.tur === 'TERS_HAREKET') && <p className="fk-note">İptal (ters kayıt) satırları, iptal edilen hareketi geri alır; yukarıdaki toplamlardan düşülmez.</p>}
    </section>}
    <div className="fk-arsiv-liste">{gorunen.map(r => <div key={r.id} className={'fk-card fk-hareket' + (r.tur === 'TERS_HAREKET' ? ' fk-arsiv-sorun' : '')}>
      <strong>{saatYaz(r.zaman)} · {turAdi(r.tur)} · {malzemeAdi(r.malzeme_turu)}</strong>
      <span>{r.yapan || '—'} · {r.arac_adi || '—'}</span>
      <span>{r.kaynak_bolge ? `Bölge ${r.kaynak_bolge}` : r.tur === 'PRES_GIRIS' ? 'Pres' : r.tur === 'TIR_INDIRME' ? 'Tır' : '—'} → {r.hedef_bolge ? `Bölge ${r.hedef_bolge}` : r.is_emri_no ? `İş emri ${r.is_emri_no}` : '—'}</span>
      <span><b>{sayi(r.balya_adedi)} balya</b> · {r.kg == null ? (r.daginik_malzeme ? 'dağınık, kg belirsiz' : 'kg belirsiz') : `${sayi(r.kg)} kg`}{r.is_emri_no && r.hedef_bolge ? ` · İş emri ${r.is_emri_no}` : ''}</span>
    </div>)}</div>
  </>
}
