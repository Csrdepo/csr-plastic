export default function AdminSekmeler({
  adminSekme,
  setAdminSekme,
  setDurumFiltre,
  gelenSayisi,
  arsivSayisi,
}) {
  return (
    <div style={{
      display: 'flex',
      gap: 10,
      marginTop: 18,
      marginBottom: 16,
      flexWrap: 'wrap',
    }}>
      <button
        type="button"
        onClick={() => {
          setAdminSekme('gelen')
          setDurumFiltre('Tümü')
        }}
        style={{
          flex: 1,
          minWidth: 150,
          padding: 13,
          borderRadius: 9,
          border: adminSekme === 'gelen' ? '2px solid #2563eb' : '1px solid #e5e7eb',
          background: adminSekme === 'gelen' ? '#eff6ff' : '#fff',
          color: adminSekme === 'gelen' ? '#1d4ed8' : '#374151',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        📥 Gelen Bildirimler ({gelenSayisi})
      </button>

      <button
        type="button"
        onClick={() => {
          setAdminSekme('arsiv')
          setDurumFiltre('Tümü')
        }}
        style={{
          flex: 1,
          minWidth: 150,
          padding: 13,
          borderRadius: 9,
          border: adminSekme === 'arsiv' ? '2px solid #059669' : '1px solid #e5e7eb',
          background: adminSekme === 'arsiv' ? '#ecfdf5' : '#fff',
          color: adminSekme === 'arsiv' ? '#047857' : '#374151',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        📁 Kapanan Bildirimler ({arsivSayisi})
      </button>
    </div>
  )
}
