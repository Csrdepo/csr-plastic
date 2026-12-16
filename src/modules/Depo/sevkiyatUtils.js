import { ILK_YAYIN, revizyonMetni } from '../../formlar/formUstBilgi.js'

export const SEVKİYAT_KONTROL_MADDELERI = [
  'Araç İçi Temizliği',
  'Koku Varlığı',
  'Yabancı Madde Varlığı',
  'Ürünler Talimata Uygun Yüklenmiştir'
]

export function bosSevkiyatFormuOlustur(bugunTarih) {
  return {
    dokumanNo: 'DPL.FR.004',
    ilkYayinTarihi: ILK_YAYIN,
    revizyonTarihiNo: revizyonMetni('DPL.FR.004'),
    firma: '',
    listeId: null,
    sevkAdresi: '',
    aracPlaka: '',
    urunKodu: '',
    tarih: bugunTarih,
    satirlar: Array.from({ length: 22 }, (_, i) => ({
      siraNo: i + 1,
      urun: '',
      isEmri: '',
      lotNo: '',
      uretimDolumTarihi: '',
      bigBagNo: '',
      miktar: '',
      seriNo: ''
    })),
    aracKontrol: SEVKİYAT_KONTROL_MADDELERI.map(madde => ({
      madde,
      durum: 'Uygun',
      aciklama: ''
    })),
    aciklamalar: '',
    sevkiYapanPersonel: '',
    teslimAlan: ''
  }
}


// V8J: Kalite onayına göndermeden önce form kontrolü. Sorun yoksa '' döner.
export function sevkiyatSatirSorunlari(form) {
  if (!String(form?.firma || '').trim()) return 'Firma (müşteri) zorunludur.'
  const satirlar = Array.isArray(form?.satirlar) ? form.satirlar : []
  const dolu = satirlar.filter(s => [s.urun, s.miktar, s.bigBagNo, s.seriNo].some(x => String(x || '').trim()))
  if (!dolu.length) return 'Formda BigBag yok. Listeden doldurun veya CSR numarasıyla satır ekleyin.'
  const eksik = dolu.filter(s => !String(s.seriNo || '').trim())
  if (eksik.length) return `${eksik.map(s => s.siraNo).join(', ')}. satırda CSR numarası yok. Satırları listeden veya "Tekli Kimlik No ile satıra ekle" ile ekleyin; elle yazılan satır stoktan düşemez.`
  const seriler = dolu.map(s => String(s.seriNo).trim().toUpperCase())
  if (new Set(seriler).size !== seriler.length) return 'Aynı BigBag formda birden fazla satırda.'
  return ''
}
