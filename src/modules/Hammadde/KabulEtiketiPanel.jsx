import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { stokRpc, bugun, sayi } from './hammaddeService'
import KabulEtiketi from './KabulEtiketi.jsx'
import './HammaddePage.css'

// Kalite kartından KYS.FR.012: mal kabul seç → etiket otomatik dolar → yazdır.
// Okuma sunucudaki mevcut arşiv yetkisiyle yapılır (yetki yoksa anlaşılır mesaj).
const ETIKET_DURUM = { ONAY_BEKLIYOR: '⏳ Onay bekliyor', ONAYLANDI: '✓ Onaylı', DUZELTME: '✎ Düzeltme' }

export default function KabulEtiketiPanel({ profil = null }) {
  const [filtre, setFiltre] = useState({ p_baslangic: bugun().slice(0, 7) + '-01', p_bitis: bugun() })
  const [sorgu, setSorgu] = useState(filtre)
  const [liste, setListe] = useState([]), [bolgeler, setBolgeler] = useState([])
  const [kayitlar, setKayitlar] = useState({})
  const [secili, setSecili] = useState(null), [hata, setHata] = useState(''), [yukleniyor, setYukleniyor] = useState(true)

  useEffect(() => {
    let aktif = true
    setYukleniyor(true); setHata('')
    Promise.allSettled([
      stokRpc('mal_kabulleri_balyali_oku', { ...sorgu, p_limit: 100, p_onceki_id: null }),
      stokRpc('bolgeler_agirlikli_oku', {}),
      supabase.rpc('csr_kys_form_listesi', { p_form: 'KYS.FR.012', p_mod: 'TUMU' }),
    ]).then(([k, b, e]) => {
      if (!aktif) return
      if (k.status === 'fulfilled') setListe((Array.isArray(k.value) ? k.value : []).filter(m => m.karar !== 'RET'))
      else { setListe([]); setHata(/yetki/i.test(k.reason?.message || '') ? 'Mal kabul kayıtlarını görme yetkiniz yok.' : 'Mal kabuller okunamadı: ' + k.reason?.message) }
      setBolgeler(b.status === 'fulfilled' && Array.isArray(b.value) ? b.value : [])
      const el = e.status === 'fulfilled' && Array.isArray(e.value?.data) ? e.value.data : []
      setKayitlar(Object.fromEntries(el.map(x => [String(x.veri?.mal_kabul_id), x])))
      setYukleniyor(false)
    })
    return () => { aktif = false }
  }, [sorgu])

  return <section className="hs-panel">
    <form className="hs-filtre" onSubmit={e => { e.preventDefault(); setSecili(null); setSorgu({ ...filtre }) }}>
      <label className="hs-alan"><span>Başlangıç</span><input type="date" required value={filtre.p_baslangic} onChange={e => setFiltre(o => ({ ...o, p_baslangic: e.target.value }))} /></label>
      <label className="hs-alan"><span>Bitiş</span><input type="date" required min={filtre.p_baslangic} value={filtre.p_bitis} onChange={e => setFiltre(o => ({ ...o, p_bitis: e.target.value }))} /></label>
      <button className="hs-birincil">Sorgula</button>
    </form>
    {profil?.fr012_onay && (() => {
      const bek = Object.values(kayitlar).filter(k => k.durum === 'ONAY_BEKLIYOR')
      return bek.length > 0 && <div className="hs-not"><b>Onay bekleyen etiketler:</b>{' '}
        {bek.map(k => <button key={k.id} type="button" className="hs-ikincil" style={{ margin: 4 }}
          onClick={() => setSecili(liste.find(m => String(m.id) === String(k.veri?.mal_kabul_id)) || { id: k.veri?.mal_kabul_id, lot_no: k.veri?.lot })}>
          {k.veri?.lot} · {k.olusturan}</button>)}</div>
    })()}
    {hata && <p role="alert" className="hs-hata">{hata}</p>}
    {yukleniyor ? <p role="status">Yükleniyor…</p> : !hata && !liste.length ? <p>Seçilen tarihlerde mal kabul yok.</p> :
      <div className="hs-tablewrap"><table><thead><tr><th>LOT</th><th>Firma</th><th>Tarih</th><th>Net kg</th><th>Balya</th><th>Karar</th><th>Etiket</th><th></th></tr></thead>
        <tbody>{liste.map(m => <tr key={m.id}><td>{m.lot_no}</td><td>{m.firma_adi}</td><td>{m.giris_tarihi}</td><td>{sayi(m.net_kg)}</td><td>{sayi(m.kabul_balya_adedi)}</td><td>{m.karar}</td><td>{ETIKET_DURUM[kayitlar[String(m.id)]?.durum] || '—'}</td>
          <td><button type="button" className="hs-ikincil" onClick={() => setSecili(m)}>🏷 Etiket</button></td></tr>)}</tbody></table></div>}
    {secili && <KabulEtiketi key={secili.id} malKabul={secili} bolgeler={bolgeler} kapat={() => setSecili(null)}
      kayit={kayitlar[String(secili.id)] || null} profil={profil} degisti={k => setKayitlar(o => ({ ...o, [String(secili.id)]: k }))} />}
  </section>
}
