// QR ara ürün çuvalı: okut + kg ekle, doldu işaretle, amir onayı, etiket bas.
// Tüm kurallar veritabanında (csr_qr_* fonksiyonları); bu ekran yalnız çağırır ve gösterir.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase, CSR_URETIM_PILOT } from '../../supabaseClient'
import { useBildirimState } from '../../components/csrBildirim.js'
import { QR_SEBEPLER, QR_OLUSTURMA_ADETLERI, QR_DURUM_ETIKET, qrNoAyikla, kgCoz, sebepAdi, kgMetni, qrHata, bigbagSonucMetni } from './qrCuvalKurallari.js'
import { FormEtiketi } from '../../formlar/FormBaslik.jsx'

const kart = { border: '1px solid #bbdfc5', borderRadius: 12, padding: 12, background: '#fff', display: 'grid', gap: 10 }
const alan = { width: '100%', minWidth: 0, padding: 10, border: '1px solid #a7c4b0', borderRadius: 8, boxSizing: 'border-box', fontSize: 15, background: '#fff', color: '#14532d' }
const btn = { padding: '10px 14px', border: '1px solid #86efac', borderRadius: 8, background: '#f0fdf4', color: '#14532d', fontWeight: 700, cursor: 'pointer' }
const anaBtn = { ...btn, background: '#18743b', color: '#fff', borderColor: '#14532d' }
const tehlikeBtn = { ...btn, background: '#fff7ed', color: '#9a3412', borderColor: '#fdba74' }
const rozet = d => ({ display: 'inline-block', padding: '3px 8px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: { BOS: '#f1f5f9', ACIK: '#dcfce7', DOLDU: '#fef3c7', KAPANDI: '#e0e7ff' }[d] || '#f1f5f9', color: '#1f2937' })
const tarihSaat = s => s && Number.isFinite(Date.parse(s)) ? new Date(s).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }) : '—'

// Canlıya geçiş anahtarı: Vercel/.env içinde VITE_CSR_QR_CUVAL=1 olmadan sekme ve form değişikliği görünmez.
export const QR_CUVAL_AKTIF = !CSR_URETIM_PILOT && import.meta.env.VITE_CSR_QR_CUVAL === '1'

async function rpc(ad, args) {
  const { data, error } = await supabase.rpc(ad, args)
  if (error) throw error
  return data
}

// A4 kagida 100 x 50 mm etiketler (sayfada 2 x 5 = 10 adet, makasla kesilir). Yalnız yazdırma sırasında görünür.
function EtiketBaski({ liste, onBitti }) {
  useEffect(() => {
    if (!liste.length) return
    document.documentElement.classList.add('csr-qr-etiket-baski')
    const bitir = () => { document.documentElement.classList.remove('csr-qr-etiket-baski'); onBitti() }
    window.addEventListener('afterprint', bitir, { once: true })
    const t = setTimeout(() => window.print(), 300)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', bitir); document.documentElement.classList.remove('csr-qr-etiket-baski') }
  }, [liste, onBitti])
  if (!liste.length) return null
  return createPortal(<div className="csr-qr-etiketler" aria-hidden="true">
    <style>{`
      .csr-qr-etiketler{display:none}
      @media print{
        @page{size:A4 portrait;margin:10mm 5mm}
        html.csr-qr-etiket-baski body>*:not(.csr-qr-etiketler){display:none!important}
        html.csr-qr-etiket-baski .csr-qr-etiketler,html.csr-qr-etiket-baski .csr-qr-etiketler *{visibility:visible!important}
        html.csr-qr-etiket-baski .csr-qr-etiketler{display:grid;grid-template-columns:100mm 100mm;grid-auto-rows:50mm;gap:0}
        .csr-qr-etiket{width:100mm;height:50mm;box-sizing:border-box;padding:3mm;display:flex;gap:3mm;align-items:center;border:.2mm dashed #888;break-inside:avoid;page-break-inside:avoid;font-family:Arial,sans-serif;color:#000}
        .csr-qr-etiket svg{width:42mm;height:42mm;flex:none}
        .csr-qr-etiket b{display:block;font-size:20pt;letter-spacing:.5pt}
        .csr-qr-etiket small{display:block;font-size:9pt}
        .csr-qr-etiket span{display:block;font-size:10pt;margin-top:3mm;border-bottom:.3mm solid #000;padding-bottom:1mm}
      }`}</style>
    {liste.map(qr => <div className="csr-qr-etiket" key={qr}>
      <QRCodeSVG value={qr} size={160} level="M" />
      <div><small>CSR PLASTIC · ARA ÜRÜN ÇUVALI</small><b>{qr}</b><span>Kod:</span><span>Sebep:</span></div>
    </div>)}
  </div>, document.body)
}

