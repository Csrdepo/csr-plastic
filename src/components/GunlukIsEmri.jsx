import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'

const bos = { gun: '', vardiya: null, emirler: [], personeller: [], atamalar: [], rol: '' }
export async function gunlukIsEmriOku(bolum) {
  const { data, error } = await supabase.rpc('csr_gunluk_is_emri', { p_bolum: bolum })
  if (error) throw Error(error.message)
  if (!data || !Array.isArray(data.emirler)) throw Error('İş emri yanıtı geçersiz.')
  return data
}
export function useGunlukIsEmri(bolum, enabled, uid) {
  const [data, setData] = useState(bos)
  const [hata, setHata] = useState('')
  const [yuk, setYuk] = useState(true)
  const epoch = useRef(0)
  async function yenile() {
    if (!enabled) return
    const n = ++epoch.current
    try { const d = await gunlukIsEmriOku(bolum); if (n === epoch.current) { setData(d); setHata('') } }
    catch (e) { if (n === epoch.current) { setData(bos); setHata(e.message) } }
    finally { if (n === epoch.current) setYuk(false) }
  }
  useEffect(() => {
    setData(bos); setHata(''); setYuk(!!enabled)
    if (!enabled) return
    yenile()
    const t = setInterval(()=>{if(!document.hidden) yenile()}, 30000)
    const focus = () => yenile()
    window.addEventListener('focus', focus)
    return () => { ++epoch.current; clearInterval(t); window.removeEventListener('focus', focus) }
  }, [bolum, enabled, uid])
  return { ...data, hata, yuk, yenile }
}
export const hatNo = s => /^\s*([12])(?:\s|\.|$)/.exec(String(s ?? ''))?.[1] || ''
export function emirHatti(e, bolum) {
  if (!e) return ''
  if (bolum === 'ayristirma') return hatNo(e.ayristirma_hatti) ? `${hatNo(e.ayristirma_hatti)}. HAT` : ''
  const x = hatNo(e.extruder_hatti), y = hatNo(e.yikama_hatti)
  return x && y ? `${x}.EXTRUDER / ${y}.YIKAMA` : ''
}
export const emirLot = (e, bolum) => String((bolum === 'ayristirma' ? e?.ayristirma_lot_no : e?.uretim_lot_no) ?? '').trim()
export function emirCoz(emirler, bolum, hat) {
  if (emirler.length === 1) return emirler[0]
  if (!hat) return null
  const eslesen = emirler.filter(e => emirHatti(e, bolum) === hat)
  return eslesen.length === 1 ? eslesen[0] : null
}
export function emirHatasi(g, e, bolum) {
  if (g.hata) return `İş emri okunamadı: ${g.hata}`
  if (g.yuk) return 'İş emri yükleniyor…'
  if (!g.emirler.length) return 'Bu üretim günü için uygun iş emri yok.'
  if (!e) return 'Birden fazla iş emri var. Hattı seçin; aynı hatta birden fazla emir varsa amire bildirin.'
  if (!emirLot(e, bolum)) return 'İş emrinde LOT numarası eksik. Amire bildirin.'
  if (!emirHatti(e, bolum)) return 'İş emrinde hat bilgisi eksik veya geçersiz. Amire bildirin.'
  return ''
}
export function emirKimlikUyumlu(f, e, bolum, olcumVar, lotAlani) {
  if (!e || !f) return false
  if (f.is_emri_id != null && String(f.is_emri_id) !== String(e.id)) return !olcumVar
  if (olcumVar) {
    if (String(f.is_emri_no || '').trim() !== String(e.is_emri_no || '').trim() || f.tarih !== e.tarih) return false
    if (f[lotAlani] && String(f[lotAlani]).trim() !== emirLot(e, bolum)) return false
  }
  return true
}
// İş emri değişmişse eski taslağı başka işe taşımadan durdur.
const kanonik = v => Array.isArray(v) ? v.map(kanonik) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,kanonik(v[k])])) : v
export async function emirGuncelDogrula(bolum, e, gun) {
  const d = await gunlukIsEmriOku(bolum)
  const yeni = d.emirler.find(x => String(x.id) === String(e?.id))
  if (d.gun !== gun || !yeni || JSON.stringify(kanonik(yeni)) !== JSON.stringify(kanonik(e))) throw Error('İş emri veya üretim günü değişti. Ekranı yenileyip bilgileri kontrol edin.')
  if (!emirLot(yeni, bolum) || !emirHatti(yeni, bolum)) throw Error('İş emri bilgileri eksik.')
}
export function GunlukEmirBilgisi({ g, emir, bolum, hat, setHat, hata, locked = false }) {
  const hatlar = [...new Set(g.emirler.map(e => emirHatti(e, bolum)).filter(Boolean))]
  return <section style={{border:'1px solid #a7d7b7',background:'#f0fdf4',borderRadius:9,padding:10,margin:'8px 0',display:'grid',gap:6,color:'#14532d'}}>
    <strong>Günlük iş emri · {g.gun || '—'}</strong>
    {g.emirler.length > 1 && <label>Çalışılan hat <select value={hat} disabled={locked} onChange={e=>setHat(e.target.value)}><option value="">Hat seçiniz</option>{hatlar.map(h=><option key={h}>{h}</option>)}</select></label>}
    <div>İş emri: <strong>{emir?.is_emri_no || '—'}</strong> · LOT: <strong>{emirLot(emir,bolum) || '—'}</strong></div>
    {emir && <div>{emirHatti(emir,bolum) || '—'} · Stok: {(bolum==='ayristirma'?emir.stok_bolgesi_ayristirma:emir.stok_bolgesi_uretim) || '—'}{(bolum==='ayristirma'?emir.ayristirma_kapasitesi:emir.uretim_kapasitesi) ? ` · Hedef kapasite: ${bolum==='ayristirma'?emir.ayristirma_kapasitesi:emir.uretim_kapasitesi}` : ''}</div>}
    {hata && <p role="alert" style={{margin:0,color:'#9b1c1c'}}>{hata}</p>}
    <button type="button" onClick={g.yenile} disabled={locked || g.yuk} style={{justifySelf:'start'}}>İş emrini yenile</button>
  </section>
}
