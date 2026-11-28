export default function AyristirmaPage({ geri }) {
  return (
    <main style={{ maxWidth: 900, margin: '20px auto', padding: 16, fontFamily: 'system-ui', color: '#1f2937' }}>
      <button onClick={geri} style={{ padding: '10px 14px', border: 0, borderRadius: 10, cursor: 'pointer', marginBottom: 16 }}>← Bölüm seçimine dön</button>
      <h2>Ayrıştırma</h2>
      <p>Bu bölümün kayıt ve veri akışı mevcut kaynak kodda henüz tamamlanmamış. Mevcut veritabanı şeması doğrulanmadan yeni kayıt işlemi eklenmedi.</p>
    </main>
  )
}
