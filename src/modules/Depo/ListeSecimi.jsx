import { useState } from 'react'

// BigBag Listesi giriş ekranı: sade durum kutuları + yalnız dolu ürünler (boşlar istenirse açılır).
const kgYaz = n => `${Math.round(Number(n || 0)).toLocaleString('tr-TR')} kg`

function DurumKutusu({ baslik, adet, kg, renk, zemin, onClick }) {
  return <button type="button" onClick={onClick} style={{
    textAlign: 'left', cursor: 'pointer', padding: '12px 14px', borderRadius: 12, border: '1px solid #e5e7eb',
    borderLeft: `5px solid ${renk}`, background: zemin, display: 'flex', flexDirection: 'column', gap: 2, minHeight: 78
  }}>
    <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>{baslik}</span>
    <span style={{ fontSize: 24, fontWeight: 800, color: renk, lineHeight: 1.1 }}>{adet}</span>
    <span style={{ fontSize: 12, color: '#64748b' }}>BigBag · {kgYaz(kg)}</span>
  </button>
}

export default function ListeSecimi({ depoStok, toplamDepoKg, satilanStok, toplamSatilanKg, agromelStok, toplamAgromelKg, karantinaStok, genelFiltreliKayitlar, toplamTumKg, tumUrunGruplari, sec }) {
  const [boslar, setBoslar] = useState(false)
  const dolu = tumUrunGruplari.filter(g => g.adet > 0).sort((a, b) => b.toplamKg - a.toplamKg)
  const bos = tumUrunGruplari.filter(g => !(g.adet > 0))
  const enBuyuk = Math.max(1, ...dolu.map(g => g.toplamKg))
  const karantinaKg = karantinaStok.reduce((t, x) => t + Number(x.miktar || 0), 0)

  return <div style={{ backgroundColor: 'white', padding: 16, borderRadius: 16, border: '1px solid #bbf7d0', boxShadow: '0 4px 14px -6px rgba(22,163,74,.15)' }}>
    <h3 style={{ margin: '0 0 12px', color: '#14532d', fontSize: 17 }}>Hangi liste?</h3>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 18 }}>
      <DurumKutusu baslik="Depoda" adet={depoStok.length} kg={toplamDepoKg} renk="#15803d" zemin="#f0fdf4" onClick={() => sec({ tip: 'durum', deger: 'DEPO SEVK' })} />
      <DurumKutusu baslik="Satılan" adet={satilanStok.length} kg={toplamSatilanKg} renk="#dc2626" zemin="#fef2f2" onClick={() => sec({ tip: 'durum', deger: 'SATILDI' })} />
      <DurumKutusu baslik="Agromelden beslenen" adet={agromelStok.length} kg={toplamAgromelKg} renk="#d97706" zemin="#fffbeb" onClick={() => sec({ tip: 'durum', deger: 'AGROMELDEN BESLEME' })} />
      {karantinaStok.length > 0 && <DurumKutusu baslik="Karantina (iade)" adet={karantinaStok.length} kg={karantinaKg} renk="#7c3aed" zemin="#f5f3ff" onClick={() => sec({ tip: 'durum', deger: 'KARANTINA' })} />}
      <DurumKutusu baslik="Tümü" adet={genelFiltreliKayitlar.length} kg={toplamTumKg} renk="#334155" zemin="#f8fafc" onClick={() => sec({ tip: 'durum', deger: 'TUMU' })} />
    </div>

    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
      <span style={{ fontSize: 13, fontWeight: 800, color: '#14532d' }}>Ürüne göre</span>
      <span style={{ fontSize: 11, color: '#64748b' }}>tüm durumlar dahil</span>
    </div>
    {!dolu.length && <p style={{ fontSize: 13, color: '#64748b' }}>Kayıtlı ürün yok.</p>}
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {dolu.map(g => <button key={g.kod} type="button" onClick={() => sec({ tip: 'urun', deger: g.kod })} style={{
        display: 'grid', gridTemplateColumns: '110px 1fr auto', alignItems: 'center', gap: 10, padding: '10px 4px',
        border: 'none', borderBottom: '1px solid #f1f5f9', background: 'transparent', cursor: 'pointer', textAlign: 'left'
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
          <span style={{ width: 10, height: 10, borderRadius: 999, background: g.renk, flex: 'none' }} />{g.kod}
        </span>
        <span style={{ height: 8, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${Math.max(4, (g.toplamKg / enBuyuk) * 100)}%`, background: g.renk, borderRadius: 999 }} />
        </span>
        <span style={{ fontSize: 13, color: '#0f172a', whiteSpace: 'nowrap' }}><b>{g.adet}</b> BigBag · <span style={{ color: '#64748b' }}>{kgYaz(g.toplamKg)}</span> ›</span>
      </button>)}
    </div>
    {bos.length > 0 && <div style={{ marginTop: 10 }}>
      <button type="button" onClick={() => setBoslar(v => !v)} style={{ border: 'none', background: 'none', color: '#15803d', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 4 }}>
        {boslar ? 'Kaydı olmayan ürünleri gizle' : `Kaydı olmayan ürünler (${bos.length}) ▾`}
      </button>
      {boslar && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {bos.map(g => <button key={g.kod} type="button" onClick={() => sec({ tip: 'urun', deger: g.kod })} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 999, border: '1px solid #e2e8f0', background: '#fff', fontSize: 12, color: '#64748b', cursor: 'pointer' }}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: g.renk }} />{g.kod}
        </button>)}
      </div>}
    </div>}
  </div>
}
