import BasvuruTurleri from './BasvuruTurleri'
import { FormBaslik } from '../../../formlar/FormBaslik.jsx'

export default function BildirimFormu({
  kartStili,
  alanStili,
  tur,
  setTur,
  konu,
  setKonu,
  aciklama,
  setAciklama,
  bildirimGonder,
  gonderiliyor,
  mesaj,
  ekKart,
}) {
  return (
    <div style={kartStili}>
      <FormBaslik no="YNT.FR.004" />
      <h2 style={{ fontSize: 19, marginTop: 0, color: '#1f2937' }}>
        + Yeni Bildirim Oluştur
      </h2>

      <form onSubmit={bildirimGonder}>
        <label style={{ display: 'block', fontWeight: 600, marginBottom: 9 }}>
          Bildirim Türü
        </label>

        <BasvuruTurleri
          seciliTur={tur}
          onSecim={setTur}
          ekKart={ekKart}
        />

        <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>
          Konu
        </label>
        <input
          value={konu}
          onChange={(e) => setKonu(e.target.value)}
          placeholder="Bildirim konusunu yazın"
          maxLength={120}
          style={{ ...alanStili, marginBottom: 16 }}
        />

        <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>
          Açıklama
        </label>
        <textarea
          value={aciklama}
          onChange={(e) => setAciklama(e.target.value)}
          placeholder="Bildirim detaylarını buraya yazın..."
          rows={5}
          maxLength={2000}
          style={{ ...alanStili, resize: 'vertical', marginBottom: 14 }}
        />

        {mesaj && (
          <p style={{
            color: mesaj.includes('başarıyla') ? '#059669' : '#dc2626',
            fontSize: 14,
            fontWeight: 600,
            overflowWrap: 'anywhere',
          }}>
            {mesaj}
          </p>
        )}

        <button
          type="submit"
          disabled={gonderiliyor}
          style={{
            background: gonderiliyor ? '#9ca3af' : '#6d28d9',
            color: '#fff',
            border: 'none',
            borderRadius: 9,
            padding: '13px 22px',
            fontWeight: 700,
            cursor: gonderiliyor ? 'wait' : 'pointer',
            width: '100%',
          }}
        >
          {gonderiliyor ? 'Kaydediliyor...' : 'Bildirimi Gönder'}
        </button>
      </form>
    </div>
  )
}
