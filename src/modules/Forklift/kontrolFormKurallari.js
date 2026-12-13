// ÜRT.FR.009 Forklift günlük kontrol formu: hangi soru hangi araçta sorulur, sonuç nasıl hesaplanır.
// Veritabanı (csr_15_forklift_kontrol_kaydet) aynı kuralı uygular; burası yalnız ekran içindir.

export const KAFALAR = ['BIÇAKLI', 'ATAŞMANLI']

// Takılı kafa: değişebilir araçta operatörün seçtiği, diğerlerinde aracın sabit kafası.
export function etkinKafa(arac, secilen) {
  if (!arac) return null
  const k = arac.degisebilir_atasman ? secilen : (arac.mevcut_atasman || secilen)
  return KAFALAR.includes(k) ? k : null
}

export function aracMaddeleri(sablon, arac, kafa) {
  if (!sablon || !Array.isArray(sablon.maddeler) || !arac || !kafa) return []
  return sablon.maddeler.filter(m => (!m.enerji || m.enerji === arac.enerji_turu) && (!m.atasman || m.atasman === kafa))
}

// dogru: sorunsuz cevap (ör. "kaçak var mı?" için false). Belirtilmemişse Evet sorunsuzdur.
export const sorunlu = (m, cevap) => typeof cevap === 'boolean' && cevap !== (m.dogru !== false)

export function formDurumu(maddeler, cevaplar, saat) {
  const eksik = maddeler.filter(m => typeof cevaplar[m.kod] !== 'boolean').length
  const sorunlar = maddeler.filter(m => sorunlu(m, cevaplar[m.kod]))
  const s = String(saat ?? '').trim().replace(',', '.')
  const saatGecerli = /^\d{1,10}(\.\d{1,2})?$/.test(s)
  return { eksik, sorunlar, saatGecerli, saat: saatGecerli ? Number(s) : null, hazir: maddeler.length > 0 && eksik === 0 && saatGecerli }
}

// Sunucuya yalnız bu aracın soruları gider (fazla anahtar reddedilir).
export function gonderilecekCevaplar(maddeler, cevaplar) {
  return Object.fromEntries(maddeler.map(m => [m.kod, cevaplar[m.kod]]))
}

// Tekrar denemede aynı kalan işlem kimliği (çift kayıt önler).
export const yeniKimlik = () => globalThis.crypto?.randomUUID?.() || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (v, i) => ((i === 6 ? (v & 15) | 64 : i === 8 ? (v & 63) | 128 : v).toString(16).padStart(2, '0'))).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')

// Operatörün bu vardiyadaki formlarından araç başına durum: geçerli form varsa onun durumu, yoksa son geri gönderme.
export function aracFormDurumu(formlar, aracId) {
  const l = (formlar || []).filter(f => String(f.forklift_id) === String(aracId))
  const gecerli = l.find(f => !f.iptal_zamani)
  if (gecerli) return gecerli.onay_durumu === 'ONAYLANDI' ? { tur: 'ONAYLANDI' } : { tur: 'BEKLIYOR' }
  const geri = l.filter(f => f.iptal_zamani).sort((a, b) => b.id - a.id)[0]
  return geri ? { tur: 'GERI', gerekce: geri.iptal_gerekcesi, kim: geri.iptal_eden } : { tur: 'YOK' }
}

// Ekran yazıları (form detayı, arşiv, operatör ekranı ortak).
export const kafaAdi = k => ({ BIÇAKLI: 'Bıçaklı (çatal)', ATAŞMANLI: 'Ataşmanlı' }[k] || k || '—')
export const zamanYaz = z => z ? new Date(z).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—'
export const gunYaz = g => g ? g.split('-').reverse().join('.') : '—'

export function durumEtiketi(f) {
  if (f.iptal_zamani) return ['GERİ GÖNDERİLDİ', 'fk-durum-geri']
  if (f.onay_durumu === 'ONAYLANDI') return ['ONAYLANDI', 'fk-durum-onay']
  return ['AMİR ONAYI BEKLİYOR', 'fk-durum-bekliyor']
}

