export const BAKIM_FURKAN_UID = 'd4e56f50-9300-498a-acfa-3914afbcd7ca'
export const BAKIM_EKIP_UID = ['ceec23cf-ce07-4061-b381-7f30167ca16f', '8ce06ea8-7278-43aa-97c9-5ae5dd21a261', BAKIM_FURKAN_UID]
export const bakimEkipUyesi = (user, ozet, rol) => BAKIM_EKIP_UID.includes(user?.id) || (!!user?.id && rol === 'sistem_sahibi' && ['Evet','Tüm yetkiler'].includes(ozet?.['Rol yönetimi']))

export const BAKIM_ADMIN_UID = 'f64098e8-ab1a-4500-9b50-e867b80567ea'
export const BAKIM_PERSONELLER = [
  { id: 'ceec23cf-ce07-4061-b381-7f30167ca16f', ad: 'Fatih Maden' },
  { id: '8ce06ea8-7278-43aa-97c9-5ae5dd21a261', ad: 'Halef Tiftikçi' },
  { id: BAKIM_FURKAN_UID, ad: 'Furkan Hünerli' }
]
export const bakimAtamaYetkisi = user => [BAKIM_ADMIN_UID, BAKIM_FURKAN_UID].includes(user?.id)
export const bakimYenidenAcabilir = (user, ariza) => ariza?.durum === 'Kapandı' && (bakimAtamaYetkisi(user) || (BAKIM_EKIP_UID.includes(user?.id) && !!user?.email && ariza.kapatan_email?.toLowerCase() === user.email.toLowerCase()))

// Gunluk bakim: gercek isi yapan ile kaydi giren ayri tutulur.
export const bakimBugun = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const val = type => parts.find(p => p.type === type)?.value
  return `${val('year')}-${val('month')}-${val('day')}`
}
const BAKIM_EKIP_EMAIL = ['fatih@csrplastic.com', 'halef@csrplastic.com', 'furkan@csrplastic.com']
export const bakimGunlukYazabilir = user => BAKIM_EKIP_UID.includes(user?.id)
export const bakimGunlukYonetebilir = user => user?.id === BAKIM_FURKAN_UID
export const bakimGunlukDuzenleyebilir = (user, row) => bakimGunlukYonetebilir(user) && (row?.yapan_personel_id ? BAKIM_EKIP_UID.includes(row.yapan_personel_id) : BAKIM_EKIP_EMAIL.includes((row?.ekleyen_email || '').toLowerCase()))
export const bakimYapanAdi = row => BAKIM_PERSONELLER.find(p => p.id === row?.yapan_personel_id)?.ad || row?.ekleyen || row?.ekleyen_email || 'Belirtilmemiş'
export const bakimGunlukTarih = row => row?.bakim_tarihi || (row?.created_at && Number.isFinite(Date.parse(row.created_at)) ? bakimBugun(new Date(row.created_at)) : '')
