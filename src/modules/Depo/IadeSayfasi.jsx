import IadePanel from './IadePanel.jsx'

// V8I: Ana sayfadaki "BigBag İadeleri" kartı (depo şefi, vardiya amiri, kalite).
export default function IadeSayfasi({ geri, onSayi, onStockRefresh }) {
  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>BigBag İadeleri</h1><span>Müşteri iadesi · Kalite kararı · Karantina</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div style={{ padding: '12px 14px' }}><IadePanel onSayi={onSayi} onStockRefresh={onStockRefresh} /></div>
  </main>
}
