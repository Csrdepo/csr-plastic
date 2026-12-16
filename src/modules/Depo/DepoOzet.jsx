// Depo ana sayfası özeti: tek stok kartı, depodaki ürünler (çubuk), durum dağılımı (tek şerit).
const kgYaz = n => `${Math.round(Number(n || 0)).toLocaleString('tr-TR')} kg`
const DURUM_AD = { 'DEPO SEVK': 'Depoda', SATILDI: 'Satılan', 'AGROMELDEN BESLEME': 'Agromelden beslenen', KARANTINA: 'Karantina' }
const kart = { backgroundColor: 'white', padding: 16, borderRadius: 16, border: '1px solid #bbf7d0', boxShadow: '0 4px 14px -6px rgba(22,163,74,.15)' }

export default function DepoOzet({ depoStok, toplamDepoKg, durumPastaVerisi, git, urunRengiGetir, kodNormalize }) {
  const gruplar = Object.values(depoStok.reduce((acc, k) => {
    const kod = kodNormalize(k.urun_kodu) || 'Diğer'
    acc[kod] = acc[kod] || { kod, adet: 0, kg: 0, renk: urunRengiGetir(kod) }
    acc[kod].adet += 1; acc[kod].kg += Number(k.miktar || 0)
    return acc
  }, {})).sort((a, b) => b.kg - a.kg)
  const enBuyuk = Math.max(1, ...gruplar.map(g => g.kg))
  const durumToplam = durumPastaVerisi.reduce((t, d) => t + d.value, 0)

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <button type="button" onClick={() => git({ tip: 'durum', deger: 'DEPO SEVK' })} style={{ ...kart, textAlign: 'left', cursor: 'pointer', borderLeft: '6px solid #15803d', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <span>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569' }}>Depodaki stok</span>
        <span style={{ display: 'block', fontSize: 30, fontWeight: 800, color: '#14532d', lineHeight: 1.15 }}>{kgYaz(toplamDepoKg)}</span>
        <span style={{ fontSize: 14, color: '#15803d', fontWeight: 700 }}>{depoStok.length} BigBag</span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 700, color: '#15803d' }}>Listeye git ›</span>
    </button>

    <div style={kart}>
      <div style={{ fontSize: 14, fontWeight: 800, color: '#14532d', marginBottom: 6 }}>Depodaki ürünler</div>
      {!gruplar.length && <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>Depoda BigBag yok.</p>}
      {gruplar.map(g => <button key={g.kod} type="button" onClick={() => git({ tip: 'urun', deger: g.kod })} style={{
        display: 'grid', gridTemplateColumns: '110px 1fr auto', alignItems: 'center', gap: 10, padding: '10px 4px', width: '100%',
        border: 'none', borderBottom: '1px solid #f1f5f9', background: 'transparent', cursor: 'pointer', textAlign: 'left'
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
          <span style={{ width: 10, height: 10, borderRadius: 999, background: g.renk, flex: 'none' }} />{g.kod}
        </span>
        <span style={{ height: 8, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${Math.max(4, g.kg / enBuyuk * 100)}%`, background: g.renk, borderRadius: 999 }} />
        </span>
        <span style={{ fontSize: 13, whiteSpace: 'nowrap', color: '#0f172a' }}><b>{g.adet}</b> BigBag · <span style={{ color: '#64748b' }}>{kgYaz(g.kg)}</span> ›</span>
      </button>)}
    </div>

    {durumToplam > 0 && <div style={kart}>
      <div style={{ fontSize: 14, fontWeight: 800, color: '#14532d', marginBottom: 10 }}>Tüm kayıtların durumu</div>
      <div style={{ display: 'flex', height: 14, borderRadius: 999, overflow: 'hidden', background: '#f1f5f9' }} role="img" aria-label="Durum dağılımı">
        {durumPastaVerisi.map(d => <span key={d.name} style={{ width: `${d.value / durumToplam * 100}%`, background: d.color }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6, marginTop: 10 }}>
        {durumPastaVerisi.map(d => <button key={d.name} type="button" onClick={() => git({ tip: 'durum', deger: d.name })} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 4px', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', fontSize: 13, color: '#0f172a' }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: d.color, flex: 'none' }} />
          <span><b>{DURUM_AD[d.name] || d.name}</b> · {d.adet} BigBag<br /><span style={{ color: '#64748b', fontSize: 12 }}>{kgYaz(d.value)} · %{Math.round(d.value / durumToplam * 100)}</span></span>
        </button>)}
      </div>
    </div>}
  </div>
}
