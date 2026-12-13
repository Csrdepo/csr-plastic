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
      miktar: ''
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

