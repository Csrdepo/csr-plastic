import { lazy, Suspense, useState } from 'react'
import '../Onay/onayMerkezi.css'

const UygunsuzlukPage = lazy(() => import('../Uygunsuzluk/UygunsuzlukPage.jsx'))
const IadePanel = lazy(() => import('../Depo/IadePanel.jsx'))
const KabulEtiketiPanel = lazy(() => import('../Hammadde/KabulEtiketiPanel.jsx'))

// Ana sayfadaki "Kalite" kartı: Uygunsuzluk Formu (KYS.FR.010) herkese;
// BigBag iade kalite kararı yalnız karar yetkisi olana (sunucu csr_iade_api yetkiyi ayrıca denetler).
export default function KalitePage({ geri, uygSayi = 0, iadeKarar = false, iadeSayi = 0, onStockRefresh }) {
  const [bolum, setBolum] = useState(null)
  const kapat = () => { setBolum(null); window.scrollTo(0, 0) }

  if (bolum === 'uygunsuzluk') return <Suspense fallback={<p role="status">Uygunsuzluk formu açılıyor…</p>}>
    <UygunsuzlukPage baslangicSekme={uygSayi > 0 ? 'bekleyen' : 'yeni'} geri={kapat} /></Suspense>

  const ust = <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Kalite</h1><span>Uygunsuzluk ve kalite kararları</span></div></div>
    <button type="button" className="csr-archive-back" onClick={bolum ? kapat : geri}>{bolum ? '← Kalite' : '← Ana sayfa'}</button></header>

  if (bolum === 'iade' && iadeKarar) return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum"><div className="om-bolum-bas"><span className="om-ikon" aria-hidden="true">↩️</span><div><h2>BigBag iade kararı</h2>
      <p>Müşteriden dönen BigBag'ler karantinada bekler; kararınızla stoka, Agromel'e veya başka işleme geçer.</p></div></div>
      <Suspense fallback={<p role="status">İadeler açılıyor…</p>}><IadePanel onStockRefresh={onStockRefresh} /></Suspense></section></main>

  if (bolum === 'kabulEtiketi') return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum"><div className="om-bolum-bas no-print"><span className="om-ikon" aria-hidden="true">🏷️</span><div><h2>Hammadde Kabul Etiketi</h2>
      <p>KYS.FR.012 · Mal kabul seçin; etiket otomatik dolar. A4 yatay basılır, stok sahasındaki bölgeye asılır.</p></div></div>
      <Suspense fallback={<p role="status">Mal kabuller açılıyor…</p>}><KabulEtiketiPanel /></Suspense></section></main>

  const rozet = n => n > 0 ? <span className="om-rozet om-rozet-var">{n} bekliyor</span> : <span className="om-rozet om-rozet-tamam">✓ Bekleyen yok</span>
  return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum">
      <div className="om-izgara">
        <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('uygunsuzluk'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">⚠️</span>
          <span className="om-kutu-metin"><strong>Uygunsuzluk Formu</strong><small>KYS.FR.010 · Tespit ettiğiniz uygunsuzluğu bildirin. Vardiya amiri onaylar, Kalite değerlendirir.</small>{rozet(uygSayi)}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>
        <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('kabulEtiketi'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">🏷️</span>
          <span className="om-kutu-metin"><strong>Hammadde Kabul Etiketi</strong><small>KYS.FR.012 · Mal kabulden otomatik dolar, bölgeye asmak için yazdırın.</small></span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>
        {iadeKarar && <button type="button" className="om-kutu om-ton-turuncu" onClick={() => { setBolum('iade'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">↩️</span>
          <span className="om-kutu-metin"><strong>BigBag iade kararı</strong><small>Karantinadaki iade BigBag'ler için kalite kararı</small>{rozet(iadeSayi)}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
      </div>
    </section>
  </main>
}