function KameraOkuyucu({ onOku, onKapat }) {
  const okundu = useRef(false)
  useEffect(() => {
    let tarayici = null, aktif = true
    import('html5-qrcode').then(({ Html5QrcodeScanner }) => {
      if (!aktif) return
      tarayici = new Html5QrcodeScanner('csr-qr-cuval-okuyucu', { fps: 10, qrbox: { width: 240, height: 240 } }, false)
      tarayici.render(metin => {
        const qr = qrNoAyikla(metin)
        if (!qr || okundu.current) return
        okundu.current = true
        tarayici.clear().catch(() => {})
        onOku(qr)
      }, () => {})
    }).catch(() => onKapat('Kamera açılamadı. QR numarasını elle yazın.'))
    return () => { aktif = false; if (tarayici) tarayici.clear().catch(() => {}) }
  }, [onOku, onKapat])
  return <div style={{ display: 'grid', gap: 8 }}>
    <div id="csr-qr-cuval-okuyucu" />
    <button type="button" style={btn} onClick={() => onKapat('')}>Kamerayı kapat</button>
  </div>
}

// QR oncesi (QR'siz) acik ara urun cuvallari. Uretim personeli tartip kapatir;
// BigBag depoda "Fiziksel Teslim" listesine duser, depo yalniz bolge verir.
function EskiCuvallar({ setMesaj, onDegisti }) {
  const [liste, setListe] = useState(null)
  const [giris, setGiris] = useState({})
  const [mesgul, setMesgul] = useState(false)
  const kilit = useRef(false)
  const istek = useRef({})
  const yukle = useCallback(async () => {
    try { setListe(await rpc('csr_qr_eski_cuvallar')) } catch { setListe([]) }
  }, [])
  useEffect(() => { void yukle() }, [yukle])
  if (!liste?.length) return null
  const alanDegis = (kod, k, v) => setGiris(g => ({ ...g, [kod]: { ...g[kod], [k]: v } }))
  const kapat = async r => {
    if (kilit.current) return
    const f = giris[r.kod] || {}
    const tartim = f.kg === undefined || f.kg === '' ? Number(r.kg) : kgCoz(f.kg)
    if (tartim == null) { setMesaj('Geçerli bir tartım KG girin (örnek: 318,5).'); return }
    if (tartim !== Number(r.kg) && !f.gerekce?.trim()) { setMesaj('Tartım kayıttan farklı: gerekçe yazın.'); return }
    if (!window.confirm(`${r.kod} eski çuvalı ${kgMetni(tartim)} olarak kapatılıp BigBag yapılsın mı? BigBag depoda teslim bekleyenlere düşer.`)) return
    kilit.current = true; setMesgul(true)
    const anahtar = JSON.stringify([r.kod, r.kg, tartim, f.gerekce || ''])
    if (istek.current.anahtar !== anahtar) istek.current = { anahtar, id: crypto.randomUUID() }
    try {
      const s = await rpc('csr_qr_eski_cuval_kapat', { p_istek_id: istek.current.id, p_kod: r.kod, p_beklenen_kg: Number(r.kg), p_tartim_kg: tartim, p_gerekce: f.gerekce?.trim() || null })
      istek.current = {}
      setGiris(g => ({ ...g, [r.kod]: {} }))
      setMesaj(`${r.kod} kapatıldı: BigBag ${s.seri_no} · ${kgMetni(s.kg)}. Depo, Fiziksel Teslim ekranında bölge verecek.`)
      await yukle(); await onDegisti?.()
    } catch (e) {
      if (!/fetch|network|load failed|timeout|failed to|bağlantı/i.test(e?.message || '')) istek.current = {}
      setMesaj(qrHata(e))
    } finally { kilit.current = false; setMesgul(false) }
  }
  return <section style={kart}>
    <strong>Eski açık çuvallar (QR'sız)</strong>
    <small>QR sisteminden önce üretim formuyla girilmiş açık kg. Bu çuvallara artık kg eklenmez. Çuvalı tartın ve kapatın; BigBag depoya teslim için düşer.</small>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 8 }}>
      {liste.map(r => <article key={r.kod} style={{ border: '1px solid #bbf7d0', borderRadius: 8, padding: 10, display: 'grid', gap: 6, background: '#f0fdf4' }}>
        <b>{r.kod}</b><span style={{ fontSize: 19, fontWeight: 700 }}>{kgMetni(r.kg)}</span>
        <input style={alan} inputMode="decimal" aria-label={`${r.kod} tartım KG`} placeholder={`Tartım KG (boşsa ${kgMetni(r.kg)})`} value={giris[r.kod]?.kg ?? ''} onChange={e => alanDegis(r.kod, 'kg', e.target.value)} />
        <input style={alan} maxLength={1000} aria-label={`${r.kod} tartım farkı gerekçesi`} placeholder="Tartım farkı varsa gerekçe" value={giris[r.kod]?.gerekce ?? ''} onChange={e => alanDegis(r.kod, 'gerekce', e.target.value)} />
        <button type="button" style={anaBtn} disabled={mesgul} onClick={() => void kapat(r)}>Çuvalı kapat → BigBag</button>
      </article>)}
    </div>
  </section>
}

