import BildirimKarti from './BildirimKarti'
import KayitArsivi from '../../../components/KayitArsivi.jsx'

export default function BildirimListesi({
  arsivModu = false,
  yukleniyor,
  gorunenBildirimler,
  ...kartProps
}) {
  if (arsivModu && !yukleniyor) return <KayitArsivi records={gorunenBildirimler} getDate={b=>b.created_at} getGroup={b=>b.tur||''} groupLabel="Başvuru türü" searchText={b=>[b.user_name,b.user_email,b.konu,b.aciklama,b.admin_cevap,b.tur,b.durum].join(' ')} renderRecord={bildirim=><BildirimKarti bildirim={bildirim} {...kartProps}/>}/>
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
