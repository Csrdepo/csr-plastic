import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { iadeDurumEtiketi, iadeKgGecerli, iadeAdimi } from './iadeYardim.js'

// V8I: BigBag müşteri iadesi.
// Depo şefi / vardiya amiri: satılmış BigBag'i iade alır (tam / yarım), bölge + neden; karar sonrası "Tamamlandı".
// Kalite: Normal stok / Karantina / Agromelden besleme kararı verir; sistem BigBag durumunu kendisi değiştirir.
async function api(islem, veri = {}) {
  const { data, error } = await supabase.rpc('csr_iade_api', { p_islem: islem, p_veri: veri })
  if (error) throw new Error(error.message)
  return data
}
const zaman = s => s ? new Date(s).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
const kg = n => n == null ? '—' : `${Number(n).toLocaleString('tr-TR')} kg`

const S = {
  kart: { background: '#fff', border: '1px solid #d1d5db', borderRadius: 12, padding: 14, marginBottom: 12 },
  baslik: { margin: '0 0 8px', fontSize: 17, color: '#14532d' },
  input: { width: '100%', padding: '10px 11px', borderRadius: 9, border: '1.5px solid #86efac', fontSize: 14, boxSizing: 'border-box' },
  etiket: { display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 4 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 },
  btn: { padding: '10px 14px', borderRadius: 9, border: 'none', fontWeight: 800, cursor: 'pointer', fontSize: 13 },
  not: { fontSize: 12, color: '#4b5563', margin: '6px 0' },
  hata: { padding: 10, background: '#fef2f2', color: '#991b1b', borderRadius: 8, marginBottom: 10 },
  mesaj: { padding: 10, background: '#f0fdf4', color: '#14532d', borderRadius: 8, marginBottom: 10 }
}
const RENK = { KARAR_BEKLIYOR: '#7c3aed', KARANTINA: '#7c3aed', NORMAL_STOK: '#16a34a', AGROMEL: '#d97706' }

