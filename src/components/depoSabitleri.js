import { DEPO_URUN_KODLARI } from './urunKodlari.js'

const URUN_KODLARI = DEPO_URUN_KODLARI

const HAT_SECENEKLERI = [
  '1.YIKAMA 1.EXTRUDER',
  '1.YIKAMA 2.EXTRUDER',
  '2.YIKAMA 1.EXTRUDER',
  '2.YIKAMA 2.EXTRUDER'
]

const HAMMADDE_KAYNAKLARI = [
  'HOMOJENİZASYON SİLOSU',
  'DOLUM İSTASYONU'
]

// Depodaki hazir (sisteme once girilmemis) BigBag'lerin elle girisi. Bu kaynak adi silo stogundan
// dusmez ve uretim baglantisi istemez (DB: bigbag_silo_kontrol / bigbag_uretim_kimlik_guard manuel yol).
const ESKI_STOK_KAYNAGI = 'ESKİ STOK (DEVİR)'

const MUSTERI_LISTESI = [
  'KOROPLAST',
  'KOROZO',
  'SİNTAR',
  'MİMTEK',
  'AKIN YILDIZ',
  'ENİS TİCARET',
  'ANIL PLASTİK',
  'SİSAN',
  'SEDAT TAHİR',
  'MERAXİS',
  'METROPLAST',
  'RİVİLİUS',
  'PYRSİAN',
  'ALBİPLAST',
  'REVAGO',
  'DEPAUW',
  'RODEPA',
  'MEC CHEMİCAL'
]

const DURUM_RENKLERI = {
  'DEPO SEVK': '#16a34a',
  SATILDI: '#dc2626',
  'AGROMELDEN BESLEME': '#d97706',
  // V8I: iade sonrasi Kalite karari bekleyen / karantinadaki BigBag (satis ve Agromel kapali)
  KARANTINA: '#7c3aed'
}

export { URUN_KODLARI, HAT_SECENEKLERI, HAMMADDE_KAYNAKLARI, ESKI_STOK_KAYNAGI, MUSTERI_LISTESI, DURUM_RENKLERI }
