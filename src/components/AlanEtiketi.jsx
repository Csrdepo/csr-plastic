export default function AlanEtiketi({ ikon, baslik, ozelRozet }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#14532d', fontWeight: 700, fontSize: '12px', letterSpacing: '0.3px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '6px', backgroundColor: '#dcfce7', color: '#15803d', fontSize: '12px' }}>
          {ikon}
        </span>
        <span>{baslik}</span>
      </span>
      {ozelRozet && (
        <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#e0e7ff', color: '#3730a3' }}>
          {ozelRozet}
        </span>
      )}
    </div>
  )
}
