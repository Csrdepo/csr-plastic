import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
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
      <div className="hk-onay"><span>ONAY (KG)</span><b>{v.onay}</b>{v.onaylayan && <small>Onaylayan: {v.onaylayan}</small>}</div>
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

const DURUM_ADI = { ONAY_BEKLIYOR: 'Kalite onayı bekliyor', ONAYLANDI: 'Kalite onayladı', DUZELTME: 'Düzeltme istendi' }
async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }

// Ekranda önizleme. Akış: depo şefi / vardiya amiri "Onaya gönder" → Kalite "Onayla" → "Etiketi yazdır".
// kayit: KYS.FR.012 onay kaydı (yoksa henüz gönderilmemiş). profil: csr_kys_form_profil. Profil yoksa yalnız önizleme.
export default function KabulEtiketi({ malKabul, bolgeler, kapat, kayit: ilkKayit = null, profil = null, degisti }) {
  const [kayit, setKayit] = useState(ilkKayit)
  const otomatik = { ...etiketVerisi(malKabul, bolgeler), mal_kabul_id: String(malKabul?.id ?? '') }
  const [bolge, setBolge] = useState(ilkKayit?.veri?.bolge ?? otomatik.bolge)
  const [not, setNot] = useState(''), [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  const duzenlenebilir = Boolean(profil?.fr012_olustur) && (!kayit || kayit.durum === 'DUZELTME')
  const v = { ...(kayit && !duzenlenebilir ? kayit.veri : otomatik), bolge: duzenlenebilir ? bolge : (kayit?.veri?.bolge ?? otomatik.bolge),
    onaylayan: kayit?.durum === 'ONAYLANDI' ? kayit.karar_veren : '' }
  const onaylanmis = kayit?.durum === 'ONAYLANDI'
  const onaylayabilir = Boolean(profil?.fr012_onay) && kayit?.durum === 'ONAY_BEKLIYOR' && (kayit.olusturan_uid !== profil.uid || profil.rol === 'sistem_sahibi')
  useEffect(() => () => document.documentElement.classList.remove('hk-baski-acik'), [])
  const yazdir = () => {
    document.documentElement.classList.add('hk-baski-acik')
    window.addEventListener('afterprint', () => setTimeout(() => document.documentElement.classList.remove('hk-baski-acik'), 1500), { once: true })
    window.print()
  }
  async function islem(f, basari) {
    if (kilit.current) return
    kilit.current = true; setYaz(true); setMesaj('')
    try { const k = await f(); setKayit(k); setMesaj(basari); degisti?.(k) } catch (e) { setMesaj(e.message) } finally { kilit.current = false; setYaz(false) }
  }
  const gonder = () => islem(() => rpc('csr_kys_form_kaydet', { p_form: ETIKET_NO, p_veri: { ...otomatik, bolge: String(bolge || '').trim() }, p_id: kayit?.id ?? null, p_surum: kayit?.surum ?? null }), 'Etiket Kalite onayına gönderildi.')
  const karar = (k, veri) => islem(() => rpc('csr_kys_form_karar', { p_id: kayit.id, p_surum: kayit.surum, p_islem: k, p_veri: veri }), k === 'ONAYLA' ? 'Etiket onaylandı, yazdırılabilir.' : 'Düzeltme istendi.')
  return <div className="hk-onizleme">
    <style>{CSS}</style>
    <div className="hs-satir no-print" style={{ margin: '8px 0' }}>
      <h3>Hammadde kabul etiketi · {v.lot}{kayit ? ` · ${kayit.belge_no} · ${DURUM_ADI[kayit.durum] || kayit.durum}` : ''}</h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {onaylanmis && <button type="button" className="hs-birincil" onClick={yazdir}>🖨 Etiketi yazdır</button>}
        {duzenlenebilir && <button type="button" className="hs-birincil" disabled={yaz} onClick={gonder}>{kayit ? 'Düzeltip yeniden gönder' : 'Kalite onayına gönder'}</button>}
        {onaylayabilir && <button type="button" className="hs-birincil" disabled={yaz} onClick={() => window.confirm('Etiket onaylansın mı?') && karar('ONAYLA', {})}>✓ Onayla</button>}
        {kapat && <button type="button" className="hs-ikincil" onClick={kapat}>Kapat</button>}
      </div>
    </div>
    {kayit?.durum === 'DUZELTME' && kayit.degerlendirme?.not && <p className="hs-hata no-print">Düzeltme istendi ({kayit.karar_veren || 'Kalite'}): {kayit.degerlendirme.not}</p>}
    {duzenlenebilir && <label className="hs-alan no-print" style={{ maxWidth: 420 }}><span>Stok alanındaki bölge</span><input value={bolge} maxLength={200} onChange={e => setBolge(e.target.value)} placeholder="Örn. 2/A" /></label>}
    {onaylayabilir && <div className="hs-satir no-print" style={{ gap: 8, margin: '8px 0' }}>
      <input value={not} maxLength={1000} onChange={e => setNot(e.target.value)} placeholder="Düzeltme notu (düzeltme isterken zorunlu)" style={{ flex: 1, minWidth: 220 }} />
      <button type="button" className="hs-ikincil" disabled={yaz} onClick={() => not.trim() ? karar('DUZELTME', { gerekce: not.trim() }) : setMesaj('Ne düzeltilmesi gerektiğini yazın.')}>Düzeltme iste</button>
    </div>}
    {!onaylanmis && <p className="hs-not no-print">Etiket Kalite onayından sonra yazdırılır.{!profil ? ' Onay işlemleri: Kalite kartı → Hammadde Kabul Etiketi.' : ''}</p>}
    {mesaj && <p role="status" className="hs-not no-print"><b>{mesaj}</b></p>}
    <Etiket v={v} />
    {onaylanmis && createPortal(<div className="hk-baski" aria-hidden="true"><Etiket v={v} /></div>, document.body)}
  </div>
}
