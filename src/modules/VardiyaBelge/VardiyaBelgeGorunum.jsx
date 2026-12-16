import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { turAdi as hareketAdi, malzemeAdi } from '../Forklift/hareketKurallari.js'
import { BELGE_TURLERI, forkliftBolumle, vardiyaAdi, gunYaz, revYaz, saat, zaman, sayi, toplamKg } from './vardiyaBelge.js'
import { gunlukNoYaz } from '../../components/bigbagNo.js'

// V8N: Bir vardiya belgesinin kâğıt form görünümü (onay ekranında canlı, arşivde onaylı kopya).
const S = {
  tablo: { width: '100%', borderCollapse: 'collapse', fontSize: 12 },
  th: { border: '1px solid #cbd5e1', padding: '4px 5px', background: '#f1f5f9', textAlign: 'left', whiteSpace: 'nowrap' },
  td: { border: '1px solid #cbd5e1', padding: '4px 5px', textAlign: 'left', verticalAlign: 'top' },
  bilgi: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '4px 12px', fontSize: 13, margin: '8px 0 12px' },
}

function Tablo({ basliklar, satirlar }) {
  return <div style={{ overflowX: 'auto' }}><table style={S.tablo}>
    <thead><tr>{basliklar.map(b => <th key={b} style={S.th}>{b}</th>)}</tr></thead>
    <tbody>{satirlar}</tbody>
  </table></div>
}

function ForkliftTablo({ satirlar }) {
  return <Tablo basliklar={['Saat', 'İşlem', 'Malzeme', 'Balya', 'Kg', 'Nereden', 'Nereye', 'İş emri', 'Forklift', 'Yapan']}
    satirlar={satirlar.map(r => <tr key={r.id}>
      <td style={S.td}>{saat(r.zaman)}</td>
      <td style={S.td}>{hareketAdi(r.tur)}{r.gerekce ? <small style={{ display: 'block', color: '#64748b' }}>{r.gerekce}</small> : null}</td>
      <td style={S.td}>{malzemeAdi(r.malzeme)}{r.daginik ? ' (dağınık)' : ''}</td>
      <td style={S.td}>{sayi(r.balya)}</td>
      <td style={S.td}>{sayi(r.kg)}</td>
      <td style={S.td}>{r.kaynak || '—'}</td>
      <td style={S.td}>{r.hedef || '—'}</td>
      <td style={S.td}>{r.is_emri || '—'}</td>
      <td style={S.td}>{r.forklift || '—'}</td>
      <td style={S.td}>{r.yapan || '—'}</td>
    </tr>)} />
}

function TeslimTablo({ satirlar }) {
  return <Tablo basliklar={['Teslim saati', 'Seri no', 'Ürün', 'Kg', 'Hat / kaynak', 'İş emri', 'Üretim', 'Teslim eden', 'Teslim alan']}
    satirlar={satirlar.map(r => <tr key={r.id} style={r.iptal ? { textDecoration: 'line-through', color: '#94a3b8' } : undefined}>
      <td style={S.td}>{saat(r.teslim_zamani)}</td>
      <td style={S.td}>{r.seri_no}{r.iptal ? ' (iptal)' : ''}</td>
      <td style={S.td}>{r.urun_kodu || '—'}</td>
      <td style={S.td}>{sayi(r.kg)}</td>
      <td style={S.td}>{r.hat || r.kaynak || '—'}</td>
      <td style={S.td}>{r.is_emri || '—'}</td>
      <td style={S.td}>{gunYaz(r.uretim_gunu)}{r.uretim_vardiya ? ` · ${r.uretim_vardiya}. v.` : ''}</td>
      <td style={S.td}>{r.operator || '—'}</td>
      <td style={S.td}>{r.teslim_alan || '—'}</td>
    </tr>)} />
}