// Uretim ana sayfasi: acik ara urun kg ozeti (QR'li + eski QR'siz). Depo ana sayfasindan tasindi.
export function QrAraOzetKart() {
  const [v, setV] = useState(null)
  useEffect(() => {
    let canli = true
    const yukle = async () => {
      try {
        const [o, e] = await Promise.all([rpc('csr_qr_ozet'), rpc('csr_qr_eski_cuvallar').catch(() => [])])
        const cuv = o?.cuvallar || []
        if (canli) setV({
          qr: cuv.reduce((t, c) => t + (Number(c.onayli_kg) || 0), 0),
          bekleyen: cuv.reduce((t, c) => t + (Number(c.bekleyen_kg) || 0), 0),
          eski: (Array.isArray(e) ? e : []).reduce((t, r) => t + (Number(r.kg) || 0), 0),
          cuvalSay: cuv.length
        })
      } catch { if (canli) setV(null) }
    }
    void yukle()
    const t = setInterval(yukle, 60000)
    return () => { canli = false; clearInterval(t) }
  }, [])
  if (!v) return null
  return <div className="no-print" style={{ ...kart, marginBottom: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
    <div><small>Açık ara ürün (stokta)</small><br /><strong style={{ fontSize: 23 }}>{kgMetni(v.qr + v.eski)}</strong><br /><small>QR çuvallar {kgMetni(v.qr)}{v.eski > 0 ? ` · eski çuvallar ${kgMetni(v.eski)}` : ''}</small></div>
    <div><small>Form onayı bekleyen</small><br /><strong style={{ fontSize: 23 }}>{kgMetni(v.bekleyen)}</strong><br /><small>{v.cuvalSay} açık/dolu QR çuval</small></div>
  </div>
}

export default function QrCuval() {
  const [ozet, setOzet] = useState(null)
  const [ozetHata, setOzetHata] = useState('')
  const [qrGiris, setQrGiris] = useState('')
  const [kamera, setKamera] = useState(false)
  const [cuval, setCuval] = useState(null)
  const [form, setForm] = useState({ kod: '', sebep: '', kg: '' })
  const [mesgul, setMesgul] = useState(false)
  const [mesaj, setMesaj] = useBildirimState('')
  const [adet, setAdet] = useState(1)
  const [baski, setBaski] = useState([])
  const kilit = useRef(false)

  const ozetYukle = useCallback(async () => {
    try { setOzet(await rpc('csr_qr_ozet')); setOzetHata('') } catch (e) { setOzetHata(qrHata(e)) }
  }, [])
  useEffect(() => { void ozetYukle() }, [ozetYukle])
  // V8E4: kg, secilen is emrinin bu vardiya formuna sayilir. Secim cuvallar arasinda korunur.
  const [emirler, setEmirler] = useState([])
  const [emir, setEmir] = useState('')
  const emirYukle = useCallback(async () => {
    try {
      const l = await rpc('csr_qr_is_emirleri'); const liste = Array.isArray(l) ? l : []
      setEmirler(liste)
      const acik = liste.filter(e => !e.form_onayli)
      setEmir(e => acik.some(x => x.is_emri_no === e) ? e : (acik.length === 1 ? acik[0].is_emri_no : ''))
    } catch { setEmirler([]) }
  }, [])
  useEffect(() => { void emirYukle() }, [emirYukle])

  const cuvalAc = useCallback(async ham => {
    const qr = qrNoAyikla(ham)
    if (!qr) { setMesaj('Geçerli bir QR numarası girin (örnek: ARU000123).'); return }
    setQrGiris(qr)
    try {
      const c = await rpc('csr_qr_cuval_oku', { p_qr_no: qr })
      setCuval(c)
      setForm({ kod: c.kod || '', sebep: c.sebep || '', kg: '' })
    } catch (e) { setCuval(null); setMesaj(qrHata(e)) }
  }, [setMesaj])

  // Aynı anda tek işlem: çift tıklama iki kayıt oluşturmasın.
  const islem = async (fn, basari) => {
    if (kilit.current) return
    kilit.current = true; setMesgul(true)
    try {
      const sonuc = await fn()
      const m = typeof basari === 'function' ? basari(sonuc) : basari
      if (m) setMesaj(m)
      await ozetYukle()
      if (cuval?.qr_no) await cuvalAc(cuval.qr_no)
      return sonuc
    } catch (e) { setMesaj(qrHata(e)) } finally { kilit.current = false; setMesgul(false) }
  }

  const kgEkle = () => {
    const kg = kgCoz(form.kg)
    if (!emir) { setMesaj('Önce iş emrini seçin.'); return }
    if (!form.kod || !form.sebep) { setMesaj('Ürün kodu ve sebep seçin.'); return }
    if (kg == null) { setMesaj('Geçerli bir KG girin (örnek: 12,5).'); return }
    return islem(() => rpc('csr_qr_kg_ekle', { p_qr_no: cuval.qr_no, p_kod: form.kod, p_sebep: form.sebep, p_kg: kg, p_is_emri_no: emir }),
      s => `${s.qr_no} çuvalına ${kgMetni(s.kg)} eklendi (iş emri ${s.is_emri_no}). Vardiya formu onaylanınca stoğa işlenecek.`)
  }
  const doldu = () => {
    if (!window.confirm(`${cuval.qr_no} çuvalı DOLDU olarak işaretlensin mi? Bu çuvala artık kg eklenemez.`)) return
    return islem(() => rpc('csr_qr_cuval_doldu', { p_qr_no: cuval.qr_no }), s => bigbagSonucMetni(s) || 'Çuval doldu olarak işaretlendi.')
  }
  const karar = (h, k) => {
    let gerekce = null
    if (k === 'REDDEDILDI') { gerekce = window.prompt(`${h.qr_no} · ${kgMetni(h.kg)} reddediliyor. Gerekçe yazın:`) ; if (!gerekce || !gerekce.trim()) return }
    return islem(() => rpc('csr_qr_hareket_onayla', { p_hareket_id: h.id, p_karar: k, p_gerekce: gerekce }),
      s => (k === 'ONAYLANDI' ? `${h.qr_no} · ${kgMetni(h.kg)} onaylandı ve stoğa işlendi.` : `${h.qr_no} · ${kgMetni(h.kg)} reddedildi.`) + (bigbagSonucMetni(s?.cuval) ? ' ' + bigbagSonucMetni(s.cuval) : ''))
  }
  const olustur = async () => {
    if (!window.confirm(`${adet} adet yeni QR etiketi oluşturulup yazdırılsın mı?`)) return
    const s = await islem(() => rpc('csr_qr_cuval_olustur', { p_adet: adet }), s => `${s.olusturulan_adet} QR oluşturuldu. Yazdırma penceresi açılıyor.`)
    if (s?.qr_numaralari?.length) setBaski(s.qr_numaralari)
  }
  const baskiBitti = useCallback(() => setBaski([]), [])
  const kameraKapat = useCallback(m => { setKamera(false); if (m) setMesaj(m) }, [setMesaj])
  const kameraOku = useCallback(qr => { setKamera(false); void cuvalAc(qr) }, [cuvalAc])

  if (ozetHata && !ozet) return <section style={kart}><strong>QR Çuval</strong><p role="alert">{ozetHata}</p><button type="button" style={btn} onClick={ozetYukle}>Tekrar dene</button></section>
  if (!ozet) return <section style={kart}><p>QR çuval bilgileri yükleniyor…</p></section>

  const amir = !!ozet.onay_yetkisi
  const kodlar = ozet.ara_urun_kodlari || []
  const kgAcik = cuval && ['BOS', 'ACIK'].includes(cuval.durum)

  return <div className="no-print" style={{ display: 'grid', gap: 12, color: '#14532d' }}>
    <FormEtiketi no="ÜRT.FR.005" />
    {mesaj && <p role="status" style={{ margin: 0, padding: 10, borderRadius: 8, background: '#f0fdf4', border: '1px solid #86efac' }}>{mesaj}</p>}

    <section style={kart}>
      <strong>Çuval okut</strong>
      <small>Çuvalın üzerindeki QR etiketini kamerayla okutun ya da numarasını yazın.</small>
      <form style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8 }} onSubmit={e => { e.preventDefault(); void cuvalAc(qrGiris) }}>
        <input style={alan} value={qrGiris} onChange={e => setQrGiris(e.target.value)} placeholder="ARU000123" aria-label="QR numarası" autoCapitalize="characters" />
        <button type="submit" style={anaBtn} disabled={mesgul}>Aç</button>
      </form>
      {kamera ? <KameraOkuyucu onOku={kameraOku} onKapat={kameraKapat} /> : <button type="button" style={btn} onClick={() => setKamera(true)}>📷 Kamera ile okut</button>}
    </section>

    {cuval && <section style={kart} aria-label={`Çuval ${cuval.qr_no}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 20 }}>{cuval.qr_no}</strong>
        <span style={rozet(cuval.durum)}>{QR_DURUM_ETIKET[cuval.durum] || cuval.durum}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8 }}>
        <div>Ürün kodu<br /><b>{cuval.kod || '—'}</b></div>
        <div>Sebep<br /><b>{sebepAdi(cuval.sebep)}</b></div>
        <div>Onaylı<br /><b>{kgMetni(cuval.onayli_kg)}</b></div>
        <div>Onay bekleyen<br /><b>{kgMetni(cuval.bekleyen_kg)}</b></div>
      </div>
      {cuval.bigbag && <p style={{ margin: 0 }}>BigBag: <b>{cuval.bigbag.seri_no}</b> · {kgMetni(cuval.bigbag.kg)} · Bölge: {cuval.bigbag.bigbag_bolgesi || 'depo teslim bekliyor'}</p>}

      {kgAcik && <div style={{ display: 'grid', gap: 8, borderTop: '1px solid #dcfce7', paddingTop: 10 }}>
        <b>KG ekle</b>
        <select style={alan} aria-label="İş emri" value={emir} onChange={e => setEmir(e.target.value)} onFocus={() => void emirYukle()}>
          <option value="">İş emri seçin (hangi formun üretimi)</option>
          {emirler.map(e => <option key={e.is_emri_no} value={e.is_emri_no} disabled={e.form_onayli}>{e.is_emri_no} · {e.urun_kodu || '—'} · {e.extruder_hatti || '—'}{e.form_onayli ? ' (form onaylandı)' : ''}</option>)}
        </select>
        {!emirler.length && <small>Bu vardiya için aktif üretim iş emri bulunamadı.</small>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8 }}>
          <select style={alan} aria-label="Ürün kodu" value={form.kod} disabled={cuval.durum !== 'BOS'} onChange={e => setForm(f => ({ ...f, kod: e.target.value }))}>
            <option value="">Ürün kodu seçin</option>{kodlar.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <select style={alan} aria-label="Sebep" value={form.sebep} disabled={cuval.durum !== 'BOS'} onChange={e => setForm(f => ({ ...f, sebep: e.target.value }))}>
            <option value="">Sebep seçin</option>{QR_SEBEPLER.map(s => <option key={s.key} value={s.key}>{s.ad}</option>)}
          </select>
          <input style={alan} inputMode="decimal" aria-label="KG" placeholder="KG" value={form.kg} onChange={e => setForm(f => ({ ...f, kg: e.target.value }))} />
        </div>
        {cuval.durum === 'BOS' && <small>İlk kayıtta seçilen kod ve sebep bu çuvala sabitlenir.</small>}
        <button type="button" style={anaBtn} disabled={mesgul} onClick={kgEkle}>KG ekle</button>
      </div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {cuval.durum === 'ACIK' && <button type="button" style={tehlikeBtn} disabled={mesgul} onClick={doldu}>✅ Çuval doldu</button>}
        {cuval.durum === 'DOLDU' && <button type="button" style={btn} disabled={mesgul} onClick={doldu}>BigBag oluşturmayı tekrar dene</button>}
        <button type="button" style={btn} onClick={() => setBaski([cuval.qr_no])}>🖨️ Etiketi yazdır</button>
        <button type="button" style={btn} onClick={() => { setCuval(null); setQrGiris('') }}>Kapat</button>
      </div>

      {cuval.hareketler?.length > 0 && <details>
        <summary>Kayıtlar ({cuval.hareketler.length})</summary>
        <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr>{['Zaman', 'Personel', 'Gün / vardiya', 'KG', 'Durum'].map(h => <th key={h} style={{ textAlign: 'left', padding: 6, background: '#e7f7eb' }}>{h}</th>)}</tr></thead>
          <tbody>{cuval.hareketler.map(h => <tr key={h.id}>
            <td style={{ padding: 6 }}>{tarihSaat(h.zaman)}</td><td style={{ padding: 6 }}>{h.personel || '—'}</td>
            <td style={{ padding: 6 }}>{h.uretim_gunu} · {h.vardiya}</td><td style={{ padding: 6 }}>{kgMetni(h.kg)}</td>
            <td style={{ padding: 6 }}>{h.durum}{h.ret_gerekcesi ? ` (${h.ret_gerekcesi})` : ''}</td>
          </tr>)}</tbody>
        </table></div>
      </details>}
    </section>}

    {amir && <section style={kart}>
      <strong>Form onayı bekleyen KG kayıtları ({ozet.bekleyenler.length})</strong>
      <small>Bu kg, iş emrinin vardiya formu onaylanınca otomatik onaylanır ve stoğa girer. Buradaki onay/ret yalnız istisnalar içindir (ör. yanlış giriş).</small>
      {ozet.bekleyenler.length === 0 && <small>Bekleyen kayıt yok.</small>}
      {ozet.bekleyenler.map(h => <div key={h.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8, alignItems: 'center', borderTop: '1px solid #dcfce7', paddingTop: 8 }}>
        <div><b>{h.qr_no}</b> · {h.kod} · {sebepAdi(h.sebep)} · <b>{kgMetni(h.kg)}</b><br /><small>{h.personel || '—'} · {h.uretim_gunu} vardiya {h.vardiya} · {tarihSaat(h.zaman)}</small></div>
        {h.kendi ? <small>Kendi kaydınız: başka amir onaylar</small> : <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" style={anaBtn} disabled={mesgul} onClick={() => karar(h, 'ONAYLANDI')}>Onayla</button>
          <button type="button" style={tehlikeBtn} disabled={mesgul} onClick={() => karar(h, 'REDDEDILDI')}>Reddet</button>
        </div>}
      </div>)}
    </section>}

    <section style={kart}>
      <strong>QR'lı açık ve dolu çuvallar ({ozet.cuvallar.length})</strong>
      {ozet.cuvallar.length === 0 && <small>Henüz kg girilmiş QR'lı çuval yok. Eski (QR'sız) açık çuvallar aşağıda.</small>}
      {ozet.cuvallar.length > 0 && <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead><tr>{['QR', 'Kod', 'Sebep', 'Onaylı', 'Bekleyen', 'Durum'].map(h => <th key={h} style={{ textAlign: 'left', padding: 6, background: '#e7f7eb' }}>{h}</th>)}</tr></thead>
        <tbody>{ozet.cuvallar.map(c => <tr key={c.qr_no} style={{ cursor: 'pointer' }} onClick={() => void cuvalAc(c.qr_no)}>
          <td style={{ padding: 6 }}><u>{c.qr_no}</u></td><td style={{ padding: 6 }}>{c.kod}</td><td style={{ padding: 6 }}>{sebepAdi(c.sebep)}</td>
          <td style={{ padding: 6 }}>{kgMetni(c.onayli_kg)}</td><td style={{ padding: 6 }}>{kgMetni(c.bekleyen_kg)}</td>
          <td style={{ padding: 6 }}><span style={rozet(c.durum)}>{c.durum}</span></td>
        </tr>)}</tbody>
      </table></div>}
      <button type="button" style={btn} onClick={ozetYukle} disabled={mesgul}>Yenile</button>
    </section>

    <EskiCuvallar setMesaj={setMesaj} onDegisti={ozetYukle} />

    {amir && <section style={kart}>
      <strong>Yeni QR etiketi</strong>
      <small>Kullanılmamış etiket: {ozet.bos_cuval_adedi}. Etiketler normal A4 kağıda basılır (sayfada 10 adet, kesik çizgiden kesin).</small>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8 }}>
        <select style={alan} aria-label="Etiket adedi" value={adet} onChange={e => setAdet(Number(e.target.value))}>{QR_OLUSTURMA_ADETLERI.map(a => <option key={a} value={a}>{a} adet</option>)}</select>
        <button type="button" style={anaBtn} disabled={mesgul} onClick={olustur}>Oluştur ve yazdır</button>
      </div>
    </section>}

    <EtiketBaski liste={baski} onBitti={baskiBitti} />
  </div>
}
