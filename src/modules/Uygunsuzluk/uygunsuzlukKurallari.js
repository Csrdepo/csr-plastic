// KYS.FR.010 Uygunsuzluk Formu (V8G7): sabitler ve doğrulama.
export const SURECLER = [
  ['KALITE', 'Kalite'], ['URETIM', 'Üretim'], ['SATIN_ALMA', 'Satın Alma'], ['BAKIM_YRD', 'Bakım ve Yrd. İşletmeler'],
  ['CEVRE_ATIK', 'Çevre ve Atık Yönetimi'], ['SATIS', 'Satış'], ['IK', 'İnsan Kaynakları'], ['DEPO_LOJISTIK', 'Depolama ve Lojistik'],
  ['IDARI', 'İdari İşler'], ['ISG', 'İSG'],
]
export const SONUCLAR = [['KABUL', 'Kabul'], ['RED', 'Red'], ['SARTLI_KABUL', 'Şartlı Kabul']]
export const DOFLAR = [['GEREKLI', 'DÖF Gerekli'], ['GEREKSIZ', 'DÖF Gereksiz']]
export const DURUM = {
  AMIR_ONAYI: 'Vardiya amiri onayı bekliyor', DUZELTME: 'Düzeltme istendi',
  KALITE: 'Kalite değerlendirmesi bekliyor', ATANDI: 'Sorumluya atandı (termin bekleniyor)', KAPANDI: 'Değerlendirildi (kapandı)', IPTAL: 'İptal edildi',
}
export const ISLEM = {
  GONDERILDI: 'Gönderildi', YENIDEN_GONDERILDI: 'Düzeltilip yeniden gönderildi', AMIR_ONAYLADI: 'Vardiya amiri onayladı',
  DUZELTME_ISTENDI: 'Düzeltme istendi', DEGERLENDIRILDI: 'Kalite değerlendirdi',
  ATANDI: 'Sorumluya atandı', EK_TERMIN: 'Ek termin verildi', SORUMLU_TAMAMLADI: 'Sorumlu faaliyeti tamamladı', IPTAL: 'İptal edildi',
}
export const adi = (liste, k) => liste.find(x => x[0] === k)?.[1] || k || '—'
export const surecAdlari = s => (s || []).map(k => adi(SURECLER, k)).join(', ')

const gun = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const bugun = () => gun(new Date())
export const BOS_FORM = () => ({ uygunsuzluk_tarihi: bugun(), surecler: [], tanim: '', duzeltici_faaliyet: '' })
export const kayittanForm = u => ({ uygunsuzluk_tarihi: u.uygunsuzluk_tarihi, surecler: [...(u.surecler || [])], tanim: u.tanim || '', duzeltici_faaliyet: u.duzeltici_faaliyet || '' })

export function formHatalari(f, bugunStr = bugun()) {
  const h = []
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.uygunsuzluk_tarihi || '')) h.push('uygunsuzluk tarihi')
  else if (f.uygunsuzluk_tarihi > bugunStr) h.push('tarih ileri olamaz')
  if (!(f.surecler || []).length) h.push('tespit edilen süreç')
  if ((f.tanim || '').trim().length < 3) h.push('uygunsuzluk tanımı')
  return h
}

export function degerlendirmeHatalari(d) {
  const h = []
  if (!(d.degerlendirme || '').trim()) h.push('değerlendirme')
  if (!d.sonuc) h.push('sonuç')
  if (!d.dof) h.push('DÖF gerekli mi')
  else if (d.dof === 'GEREKLI' && !(d.dof_no || '').trim()) h.push('DÖF No')
  return h
}

export const tarih = s => s ? new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('tr-TR') : '—'
export const zamanYaz = s => s ? new Date(s).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
