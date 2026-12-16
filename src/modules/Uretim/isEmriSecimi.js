// V8H: Aynı vardiyada birden fazla iş emri (örn. 1. kapatılıp 2. açıldı).
// Üretim formu hangi iş emri için açılacak? Saf fonksiyonlar; testleri tests/v8h-is-emri.test.mjs.

const GONDERILMIS = ['ONAY_BEKLIYOR', 'ONAYLANDI', 'DUZELTME_BEKLIYOR']
const no = v => String(v ?? '').trim()

// Onay kaydı ile iş emri aynı mı? İki tarafta da kimlik varsa kimlik, yoksa (eski kayıt)
// iş emri numarası karşılaştırılır; bilgi yoksa aynı sayılır (temkinli, sunucu ile aynı kural).
export function ayniEmir(satir, emir) {
  const a = Number(satir?.is_emri_id) || 0
  const b = Number(emir?.id) || 0
  if (a && b) return a === b
  const x = no(satir?.is_emri_no), y = no(emir?.no)
  return !x || !y || x === y
}

// Bu iş emrinin bu formu bu vardiyada zaten gönderildi mi?
export function gonderilmis(satirlar, s, emir) {
  return (satirlar || []).some(r => r.form_kodu === s.form && r.uretim_gunu === s.gun &&
    Number(r.vardiya) === Number(s.vardiya) && GONDERILMIS.includes(r.durum) && ayniEmir(r, emir))
}

// Form açılabilecek iş emirleri: bugünün aktif iş emirleri + gönderilmemiş taslaklar
// (iş emri kapatılmış olsa da taslağı gönderilmeli). Gönderilmiş olanlar çıkarılır.
export function emirAdaylari({ satirlar, s, gunlukGun, emirler, taslaklar, etiket = () => '' }) {
  const m = new Map()
  for (const t of taslaklar || []) {
    const id = Number(t.is_emri_id) || 0
    m.set(String(id), { id, no: no(t.is_emri_no), etiket: 'kayıtlı taslak', emir: null })
  }
  if (gunlukGun === s.gun) {
    for (const e of emirler || []) {
      const id = Number(e.id)
      // Eski (kimliksiz) taslak aynı iş emrine aitse ikinci kez listelenmez.
      if ([...m.values()].some(a => a.id === 0 && a.no && a.no === no(e.is_emri_no))) continue
      m.set(String(id), { id, no: no(e.is_emri_no), etiket: etiket(e) || '', emir: e })
    }
  }
  return [...m.values()].filter(a => !gonderilmis(satirlar, s, a))
}

// Sunucuya giden taslak/onay parametresi: iş emri seçildiyse eklenir (eski sunucu yok sayar).
export function emirParametresi(s) {
  return s?.emir == null ? {} : { is_emri_id: String(s.emir) }
}

// Operatörün BigBag listesinde yalnız bu iş emrinin satırları (numarası olmayan eski satırlar kalır).
export function emirBigBaglari(liste, emirNo) {
  const e = no(emirNo)
  return (liste || []).filter(b => !e || !no(b.is_emri_no) || no(b.is_emri_no) === e)
}
