export const SEVKİYAT_KONTROL_MADDELERI = [
  'Araç İçi Temizliği',
  'Koku Varlığı',
  'Yabancı Madde Varlığı',
  'Ürünler Talimata Uygun Yüklenmiştir'
]

export function bosSevkiyatFormuOlustur(bugunTarih) {
  return {
    dokumanNo: 'DPL.FR.003',
    ilkYayinTarihi: '19.07.2024',
    revizyonTarihiNo: '12.12.2024 / 04',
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

