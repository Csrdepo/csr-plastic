import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { gunlukNoYaz } from '../../components/bigbagNo.js'
import { FORM_BILGI, DURUM, bekliyorMu, bekleyenSayisi, gunYaz, formBasligi, kgYaz, dolduranlar, anahtar } from './bigbagFormKurallari.js'
import './bigbagForm.css'

const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
async function rpc(ad, p) { const { data, error } = await supabase.rpc(ad, p); if (error) throw new Error(error.message); return data }
const yetkiMesaji = m => m === 'Yetkisiz işlem' ? 'BigBag dolum formlarını yalnız vardiya amirleri ve yetkili depo şefi görebilir.' : m

// ÜRT.FR.014 / ÜRT.FR.015: satırlar sistemden otomatik gelir; vardiya amiri veya yetkili depo şefi onaylar.
export default function BigBagDolumFormlari({ mod = 'onay', onSayi }) {
  const [bas, setBas] = useState(() => gunStr(new Date(Date.now() - 6 * 864e5))), [bit, setBit] = useState(() => gunStr(new Date()))
  const [sadeceBekleyen, setSadeceBekleyen] = useState(mod === 'onay')
  const [liste, setListe] = useState(null), [hata, setHata] = useState(''), [secili, setSecili] = useState(null)
  const yukle = useCallback(async () => {
    setHata('')
    try { const l = await rpc('csr_bbf_liste', { p_baslangic: bas, p_bitis: bit }); setListe(Array.isArray(l) ? l : []); onSayi?.(bekleyenSayisi(l)) }
    catch (e) { setListe([]); setHata(yetkiMesaji(e.message)) }
  }, [bas, bit, onSayi])
  useEffect(() => { yukle() }, [yukle])

  if (secili) return <FormDetay form={secili} geri={() => { setSecili(null); yukle() }} />
  const gorunen = (liste || []).filter(f => !sadeceBekleyen || bekliyorMu(f))
  return <section className="bbf-sayfa">
    <div className="bbf-panel no-print">
      <h2>BigBag Dolum Formları</h2>
      <p className="bbf-not">Silodan alınan BigBag'ler günlük, dolum istasyonundakiler (kapanan ara ürün çuvalları dahil) vardiyalık forma kendiliğinden yazılır. Vardiya amiri veya yetkili depo şefi onaylar.</p>
      <div className="bbf-filtre">
        <label>Başlangıç<input type="date" value={bas} max={bit} onChange={e => e.target.value && setBas(e.target.value)} /></label>
        <label>Bitiş<input type="date" value={bit} min={bas} onChange={e => e.target.value && setBit(e.target.value)} /></label>
        <label className="bbf-onay-kutu"><input type="checkbox" checked={sadeceBekleyen} onChange={e => setSadeceBekleyen(e.target.checked)} />Yalnız onay bekleyenler</label>
      </div>
    </div>
    {hata && <p role="alert" className="bbf-hata">{hata}</p>}
    {!liste && <p role="status">Yükleniyor…</p>}
    {liste && !hata && !gorunen.length && <p>{sadeceBekleyen ? 'Onay bekleyen form yok.' : 'Bu tarihlerde form yok.'}</p>}
    <div className="bbf-liste">{gorunen.map(f => <button type="button" key={anahtar(f)} className={'bbf-kart bbf-' + f.durum} onClick={() => setSecili(f)}>
      <strong>{formBasligi(f)}</strong>
      <span>{f.satir_sayisi} BigBag · {kgYaz(f.toplam_kg)} kg</span>
      <span className="bbf-durum">{DURUM[f.durum] || f.durum}{f.onaylayan && f.durum === 'ONAYLANDI' ? ` · ${f.onaylayan}` : ''}</span>
    </button>)}</div>
  </section>
}

