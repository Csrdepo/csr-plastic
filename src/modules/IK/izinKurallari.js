// İK.FR.004 İzin Talep Formu (V8G5): sabitler, doğrulama ve süre hesabı.
export const IZIN_TURLERI = [
  ['YILLIK', 'Yıllık'], ['UCRETSIZ', 'Ücretsiz'], ['RAPORLU', 'Raporlu (Sağlık)'], ['MAZERET', 'Mazeret'],
  ['DOGUM', 'Doğum'], ['BABALIK', 'Babalık'], ['EVLILIK', 'Evlilik'], ['OLUM', 'Ölüm'], ['DIGER', 'Diğer'],
]
export const EKLER = [['SAGLIK_RAPORU', 'Sağlık raporu'], ['RESMI_EVRAK', 'Resmi evrak'], ['DIGER', 'Diğer']]
export const DURUM = {
  ILK_ONAY: 'Yönetici onayı bekliyor', SON_ONAY: 'Mali ve İdari İşler onayı bekliyor',
  ONAYLANDI: 'Onaylandı', REDDEDILDI: 'Reddedildi', REVIZE: 'Revize edilecek',
}
export const ISLEM = {
  GONDERILDI: 'Gönderildi', YENIDEN_GONDERILDI: 'Düzeltilip yeniden gönderildi', ILK_ONAY: 'Yönetici onayladı',
  SON_ONAY: 'Mali ve İdari İşler onayladı', REDDEDILDI: 'Reddedildi', REVIZE: 'Revize istendi',
}
export const turAdi = k => IZIN_TURLERI.find(t => t[0] === k)?.[1] || k
export const BOS_FORM = {
  sicil_no: '', birim: '', gorev: '', ise_giris: '', telefon: '', eposta: '', lokasyon: '', vekil: '', vekil_iletisim: '',
  izin_turu: 'YILLIK', izin_turu_diger: '', baslangic: '', bitis: '', sure_gun: '', sure_saat: '', donus_tarihi: '',
  gerekce: '', izin_iletisim: '', ekler: [], ek_diger: '',
}

// Başlangıç–bitiş arası takvim süresi: tam gün + kalan saat (personel düzeltebilir).
export function sureHesapla(bas, bit) {
  const a = Date.parse(bas), b = Date.parse(bit)
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null
  const saat = Math.round((b - a) / 36e5 * 100) / 100
  return { gun: Math.floor(saat / 24), saat: Math.round((saat % 24) * 100) / 100 }
}

export function formHatalari(f) {
  const h = []
  if (!f.izin_turu) h.push('İzin türünü seçin')
  if (f.izin_turu === 'DIGER' && !String(f.izin_turu_diger || '').trim()) h.push('"Diğer" izin türünü yazın')
  if (!f.baslangic || !f.bitis) h.push('Başlangıç ve bitiş tarihini/saatini girin')
  else if (Date.parse(f.bitis) <= Date.parse(f.baslangic)) h.push('Bitiş, başlangıçtan sonra olmalı')
  const g = Number(f.sure_gun || 0), s = Number(f.sure_saat || 0)
  if (!Number.isInteger(g) || g < 0 || g > 366) h.push('Gün 0–366 arası tam sayı olmalı')
  if (!(s >= 0 && s < 24)) h.push('Saat 0–23 arası olmalı')
  if (!(g > 0 || s > 0)) h.push('Toplam süreyi girin')
  if ((f.ekler || []).includes('DIGER') && !String(f.ek_diger || '').trim()) h.push('"Diğer" eki yazın')
  return h
}

export const tarihSaat = v => v ? String(v).slice(0, 16).replace('T', ' ').replace(/^(\d{4})-(\d\d)-(\d\d)/, '$3.$2.$1') : '—'
export const tarih = v => v ? String(v).slice(0, 10).split('-').reverse().join('.') : '—'
export const zamanYaz = v => v ? new Date(v).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }) : '—'
// Talepten forma (düzeltme için) geri dönüşüm.
export function talepFormu(t) {
  const f = { ...BOS_FORM }
  for (const k of Object.keys(BOS_FORM)) if (t[k] != null) f[k] = Array.isArray(t[k]) ? [...t[k]] : String(t[k])
  f.baslangic = String(t.baslangic || '').slice(0, 16); f.bitis = String(t.bitis || '').slice(0, 16)
  return f
}
