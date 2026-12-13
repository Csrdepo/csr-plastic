import { useState } from 'react'
import { BOLUMLER, FORMLAR, revizyonGecmisi } from './formKatalogu.js'
import { FormBaslik } from './FormBaslik.jsx'
import './formlar.css'

// Formlar kartı: uygulamadaki tüm formların listesi ve boş (doldurulmamış) önizlemesi.
export default function FormlarPage({ geri }) {
  const [secili, setSecili] = useState(null)
  const [ara, setAra] = useState('')
  const f = secili && FORMLAR.find(x => x.no === secili)
  if (f) {
    const gecmis = revizyonGecmisi(f.no)
    return <main className="csr-formlar">
      <div className="csr-formlar-ust no-print">
        <button type="button" onClick={() => setSecili(null)}>← Form listesi</button>
        <button type="button" onClick={() => window.print()}>🖨 Boş formu yazdır</button>
      </div>
      <article className="csr-form-kagit">
        <FormBaslik no={f.no} ad={f.ad} />
        {f.alanlar.map(([baslik, alanlar]) => <section key={baslik} className="csr-form-bolum">
          <h3>{baslik}</h3>
          <table><tbody>{alanlar.map(a => <tr key={a}><th>{a}</th><td /></tr>)}</tbody></table>
        </section>)}
        <p className="csr-form-dip">{gecmis.length ? 'Revizyonlar: ' + gecmis.map(r => `${String(r.no).padStart(2, '0')} (${r.tarih})`).join(', ') : 'Bu form henüz revize edilmedi.'}</p>
      </article>
    </main>
  }
  const q = ara.trim().toLocaleLowerCase('tr')
  const liste = FORMLAR.filter(x => !q || (x.no + ' ' + x.ad).toLocaleLowerCase('tr').includes(q))
  return <main className="csr-formlar">
    <header className="csr-home-hero"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Formlar</h1><span>{FORMLAR.length} form · boş hallerini görüntüleyin</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <input className="csr-formlar-ara" type="search" placeholder="Form adı veya numarası ara…" value={ara} onChange={e => setAra(e.target.value)} />
    {Object.entries(BOLUMLER).map(([kod, ad]) => {
      const grup = liste.filter(x => x.bolum === kod)
      return grup.length > 0 && <section key={kod} className="csr-formlar-grup">
        <h2>{ad}</h2>
        <ul>{grup.map(x => <li key={x.no}><button type="button" onClick={() => { setSecili(x.no); window.scrollTo(0, 0) }}>
          <span className="csr-formlar-no">{x.no}</span><span>{x.ad}</span><span aria-hidden="true">›</span></button></li>)}</ul>
      </section>
    })}
    {liste.length === 0 && <p role="status">Aramaya uyan form yok.</p>}
  </main>
}
