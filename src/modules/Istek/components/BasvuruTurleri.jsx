import { BASVURU_TURLERI } from '../data/basvuruTurleri'

// ekKart: tür seçmeyen, kendi formunu açan ek kart (ör. Uygunsuzluk Formu KYS.FR.010).
export default function BasvuruTurleri({ seciliTur, onSecim, ekKart }) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
      gap: 12,
      marginBottom: 20,
    }}>
      {BASVURU_TURLERI.map((secenek) => {
        const secili = seciliTur === secenek.ad

        return (
          <button
            key={secenek.ad}
            type="button"
            onClick={() => onSecim(secenek.ad)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              textAlign: 'left',
              gap: 7,
              minHeight: 112,
              padding: 14,
              borderRadius: 11,
              border: `2px solid ${secili ? secenek.renk : '#e5e7eb'}`,
              background: secili ? `${secenek.renk}12` : '#fff',
              color: '#1f2937',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{
              fontSize: 21,
            }}>
              {secenek.ikon}
            </span>

            <strong style={{
              color: secenek.renk,
              fontSize: 14,
            }}>
              {secenek.ad}
            </strong>

            <span style={{
              color: '#6b7280',
              fontSize: 12,
              lineHeight: 1.45,
              fontWeight: 400,
            }}>
              {secenek.aciklama}
            </span>

            {secili && (
              <span style={{
                color: secenek.renk,
                fontSize: 11,
                fontWeight: 700,
              }}>
                ✓ Seçildi
              </span>
            )}
          </button>
        )
      })}
      {ekKart && (
        <button
          type="button"
          onClick={ekKart.onClick}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            textAlign: 'left',
            gap: 7,
            minHeight: 112,
            padding: 14,
            borderRadius: 11,
            border: `2px solid ${ekKart.sayi > 0 ? ekKart.renk : '#e5e7eb'}`,
            background: '#fff',
            color: '#1f2937',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: 21 }}>{ekKart.ikon}</span>
          <strong style={{ color: ekKart.renk, fontSize: 14 }}>{ekKart.ad}</strong>
          <span style={{ color: '#6b7280', fontSize: 12, lineHeight: 1.45, fontWeight: 400 }}>{ekKart.aciklama}</span>
          <span style={{ color: ekKart.renk, fontSize: 11, fontWeight: 700 }}>
            {ekKart.sayi > 0 ? `${ekKart.sayi} bekleyen form · Aç →` : 'Formu aç →'}
          </span>
        </button>
      )}
    </div>
  )
}
