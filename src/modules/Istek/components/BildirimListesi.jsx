import BildirimKarti from './BildirimKarti'

export default function BildirimListesi({
  yukleniyor,
  gorunenBildirimler,
  ...kartProps
}) {
  return (
    <>
      {yukleniyor ? (
        <p style={{ padding: 25, textAlign: 'center', color: '#6b7280' }}>
          Bildirimler yükleniyor...
        </p>
      ) : gorunenBildirimler.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '35px 10px',
          color: '#6b7280',
        }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>📬</div>
          <strong>Henüz bildirim bulunmuyor.</strong>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
          {gorunenBildirimler.map((bildirim) => (
            <BildirimKarti
              key={bildirim.id}
              bildirim={bildirim}
              {...kartProps}
            />
          ))}
        </div>
      )}
    </>
  )
}
