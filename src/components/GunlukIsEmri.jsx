import { emirHatti, emirLot } from './gunlukEmirKurallari.js'

export function GunlukEmirBilgisi({ g, emir, bolum, hat, setHat, hata, locked = false }) {
  const hatlar = [...new Set(g.emirler.map(e => emirHatti(e, bolum)).filter(Boolean))]
  return <section style={{border:'1px solid #a7d7b7',background:'#f0fdf4',borderRadius:9,padding:10,margin:'8px 0',display:'grid',gap:6,color:'#14532d'}}>
    <strong>Günlük iş emri · {g.gun || '—'}</strong>
    {g.emirler.length > 1 && <label>Çalışılan hat <select value={hat} disabled={locked} onChange={e=>setHat(e.target.value)}><option value="">Hat seçiniz</option>{hatlar.map(h=><option key={h}>{h}</option>)}</select></label>}
    <div>İş emri: <strong>{emir?.is_emri_no || '—'}</strong> · LOT: <strong>{emirLot(emir,bolum) || '—'}</strong></div>
    {emir && <div>{emirHatti(emir,bolum) || '—'} · Stok: {(bolum==='ayristirma'?emir.stok_bolgesi_ayristirma:emir.stok_bolgesi_uretim) || '—'}{(bolum==='ayristirma'?emir.ayristirma_kapasitesi:emir.uretim_kapasitesi) ? ` · Hedef kapasite: ${bolum==='ayristirma'?emir.ayristirma_kapasitesi:emir.uretim_kapasitesi}` : ''}</div>}
    {emir && bolum === 'uretim' && (
      <div>
        Lazer: <strong>{emir.lazer_filtre_elek_tipi || '—'}</strong> · Mesh: <strong>{emir.mesh_filtre_elek_tipi || '—'}</strong>
      </div>
    )}
    {hata && <p role="alert" style={{margin:0,color:'#9b1c1c'}}>{hata}</p>}
    <button type="button" onClick={g.yenile} disabled={locked || g.yuk} style={{justifySelf:'start'}}>İş emrini yenile</button>
  </section>
}
