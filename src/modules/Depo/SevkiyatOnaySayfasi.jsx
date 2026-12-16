import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'

// V8J: Sevkiyat formu Kalite onayı (Yıldız Hanım + üst yönetim).
// Depo formu gönderir → burada "Onayla" denince BigBag'ler SATILDI olur (stok düşer), form arşivde "Onaylandı" görünür.
async function api(islem, veri = {}) {
  const { data, error } = await supabase.rpc('csr_sevkiyat_onay_api', { p_islem: islem, p_veri: veri })
  if (error) throw new Error(error.message)
  return data
}
const zaman = s => s ? new Date(s).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
const kg = n => n == null ? '—' : `${Number(n).toLocaleString('tr-TR')} kg`
const S = {
  kart: { background: '#fff', border: '1px solid #d1d5db', borderRadius: 12, padding: 14, marginBottom: 12 },
  btn: { padding: '10px 14px', borderRadius: 9, border: 'none', fontWeight: 800, cursor: 'pointer', fontSize: 13 },
  hata: { padding: 10, background: '#fef2f2', color: '#991b1b', borderRadius: 8, marginBottom: 10 },
  mesaj: { padding: 10, background: '#f0fdf4', color: '#14532d', borderRadius: 8, marginBottom: 10 },
  td: { padding: '5px 6px', borderBottom: '1px solid #e5e7eb', fontSize: 13, textAlign: 'left' }
}
const ETIKET = { ONAY_BEKLIYOR: 'Onay bekliyor', ONAYLANDI: 'Onaylandı', REDDEDILDI: 'Reddedildi' }
const RENK = { ONAY_BEKLIYOR: '#b45309', ONAYLANDI: '#15803d', REDDEDILDI: '#b91c1c' }

