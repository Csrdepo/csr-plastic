export default function OzelGrafikTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  const veri = payload[0].payload
  const vurguRengi = veri.color || veri.renk || '#86efac'

  return (
    <div
      style={{
        backgroundColor: '#14532d',
        color: '#f0fdf4',
        padding: '10px 12px',
        borderRadius: '10px',
        boxShadow: '0 8px 20px rgba(20, 83, 45, 0.28)',
        fontSize: '12px',
        border: '1px solid #4ade80'
      }}
    >
      <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '4px', color: vurguRengi }}>
        {label || veri.name}
      </div>
      <div>
        Toplam: <b>{Number(veri.toplamKg ?? veri.value ?? 0).toLocaleString('tr-TR')} kg</b>
      </div>
      {typeof veri.adet === 'number' && (
        <div style={{ color: '#bbf7d0', marginTop: '2px' }}>Adet: {veri.adet} BigBag</div>
      )}
    </div>
  )
}
