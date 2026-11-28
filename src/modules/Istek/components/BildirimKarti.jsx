export default function BildirimKarti({
  bildirim,
  adminMi,
  renkler,
  durumlar,
  islemdekiId,
  cevapTaslaklari,
  setCevapTaslaklari,
  acikBildirimler,
  setAcikBildirimler,
  durumGuncelle,
  cevapKaydet,
  alanStili,
}) {
  return (
    <div
      style={{
        border: '1px solid #e5e7eb',
        borderRadius: 11,
        padding: 15,
      }}
    >
      {adminMi && bildirim.admin_cevap && (
        <button
          type="button"
          onClick={() => setAcikBildirimler((onceki) => ({
            ...onceki,
            [bildirim.id]: !onceki[bildirim.id],
          }))}
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            padding: '11px 13px',
            border: '1px solid #d1d5db',
            borderRadius: 8,
            background: '#f8fafc',
            cursor: 'pointer',
            textAlign: 'left',
            marginBottom: acikBildirimler[bildirim.id] ? 12 : 0,
          }}
        >
          <span style={{ minWidth: 0 }}>
            <strong>{bildirim.konu}</strong>
            <span style={{
              display: 'block',
              color: '#64748b',
              fontSize: 12,
              marginTop: 3,
            }}>
              {bildirim.user_name || bildirim.user_email} · {bildirim.durum}
            </span>
          </span>
          <strong style={{ color: '#0f766e', whiteSpace: 'nowrap' }}>
            {acikBildirimler[bildirim.id] ? 'Daralt ▲' : 'Ayrıntıları aç ▼'}
          </strong>
        </button>
      )}

      {(!adminMi || !bildirim.admin_cevap || acikBildirimler[bildirim.id]) && (
        <>
          <div style={{
            background: '#f0fdfa',
            padding: 10,
            borderRadius: 8,
            marginBottom: 12,
            fontSize: 13,
          }}>
            <strong>Gönderen:</strong> {bildirim.user_name || 'Belirtilmemiş'}
            <br />
            <strong>E-posta:</strong> {bildirim.user_email}
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}>
            <strong>{bildirim.konu}</strong>
            <span style={{
              color: renkler[bildirim.tur],
              fontWeight: 700,
              fontSize: 13,
            }}>
              {bildirim.tur}
            </span>
          </div>

          <p style={{
            whiteSpace: 'pre-wrap',
            lineHeight: 1.5,
            fontSize: 14,
          }}>
            {bildirim.aciklama}
          </p>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            color: '#6b7280',
            fontSize: 12,
            marginBottom: 12,
          }}>
            <span>
              {bildirim.created_at && !Number.isNaN(Date.parse(bildirim.created_at)) ? new Date(bildirim.created_at).toLocaleString('tr-TR') : 'Tarih bilgisi yok'}
            </span>
            {!adminMi && <span>Durum: {bildirim.durum}</span>}
          </div>

          {adminMi && (
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 9,
              padding: 12,
              marginTop: 10,
            }}>
              <label style={{
                display: 'block',
                fontWeight: 700,
                fontSize: 13,
                marginBottom: 8,
              }}>
                Bildirim Durumu
              </label>

              <select
                value={bildirim.durum || 'Alındı'}
                disabled={islemdekiId === bildirim.id}
                onChange={(e) => durumGuncelle(bildirim, e.target.value)}
                style={{ ...alanStili, marginBottom: 14 }}
              >
                {durumlar.map((d) => <option key={d}>{d}</option>)}
              </select>

              <label style={{
                display: 'block',
                fontWeight: 700,
                fontSize: 13,
                marginBottom: 8,
              }}>
                Başvuru Yanıtı
              </label>

              {bildirim.admin_cevap && (
                <div style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 10,
                  fontSize: 13,
                }}>
                  <strong>Kaydedilmiş cevap:</strong>
                  <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                    {bildirim.admin_cevap}
                  </p>
                </div>
              )}

              <textarea
                value={cevapTaslaklari[bildirim.id] || ''}
                onChange={(e) => setCevapTaslaklari((onceki) => ({
                  ...onceki,
                  [bildirim.id]: e.target.value,
                }))}
                rows={3}
                maxLength={2000}
                placeholder="Başvuru yanıtını yazın..."
                style={{ ...alanStili, resize: 'vertical', marginBottom: 10 }}
              />

              <button
                type="button"
                disabled={islemdekiId === bildirim.id}
                onClick={() => cevapKaydet(bildirim)}
                style={{
                  width: '100%',
                  background: islemdekiId === bildirim.id ? '#9ca3af' : '#0f766e',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {islemdekiId === bildirim.id ? 'Kaydediliyor...' : 'Cevabı Kaydet'}
              </button>
            </div>
          )}

          {!adminMi && bildirim.admin_cevap && (
            <div style={{
              marginTop: 12,
              padding: 12,
              background: '#f0fdf4',
              borderRadius: 8,
              fontSize: 14,
            }}>
              <strong>Yönetici Cevabı:</strong>
              <p style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                {bildirim.admin_cevap}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
