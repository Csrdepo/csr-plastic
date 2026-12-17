// KYS.FR.014 Numune Gönderim Formu ve KYS.FR.036 Durum Bildirim formu: sabitler + istemci denetimleri.
// Sunucu (SQL 13, csr_kys_form_*) aynı kuralları ayrıca denetler.

export const FR014 = 'KYS.FR.014'
export const FR036 = 'KYS.FR.036'
export const FR006 = 'KYS.FR.006'
export const FR048 = 'İK.FR.048'
export const FR020 = 'KYS.FR.020'
export const FR035 = 'KYS.FR.035'
export const FR005 = 'İSG.FR.005'
export const FR007 = 'İSG.FR.007'
export const MALZEME_BOLUMLER = [['GIRIS_MUAYENE', 'Giriş Muayene'], ['AYRISTIRMA', 'Ayrıştırma'], ['URETIM', 'Üretim'], ['ARITMA', 'Arıtma'],
  ['KURUTMA', 'Kurutma'], ['KESME_SOGUTMA', 'Kesme Soğutma'], ['SON_KONTROL', 'Son Kontrol']]
export const MALZEME_KARAR = { KABUL: 'Kabul — olduğu gibi kullan', RED: 'Red — zayi', SARTLI: 'Şartlı kabul' }
export const SARTLI_TUR = [['YENIDEN_ISLEM', 'Yeniden işlem'], ['URUN_KODU', 'Ürün kodu değişikliği']]
export const BOS_FR006 = () => ({ lot: '', urun_kodu: '', uygunsuzluk_tarihi: bugun(), tanim: '', bolumler: [], duzeltici: '', dof_no: '' })
export function fr006Hatalari(f) {
  const h = []
  if (String(f.tanim || '').trim().length < 3) h.push('Uygunsuzluğun tanımı')
  if (!(f.bolumler || []).length) h.push('Tespit yapılan bölüm')
  return h
}
export function malzemeKararHatalari(d) {
  const h = []
  if (!MALZEME_KARAR[d.karar]) h.push('Karar')
  if (d.karar === 'SARTLI' && !SARTLI_TUR.some(([k]) => k === d.sartli_tur)) h.push('Şartlı kabul türü')
  if (d.karar === 'SARTLI' && d.sartli_tur === 'URUN_KODU' && !String(d.yeni_urun_kodu || '').trim()) h.push('Yeni ürün kodu')
  return h
}
export const EN_FAZLA_KALEM = 5
export const EN_FAZLA_FOTO = 5
export const FOTO_EN_FAZLA_KARAKTER = 800000

export const DURUM = {
  ONAY_BEKLIYOR: 'Kalite onayı bekliyor', ONAYLANDI: 'Kalite onayladı', DUZELTME: 'Düzeltme istendi',
  ACIK: 'Açık', TAMAMLANDI: 'Tamamlandı',
  IPTAL: 'İptal edildi / reddedildi', AMIR_ONAYI: 'Vardiya amiri onayı bekliyor', IK_ONAYI: 'İnsan Kaynakları onayı bekliyor', ARSIV: 'Onaylandı — arşivde',
}

export const KONULAR = [
  ['ISG', 'İSG ve güvenli çalışma'], ['HEKIM', 'İşyeri hekimi değerlendirmesi'], ['KKD', 'KKD kullanımı'],
  ['EGITIM', 'Eğitim ve bilgilendirme ihtiyacı'], ['KOSUL', 'Görev ve çalışma koşulları'], ['DIGER', 'Diğer'],
]
export const BIRIMLER = [['HEKIM', 'İşyeri hekimi'], ['ISG', 'İSG birimi'], ['IK', 'İnsan Kaynakları'], ['YONETIM', 'Birim yönetimi']]
export const ONCELIKLER = [['RUTIN', 'Rutin'], ['ONCELIKLI', 'Öncelikli'], ['ACIL', 'Acil güvenlik riski']]

export const bugun = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
export const tarih = t => { if (!t) return ''; const s = String(t).slice(0, 10).split('-'); return s.length === 3 ? `${s[2]}.${s[1]}.${s[0]}` : String(t) }
export const adlar = (liste, kodlar) => (kodlar || []).map(k => (liste.find(x => x[0] === k) || [k, k])[1]).join(', ')

export const BOS_KALEM = () => ({ urun: '', is_emri: '', bigbag_no: '', uretim_tarihi: '', bigbag_kg: '', numune_sayisi: '', numune_miktari: '' })
export const BOS_FR014 = () => ({ firma: '', kalemler: [BOS_KALEM()], aciklama: '', tarih: bugun(), fotograflar: [] })
export const BOS_FR036 = () => ({
  bildiren_gorev: '', ilgili_personel: '', ilgili_birim_gorev: '', olay_tarihi: bugun(), calisma_alani: '',
  konular: [], diger_aciklama: '', birimler: [], oncelik: '', gozlem: '', talep: '',
})

const bos = v => !String(v ?? '').trim()

