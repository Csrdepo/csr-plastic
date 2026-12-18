const VARDIYALAR = ['SABAH', 'ARA VARDİYA', 'GECE']
const HAMMADDELER = ['LDPE', 'LLDPE', 'HDPE', 'PP']
const HAMMADDE_CINSLERI = ['ŞEFFAF', 'BAL KÖPÜĞÜ', 'BEYAZ', 'RENKLİ', 'SİYAH', 'STREÇ']
const HAT_KOMBINSYONLARI = [
  '1.EXTRUDER / 1.YIKAMA',
  '2.EXTRUDER / 2.YIKAMA',
  '1.EXTRUDER / 2.YIKAMA',
  '2.EXTRUDER / 1.YIKAMA'
]
const URETIM_URUN_KODLARI = [
  'r-LDPE 1000',
  'r-LDPE 2000',
  'r-LDPE 2001',
  'r-LDPE 3000',
  'r-LDPE 4000',
  'r-LDPE 5000',
  'r-LDPE 6000',
  'r-LDPE 6001',
  'r-LDPE 6003',
  'r-LDPE 6005'
]
const EXTRUDER_HATLARI = ['1.EXTRUDER', '2.EXTRUDER']
const YIKAMA_HATLARI = ['1.YIKAMA', '2.YIKAMA']

const ISTANBUL_TZ = 'Europe/Istanbul'


const GUNDUZ_SAATLERI = [
  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
]
const GECE_SAATLERI = [
  '20:00', '21:00', '22:00', '23:00', '24:00', '01:00',
  '02:00', '03:00', '04:00', '05:00', '06:00', '07:00'
]

