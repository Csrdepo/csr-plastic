import { bugun } from './kysFormKurallari.js'

const EH = [['EVET', 'Evet'], ['HAYIR', 'Hayır']]
const VY = [['VAR', 'Var'], ['YOK', 'Yok']]
// Alan: [anahtar, etiket, tür ('metin'|'tarih'|'saat'|'sayi'|'uzun'|seçenek dizisi), genis?]
export const ISG_BOLUMLER = [
  ['İşyeri Bilgileri', [['isyeri_il', 'İl'], ['vardiya_bas', 'Vardiya başlangıç saati', 'saat'], ['vardiya_bit', 'Vardiya bitiş saati', 'saat'],
    ['isyeri_unvan', 'Unvan', 'metin', 1], ['isyeri_adres', 'Adres', 'metin', 1], ['isyeri_tel', 'Telefon'], ['isyeri_faks', 'Faks'],
    ['isyeri_durum', 'Kaza sonrası işyeri durumu', 'metin', 1]]],
  ['Sigortalı Bilgileri', [['sigortali_ad', 'Adı soyadı *'], ['tc', 'TC kimlik no *'], ['ise_giris', 'İşe giriş tarihi', 'tarih'], ['gorevi', 'Görevi'],
    ['ucretli_izin', 'Ücretli izin gün sayısı', 'sayi'], ['sig_il', 'İl'], ['sig_ilce', 'İlçe'], ['sig_adres', 'Adres', 'metin', 1],
    ['mesleki_egitim', 'Mesleki eğitim aldı mı?', EH], ['isg_egitim', 'İSG eğitimi aldı mı?', EH],
    ['isbasi_saati', 'Kaza günü işbaşı saati', 'saat'], ['birakma_tarihi', 'İşi bırakma tarihi', 'tarih'], ['birakma_saati', 'İşi bırakma saati', 'saat'],
    ['kaza_sonrasi', 'Kazadan sonra ne yaptı?', 'metin', 1], ['genel_faaliyet', 'Genel faaliyet', 'metin', 1], ['ozel_faaliyet', 'Özel faaliyet', 'metin', 1],
    ['kullandigi_arac', 'Kullandığı araç-gereç', 'metin', 1], ['olay', 'Yaralanmaya neden olan olay *', 'uzun', 1],
    ['yara_turu', 'Yaranın türü'], ['yara_yeri', 'Vücuttaki yeri'], ['neden_arac', 'Yaralanmaya neden olan araç-gereç', 'metin', 1]]],
  ['Kaza Sonucu', [['is_goremezlik', 'İş göremezlik', VY], ['isgunu_kaybi', 'İşgünü kaybı (gün)', 'sayi'], ['gerceklestigi_yer', 'Gerçekleştiği yer'],
    ['ortam', 'Ortam'], ['calisilan_ortam', 'Çalışılan ortam'], ['calisilan_cevre', 'Çalışılan çevre']]],
  ['Tıbbi Müdahale', [['tibbi', 'Tıbbi müdahale yapıldı mı?', EH], ['tibbi_yapan', 'Yapan kişi'], ['tibbi_yer', 'Yer'], ['tibbi_il', 'İl'], ['tibbi_ilce', 'İlçe'],
    ['tibbi_tarih', 'Tarih', 'tarih'], ['tibbi_saat', 'Saat', 'saat']]],
  ['İş Kazası Bilgileri', [['kisi_sayisi', 'Kazada etkilenen kişi sayısı', 'sayi'], ['kaza_il', 'İl'], ['kaza_ilce', 'İlçe'], ['kaza_tarihi', 'Kaza tarihi *', 'tarih'],
    ['kaza_saati', 'Kaza saati', 'saat'], ['kaza_adres', 'Adres', 'metin', 1], ['kaza_yeri', 'Yer / bölüm'], ['sebep', 'Kazanın sebebi'],
    ['sebep_aciklama', 'Sebep açıklaması', 'uzun', 1], ['sebep_arac', 'Kazaya sebep olan araç-gereç', 'metin', 1]]],
]
export const SAHIT = [['tc', 'TC'], ['ad', 'Ad soyad'], ['eposta', 'E-posta'], ['tel', 'Telefon'], ['adres', 'Adres']]
const ADRES = 'ÇAYBAŞIYENİKÖY MAH. MAREŞAL FEVZİ ÇAKMAK CAD. 77/2 ERENLER SAKARYA'
export const BOS_ISG = () => ({ ...Object.fromEntries(ISG_BOLUMLER.flatMap(([, a]) => a.map(([k]) => [k, '']))),
  isyeri_il: 'SAKARYA', isyeri_adres: ADRES, kaza_il: 'SAKARYA', kaza_ilce: 'ERENLER', kaza_adres: ADRES, kaza_tarihi: bugun(), kisi_sayisi: '1', sahitler: [] })

export function isKazasiHatalari(f) {
  return [String(f.sigortali_ad || '').trim().length < 3 && 'Kazazedenin adı soyadı', !/^[1-9][0-9]{10}$/.test(String(f.tc || '')) && 'TC kimlik no (11 hane)',
    !/^\d{4}-\d{2}-\d{2}/.test(String(f.kaza_tarihi || '')) && 'Kaza tarihi', String(f.olay || '').trim().length < 3 && 'Yaralanmaya neden olan olay'].filter(Boolean)
}


// İSG.FR.007 Ramak Kala Olay Bildirim
export const RISKLER = [['DUSUK', 'Düşük / Yeşil'], ['ORTA', 'Orta / Sarı'], ['YUKSEK', 'Yüksek / Kırmızı']]
export const BOS_RK = () => ({ olay_tarihi: bugun(), olay_saati: '', gorevi: '', taniklar: '', bolum: '', yonetici: '', aciklama: '', oneriler: '' })
export function rkHatalari(f) {
  return [!/^\d{4}-\d{2}-\d{2}/.test(String(f.olay_tarihi || '')) && 'Tarih', String(f.bolum || '').trim().length < 2 && 'Gözlem yapılan bölüm',
    String(f.aciklama || '').trim().length < 3 && 'Açıklama'].filter(Boolean)
}