export function fr014Hatalari(f) {
  const h = []
  if (String(f.firma || '').trim().length < 2) h.push('Firma bilgisi')
  const k = (f.kalemler || []).filter(x => Object.values(x).some(v => !bos(v)))
  if (!k.length) h.push('En az bir ürün satırı')
  if (k.length > EN_FAZLA_KALEM) h.push(`En fazla ${EN_FAZLA_KALEM} ürün`)
  if (k.some(x => bos(x.urun))) h.push('Her satırda ürün bilgisi')
  if ((f.fotograflar || []).length > EN_FAZLA_FOTO) h.push(`En fazla ${EN_FAZLA_FOTO} fotoğraf`)
  return h
}

// Gönderilecek veri: boş satırlar atılır, metinler kırpılır.
export function fr014Veri(f) {
  return {
    firma: String(f.firma || '').trim(), aciklama: String(f.aciklama || '').trim(), tarih: f.tarih || bugun(),
    kalemler: (f.kalemler || []).filter(x => Object.values(x).some(v => !bos(v)))
      .map(x => Object.fromEntries(Object.entries(x).map(([a, v]) => [a, String(v ?? '').trim()]))),
    fotograflar: (f.fotograflar || []).slice(0, EN_FAZLA_FOTO),
  }
}

export function fr036Hatalari(f) {
  const h = []
  if (String(f.ilgili_personel || '').trim().length < 2) h.push('İlgili personel')
  if (!(f.konular || []).length) h.push('Bildirim konusu')
  if ((f.konular || []).includes('DIGER') && bos(f.diger_aciklama)) h.push('Diğer konu açıklaması')
  if (!(f.birimler || []).length) h.push('İlgili birim')
  if (!ONCELIKLER.some(([k]) => k === f.oncelik)) h.push('Öncelik')
  if (String(f.gozlem || '').trim().length < 3) h.push('Gözlemlenen durum')
  return h
}

export function degerlendirmeHatalari(d) {
  const h = []
  if (String(d.sonuc || '').trim().length < 3) h.push('Değerlendirme sonucu')
  if (!['ACIK', 'TAMAMLANDI'].includes(d.durum)) h.push('Durum')
  return h
}

// BigBag kaydından numune satırına otomatik doldurma (CSR no ile).
export function kalemBigbagtan(kalem, b) {
  if (!b) return kalem
  return {
    ...kalem, bigbag_no: b.seri_no || kalem.bigbag_no,
    urun: kalem.urun || b.urun_kodu || '', is_emri: b.is_emri || kalem.is_emri,
    uretim_tarihi: b.uretim_tarihi || kalem.uretim_tarihi, bigbag_kg: b.miktar != null && b.miktar !== '' ? String(b.miktar) : kalem.bigbag_kg,
  }
}

// Fotoğrafı tarayıcıda küçült (en uzun kenar 1024 → gerekirse 800/640), JPEG data URL döndür.
export async function fotoKucult(dosya) {
  const url = URL.createObjectURL(dosya)
  try {
    const img = await new Promise((ok, red) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => red(new Error('Fotoğraf okunamadı')); i.src = url })
    for (const [kenar, kalite] of [[1024, 0.7], [800, 0.6], [640, 0.5]]) {
      const o = Math.min(1, kenar / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * o); c.height = Math.round(img.naturalHeight * o)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      const d = c.toDataURL('image/jpeg', kalite)
      if (d.length <= FOTO_EN_FAZLA_KARAKTER) return d
    }
    throw new Error('Fotoğraf çok büyük')
  } finally { URL.revokeObjectURL(url) }
}

// Dijital Arşiv: form → sonuçlanmış durumlar ve görme yetkisi (sunucu kf_yetki ile aynı mantık).
export const KYS_ARSIV = [
  ['KYS.FR.006', 'Uygun olmayan malzeme formları', 'fr006_olustur', p => p.tumu || p.fr006_onay],
  ['KYS.FR.014', 'Numune gönderim formları', 'fr014_olustur', p => p.tumu || p.fr014_onay],
  ['KYS.FR.020', 'Kontrol onay formları', 'fr020_olustur', p => p.tumu || p.fr020_onay],
  ['KYS.FR.035', 'Satın alma giriş kontrol formları', 'fr035_olustur', p => p.tumu || p.fr035_onay],
  ['KYS.FR.036', 'Durum bildirim formları', 'fr036_olustur', p => p.tumu || p.fr036_degerlendir],
  ['İK.FR.048', 'Şikâyet kayıt formları', 'sk_olustur', p => p.sk_tumu],
  ['İSG.FR.005', 'İş kazası bildirim formları', 'isg_olustur', p => p.isg_onay],
  ['İSG.FR.007', 'Ramak kala bildirim formları', 'rk_olustur', p => p.rk_karar],
]
export const SONUCLANMIS = ['ONAYLANDI', 'TAMAMLANDI', 'ARSIV', 'IPTAL']
export const kysArsivTumu = (form, p) => Boolean(p && (KYS_ARSIV.find(x => x[0] === form)?.[3](p)))
export const kysArsivGorur = (form, p) => { const t = KYS_ARSIV.find(x => x[0] === form); return Boolean(p && t && (t[3](p) || p[t[2]])) }
