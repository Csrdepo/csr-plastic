// QR ara ürün çuvalı: saf kurallar (tarayıcı ve node testleri ortak kullanır).
import { hataMesaji } from '../../components/hataMesaji.js'

export const QR_SEBEPLER = Object.freeze([
  { key: 'gaz', ad: 'Gaz' }, { key: 'renk', ad: 'Renk' }, { key: 'koku', ad: 'Koku' },
  { key: 'yanik', ad: 'Yanık' }, { key: 'kirlilik', ad: 'Kirlilik' }
])
export const QR_OLUSTURMA_ADETLERI = Object.freeze([1, 10, 50, 100])
export const QR_DURUM_ETIKET = Object.freeze({
  BOS: 'Boş (henüz kullanılmadı)', ACIK: 'Açık (dolduruluyor)', DOLDU: 'Doldu (onay bekliyor)', KAPANDI: 'Kapandı (BigBag oldu)'
})

// Okunan metinden (etiket, link veya elle yazılan) QR çuval numarasını çıkarır.
export function qrNoAyikla(metin) {
  const m = String(metin ?? '').toUpperCase().match(/ARU\s*-?\s*(\d{6})(?!\d)/)
  return m ? 'ARU' + m[1] : ''
}

// "12,5" / "12.5" kabul edilir; 0, negatif, çok büyük ve bozuk değerler reddedilir.
export function kgCoz(metin) {
  const s = String(metin ?? '').trim().replace(',', '.')
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) && n > 0 && n < 1000000000 ? n : null
}

export const sebepAdi = key => QR_SEBEPLER.find(s => s.key === key)?.ad || key || '—'
export const kgMetni = v => (Number(v) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 3 }) + ' kg'

// Veritabanı fonksiyonlarının RAISE EXCEPTION mesajları (P0001) kullanıcıya olduğu gibi gösterilir.
export function qrHata(error) {
  if (String(error?.code || '') === 'P0001' && error?.message) return String(error.message)
  return hataMesaji(error)
}

// Çuval "doldu" veya onay sonucu dönen BigBag bilgisini tek cümleye çevirir.
export function bigbagSonucMetni(sonuc) {
  if (!sonuc) return ''
  if (sonuc.bigbag_olustu) return `BigBag oluştu: ${sonuc.seri_no} · ${kgMetni(sonuc.kg)}. Depo teslim alıp bölgeye koyacak.`
  if (sonuc.geri_acildi) return 'Çuvalda onaylı kg kalmadı; çuval yeniden açıldı.'
  if (sonuc.cuval_durum === 'DOLDU') return `Çuval doldu olarak işaretlendi. ${sonuc.bekleyen_hareket ? sonuc.bekleyen_hareket + ' kayıt' : 'Bekleyen kayıtlar'} amir onayından sonra BigBag otomatik oluşacak.`
  return ''
}

// V8E4: QR ara urun kg'i vardiya formuna gun + vardiya + is emri ile baglanir.
const vardiyaNo = v => (v === 2 || v === '2' || String(v).toUpperCase() === 'GECE') ? 2 : 1
const emirAnahtari = v => String(v ?? '').trim()
export function qrFormAnahtari(tarih, vardiya, isEmriNo) {
  return `${String(tarih || '').slice(0, 10)}|${vardiyaNo(vardiya)}|${emirAnahtari(isEmriNo)}`
}
const QR_SEBEP_ANAHTARLARI = ['gaz', 'renk', 'koku', 'yanik', 'kirlilik']
export function qrSebepToplami(satir) {
  return QR_SEBEP_ANAHTARLARI.reduce((t, k) => t + (Number(satir?.[k]) || 0), 0)
}
// Rapordaki formlara (tarih + vardiya + is emri) dusen ONAYLI QR kg toplami. Her QR satiri en fazla bir kez sayilir.
export function qrRaporAraToplami(formlar, qrSatirlari) {
  const formAnahtarlari = new Set((formlar || []).map(f => qrFormAnahtari(f.tarih, f.vardiya, f.is_emri_no)))
  return (qrSatirlari || []).reduce((t, r) =>
    formAnahtarlari.has(qrFormAnahtari(r.uretim_gunu, r.vardiya, r.is_emri_no)) ? t + qrSebepToplami(r) : t, 0)
}
