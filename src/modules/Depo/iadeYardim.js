// V8I: İade paneli için saf yardımcılar (test edilebilir).

export function iadeDurumEtiketi(r) {
  if (!r) return ''
  return {
    KARAR_BEKLIYOR: 'Kalite kararı bekliyor',
    KARANTINA: 'Karar: Karantina',
    NORMAL_STOK: 'Karar: Normal stok',
    AGROMEL: 'Karar: Agromelden besleme'
  }[r.durum] || r.durum
}

// Yarım iade kilosu: sayı, 0'dan büyük, satılan kilodan önceki iadeler düşülünce kalanı aşmaz.
export function iadeKgGecerli(deger, satilanKg, oncekiKg = 0) {
  const s = String(deger ?? '').trim().replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(s)) return false
  const n = Number(s), kalan = Number(satilanKg) - Number(oncekiKg || 0)
  return n > 0 && Number.isFinite(kalan) && n <= kalan + 1e-9
}

// Depo için sıradaki fiziksel adım (karar sonrası, tamamlanmadıysa).
export function iadeAdimi(r) {
  if (!r || r.aksiyon_tamam) return ''
  if (r.durum === 'KARAR_BEKLIYOR') return 'Kalite kararı bekleniyor. Ürün karantina alanında beklesin.'
  if (r.durum === 'KARANTINA') return 'Depo: Ürünü karantina alanına alın, sonra "Tamamlandı" deyin.'
  if (r.durum === 'NORMAL_STOK') return 'Depo: Ürünü normal stok bölgesine taşıyın, sonra "Tamamlandı" deyin.'
  if (r.durum === 'AGROMEL') return "Depo: Ürünü Agromel beslemesine ayırın, sonra \"Tamamlandı\" deyin."
  return ''
}
