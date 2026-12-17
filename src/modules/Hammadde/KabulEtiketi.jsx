import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'

// KYS.FR.012 Hammadde Kabul Etiketi: mal kabul kaydından otomatik dolar, A4 yatay basılır
// ve stok sahasındaki bölgeye asılır. Bölge, stok sahasında aynı LOT'u taşıyan bölgelerden okunur.
export const ETIKET_NO = 'KYS.FR.012'

const trTarih = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : (v || '') }
const kg = v => v == null || v === '' ? '' : Number(v).toLocaleString('tr-TR')

export function etiketVerisi(m, bolgeler = []) {
  const karar = String(m?.karar || '').toUpperCase()
  return {
    tarih: trTarih(m?.giris_tarihi),
    tedarikci: m?.firma_adi || '',
    siparis: m?.siparis_no || '',
    balya: m?.kabul_balya_adedi == null ? '' : `${m.kabul_balya_adedi} BALYA`,
    lot: m?.lot_no || '',
    cins: [m?.hammadde_cinsi, m?.oran].filter(Boolean).join(' · '),
    miktar: m?.net_kg == null ? '' : `${kg(m.net_kg)} KG`,
    kabul: karar === 'KABUL',
    sartli: karar === 'ŞARTLI KABUL' || karar === 'SARTLI KABUL',
    bolge: bolgeler.filter(b => b?.lot_no && b.lot_no === m?.lot_no).map(b => b.bolge_adi).filter(Boolean).join(', '),
    onay: m?.net_kg == null ? '' : kg(m.net_kg),
  }
}

function Etiket({ v }) {
  return <div className="hk-etiket">
    <FormBaslik no={ETIKET_NO} ad="HAMMADDE KABUL ETİKETİ" />
    <div className="hk-tarih">Tarih: <b>{v.tarih}</b></div>
    <div className="hk-satir"><span>TEDARİKÇİ ADI:</span><b>{v.tedarikci}</b><span>SİPARİŞ NO:</span><b>{v.siparis}</b></div>
    <div className="hk-satir"><span>LOT NO:</span><b>{v.lot}</b><span>BALYA SAYISI:</span><b>{v.balya}</b></div>
    <div className="hk-satir hk-tek"><span>HAMMADDE ADI/CİNSİ:</span><b>{v.cins}</b></div>
    <div className="hk-satir hk-tek"><span>MİKTAR:</span><b>{v.miktar}</b></div>
    <div className="hk-alt">
      <div className="hk-karar">
        <div><span className="hk-kutu">{v.kabul ? '☑' : '☐'}</span> KABUL <span className="hk-kutu">{v.sartli ? '☑' : '☐'}</span> ŞARTLI KABUL</div>
        <small>AÇIKLAMA: * Hammaddenin stok alanındaki bölgesini yazınız.</small>
        <div className="hk-bolge">{v.bolge ? `${v.bolge} BÖLGESİ` : ''}</div>
      </div>
      <div className="hk-onay"><span>ONAY (KG)</span><b>{v.onay}</b></div>
    </div>
  </div>
}

const CSS = `
.hk-etiket{background:#fff;color:#000;border:2px solid #000;padding:4mm;font-family:Arial,Helvetica,sans-serif;max-width:270mm;margin:0 auto}
.hk-etiket .csr-form-baslik{margin-bottom:2mm}
.hk-tarih{text-align:right;font-size:12pt;margin:1mm 0 2mm}
.hk-satir{display:grid;grid-template-columns:auto 1fr auto auto;gap:3mm;align-items:baseline;border:1px solid #000;border-bottom:0;padding:4mm 3mm;font-size:12pt}
.hk-satir.hk-tek{grid-template-columns:auto 1fr}
.hk-satir b{font-size:20pt;overflow-wrap:anywhere}
.hk-alt{display:grid;grid-template-columns:1.3fr 1fr;border:1px solid #000;min-height:75mm}
.hk-karar{padding:3mm;display:flex;flex-direction:column;gap:2mm;border-right:1px solid #000;font-size:11pt}
.hk-kutu{font-size:14pt;margin:0 1mm 0 4mm}
.hk-bolge{font-size:36pt;font-weight:800;margin-top:auto}
.hk-onay{display:flex;flex-direction:column;align-items:center;padding:3mm;font-size:11pt;text-decoration:none}
.hk-onay span{text-decoration:underline;font-weight:700}
.hk-onay b{font-size:64pt;font-weight:400;margin:auto 0}
.hk-baski{display:none}
@media print{
  @page{size:A4 landscape;margin:10mm}
  html.hk-baski-acik body>*:not(.hk-baski){display:none!important}
  html.hk-baski-acik .hk-baski{display:block!important}
  html.hk-baski-acik .hk-baski,html.hk-baski-acik .hk-baski *{visibility:visible!important}
  .hk-baski .hk-etiket{max-width:none;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`

// Ekranda önizleme + "Yazdır". Yazdırırken yalnız etiket basılır (sayfanın geri kalanı gizlenir).
export default function KabulEtiketi({ malKabul, bolgeler, kapat }) {
  const v = etiketVerisi(malKabul, bolgeler)
  useEffect(() => () => document.documentElement.classList.remove('hk-baski-acik'), [])
  const yazdir = () => {
    document.documentElement.classList.add('hk-baski-acik')
    window.addEventListener('afterprint', () => setTimeout(() => document.documentElement.classList.remove('hk-baski-acik'), 1500), { once: true })
    window.print()
  }
  return <div className="hk-onizleme">
    <style>{CSS}</style>
    <div className="hs-satir no-print" style={{ margin: '8px 0' }}>
      <h3>Hammadde kabul etiketi · {v.lot}</h3>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="hs-birincil" onClick={yazdir}>🖨 Etiketi yazdır</button>
        {kapat && <button type="button" className="hs-ikincil" onClick={kapat}>Kapat</button>}
      </div>
    </div>
    {!v.bolge && <p className="hs-not no-print">Bu LOT stok sahasında bir bölgede görünmüyor; bölge kısmı boş basılır, elle yazabilirsiniz.</p>}
    <Etiket v={v} />
    {createPortal(<div className="hk-baski" aria-hidden="true"><Etiket v={v} /></div>, document.body)}
  </div>
}