export default function IadePanel({ onSayi, onStockRefresh, arsiv = false }) {
  const [yetki, setYetki] = useState(null)
  const [liste, setListe] = useState(null)
  const [hata, setHata] = useState(''), [mesaj, setMesaj] = useState('')
  const [yaz, setYaz] = useState(false), kilit = useRef(false)
  const [seri, setSeri] = useState(''), [aday, setAday] = useState(null)
  const [form, setForm] = useState({ tur: 'TAM', kg: '', bolge: '', neden: '' })
  const [notlar, setNotlar] = useState({}), [bolgeler, setBolgeler] = useState({})
  const [mod, setMod] = useState('ACIK')

  const yukle = useCallback(async () => {
    setHata('')
    try {
      const [y, l] = await Promise.all([api('yetki'), api('liste', { gun: arsiv ? 400 : 60 })])
      setYetki(y); setListe(Array.isArray(l) ? l : []); onSayi?.(Number(y?.bekleyen || 0))
    } catch (e) { setListe([]); setHata(e.message) }
  }, [onSayi])
  useEffect(() => { yukle() }, [yukle])

  async function calistir(fn, basari) {
    if (kilit.current) return
    kilit.current = true; setYaz(true); setHata(''); setMesaj('')
    try { const r = await fn(); setMesaj(basari(r)); await yukle(); try { await onStockRefresh?.() } catch { /* stok yenileme ikincil */ } }
    catch (e) { setHata(e.message + ' — Sonucu görmeden tekrar göndermeyin; listeyi yenileyin.') }
    finally { kilit.current = false; setYaz(false) }
  }

  async function adayBul(e) {
    e.preventDefault(); setHata(''); setMesaj(''); setAday(null)
    const s = seri.trim(); if (!s) return
    try { setAday(await api('aday', { seri_no: s })); setForm({ tur: 'TAM', kg: '', bolge: '', neden: '' }) }
    catch (err) { setHata(err.message) }
  }

  function kabulEt(e) {
    e.preventDefault()
    if (!aday?.iade_edilebilir) return
    const onceki = Number(aday.onceki_iade_kg || 0)
    const tur = onceki > 0 ? 'YARIM' : form.tur
    if (tur === 'YARIM' && !iadeKgGecerli(form.kg, aday.kg, onceki)) { setHata(`Dönen kilo 0'dan büyük ve en fazla ${kg(Number(aday.kg) - onceki)} olmalı.`); return }
    if (!window.confirm(`${aday.seri_no} için ${tur === 'TAM' ? 'TAM' : form.kg + ' kg YARIM'} iade alınsın mı? BigBag Kalite kararına kadar KARANTİNA olacak.`)) return
    calistir(() => api('kabul', { bigbag_id: aday.bigbag_id, tur, kg: tur === 'YARIM' ? String(form.kg).replace(',', '.') : null, bolge: form.bolge, neden: form.neden }),
      r => { setAday(null); setSeri(''); return r.tur === 'YARIM' ? `Yarım iade alındı. Yeni iade BigBag'i: ${r.seri_no} (${kg(r.kg)}). Etiketini BigBag Listesi'nden yazdırabilirsiniz. Kalite kararı bekleniyor.` : `${r.seri_no} iade alındı, KARANTİNA'da. Kalite kararı bekleniyor.` })
  }

  function karar(r, k) {
    const ad = { NORMAL: 'Normal stok (satılabilir)', KARANTINA: 'Karantinada kalsın', AGROMEL: 'Agromelden beslensin' }[k]
    if (!window.confirm(`${r.seri_no}: ${ad} kararı verilsin mi?`)) return
    calistir(() => api('karar', { iade_id: r.id, karar: k, not: (notlar[r.id] || '').trim() || null }), () => `${r.seri_no}: ${ad} kararı kaydedildi.`)
  }

  function tamamla(r) {
    const b = (bolgeler[r.id] || '').trim()
    if (!window.confirm(`${r.seri_no} için işlem tamamlandı olarak işaretlensin mi?${b ? ` Yeni bölge: ${b}` : ''}`)) return
    calistir(() => api('tamamla', { iade_id: r.id, bolge: b || null }), () => `${r.seri_no} iade işlemi tamamlandı.`)
  }

  if (!yetki && !hata) return <p role="status">İadeler yükleniyor…</p>
  const gosterilen = (liste || []).filter(r => arsiv ? !r.acik : (mod === 'TUMU' || r.acik))
  const onceki = Number(aday?.onceki_iade_kg || 0)

  return <section aria-label="BigBag iadeleri" style={{ maxWidth: 980 }}>
    {hata && <div role="alert" style={S.hata}>{hata}</div>}
    {mesaj && <div role="status" style={S.mesaj}>{mesaj}</div>}

    {!arsiv && yetki?.kabul && <div style={S.kart}>
      <h2 style={S.baslik}>↩ Müşteri iadesi al</h2>
      <p style={S.not}>Satılmış (SATILDI) BigBag'in seri numarasını girin. İade alınan ürün Kalite kararına kadar KARANTİNA'da kalır: satılamaz, sevkiyata eklenemez, Agromel'e verilemez.</p>
      <form onSubmit={adayBul} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input aria-label="BigBag seri no" placeholder="Seri no (örn: CSR000123)" value={seri} onChange={e => setSeri(e.target.value)} style={{ ...S.input, flex: '1 1 220px' }} />
        <button disabled={yaz || !seri.trim()} style={{ ...S.btn, background: '#15803d', color: '#fff' }}>Bul</button>
      </form>
      {aday && <div style={{ marginTop: 12 }}>
        <div style={{ ...S.grid, fontSize: 13, marginBottom: 10 }}>
          <div><b>Seri no:</b> {aday.seri_no}</div><div><b>Ürün:</b> {aday.urun_kodu || '—'}</div><div><b>Kilo:</b> {kg(aday.kg)}</div>
          <div><b>Durum:</b> {aday.durum}</div><div><b>Müşteri:</b> {aday.musteri || '—'}</div><div><b>Satış tarihi:</b> {aday.satis_tarihi || '—'}</div>
          {onceki > 0 && <div><b>Önceki iade:</b> {kg(onceki)}</div>}
        </div>
        {!aday.iade_edilebilir ? <div role="alert" style={S.hata}>Bu BigBag satılmış (SATILDI) durumda değil; iade alınamaz.</div> :
          <form onSubmit={kabulEt}><fieldset disabled={yaz} style={{ border: 0, padding: 0, margin: 0 }}>
            <div style={S.grid}>
              <label><span style={S.etiket}>İade türü</span>
                <select value={onceki > 0 ? 'YARIM' : form.tur} disabled={onceki > 0} onChange={e => setForm(f => ({ ...f, tur: e.target.value }))} style={S.input}>
                  <option value="TAM">Tam (BigBag'in tamamı)</option><option value="YARIM">Yarım (bir kısmı)</option>
                </select></label>
              {(onceki > 0 || form.tur === 'YARIM') && <label><span style={S.etiket}>Dönen kilo</span>
                <input required inputMode="decimal" value={form.kg} onChange={e => setForm(f => ({ ...f, kg: e.target.value }))} placeholder={`en fazla ${Number(aday.kg) - onceki}`} style={S.input} /></label>}
              <label><span style={S.etiket}>Konulan depo bölgesi</span>
                <input required maxLength={100} value={form.bolge} onChange={e => setForm(f => ({ ...f, bolge: e.target.value }))} placeholder="Örn: İADE-1" style={S.input} /></label>
            </div>
            <label style={{ display: 'block', marginTop: 10 }}><span style={S.etiket}>İade nedeni</span>
              <textarea required maxLength={1000} value={form.neden} onChange={e => setForm(f => ({ ...f, neden: e.target.value }))} style={{ ...S.input, minHeight: 64 }} /></label>
            {(onceki > 0 || form.tur === 'YARIM') && <p style={S.not}>Yarım iadede satılan kayıt SATILDI kalır; dönen kilo için yeni bir iade BigBag'i ({aday.seri_no}-I…) açılır.</p>}
            <button style={{ ...S.btn, background: '#7c3aed', color: '#fff', marginTop: 8 }}>İadeyi kabul et</button>
          </fieldset></form>}
      </div>}
    </div>}

    <div style={S.kart}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h2 style={{ ...S.baslik, margin: 0 }}>{arsiv ? 'Sonuçlanan iadeler (son 400 gün)' : yetki?.karar ? 'İade kararları' : 'İadeler'}</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {arsiv && <button type="button" className="no-print" onClick={() => window.print()} style={{ ...S.btn, background: '#fff', border: '1px solid #d1d5db' }}>Yazdır</button>}
          {!arsiv && [['ACIK', 'Açık işler'], ['TUMU', 'Son 60 gün']].map(([k, ad]) => <button key={k} type="button" aria-pressed={mod === k} onClick={() => setMod(k)} style={{ ...S.btn, background: mod === k ? '#15803d' : '#f0fdf4', color: mod === k ? '#fff' : '#14532d', border: '1px solid #86efac' }}>{ad}</button>)}
          <button type="button" disabled={yaz} onClick={yukle} style={{ ...S.btn, background: '#fff', border: '1px solid #d1d5db' }}>↻</button>
        </div>
      </div>
      {liste && !gosterilen.length && <p style={S.not}>{arsiv ? 'Sonuçlanmış iade yok.' : mod === 'ACIK' ? 'Açık iade işi yok.' : 'Son 60 günde iade yok.'}</p>}
      {gosterilen.map(r => {
        const adim = iadeAdimi(r)
        return <article key={r.id} style={{ borderLeft: `5px solid ${RENK[r.durum] || '#9ca3af'}`, background: '#fafafa', borderRadius: 10, padding: 12, marginTop: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong>{r.seri_no} · {r.urun_kodu || '—'} · {kg(r.kg)} {r.tur === 'YARIM' ? `(yarım, satılan: ${r.kaynak_seri_no} ${kg(r.kaynak_kg)})` : '(tam)'}</strong>
            <span style={{ fontWeight: 800, color: RENK[r.durum] || '#374151' }}>{iadeDurumEtiketi(r)}</span>
          </div>
          <div style={{ fontSize: 13, marginTop: 6, lineHeight: 1.5 }}>
            Müşteri: <b>{r.musteri || '—'}</b> · Satış: {r.satis_tarihi || '—'} · Bölge: <b>{r.bigbag_bolge || r.bolge}</b> · BigBag durumu: <b>{r.bigbag_durum}</b><br />
            İade nedeni: {r.neden}<br />
            Kabul: {r.kabul_eden} · {zaman(r.kabul_zamani)}
            {r.karar_veren && <><br />Kalite: {r.karar_veren} · {zaman(r.karar_zamani)}{r.karar_notu ? ` — ${r.karar_notu}` : ''}</>}
            {r.aksiyon_tamam && <><br />Tamamlayan: {r.tamamlayan} · {zaman(r.tamamlama_zamani)}</>}
          </div>
          {adim && <p style={{ ...S.not, fontWeight: 700, color: '#7c2d12' }}>{adim}</p>}
          {!arsiv && yetki?.karar && ['KARAR_BEKLIYOR', 'KARANTINA'].includes(r.durum) && <div style={{ marginTop: 8 }}>
            <input aria-label={`${r.seri_no} karar notu`} placeholder="Not (isteğe bağlı)" maxLength={1000} value={notlar[r.id] || ''} onChange={e => setNotlar(n => ({ ...n, [r.id]: e.target.value }))} style={{ ...S.input, marginBottom: 8 }} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" disabled={yaz} onClick={() => karar(r, 'NORMAL')} style={{ ...S.btn, background: '#16a34a', color: '#fff' }}>Normal stok</button>
              {r.durum === 'KARAR_BEKLIYOR' && <button type="button" disabled={yaz} onClick={() => karar(r, 'KARANTINA')} style={{ ...S.btn, background: '#7c3aed', color: '#fff' }}>Karantinada kalsın</button>}
              <button type="button" disabled={yaz} onClick={() => karar(r, 'AGROMEL')} style={{ ...S.btn, background: '#d97706', color: '#fff' }}>Agromelden besle</button>
            </div>
          </div>}
          {!arsiv && yetki?.kabul && r.durum !== 'KARAR_BEKLIYOR' && !r.aksiyon_tamam && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <input aria-label={`${r.seri_no} yeni bölge`} placeholder="Yeni bölge (taşındıysa)" maxLength={100} value={bolgeler[r.id] || ''} onChange={e => setBolgeler(b => ({ ...b, [r.id]: e.target.value }))} style={{ ...S.input, flex: '1 1 200px' }} />
            <button type="button" disabled={yaz} onClick={() => tamamla(r)} style={{ ...S.btn, background: '#15803d', color: '#fff' }}>Tamamlandı</button>
          </div>}
        </article>
      })}
    </div>
  </section>
}