function getIstanbulZamanBilgisi(refDate = new Date()) {
  const parcalar = new Intl.DateTimeFormat('en-CA', {
    timeZone: ISTANBUL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(refDate)

  const al = type => parcalar.find(p => p.type === type)?.value || '00'
  const tarihStr = `${al('year')}-${al('month')}-${al('day')}`
  const saat = Number(al('hour'))
  const dakika = Number(al('minute'))

  return {
    tarihStr,
    saat,
    dakika,
    toplamDakika: saat * 60 + dakika
  }
}

function bosKontrolSatiri(saat) {
  return {
    saat,
    kapasite_kg_h: '',
    lazer_filtre_basinc_bar: '',
    agromel_sicaklik: '',
    dengeleme_silo_doluluk_yuzde: '',
    yikama_havuz_cokme: '',
    temiz_su_debi_m3h: '',
    chiller_pompa_kontrol: '',
    chiller_su_seviyesi_bar: '',
    chiller_aktif_sogutma_c: '',
    kompresor_hava_basinci_bar: '',
    makine_etrafi_temizlik: ''
  }
}

function vardiyaSaatSatirlariOlustur(vardiyaTipi, mevcutSatirlar = []) {
  const saatListesi = vardiyaTipi === 'GÜNDÜZ' ? GUNDUZ_SAATLERI : GECE_SAATLERI
  return saatListesi.map((saat, idx) => {
    const onceki = mevcutSatirlar[idx] || {}
    return {
      ...bosKontrolSatiri(saat),
      ...onceki,
      saat
    }
  })
}

function satirDoluMu(satir) {
  if (!satir) return false
  return Object.entries(satir).some(([k, v]) => k !== 'saat' && String(v || '').trim() !== '')
}

function sayiCevir(val) {
  if (val === null || val === undefined || val === '') return 0
  const n = parseFloat(String(val).replace(',', '.').trim())
  return Number.isNaN(n) ? 0 : Math.max(0, n)
}

function sureyiDakikayaCevir(metin, varsayilanBirim = 'dk') {
  if (!metin) return 0
  const s = String(metin).toLowerCase().trim()
  if (!s || s === '-' || s === '0') return 0

  let toplamDk = 0
  const saatEslesme = s.match(/(\d+(?:[.,]\d+)?)\s*(saat|sa|h)\b/)
  const dkEslesme = s.match(/(\d+(?:[.,]\d+)?)\s*(dakika|dk|m)\b/)

  if (saatEslesme) {
    toplamDk += parseFloat(saatEslesme[1].replace(',', '.')) * 60
  }
  if (dkEslesme) {
    toplamDk += parseFloat(dkEslesme[1].replace(',', '.'))
  }
  if (!saatEslesme && !dkEslesme) {
    const tekSayi = parseFloat(s.replace(',', '.'))
    if (!Number.isNaN(tekSayi)) {
      toplamDk += varsayilanBirim === 'saat' ? tekSayi * 60 : tekSayi
    }
  }
  return Math.round(toplamDk)
}

function dakikayiSaatMetnineCevir(toplamDk) {
  if (!toplamDk || toplamDk <= 0) return '0 dk'
  const sa = Math.floor(toplamDk / 60)
  const dk = toplamDk % 60
  if (sa === 0) return `${dk} dk`
  if (dk === 0) return `${sa} saat`
  return `${sa} saat ${dk} dk`
}

function saatFarkiHesapla(baslangic, durus) {
  if (!baslangic || !durus) return ''
  const [bSa, bDk] = String(baslangic).split(':').map(Number)
  const [dSa, dDk] = String(durus).split(':').map(Number)
  if ([bSa, bDk, dSa, dDk].some(x => Number.isNaN(x))) return ''
  let t1 = bSa * 60 + bDk
  let t2 = dSa * 60 + dDk
  if (t2 < t1) t2 += 24 * 60
  const fark = t2 - t1
  return dakikayiSaatMetnineCevir(fark)
}

function tarihOtele(tarihStr, gunFarki) {
  let y, m, d
  if (tarihStr && /^\d{4}-\d{2}-\d{2}$/.test(String(tarihStr).slice(0, 10))) {
    ;[y, m, d] = String(tarihStr).slice(0, 10).split('-').map(Number)
  } else if (tarihStr) {
    const gecici = new Date(tarihStr)
    if (Number.isNaN(gecici.getTime())) return ''
    ;[y, m, d] = getIstanbulZamanBilgisi(gecici).tarihStr.split('-').map(Number)
  } else {
    ;[y, m, d] = getIstanbulZamanBilgisi().tarihStr.split('-').map(Number)
  }

  const utcGun = new Date(Date.UTC(y, m - 1, d + gunFarki))
  const oy = utcGun.getUTCFullYear()
  const om = String(utcGun.getUTCMonth() + 1).padStart(2, '0')
  const od = String(utcGun.getUTCDate()).padStart(2, '0')
  return `${oy}-${om}-${od}`
}

function yeniSatir(prefix) {
  return {
    id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    baslangic_saati: '',
    durus_saati: '',
    calisma_suresi: '',
    durma_suresi: '',
    durma_sebebi: ''
  }
}

function hatKombinasyonuEslestir(extruderStr, yikamaStr) {
  const ext = String(extruderStr || '').includes('2') ? '2.EXTRUDER' : '1.EXTRUDER'
  const yik = String(yikamaStr || '').includes('2') ? '2.YIKAMA' : '1.YIKAMA'
  const aday = `${ext} / ${yik}`
  return HAT_KOMBINSYONLARI.includes(aday) ? aday : '2.EXTRUDER / 2.YIKAMA'
}

function ayniKayitMi(a, b, idx, hedefIdx) {
  if (a?.id && b?.id) return a.id === b.id
  if (a?.yerel_id && b?.yerel_id) return a.yerel_id === b.yerel_id
  return idx === hedefIdx
}

function hatEtiketiOlustur(kayit) {
  if (kayit?.secili_extruder && kayit?.secili_yikama) {
    return `${kayit.secili_extruder} / ${kayit.secili_yikama}`
  }
  if (kayit?.secili_extruder) return kayit.secili_extruder
  if (kayit?.secili_yikama) return kayit.secili_yikama
  return kayit?.hat_secimi || 'Seçilmedi'
}


export { EXTRUDER_HATLARI, HAMMADDELER, HAMMADDE_CINSLERI, HAT_KOMBINSYONLARI, URETIM_URUN_KODLARI, VARDIYALAR, YIKAMA_HATLARI, ayniKayitMi, dakikayiSaatMetnineCevir, hatEtiketiOlustur, hatKombinasyonuEslestir, satirDoluMu, sayiCevir, sureyiDakikayaCevir, tarihOtele, vardiyaSaatSatirlariOlustur, yeniSatir }
