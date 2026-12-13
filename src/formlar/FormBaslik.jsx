import { formBul, ILK_YAYIN, revizyonMetni } from './formKatalogu.js'
import './formlar.css'

// Tüm formlar için ortak kâğıt başlığı: logo · form adı · doküman no · ilk yayın · revizyon
export function FormBaslik({ no, ad }) {
  const f = formBul(no)
  const [revTarih, revNo] = revizyonMetni(no).split(' / ')
  return <div className="csr-form-baslik">
    <div className="csr-form-logo"><img src="/csr-menu/csr-original-logo.png" alt="CSR Plastic" /></div>
    <div className="csr-form-ad">{ad || f?.ad || no}</div>
    <dl className="csr-form-bilgi">
      <dt>Doküman No</dt><dd>{no}</dd>
      <dt>İlk Yayın Tarihi</dt><dd>{ILK_YAYIN}</dd>
      <dt>Revizyon Tarihi / No</dt><dd>{revTarih} / {revNo}</dd>
    </dl>
  </div>
}
