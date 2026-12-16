import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import BigBagDolumFormlari from '../BigBagForm/BigBagDolumFormlari.jsx'
import { VardiyaOnayPanel } from '../VardiyaBelge/VardiyaOnaySayfasi.jsx'
import '../BigBagForm/bigbagForm.css'
import '../../formlar/formlar.css'
import './onayMerkezi.css'


// Bekleyen sayısını rozet olarak gösterir: null = sayı yok (ekranda bakılır), 0 = temiz, >0 = bekliyor.
function Rozet({ sayi }) {
  if (sayi == null) return <span className="om-rozet om-rozet-bos">Ekranda gör</span>
  if (sayi === 0) return <span className="om-rozet om-rozet-tamam">✓ Bekleyen yok</span>
  return <span className="om-rozet om-rozet-var">{sayi} bekliyor</span>
}

// Onay Bekleyenler: vardiya amirinin (ve yetkili depo şefinin) onaylarının toplandığı sayfa.
export default function OnayMerkezi({ rol, geri, bolumAc }) {
  const amir = rol === 'vardiya_amiri'
  const [vbSayi, setVbSayi] = useState(null), [bbSayi, setBbSayi] = useState(null)
  const [fkSayi, setFkSayi] = useState(null), [izSayi, setIzSayi] = useState(null), [uySayi, setUySayi] = useState(null)
  const fkYukle = useCallback(async () => {
    if (!amir) return
    const { data, error } = await supabase.rpc('csr_15_forklift_kontrol_listesi', { p_mod: 'ONAY' })
    setFkSayi(error || !Array.isArray(data) ? null : data.length)
    const iz = await supabase.rpc('csr_izin_listesi', { p_mod: 'ONAY' })
    setIzSayi(iz.error || !Array.isArray(iz.data) ? null : iz.data.length)
    const uy = await supabase.rpc('csr_uyg_listesi', { p_mod: 'BEKLEYEN' })
    setUySayi(uy.error || !Array.isArray(uy.data) ? null : uy.data.length)
  }, [amir])
  useEffect(() => { fkYukle() }, [fkYukle])

  const digerleri = amir ? [
    { ad: 'Üretim formları', aciklama: 'Üretim kayıt, hat kontrol, makina kullanım ve QR çuval kg onayları', sayi: null, bolum: 'uretim', ikon: '🏭', ton: 'turuncu' },
    { ad: 'Ayrıştırma çizelgesi', aciklama: 'Çizelge ve makina formları onayı', sayi: null, bolum: 'ayristirma', ikon: '♻️', ton: 'seftali' },
    { ad: 'Forklift kontrol formları', aciklama: 'Forklift ekranı → Onay sekmesi', sayi: fkSayi, bolum: 'forklift', ikon: '🚜', ton: 'turuncu' },
    { ad: 'Uygunsuzluk formları', aciklama: 'KYS.FR.010 · onayla veya düzeltme iste', sayi: uySayi, bolum: 'uygunsuzluk', ikon: '⚠️', ton: 'yesil' },
    { ad: 'İzin talepleri', aciklama: 'İnsan Kaynakları → İK.FR.004', sayi: izSayi, bolum: 'ik', ikon: '🗓️', ton: 'yesil' },
  ] : []
  const ozet = [
    { ad: 'Vardiya formu', sayi: vbSayi, hedef: 'om-vardiya' },
    { ad: 'BigBag dolum', sayi: bbSayi, hedef: 'om-bigbag' },
    ...digerleri.filter(d => d.sayi != null).map(d => ({ ad: d.ad.split(' ')[0], sayi: d.sayi, hedef: 'om-diger' })),
  ]
  const toplam = ozet.reduce((t, o) => t + (o.sayi || 0), 0)
  const yukleniyor = ozet.some(o => o.sayi == null)
  const git = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return <main className="csr-formlar om-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Onay Bekleyenler</h1><span>Vardiya formları ve sizi bekleyen onaylar</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>

    <section className={'om-ozet no-print ' + (toplam > 0 ? 'om-ozet-var' : 'om-ozet-tamam')} aria-live="polite">
      <span className="om-ikon om-ikon-buyuk" aria-hidden="true">{toplam > 0 ? '⏳' : '✅'}</span>
      <div className="om-ozet-metin">
        <strong>{toplam > 0 ? `${toplam} onay sizi bekliyor` : yukleniyor ? 'Onaylar kontrol ediliyor…' : 'Her şey onaylı, bekleyen yok'}</strong>
        <div className="om-cipler">{ozet.map(o => <button key={o.ad} type="button" className={'om-cip' + (o.sayi > 0 ? ' om-cip-var' : '')} onClick={() => git(o.hedef)}>{o.ad} <b>{o.sayi ?? '…'}</b></button>)}</div>
      </div>
    </section>

    <section id="om-vardiya" className="om-bolum">
      <div className="om-bolum-bas"><span className="om-ikon" aria-hidden="true">🌓</span><div><h2>Vardiya sonu formları</h2>
        <p>{amir ? 'Kendi vardiyanızın forklift taşıma ve BigBag teslim formları.' : 'Depo stok kayıt formları.'} Onaylanan form Dijital Arşiv → Vardiya belgeleri'ne düşer.</p></div>
        <Rozet sayi={vbSayi} /></div>
      <VardiyaOnayPanel onSayi={setVbSayi} />
    </section>

    {amir && <section id="om-diger" className="om-bolum no-print">
      <div className="om-bolum-bas"><span className="om-ikon" aria-hidden="true">📋</span><div><h2>Diğer onaylar</h2>
        <p>Bu onaylar kendi ekranlarında verilir; dokununca o ekran açılır.</p></div></div>
      <div className="om-izgara">
        {digerleri.map(d => <button key={d.bolum} type="button" className={'om-kutu om-ton-' + d.ton} onClick={() => bolumAc(d.bolum)}>
          <span className="om-ikon" aria-hidden="true">{d.ikon}</span>
          <span className="om-kutu-metin"><strong>{d.ad}</strong><small>{d.aciklama}</small><Rozet sayi={d.sayi} /></span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>)}
      </div>
    </section>}

    <section id="om-bigbag" className="om-bolum om-bigbag">
      <div className="om-bolum-bas no-print"><span className="om-ikon" aria-hidden="true">📦</span><div><h2>BigBag dolum formları</h2>
        <p>Silodan alınan BigBag'ler günlük, dolum istasyonundakiler vardiyalık forma kendiliğinden yazılır. Vardiya amiri veya yetkili depo şefi onaylar.</p></div>
        <Rozet sayi={bbSayi} /></div>
      <BigBagDolumFormlari mod="onay" onSayi={setBbSayi} />
    </section>
  </main>
}