function StokTablo({ satirlar }) {
  return <Tablo basliklar={['Kayıt saati', 'Seri no', 'Günlük no · kaynak', 'Ürün', 'Kg', 'Üretim tarihi', 'İş emri', 'Hat / kaynak', 'Filtre']}
    satirlar={satirlar.map(r => <tr key={r.id} style={r.iptal ? { textDecoration: 'line-through', color: '#94a3b8' } : undefined}>
      <td style={S.td}>{saat(r.kayit_zamani)}</td>
      <td style={S.td}><b>{r.seri_no}</b>{r.iptal ? ' (iptal)' : ''}</td>
      <td style={S.td}>{r.bigbag_no != null ? gunlukNoYaz(r.bigbag_no, r.kaynak) : '—'}</td>
      <td style={S.td}>{r.urun_kodu || '—'}</td>
      <td style={S.td}>{sayi(r.kg)}</td>
      <td style={S.td}>{gunYaz(r.uretim_tarihi)}</td>
      <td style={S.td}>{r.is_emri || '—'}</td>
      <td style={S.td}>{r.hat || r.kaynak || '—'}</td>
      <td style={S.td}>{[r.back_flush, r.lazer_filtre].filter(Boolean).join(' · ') || '—'}</td>
    </tr>)} />
}

function UstBilgi({ belge, onay }) {
  return <div style={S.bilgi}>
    <span><b>Tarih:</b> {gunYaz(belge.uretim_gunu)}</span>
    <span><b>Vardiya:</b> {vardiyaAdi(belge.vardiya)}</span>
    <span><b>Kayıt sayısı:</b> {(belge.satirlar || []).length}</span>
    {onay
      ? <><span><b>Onaylayan:</b> {belge.onaylayan}</span><span><b>Onay zamanı:</b> {zaman(belge.onay_zamani)}</span><span><b>Belge revizyonu:</b> {revYaz(belge.revizyon)}</span></>
      : <span><b>Durum:</b> {BELGE_TURLERI[belge.tur]?.onaylayan || 'Amir'} onayı bekliyor</span>}
  </div>
}

export default function VardiyaBelgeGorunum({ belge, onay = false }) {
  const satirlar = Array.isArray(belge?.satirlar) ? belge.satirlar : []
  if (!belge) return null
  if (belge.tur === 'FORKLIFT_TASIMA') {
    const bolumler = forkliftBolumle(satirlar)
    return <div className="csr-vb-belge">
      {bolumler.length === 0 && <><FormBaslik no="ÜRT.FR.012" ad="Forklift Taşıma Formu" /><UstBilgi belge={belge} onay={onay} /><p>Bu vardiyada forklift hareketi kalmadı.</p></>}
      {bolumler.map((b, i) => <section key={b.ad} style={{ breakInside: 'avoid', marginBottom: 18, ...(i > 0 ? { breakBefore: 'auto' } : {}) }}>
        {b.no ? <FormBaslik no={b.no} /> : <h3 style={{ margin: '6px 0' }}>{b.ad}</h3>}
        <UstBilgi belge={{ ...belge, satirlar: b.satirlar }} onay={onay} />
        <ForkliftTablo satirlar={b.satirlar} />
      </section>)}
    </div>
  }
  const no = BELGE_TURLERI[belge.tur]?.no
  return <div className="csr-vb-belge">
    {no && <FormBaslik no={no} />}
    <UstBilgi belge={belge} onay={onay} />
    {satirlar.length === 0 ? <p>Bu vardiyada kayıt kalmadı.</p>
      : belge.tur === 'BIGBAG_TESLIM' ? <TeslimTablo satirlar={satirlar} /> : <StokTablo satirlar={satirlar} />}
    {satirlar.length > 0 && <p style={{ fontSize: 13, marginTop: 6 }}><b>Toplam:</b> {satirlar.filter(r => !r.iptal).length} BigBag · {sayi(toplamKg(satirlar))} kg</p>}
  </div>
}
