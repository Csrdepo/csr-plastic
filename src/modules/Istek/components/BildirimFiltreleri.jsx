import { BASVURU_TURLERI } from '../data/basvuruTurleri'

export default function BildirimFiltreleri({
  filtre,
  setFiltre,
  adminMi,
  durumFiltre,
  setDurumFiltre,
  durumlar,
  alanStili,
}) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <select
        value={filtre}
        onChange={(e) => setFiltre(e.target.value)}
        style={{ ...alanStili, width: 'auto', minWidth: 115 }}
      >
        <option value="Tümü">Tüm Türler</option>
        <option value="İstek">İstek (Eski kayıtlar)</option>
        <option value="Şikâyet">Şikâyet (Eski kayıtlar)</option>
        {BASVURU_TURLERI.map((t) => (
          <option key={t.ad} value={t.ad}>{t.ad}</option>
        ))}
      </select>

      {adminMi && (
        <select
          value={durumFiltre}
          onChange={(e) => setDurumFiltre(e.target.value)}
          style={{ ...alanStili, width: 'auto', minWidth: 130 }}
        >
          <option value="Tümü">Tüm Durumlar</option>
          {durumlar.map((d) => <option key={d}>{d}</option>)}
        </select>
      )}
    </div>
  )
}