function SevkiyatOnayPanel({ onStockRefresh }) {
  const [liste, setListe] = useState(null)
  const [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [yaz, setYaz] = useState(false), kilit = useRef(false)
  const [gerekce, setGerekce] = useState({}), [redAcik, setRedAcik] = useState(null)
  const [mod, setMod] = useState('BEKLEYEN')

  const yukle = useCallback(async () => {
    setHata('')
    try { const l = await api('liste', { gun: 30 }); setListe(Array.isArray(l) ? l : []) }
    catch (e) { setListe([]); setHata(e.message) }
  }, [])
  useEffect(() => { yukle() }, [yukle])

  async function calistir(fn, basari) {
    if (kilit.current) return
    kilit.current = true; setYaz(true); setHata(''); setMesaj('')
    try { const r = await fn(); setMesaj(basari(r)); setRedAcik(null); await yukle(); try { await onStockRefresh?.() } catch { /* stok yenileme ikincil */ } }
    catch (e) { setHata(e.message + ' — Sonucu görmeden tekrar göndermeyin; listeyi yenileyin.') }
    finally { kilit.current = false; setYaz(false) }
  }
  function onayla(f) {
    if (!window.confirm(`${f.firma} için ${f.bigbagler?.length || 0} BigBag (${kg(f.toplam_kg)}) onaylansın mı?\nOnaydan sonra bu BigBag'ler SATILDI olur ve stoktan düşer.`)) return
    calistir(() => api('onayla', { form_id: f.id }), r => `✓ Onaylandı: ${r?.bigbag_adedi ?? ''} BigBag stoktan düştü, form arşive geçti.`)
  }
  function reddet(f) {
    const g = (gerekce[f.id] || '').trim()
    if (!g) { setHata('Red gerekçesi yazın.'); return }
    calistir(() => api('reddet', { form_id: f.id, gerekce: g }), () => '✓ Form reddedildi; stok değişmedi. Depo düzeltip yeni form gönderebilir.')
  }

  if (liste === null) return <p role="status">Yükleniyor…</p>
  const gosterilen = liste.filter(f => mod === 'BEKLEYEN' ? f.bekliyor : !f.bekliyor)
  const bekleyenSayi = liste.filter(f => f.bekliyor).length
  return <div>
    {hata && <div style={S.hata} role="alert">{hata}</div>}
    {mesaj && <div style={S.mesaj} role="status">{mesaj}</div>}
    <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
      <button type="button" style={{ ...S.btn, background: mod === 'BEKLEYEN' ? '#14532d' : '#e5e7eb', color: mod === 'BEKLEYEN' ? '#fff' : '#111' }} onClick={() => setMod('BEKLEYEN')}>Onay bekleyen ({bekleyenSayi})</button>
      <button type="button" style={{ ...S.btn, background: mod === 'GECMIS' ? '#14532d' : '#e5e7eb', color: mod === 'GECMIS' ? '#fff' : '#111' }} onClick={() => setMod('GECMIS')}>Son 30 gün kararlar</button>
      <button type="button" style={{ ...S.btn, background: '#fff', border: '1px solid #d1d5db' }} disabled={yaz} onClick={yukle}>↻ Yenile</button>
    </div>
    {!gosterilen.length && <p style={{ color: '#4b5563' }}>{mod === 'BEKLEYEN' ? 'Onay bekleyen sevkiyat formu yok.' : 'Son 30 günde karar verilen form yok.'}</p>}
    {gosterilen.map(f => <section key={f.id} style={S.kart}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <b style={{ fontSize: 16 }}>{f.firma} · {f.arac_plaka || 'plaka yok'}</b>
        <span style={{ fontWeight: 800, color: RENK[f.onay_durumu] }}>{ETIKET[f.onay_durumu] || f.onay_durumu}</span>
      </div>
      <div style={{ fontSize: 13, color: '#374151', margin: '4px 0 8px' }}>
        Form tarihi {f.tarih || '—'} · Gönderen {f.gonderen || '—'} ({zaman(f.gonderme_zamani)}) · Toplam {kg(f.toplam_kg)}
        {f.sevk_adresi ? <> · Adres: {f.sevk_adresi}</> : null}{f.teslim_alan ? <> · Teslim alan: {f.teslim_alan}</> : null}
      </div>
      {f.uygunluk && <div style={S.hata}>⚠ {f.uygunluk} — Bu form onaylanamaz; reddedip depodan düzeltmesini isteyin.</div>}
      <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>{['CSR no', 'Ürün', 'Kg', 'Durum', 'Bölge', 'İş emri'].map(h => <th key={h} style={{ ...S.td, fontWeight: 800 }}>{h}</th>)}</tr></thead>
        <tbody>{(f.bigbagler || []).map(b => <tr key={b.seri_no}><td style={S.td}>{b.seri_no}</td><td style={S.td}>{b.urun_kodu || '—'}</td><td style={S.td}>{kg(b.kg)}</td><td style={S.td}>{b.durum || 'bulunamadı'}</td><td style={S.td}>{b.bolge || '—'}</td><td style={S.td}>{b.is_emri || '—'}</td></tr>)}</tbody>
      </table></div>
      {Array.isArray(f.arac_kontrol) && f.arac_kontrol.some(a => a?.durum) && <details style={{ marginTop: 8 }}><summary>Araç kontrolü</summary>
        <ul style={{ margin: '6px 0', paddingLeft: 18, fontSize: 13 }}>{f.arac_kontrol.map((a, i) => <li key={i}>{a.madde}: <b>{a.durum || '—'}</b>{a.aciklama ? ` (${a.aciklama})` : ''}</li>)}</ul></details>}
      {f.aciklamalar && <p style={{ fontSize: 13 }}><b>Açıklama:</b> {f.aciklamalar}</p>}
      {!f.bekliyor && <p style={{ fontSize: 13 }}>{f.onay_durumu === 'ONAYLANDI' ? 'Onaylayan' : 'Reddeden'}: {f.onaylayan || '—'} · {zaman(f.onay_zamani)}{f.red_gerekcesi ? <> · Gerekçe: {f.red_gerekcesi}</> : null}</p>}
      {f.bekliyor && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" style={{ ...S.btn, background: '#15803d', color: '#fff' }} disabled={yaz || Boolean(f.uygunluk)} onClick={() => onayla(f)}>✓ Onayla (stok düşsün)</button>
        <button type="button" style={{ ...S.btn, background: '#fee2e2', color: '#991b1b' }} disabled={yaz} onClick={() => setRedAcik(redAcik === f.id ? null : f.id)}>✕ Reddet</button>
      </div>}
      {f.bekliyor && redAcik === f.id && <div style={{ marginTop: 8 }}>
        <textarea rows={2} maxLength={1000} placeholder="Red gerekçesi (zorunlu)" value={gerekce[f.id] || ''} onChange={e => setGerekce(g => ({ ...g, [f.id]: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box', padding: 8, borderRadius: 8, border: '1.5px solid #fca5a5' }} />
        <button type="button" style={{ ...S.btn, background: '#b91c1c', color: '#fff', marginTop: 6 }} disabled={yaz} onClick={() => reddet(f)}>Reddi kaydet</button>
      </div>}
    </section>)}
  </div>
}

export default function SevkiyatOnaySayfasi({ geri, onStockRefresh }) {
  return <main className="csr-formlar ik-sayfa">
    <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt="" /><div><h1>Sevkiyat Onayı</h1><span>Kalite onayı · Onaydan sonra stok düşer</span></div></div>
      <button type="button" className="csr-archive-back" onClick={geri}>← Ana sayfa</button></header>
    <div style={{ padding: '12px 14px' }}><SevkiyatOnayPanel onStockRefresh={onStockRefresh} /></div>
  </main>
}
