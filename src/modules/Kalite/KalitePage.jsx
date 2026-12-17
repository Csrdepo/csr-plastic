import { lazy, Suspense, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import '../Onay/onayMerkezi.css'

const UygunsuzlukPage = lazy(() => import('../Uygunsuzluk/UygunsuzlukPage.jsx'))
const IadePanel = lazy(() => import('../Depo/IadePanel.jsx'))
const KabulEtiketiPanel = lazy(() => import('../Hammadde/KabulEtiketiPanel.jsx'))
const KysFormPage = lazy(() => import('../KysForm/KysFormPage.jsx'))

// Ana sayfadaki "Kalite" kartı: Uygunsuzluk Formu (KYS.FR.010) herkese;
// BigBag iade kalite kararı yalnız karar yetkisi olana (sunucu csr_iade_api yetkiyi ayrıca denetler).
export default function KalitePage({ geri, uygSayi = 0, iadeKarar = false, iadeSayi = 0, onStockRefresh, bigbagBul }) {
  const [bolum, setBolum] = useState(null), [kys, setKys] = useState(null)
  const kapat = () => { setBolum(null); window.scrollTo(0, 0) }
  // KYS.FR.014 / FR.036 yetki ve bekleyen sayıları (SQL 13 yoksa kutular gizli kalır)
  useEffect(() => { if (!bolum) supabase.rpc('csr_kys_form_profil').then(({ data }) => setKys(data || null), () => setKys(null)) }, [bolum])

  if (bolum === 'uygunsuzluk') return <Suspense fallback={<p role="status">Uygunsuzluk formu açılıyor…</p>}>
    <UygunsuzlukPage baslangicSekme={uygSayi > 0 ? 'bekleyen' : 'yeni'} geri={kapat} /></Suspense>

  if (bolum === 'KYS.FR.035' || bolum === 'KYS.FR.020' || bolum === 'KYS.FR.006' || bolum === 'KYS.FR.014' || bolum === 'KYS.FR.036') return <Suspense fallback={<p role="status">Form açılıyor…</p>}>
    <KysFormPage form={bolum} geri={kapat} bigbagBul={bigbagBul} /></Suspense>

  const ust = <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Kalite</h1><span>Uygunsuzluk ve kalite kararları</span></div></div>
    <button type="button" className="csr-archive-back" onClick={bolum ? kapat : geri}>{bolum ? '← Kalite' : '← Ana sayfa'}</button></header>

  if (bolum === 'iade' && iadeKarar) return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum"><div className="om-bolum-bas"><span className="om-ikon" aria-hidden="true">↩️</span><div><h2>BigBag iade kararı</h2>
      <p>Müşteriden dönen BigBag'ler karantinada bekler; kararınızla stoka, Agromel'e veya başka işleme geçer.</p></div></div>
      <Suspense fallback={<p role="status">İadeler açılıyor…</p>}><IadePanel onStockRefresh={onStockRefresh} /></Suspense></section></main>

  if (bolum === 'kabulEtiketi') return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum"><div className="om-bolum-bas no-print"><span className="om-ikon" aria-hidden="true">🏷️</span><div><h2>Hammadde Kabul Etiketi</h2>
      <p>KYS.FR.012 · Mal kabul seçin; etiket otomatik dolar. Kalite onayından sonra A4 yatay basılır, stok sahasındaki bölgeye asılır.</p></div></div>
      <Suspense fallback={<p role="status">Mal kabuller açılıyor…</p>}><KabulEtiketiPanel profil={kys} /></Suspense></section></main>

  const rozet = n => n > 0 ? <span className="om-rozet om-rozet-var">{n} bekliyor</span> : <span className="om-rozet om-rozet-tamam">✓ Bekleyen yok</span>
  return <main className="csr-formlar om-sayfa">{ust}
    <section className="om-bolum">
      <div className="om-izgara">
        <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('uygunsuzluk'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">⚠️</span>
          <span className="om-kutu-metin"><strong>Uygunsuzluk Formu</strong><small>KYS.FR.010 · Tespit ettiğiniz uygunsuzluğu bildirin. Vardiya amiri onaylar, Kalite değerlendirir ya da termin ile sorumluya atar.</small>{rozet(uygSayi)}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>
        {kys && (kys.fr012_olustur || kys.fr012_onay || kys.tumu) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('kabulEtiketi'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">🏷️</span>
          <span className="om-kutu-metin"><strong>Hammadde Kabul Etiketi</strong><small>KYS.FR.012 · Depo şefi / vardiya amiri onaya gönderir, Kalite onaylar, sonra yazdırılır.</small>{kys.fr012_onay ? rozet(kys.fr012_bekleyen) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {kys && (kys.fr035_olustur || kys.fr035_onay) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('KYS.FR.035'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">📦</span>
          <span className="om-kutu-metin"><strong>Satın Alınan Malzeme/Ürün Giriş Kontrol Formu</strong><small>KYS.FR.035 · Bölüm şefleri ve vardiya amirleri doldurur (doküman + fiziksel kontrol), Kalite karar verir.</small>{kys.fr035_onay ? rozet(kys.fr035_bekleyen) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {kys && (kys.fr020_olustur || kys.fr020_onay || kys.tumu) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('KYS.FR.020'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">✅</span>
          <span className="om-kutu-metin"><strong>Kontrol Onay Formu</strong><small>KYS.FR.020 · Ay sonu klasör kontrolü: Kalite kontrol eder, hatalı formları not eder, Operasyon Müdürü onaylar.</small>{kys.fr020_onay ? rozet(kys.fr020_bekleyen) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {kys && (kys.fr006_olustur || kys.fr006_onay || kys.tumu) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('KYS.FR.006'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">🚫</span>
          <span className="om-kutu-metin"><strong>Uygun Olmayan Malzeme Kontrol Formu</strong><small>KYS.FR.006 · Vardiya amirleri ve şefler doldurur, Kalite karar verir (kabul / red / şartlı kabul).</small>{kys.fr006_onay ? rozet(kys.fr006_bekleyen) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {kys && (kys.fr014_olustur || kys.fr014_onay || kys.tumu) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('KYS.FR.014'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">🧪</span>
          <span className="om-kutu-metin"><strong>Numune Gönderim Formu</strong><small>KYS.FR.014 · Depo/sevkiyat doldurur, Kalite onaylar.</small>{kys.fr014_onay ? rozet(kys.fr014_bekleyen) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {kys && (kys.fr036_olustur || kys.fr036_degerlendir || kys.tumu) && <button type="button" className="om-kutu om-ton-yesil" onClick={() => { setBolum('KYS.FR.036'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">📝</span>
          <span className="om-kutu-metin"><strong>Durum Bildirim ve Değerlendirme Talep Formu</strong><small>KYS.FR.036 · İSG, KKD, eğitim, çalışma koşulları bildirimi; ilgili birim değerlendirir.</small>{kys.fr036_degerlendir ? rozet(kys.fr036_acik) : null}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
        {iadeKarar && <button type="button" className="om-kutu om-ton-turuncu" onClick={() => { setBolum('iade'); window.scrollTo(0, 0) }}>
          <span className="om-ikon" aria-hidden="true">↩️</span>
          <span className="om-kutu-metin"><strong>BigBag iade kararı</strong><small>Karantinadaki iade BigBag'ler için kalite kararı</small>{rozet(iadeSayi)}</span>
          <span className="om-ok" aria-hidden="true">›</span>
        </button>}
      </div>
    </section>
  </main>
}
