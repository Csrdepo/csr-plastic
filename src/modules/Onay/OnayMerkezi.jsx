import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import BigBagDolumFormlari from '../BigBagForm/BigBagDolumFormlari.jsx'
import { VardiyaOnayPanel } from '../VardiyaBelge/VardiyaOnaySayfasi.jsx'
import '../BigBagForm/bigbagForm.css'
import '../../formlar/formlar.css'


// Onay Bekleyenler: vardiya amirinin (ve yetkili depo şefinin) onaylarının toplandığı sayfa.
export default function OnayMerkezi({ rol, geri, bolumAc }) {
  const amir = rol === 'vardiya_amiri'
  const [bbSayi, setBbSayi] = useState(null), [fkSayi, setFkSayi] = useState(null), [izSayi, setIzSayi] = useState(null), [uySayi, setUySayi] = useState(null)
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
  const satir = (ad, aciklama, sayi, bolum) => <button type="button" className="bbf-kart" onClick={() => bolumAc(bolum)}>
    <strong>{ad}{sayi != null ? ` · ${sayi} bekleyen` : ''}</strong><span>{aciklama}</span>
  </button>
  return <main className="csr-formlar">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Onay Bekleyenler</h1><span>Onaylarınız tek yerde</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div className="bbf-sayfa" >
      <section className="bbf-panel">
        <h2>Vardiya sonu formları</h2>
        <p className="bbf-not">{amir ? 'Kendi vardiyanızın forklift taşıma ve BigBag teslim formları.' : 'Depo stok kayıt formları.'} Onaylanan form Dijital Arşiv → Vardiya belgeleri'ne düşer.</p>
        <VardiyaOnayPanel />
      </section>
      {amir && <section className="bbf-panel no-print">
        <h2>Diğer onaylar</h2>
        <p className="bbf-not">Bu onaylar kendi ekranlarında verilir; dokununca o ekran açılır.</p>
        <div className="bbf-liste">
          {satir('Üretim formları', 'Üretim Kayıt, Hat Kontrol, Makina Kullanım ve QR çuval (ara ürün) kg onayları — Üretim ekranı', null, 'uretim')}
          {satir('Ayrıştırma çizelgesi', 'Ayrıştırma çizelge ve makina formları onayı — Ayrıştırma ekranı', null, 'ayristirma')}
          {satir('Forklift kontrol formları', 'Forklift ekranı → Onay sekmesi', fkSayi, 'forklift')}
          {satir('Uygunsuzluk formları', 'İstek / Öneri → Uygunsuzluk Formu (KYS.FR.010): onayla veya düzeltme iste', uySayi, 'uygunsuzluk')}
          {satir('İzin talepleri', 'İnsan Kaynakları → Onay bekleyenler (İK.FR.004)', izSayi, 'ik')}
        </div>
      </section>}
      <p className="bbf-not no-print"><b>BigBag dolum formları{bbSayi != null ? ` · ${bbSayi} bekleyen` : ''}</b></p>
      <BigBagDolumFormlari mod="onay" onSayi={setBbSayi} />
    </div>
  </main>
}
