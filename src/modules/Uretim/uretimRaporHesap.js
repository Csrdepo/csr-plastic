import { qrRaporAraToplami } from './qrCuvalKurallari.js'
import { sayiCevir, sureyiDakikayaCevir, dakikayiSaatMetnineCevir, hatEtiketiOlustur } from './uretimFormKurallari.js'

export function uretimRaporHesap({uretimGecmisi, makinaGecmisi, raporBaslangic, raporBitis, raporVardiya, raporHat, qrAraRapor = []}) {
  const tarihAraligindaMi = tarihDegeri => {
    const t = String(tarihDegeri || '').slice(0, 10)
    if (!t) return false
    if (raporBaslangic && t < raporBaslangic) return false
    if (raporBitis && t > raporBitis) return false
    return true
  }

  const raporUretimKayitlari = uretimGecmisi.filter(item => {
    if (!tarihAraligindaMi(item.tarih)) return false
    if (raporVardiya !== 'TUMU' && item.vardiya !== raporVardiya) return false
    const hatMetni = item.hat_tipi || item.hat_kombinasyonu || ''
    if (raporHat !== 'TUMU' && !hatMetni.includes(raporHat)) return false
    return true
  })

  const raporMakinaKayitlari = makinaGecmisi.filter(item => {
    if (!tarihAraligindaMi(item.tarih)) return false
    if (raporVardiya !== 'TUMU' && item.vardiya !== raporVardiya) return false
    const hatMetni = hatEtiketiOlustur(item)
    if (raporHat !== 'TUMU' && !hatMetni.includes(raporHat)) return false
    return true
  })

  const raporToplamUretimKg = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.uretilen_kg), 0)
  const raporMeshTakozKg = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.mesh_filtre_takoz_kg), 0)
  const raporLazerTakozKg = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.lazer_filtre_takoz_kg), 0)
  const raporHavuzAltiKg = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.havuz_alti_kg), 0)
  const raporToplamTakozKg = raporMeshTakozKg + raporLazerTakozKg
  const raporToplamFireVeTakozKg = raporToplamTakozKg + raporHavuzAltiKg

  const raporAraMamulToplamKg = raporUretimKayitlari.reduce((acc, k) => {
    const am = k.ara_mamul || {}
    return acc + sayiCevir(am.gaz) + sayiCevir(am.renk) + sayiCevir(am.koku) + sayiCevir(am.yanik) + sayiCevir(am.kirlilik)
  }, 0) + qrRaporAraToplami(raporUretimKayitlari, qrAraRapor) // V8E4: formun is emrine eklenen onayli QR kg

  const raporToplamCalismaSaati = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.kesintisiz_sure_saat), 0)

  const urunBazliRapor = Object.values(
    raporUretimKayitlari.reduce((acc, k) => {
      const kod = k.uretilen_urun || 'Belirtilmemiş'
      if (!acc[kod]) acc[kod] = { urun: kod, kg: 0, formSayisi: 0 }
      acc[kod].kg += sayiCevir(k.uretilen_kg)
      acc[kod].formSayisi += 1
      return acc
    }, Object.create(null))
  ).sort((a, b) => b.kg - a.kg)

  let yikamaDurusDk = 0
  let yikamaCalismaDk = 0
  let granulDurusDk = 0
  let granulCalismaDk = 0
  const durusSebepListesi = []

  raporMakinaKayitlari.forEach(form => {
    const hatAd = hatEtiketiOlustur(form)
    ;(form.yikama_satirlari || []).forEach(s => {
      const dDk = sureyiDakikayaCevir(s.durma_suresi, 'dk')
      const cDk = sureyiDakikayaCevir(s.calisma_suresi, 'saat')
      yikamaDurusDk += dDk
      yikamaCalismaDk += cDk
      if ((s.durma_sebebi && s.durma_sebebi.trim() && s.durma_sebebi.trim() !== '-') || dDk > 0) {
        durusSebepListesi.push({
          tarih: form.tarih || '-',
          vardiya: form.vardiya || '-',
          hat: `${hatAd} • Yıkama`,
          sure: dDk > 0 ? dakikayiSaatMetnineCevir(dDk) : s.durma_suresi || '-',
          sebep: s.durma_sebebi || 'Sebep girilmemiş'
        })
      }
    })

    ;(form.granul_satirlari || []).forEach(s => {
      const dDk = sureyiDakikayaCevir(s.durma_suresi, 'dk')
      const cDk = sureyiDakikayaCevir(s.calisma_suresi, 'saat')
      granulDurusDk += dDk
      granulCalismaDk += cDk
      if ((s.durma_sebebi && s.durma_sebebi.trim() && s.durma_sebebi.trim() !== '-') || dDk > 0) {
        durusSebepListesi.push({
          tarih: form.tarih || '-',
          vardiya: form.vardiya || '-',
          hat: `${hatAd} • Granül`,
          sure: dDk > 0 ? dakikayiSaatMetnineCevir(dDk) : s.durma_suresi || '-',
          sebep: s.durma_sebebi || 'Sebep girilmemiş'
        })
      }
    })
  })

  const toplamDurusDk = yikamaDurusDk + granulDurusDk
  const toplamMakinaCalismaDk = yikamaCalismaDk + granulCalismaDk

  return { raporUretimKayitlari, raporToplamUretimKg, raporMeshTakozKg, raporLazerTakozKg, raporHavuzAltiKg, raporToplamTakozKg, raporToplamFireVeTakozKg, raporAraMamulToplamKg, raporToplamCalismaSaati, urunBazliRapor, yikamaDurusDk, granulDurusDk, durusSebepListesi, toplamDurusDk, toplamMakinaCalismaDk }
}
