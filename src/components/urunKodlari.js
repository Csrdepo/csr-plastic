// Shared depot and ara-product catalogue. SQL D catalogue uses the same codes.
export const DEPO_URUN_KODLARI = Object.freeze([
  'r-LDPE 1000','r-LDPE 2000','r-LDPE 2001','r-LDPE 3000','r-LDPE 4000','r-LDPE 5000',
  'r-LDPE 6000','r-LDPE 6001','r-LDPE 6003','r-LDPE 6004','r-LDPE 6005'
])
// Yalniz depo elle girisi icin ek kodlar (r-LDPE degil). Silo/ara urun D katalogunda ve uretim formunda yoklar.
export const EK_DEPO_URUN_KODLARI = Object.freeze(['ZAYİ', 'İADE', 'DÖKÜNTÜ'])
export const ARA_URUN_KODLARI = Object.freeze(DEPO_URUN_KODLARI.filter(k=>/^r-LDPE 6\d{3}$/.test(k)))
