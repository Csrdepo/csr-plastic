// BigBag dolum formları (V8G4): form adları, numaraları ve durum etiketleri.
export const FORM_BILGI = {
  SILO: { no: 'ÜRT.FR.014', ad: 'Homojenizasyon Silosu BigBag Dolum Formu', kisa: 'Silo BigBag' },
  DOLUM: { no: 'ÜRT.FR.015', ad: 'Dolum İstasyonu BigBag Dolum Formu', kisa: 'Dolum istasyonu BigBag' },
}
export const DURUM = { BEKLIYOR: 'Onay bekliyor', ONAYLANDI: 'Onaylandı', DEGISTI: 'Onaydan sonra değişti' }
export const bekliyorMu = f => f && f.durum !== 'ONAYLANDI'
export const bekleyenSayisi = l => (Array.isArray(l) ? l : []).filter(bekliyorMu).length
export const gunYaz = g => g ? String(g).slice(0, 10).split('-').reverse().join('.') : '—'
export const formBasligi = f => `${FORM_BILGI[f.form]?.kisa || f.form} · ${gunYaz(f.uretim_gunu)}${Number(f.vardiya) ? ` · ${f.vardiya}. vardiya` : ' · günlük'}`
export const kgYaz = v => v == null ? '—' : Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 3 })
// Formu dolduranlar: satırlardaki operatörler, tekrarsız, ilk görünme sırasıyla.
export const dolduranlar = satirlar => [...new Set((satirlar || []).map(s => s.operator).filter(Boolean))]
export const anahtar = f => `${f.form}|${String(f.uretim_gunu).slice(0, 10)}|${Number(f.vardiya)}`