function FormDetay({ form, geri }) {
  const [d, setD] = useState(null), [hata, setHata] = useState(''), [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false)
  const kilit = useRef(false)
  const yukle = useCallback(async () => {
    setHata('')
    try { setD(await rpc('csr_bbf_detay', { p_form: form.form, p_gun: String(form.uretim_gunu).slice(0, 10), p_vardiya: Number(form.vardiya) })) }
    catch (e) { setHata(yetkiMesaji(e.message)) }
  }, [form])
  useEffect(() => { yukle() }, [yukle])

  async function onayla() {
    if (kilit.current || !d) return
    if (!window.confirm(`${d.satir_sayisi} BigBag, toplam ${kgYaz(d.toplam_kg)} kg. Form onaylansın mı?`)) return
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const r = await rpc('csr_bbf_onayla', { p_form: d.form, p_gun: String(d.uretim_gunu).slice(0, 10), p_vardiya: Number(d.vardiya), p_imza: d.imza })
      setMesaj(r?.durum === 'ONAYLANDI' ? 'Form onaylandı.' : 'Onay doğrulanamadı, sayfayı yenileyin.')
      await yukle()
    } catch (e) { setMesaj(e.message); await yukle() }
    finally { kilit.current = false; setYaz(false) }
  }

  const bilgi = FORM_BILGI[form.form]
  return <section className="bbf-sayfa">
    <div className="bbf-arac no-print">
      <button type="button" onClick={geri}>← Formlar</button>
      <button type="button" onClick={() => window.print()} disabled={!d}>Yazdır</button>
    </div>
    {hata && <p role="alert" className="bbf-hata">{hata}</p>}
    {!d && !hata && <p role="status">Form açılıyor…</p>}
    {d && <article className="bbf-a4">
      <FormBaslik no={bilgi.no} ad={bilgi.ad} />
      <p className="bbf-ust">Tarih: <b>{gunYaz(d.uretim_gunu)}</b>{Number(d.vardiya) ? <> · Vardiya: <b>{d.vardiya}. vardiya ({d.vardiya === 1 ? '08:00–20:00' : '20:00–08:00'})</b></> : <> · Günlük form</>}</p>
      <div className="bbf-tablo-kap"><table className="bbf-tablo">
        <thead><tr><th>Ürün Kodu</th><th>İş Emri Numarası</th><th>Dolum Miktarı (Kg)</th><th>Tarih</th><th>Çuval No</th>{form.form === 'DOLUM' && <th>Ara Ürün QR</th>}<th>Dolumu Yapan Operatör</th></tr></thead>
        <tbody>{d.satirlar.map(s => <tr key={s.bigbag_id}>
          <td>{s.urun_kodu || '—'}</td><td>{s.is_emri || '—'}</td><td className="bbf-sag">{kgYaz(s.kg)}</td><td>{gunYaz(s.tarih)}</td>
          <td className="bbf-cuval"><b>{s.seri_no || '—'}</b>{s.bigbag_no != null && <small>{gunlukNoYaz(s.bigbag_no, s.kaynak)}</small>}</td>{form.form === 'DOLUM' && <td>{s.qr_no || '—'}</td>}<td>{s.operator || '—'}</td>
        </tr>)}
          {!d.satirlar.length && <tr><td colSpan={form.form === 'DOLUM' ? 7 : 6}>Bu formda BigBag kalmadı (iptal edilmiş olabilir).</td></tr>}
        </tbody>
        <tfoot><tr><th colSpan={2}>Toplam ({d.satir_sayisi} BigBag)</th><th className="bbf-sag">{kgYaz(d.toplam_kg)}</th><th colSpan={form.form === 'DOLUM' ? 4 : 3}></th></tr></tfoot>
      </table></div>
      <dl className="bbf-imza">
        <div><dt>Formu dolduran</dt><dd>{dolduranlar(d.satirlar).join(', ') || '—'}</dd></div>
        <div><dt>Kontrol eden</dt><dd>{d.durum === 'ONAYLANDI' ? `${d.onaylayan || '—'} · ${new Date(d.onay_zamani).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}` : 'Onay bekliyor'}</dd></div>
      </dl>
      {d.durum === 'DEGISTI' && <div className="bbf-uyari" role="alert">
        <b>Bu form onaylandıktan sonra değişti</b> ({d.onaylayan}, {new Date(d.onay_zamani).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}). Onaylanan halinde {d.onayli_satirlar?.length || 0} BigBag vardı. Güncel satırları kontrol edip yeniden onaylayın.
      </div>}
      {d.durum !== 'ONAYLANDI' && d.satir_sayisi > 0 && <div className="no-print bbf-onay">
        <button type="button" className="bbf-onayla" disabled={yaz} onClick={onayla}>{yaz ? 'Onaylanıyor…' : d.durum === 'DEGISTI' ? 'Yeniden onayla' : 'Formu onayla'}</button>
      </div>}
      {mesaj && <p role="status" className="bbf-mesaj">{mesaj}</p>}
    </article>}
  </section>
}
