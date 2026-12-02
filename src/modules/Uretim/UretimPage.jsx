import { BIG, SILO, BOTH, dolumTipi, bigVar, siloVar, siloDegeri, dolumToplam, dolumToggle, dolumDegistir, kgDolu } from './dolum.js'
import UretimOnayPanel, { useUretimOnay } from './UretimOnay.jsx'
import useFormTaslak from '../../components/useFormTaslak'
import {vardiyaAnahtari} from '../../components/useVardiyaTaslak'
import {useGunlukIsEmri, GunlukEmirBilgisi, emirCoz, emirHatti, emirLot, emirHatasi, emirKimlikUyumlu, emirGuncelDogrula, hatNo} from '../../components/GunlukIsEmri'
import FormTaslakDurum from '../../components/FormTaslakDurum'
import KayitArsivi from '../../components/KayitArsivi.jsx'
import { tumArsivKayitlariniGetir } from '../../components/arsivVerileri.js'
import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase, CSR_URETIM_PILOT, CSR_URETIM_ONAY } from '../../supabaseClient'
import { uretimVeBigBagKaydet } from './uretimService.js'
import { rLdpeKodNormalizeEt } from '../Depo/depoUtils.js'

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
const OZEL_YETKI_EMAIL = 'mustafa@csrplastic.com'
const ISTANBUL_TZ = 'Europe/Istanbul'

// 08:05 (Türkiye Saati) Otomatik Rapor Mail Ayarları
const OTO_MAIL_SAAT = 8
const OTO_MAIL_DAKIKA = 5
const OTO_MAIL_ALICI = 'csrdepo@gmail.com'
const OTO_MAIL_SON_GONDERIM_KEY = 'csr_oto_mail_0805_son_tarih'
const OTO_MAIL_ENDPOINT = import.meta.env.VITE_OTO_MAIL_ENDPOINT || ''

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

export default function UretimPage({ uid, aktifKullaniciAdi, aktifEmail = '', bugunTarih, onDepoVerileriYenile, yetkiOzeti, arsivHedef, arsiveGit, sadeceAyristirma = false, ortakGunluk = null }) {
  const bugun = bugunTarih || tarihOtele('', 0)
  const [formScope] = useState(vardiyaAnahtari)
  const [aktifForm, setAktifFormRaw] = useState(arsivHedef || (sadeceAyristirma ? 'ayristirma' : 'uretim_kayit'))
  const arsivModu = Boolean(arsivHedef)
  const [arsivHatasi, setArsivHatasi] = useState('')
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const [mailGonderiliyor, setMailGonderiliyor] = useState(false)
  const [gecmisYuklendi, setGecmisYuklendi] = useState(false)
  const [mesaj, setMesaj] = useState('')
  const [oturumEmail, setOturumEmail] = useState(aktifEmail || '')
  const mailKilidiRef = useRef(false)
  const uretimKayitKilidi = useRef(false)
  const taslakKayitKilidi = useRef(false)
  const uretimKayitIstegi = useRef(null)

  useEffect(() => {
    if (aktifEmail) {
      setOturumEmail(aktifEmail)
      return
    }
    let aktif = true
    supabase.auth.getUser().then(({ data }) => {
      if (aktif && data?.user?.email) {
        setOturumEmail(data.user.email)
      }
    })
    return () => {
      aktif = false
    }
  }, [aktifEmail])

  const o = yetkiOzeti || {}
  const tamYetkiliKullanici = o['Üretim formları'] === 'Tüm yetkiler'
  const formGiris = ['Tüm yetkiler','Yeni kayıt; düzenleme yok','Yeni + tüm kayıtları düzenle'].includes(o['Üretim formları'])
  const formGor = formGiris || o['Üretim formları'] === 'Görüntüleme'
  // Yalnız üç üretim formu: arşiv ve ayrıştırma eski akışta kalır.
  const pilotEnabled = CSR_URETIM_ONAY && !arsivModu && !sadeceAyristirma && !!uid && formGiris
  const gecmisGor = ['Tüm yetkiler','Tüm vardiyalar','Tüm kayıtlar'].includes(o['Üretim geçmişi'])
  const ayrGiris = ['Tüm yetkiler','Tüm kayıtları gör/düzelt'].includes(o['Ayrıştırma'])
  const ayrGor = ayrGiris || o['Ayrıştırma'] === 'Görüntüleme'
  const emirGiris = ['Tüm yetkiler','Oluştur + düzenle'].includes(o['İş emri'])
  const emirGor = emirGiris || o['İş emri'] === 'Görüntüleme'
  const raporGor = ['Tüm yetkiler','Rapor + üç form yazdır'].includes(o['Üretim raporu / çıktı'])
  const silme = ['Tüm yetkiler','Evet'].includes(o['Kalıcı silme'])
  const yazdir = tip => tamYetkiliKullanici || (o['Üretim raporu / çıktı'] === 'Rapor kapalı; tekil form yazdır') || (o['Üretim raporu / çıktı'] === 'Rapor + üç form yazdır' && ['uretim','makina','kontrol'].includes(tip))
  const sekmeler = sadeceAyristirma ? [['ayristirma', ayrGor]] : [['uretim_kayit',formGor],['makina_kullanim',formGor],['hat_kontrol',formGor],['rapor',raporGor],['is_emri',emirGor]]
  const arsivIzni = ['uretim_kayit','makina_kullanim','hat_kontrol'].includes(aktifForm) ? formGor && gecmisGor : aktifForm === 'ayristirma' ? ayrGor : aktifForm === 'is_emri' ? emirGor : false
  useEffect(() => {
    if (!arsivModu && !sekmeler.some(([ad, izin]) => ad === aktifForm && izin)) setAktifForm(sekmeler.find(([, izin]) => izin)?.[0] || '')
  }, [aktifForm, formGor, ayrGor, raporGor, emirGor, arsivModu, sadeceAyristirma])

  const [uretimGecmisi, setUretimGecmisi] = useState([])
  const [makinaGecmisi, setMakinaGecmisi] = useState([])
  const [isEmirleri, setIsEmirleri] = useState([])
  const [kontrolGecmisi, setKontrolGecmisi] = useState([])
  const [ayristirmaGecmisi, setAyristirmaGecmisi] = useState([])
  const [detayModal, setDetayModal] = useState(null)

  const [raporModu, setRaporModu] = useState('HAFTALIK')
  const [raporBaslangic, setRaporBaslangic] = useState(tarihOtele(bugun, -6))
  const [raporBitis, setRaporBitis] = useState(bugun)
  const [raporVardiya, setRaporVardiya] = useState('TUMU')
  const [raporHat, setRaporHat] = useState('TUMU')

  const [aktifSaatIndex, setAktifSaatIndex] = useState(0)
  const khfTaslak = useFormTaslak({uid,form:'uretim_hat_kontrol',enabled:!pilotEnabled && !arsivModu && (!sadeceAyristirma && formGiris),initial:()=>({
    dokuman_no: 'ÜRT.FR.002',
    ilk_yayin_tarihi: '25.11.2024',
    revizyon_tarihi_no: '',
    tarih: formScope.gun,
    is_emri_no: '',
    hammadde_lot_no: '',
    vardiya_tipi: formScope.vardiya === 1 ? 'GÜNDÜZ' : 'GECE',
    aktif_hatlar: {
      extruder1: true,
      yikama1: true,
      extruder2: true,
      yikama2: true
    },
    satirlar: vardiyaSaatSatirlariOlustur(formScope.vardiya === 1 ? 'GÜNDÜZ' : 'GECE'),
    formu_dolduran: aktifKullaniciAdi || '',
    kontrol_eden: ''
  })})
  const khf = khfTaslak.data, setKhf = khfTaslak.set

  const [ief, setIef] = useState({
    dokuman_no: 'ÜRT.FR.008',
    ilk_yayin_tarihi: '14.05.2024',
    revizyon_tarihi_no: '08.06.2026/003',
    is_emri_no: '',
    tarih: bugun,
    ayristirma_lot_no: '',
    uretim_lot_no: '',
    stok_bolgesi_ayristirma: '',
    stok_bolgesi_uretim: '',
    urun_kodu: 'r-LDPE 3000',
    ayristirma_hatti: '1. Hat',
    manuel_ayristirma: true,
    besleme_sekli: 'DIŞAN HATTI',
    ayristirma_kapasitesi: '',
    yikama_hatti: '1. Hat',
    extruder_hatti: '1. Extruder',
    uretim_kapasitesi: '',
    mesh_filtre_basinci: '',
    mesh_filtre_elek_tipi: '',
    lazer_filtre_basinci: '',
    lazer_filtre_elek_tipi: '',
    dolum_tipi: 'Big Bag',
    silo_bosaltimi: '',
    not_aciklama: '',
    imza: aktifKullaniciAdi || ''
  })

  const [numaraOnizleme,setNumaraOnizleme]=useState('')
  const [numaraYenile,setNumaraYenile]=useState(0)
  useEffect(()=>{
    if(arsivModu || !emirGiris || aktifForm!=='is_emri' || !ief.tarih) return
    let iptal=false
    setNumaraOnizleme('')
    supabase.rpc('csr_is_emri_siradaki_numara',{p_tarih:ief.tarih}).then(({data,error})=>{
      if(!iptal && !error) setNumaraOnizleme(data||'')
    }).catch(()=>{})
    return ()=>{iptal=true}
  },[arsivModu,emirGiris,aktifForm,ief.tarih,numaraYenile])
  const [emirStoklari, setEmirStoklari] = useState([])
  const [emirStokYukleniyor, setEmirStokYukleniyor] = useState(false)
  const [emirStokHata, setEmirStokHata] = useState('')
  useEffect(() => {
    if (arsivModu || !emirGiris || aktifForm !== 'is_emri') return
    let iptal = false
    setEmirStokYukleniyor(true)
    setEmirStokHata('')
    supabase.rpc('csr_15_is_emri_stoklari').then(({data,error}) => {
      if (iptal) return
      if (error || !Array.isArray(data)) {
        setEmirStoklari([])
        setEmirStokHata(error?.message || 'Stok listesi alınamadı.')
      } else setEmirStoklari(data)
      setEmirStokYukleniyor(false)
    }).catch(error => {
      if (!iptal) { setEmirStoklari([]); setEmirStokHata(error?.message || 'Stok listesi alınamadı.'); setEmirStokYukleniyor(false) }
    })
    return () => { iptal = true }
  }, [arsivModu, emirGiris, aktifForm])
  const emirHamStoklari = emirStoklari.filter(s => s.malzeme_turu === 'HAM')
  const emirAraStoklari = emirStoklari.filter(s => ['ARAŞEFFAF','BALKÖPÜĞÜ','RENKLİ'].includes(s.malzeme_turu))
  const [hamSecim,setHamSecim]=useState([])
  const [araSecim,setAraSecim]=useState([])
  const [ekLot,setEkLot]=useState('')
  const lotParcala=v=>[...new Set(String(v||'').split(/[,;\n]+/).map(x=>x.trim().toUpperCase()).filter(Boolean))]
  const hamSecili=emirHamStoklari.filter(s=>hamSecim.includes(String(s.kullanim_id)))
  const hamLotlar=lotParcala(hamSecili.map(s=>s.lot_no).join(', '))
  const uretimLotlar=lotParcala(ief.uretim_lot_no)
  const lotEkle=lot=>setIef(prev=>({...prev,uretim_lot_no:lotParcala([prev.uretim_lot_no,lot].join(', ')).join(', ')}))
  const secimDegistir=(setter,id,checked)=>setter(prev=>checked?[...new Set([...prev,id])]:prev.filter(x=>x!==id))
  const emirKayitKilidi = useRef(false)
  const ukfTaslak = useFormTaslak({uid,form:'uretim_kayit',enabled:!pilotEnabled && !arsivModu && (!sadeceAyristirma && formGiris),initial:()=>({
    dokuman_no: 'ÜRT.FR.001',
    ilk_yayin_tarihi: '14.05.2024',
    revizyon_tarihi_no: '10.03.2026/04',
    is_emri_no: '',
    vardiya: formScope.vardiya === 1 ? 'SABAH' : 'GECE',
    tarih: formScope.gun,
    hammadde: 'LDPE',
    hammadde_cinsi: 'BAL KÖPÜĞÜ',
    renkli_detay: '',
    hammadde_lot_no: '',
    hat_kombinasyonu: '2.EXTRUDER / 2.YIKAMA',
    besleme_hat_secili: false,
    besleme_stok_secili: true,
    besleme_hat_kg: '',
    stok_balya_kg: '',
    uretilen_urun: 'r-LDPE 3000',
    uretilen_kg: '',
    ara_mamul: {
      gaz: '',
      renk: '',
      koku: '',
      yanik: '',
      kirlilik: ''
    },
    mesh_filtre_takoz_kg: '',
    lazer_filtre_takoz_kg: '',
    havuz_alti_kg: '',
    lazer_filtre_elek: '200',
    mesh_filtre_elek_tip: '20-30',
    mesh_filtre_elek_adet: '24',
    kesintisiz_sure_saat: '12',
    saatlik_kapasite: '',
    dolum_tipi: 'Big Bag',
    bigbag_listesi: [{ no: 1, kg: '' }],
    operator_aciklamasi: '',
    formu_dolduran: aktifKullaniciAdi || '',
    kontrol_eden: ''
  })})
  const ukf = ukfTaslak.data, setUkf = ukfTaslak.set

  const mkfTaslak = useFormTaslak({uid,form:'uretim_makina',enabled:!pilotEnabled && !arsivModu && (!sadeceAyristirma && formGiris),initial:()=>({
    dokuman_no: 'ÜRT.FR.003',
    ilk_yayin_tarihi: '14.05.2024',
    revizyon_tarihi_no: '25.11.2024 / 02',
    is_emri_no: '',
    hammadde_lot_no: '',
    vardiya: formScope.vardiya === 1 ? 'SABAH' : 'GECE',
    secili_extruder: '1.EXTRUDER',
    secili_yikama: '1.YIKAMA',
    tarih: formScope.gun,
    yikama_satirlari: [yeniSatir('yik')],
    granul_satirlari: [yeniSatir('gra')],
    formu_dolduran: aktifKullaniciAdi || '',
    kontrol_eden: ''
  })})
  const mkf = mkfTaslak.data, setMkf = mkfTaslak.set

  const acfTaslak = useFormTaslak({uid,form:'ayristirma_cizelge',enabled:!arsivModu && (sadeceAyristirma && ayrGiris),initial:()=>({
    dokuman_no: 'ÜRT.FR.004',
    ilk_yayin_tarihi: '14.05.2024',
    revizyon_tarihi_no: '',
    is_emri_no: '',
    tarih: formScope.gun,
    vardiya: formScope.vardiya === 1 ? 'SABAH' : 'GECE',
    verilen_balya_no: '',
    verilen_toplam_kg: '',
    hat_1: true,
    hat_2: false,
    elle_ayristirma: false,
    bal_kopugu_kg: '',
    renkli_kg: '',
    jelatin_kg: '',
    pp_pet_serit_kg: '',
    hammadde_torbasi_kg: '',
    demir_kg: '',
    kasa_kg: '',
    cop_kg: '',
    pres_ara_seffaf_kg: '',
    pres_renkli_kg: '',
    pres_bal_kopugu_kg: '',
    pres_hammadde_torbasi_kg: '',
    toplam_kg: '',
    yapan: aktifKullaniciAdi || '',
    kontrol_eden: '',
    aciklama: ''
  })})
  const acf = acfTaslak.data, setAcf = acfTaslak.set

  // Günlük iş emri arşiv listesinden değil, gün ve rol kontrollü RPC'den okunur.
  const emirBolum = sadeceAyristirma ? 'ayristirma' : 'uretim'
  const emirBaglaAktif = !arsivModu && !pilotEnabled && (sadeceAyristirma ? ayrGiris : formGiris)
  const yerelGunluk = useGunlukIsEmri(emirBolum, emirBaglaAktif && !ortakGunluk, uid)
  const gunluk = ortakGunluk || yerelGunluk
  const [emirHat, setEmirHat] = useState('')
  const gunlukEmir = emirCoz(gunluk.emirler, emirBolum, emirHat)
  const aktifTaslak = ({ayristirma:acfTaslak,uretim_kayit:ukfTaslak,makina_kullanim:mkfTaslak,hat_kontrol:khfTaslak})[aktifForm]
  const aktifVeri = aktifTaslak?.data
  const lotAlan = sadeceAyristirma ? 'verilen_balya_no' : 'hammadde_lot_no'
  const dolu = v => v != null && String(v).trim() !== ''
  const olcumVar = f => {
    if (!f) return false
    if (aktifForm === 'uretim_kayit') return ['uretilen_kg','silo_kg','besleme_hat_kg','stok_balya_kg','mesh_filtre_takoz_kg','lazer_filtre_takoz_kg','havuz_alti_kg','operator_aciklamasi'].some(k=>dolu(f[k])) || Object.values(f.ara_mamul||{}).some(dolu) || (f.bigbag_listesi||[]).some(b=>dolu(b.kg))
    if (aktifForm === 'ayristirma') return Object.entries(f).some(([k,v])=>k.endsWith('_kg')&&dolu(v)) || dolu(f.aciklama)
    if (aktifForm === 'makina_kullanim') return [...(f.yikama_satirlari||[]),...(f.granul_satirlari||[])].some(r=>Object.entries(r).some(([k,v])=>k!=='id'&&dolu(v)))
    if (aktifForm === 'hat_kontrol') return (f.satirlar||[]).some(r=>Object.entries(r).some(([k,v])=>k!=='saat'&&dolu(v)))
    return false
  }
  let gunlukHata = emirBaglaAktif && aktifTaslak ? emirHatasi(gunluk, gunlukEmir, emirBolum) : ''
  if (emirBaglaAktif && aktifTaslak && !gunlukHata && gunluk.gun !== formScope.gun) gunlukHata = 'Üretim günü değişti. Taslağı koruyup bölümü yeniden açın.'
  if (emirBaglaAktif && aktifForm==='uretim_kayit' && !gunlukHata && gunlukEmir?.urun_kodu && !URETIM_URUN_KODLARI.includes(gunlukEmir.urun_kodu)) gunlukHata = 'İş emrindeki ürün kodu geçersiz. Amire bildirin.'
  if (emirBaglaAktif && aktifForm==='uretim_kayit' && !gunlukHata && gunlukEmir?.dolum_tipi && !dolumTipi(gunlukEmir.dolum_tipi)) gunlukHata = 'İş emrindeki dolum tipi geçersiz. Amire bildirin.'
  if (emirBaglaAktif && aktifTaslak && !gunlukHata && !emirKimlikUyumlu(aktifVeri, gunlukEmir, emirBolum, olcumVar(aktifVeri), lotAlan)) gunlukHata = 'Bu taslak farklı bir iş emrine ait olabilir. Ölçümler korunuyor; amir kontrolü gerekli.'
  function emirAlanlari(e, tab) {
    const base = {is_emri_id:e.id,is_emri_no:e.is_emri_no,tarih:e.tarih}
    if(tab==='ayristirma') return {...base,verilen_balya_no:emirLot(e,'ayristirma'),hat_1:hatNo(e.ayristirma_hatti)==='1',hat_2:hatNo(e.ayristirma_hatti)==='2',elle_ayristirma:!!e.manuel_ayristirma}
    const x=hatNo(e.extruder_hatti), y=hatNo(e.yikama_hatti)
    const lot={...base,hammadde_lot_no:emirLot(e,'uretim')}
    if(tab==='uretim_kayit') return {...lot,hat_kombinasyonu:emirHatti(e,'uretim'),...(e.urun_kodu?{uretilen_urun:e.urun_kodu}:{}),...(e.dolum_tipi && (!aktifVeri?.dolum_tipi || aktifVeri?.is_emri_id !== e.id)?{dolum_tipi:dolumTipi(e.dolum_tipi)}:{}),...(e.lazer_filtre_elek_tipi?{lazer_filtre_elek:e.lazer_filtre_elek_tipi}:{}),...(e.mesh_filtre_elek_tipi?{mesh_filtre_elek_tip:e.mesh_filtre_elek_tipi}:{})}
    if(tab==='makina_kullanim') return {...lot,secili_extruder:`${x}.EXTRUDER`,secili_yikama:`${y}.YIKAMA`}
    return {...lot,aktif_hatlar:{extruder1:x==='1',extruder2:x==='2',yikama1:y==='1',yikama2:y==='2'}}
  }
  const emirPatch = emirBaglaAktif && aktifTaslak && !gunlukHata && gunlukEmir ? emirAlanlari(gunlukEmir,aktifForm) : null
  const emirHazir = !!emirPatch && Object.entries(emirPatch).every(([k,v])=>JSON.stringify(aktifVeri?.[k])===JSON.stringify(v))
  useEffect(()=>{
    if(!emirPatch || !aktifTaslak?.ready || aktifTaslak.blocked || emirHazir || kaydediliyor) return
    aktifTaslak.set(prev=>({...prev,...emirPatch}))
  },[aktifForm,aktifVeri,gunlukEmir,gunlukHata,aktifTaslak?.ready,aktifTaslak?.blocked,kaydediliyor])
  async function formEmriniDogrula(){
    if(!emirBaglaAktif) return
    if(!emirHazir) throw Error(gunlukHata || 'İş emri henüz taslağa aktarılmadı.')
    await emirGuncelDogrula(emirBolum,gunlukEmir,gunluk.gun)
  }
  const gunlukBilgi = emirBaglaAktif && aktifTaslak ? <GunlukEmirBilgisi g={gunluk} emir={gunlukEmir} bolum={emirBolum} hat={emirHat} setHat={setEmirHat} hata={gunlukHata} locked={kaydediliyor}/> : null

  const gecmisiYukle = useCallback(async () => {
    const getir = (tablo, hedef) => sadeceAyristirma && hedef !== 'ayristirma' ? Promise.resolve({data: [], error: null}) : arsivHedef === hedef
      ? tumArsivKayitlariniGetir(tablo)
      : supabase.from(tablo).select('*').order('id', { ascending: false }).limit(200)
    if (arsivModu) { setGecmisYuklendi(false); setArsivHatasi('') }
    try {
      const [
        { data: uData, error: uErr },
        { data: mData, error: mErr },
        { data: iData, error: iErr },
        { data: kData, error: kErr },
        { data: aData, error: aErr }
      ] = await Promise.all([
        getir('uretim_kayit_formlari', 'uretim_kayit'),
        getir('makina_kullanim_formlari', 'makina_kullanim'),
        getir('is_emirleri', 'is_emri'),
        getir('uretim_hatti_kontrol_formlari', 'hat_kontrol'),
        getir('ayristirma_cizelgeleri', 'ayristirma')
      ])
      const seciliHata = {uretim_kayit:uErr, makina_kullanim:mErr, is_emri:iErr, hat_kontrol:kErr, ayristirma:aErr}[arsivHedef]
      if (arsivModu && seciliHata) setArsivHatasi('Arşiv yüklenemedi. Yenile ile tekrar deneyin.')
      if (!uErr && Array.isArray(uData)) {
        setUretimGecmisi(uData)
      }
      if (!mErr && Array.isArray(mData)) {
        setMakinaGecmisi(mData)
      }
      if (!iErr && Array.isArray(iData)) {
        setIsEmirleri(iData)
      }
      if (!kErr && Array.isArray(kData)) {
        setKontrolGecmisi(kData)
      }
      if (!aErr && Array.isArray(aData)) {
        setAyristirmaGecmisi(aData)
      }
    } catch (error) {
      if (arsivModu) setArsivHatasi('Arşiv yüklenemedi. Yenile ile tekrar deneyin.')
      else throw error
    } finally {
      setGecmisYuklendi(true)
    }
  }, [arsivHedef, arsivModu, sadeceAyristirma])

  const initialForms = useRef(null)
  if (!initialForms.current) initialForms.current = { uretim_kayit: ukf, makina_kullanim: mkf, hat_kontrol: khf }
  const onay = useUretimOnay({
    enabled: pilotEnabled,
    activeTab: aktifForm, setTab: setAktifFormRaw,
    forms: { uretim_kayit: ukf, makina_kullanim: mkf, hat_kontrol: khf },
    setters: { uretim_kayit: setUkf, makina_kullanim: setMkf, hat_kontrol: f => { setKhf(f); setAktifSaatIndex(0) } },
    initialForms: initialForms.current, username: aktifKullaniciAdi,
    account: uid, onApproved: async () => { await gecmisiYukle(); await onDepoVerileriYenile?.() }
  })
  function setAktifForm(next) {
    if (pilotEnabled && (onay.busy || (onay.session && next !== onay.session.tab))) {
      setMesaj('Önce açık taslağı kaydedip kapatın.'); return
    }
    setAktifFormRaw(next)
  }
  const pilotFormDisabled = tab => pilotEnabled && (onay.busy || onay.blocked || onay.session?.tab !== tab)

  useEffect(() => {
    gecmisiYukle()
  }, [gecmisiYukle])

  useEffect(() => {
    if (aktifKullaniciAdi) {
      setUkf(prev => ({ ...prev, formu_dolduran: prev.formu_dolduran || aktifKullaniciAdi }))
      setMkf(prev => ({ ...prev, formu_dolduran: prev.formu_dolduran || aktifKullaniciAdi }))
      setIef(prev => ({ ...prev, imza: prev.imza || aktifKullaniciAdi }))
      setKhf(prev => ({ ...prev, formu_dolduran: prev.formu_dolduran || aktifKullaniciAdi }))
      setAcf(prev => ({ ...prev, yapan: prev.yapan || aktifKullaniciAdi }))
    }
  }, [aktifKullaniciAdi])

  // 08:05 (TSİ) Otomatik Rapor Maili Oluşturma ve Gönderme
  const gunlukRaporMailiHazirla = useCallback(
    hedefTarih => {
      const dun = tarihOtele(hedefTarih, -1)
      const ilgiliUretim = uretimGecmisi.filter(k => {
        const t = String(k.tarih || '').slice(0, 10)
        return t === hedefTarih || t === dun
      })
      const ilgiliMakina = makinaGecmisi.filter(k => {
        const t = String(k.tarih || '').slice(0, 10)
        return t === hedefTarih || t === dun
      })
      const ilgiliAyristirma = ayristirmaGecmisi.filter(k => {
        const t = String(k.tarih || '').slice(0, 10)
        return t === hedefTarih || t === dun
      })

      const topUretim = ilgiliUretim.reduce((acc, k) => acc + sayiCevir(k.uretilen_kg), 0)
      const topTakoz = ilgiliUretim.reduce(
        (acc, k) => acc + sayiCevir(k.mesh_filtre_takoz_kg) + sayiCevir(k.lazer_filtre_takoz_kg),
        0
      )
      const topHavuz = ilgiliUretim.reduce((acc, k) => acc + sayiCevir(k.havuz_alti_kg), 0)
      const topAyristirmaCikan = ilgiliAyristirma.reduce((acc, k) => acc + sayiCevir(k.toplam_kg), 0)

      let durusDk = 0
      const durusNedenleri = []
      ilgiliMakina.forEach(form => {
        const hatAd =
          form.secili_extruder && form.secili_yikama
            ? `${form.secili_extruder} / ${form.secili_yikama}`
            : form.hat_secimi || 'Hat'
        ;[...(form.yikama_satirlari || []), ...(form.granul_satirlari || [])].forEach(s => {
          const dk = sureyiDakikayaCevir(s.durma_suresi, 'dk')
          durusDk += dk
          if (dk > 0 || (s.durma_sebebi && s.durma_sebebi.trim() && s.durma_sebebi.trim() !== '-')) {
            durusNedenleri.push(
              `- [${form.tarih || '-'} | ${form.vardiya || '-'} | ${hatAd}] ${
                dk > 0 ? dakikayiSaatMetnineCevir(dk) : s.durma_suresi || '-'
              }: ${s.durma_sebebi || 'Belirtilmemiş'}`
            )
          }
        })
      })

      const konu = `CSR Plastic • 08:05 Günlük Üretim & Duruş Özeti (${hedefTarih})`
      const metin = [
        `Merhaba CSR Depo Ekibi,`,
        ``,
        `${hedefTarih} saat 08:05 (TSİ) otomatik vardiya/üretim özeti (${dun} - ${hedefTarih}):`,
        ``,
        `1. ÜRETİM ÖZETİ (ÜRT.FR.001)`,
        `- Kayıt Sayısı: ${ilgiliUretim.length} form`,
        `- Toplam Net Üretim: ${topUretim.toLocaleString('tr-TR')} kg`,
        `- Toplam Takoz (Mesh + Lazer): ${topTakoz.toLocaleString('tr-TR')} kg`,
        `- Toplam Havuz Altı: ${topHavuz.toLocaleString('tr-TR')} kg`,
        ``,
        `2. AYRIŞTIRMA ÇİZELGESİ`,
        `- Kayıt Sayısı: ${ilgiliAyristirma.length} form`,
        `- Toplam Ayrıştırılan Çıktı: ${topAyristirmaCikan.toLocaleString('tr-TR')} kg`,
        ``,
        `3. DURUŞ ÖZETİ (ÜRT.FR.003)`,
        `- Toplam Duruş Süresi: ${dakikayiSaatMetnineCevir(durusDk)}`,
        durusNedenleri.length > 0 ? durusNedenleri.join('\n') : `- Kayıtlı duruş sebebi bulunmuyor.`,
        ``,
        `Not: Bu özet otomatik olarak 08:05 (Europe/Istanbul) zamanlamasıyla ${OTO_MAIL_ALICI} adresine iletilmek üzere oluşturulmuştur.`
      ].join('\n')

      return {
        kime: OTO_MAIL_ALICI,
        konu,
        metin,
        raporTarihi: hedefTarih,
        zamanDilimi: ISTANBUL_TZ,
        olusturulmaZamani: new Date().toISOString(),
        istatistik: {
          uretimFormSayisi: ilgiliUretim.length,
          topUretimKg: topUretim,
          topTakozKg: topTakoz,
          topHavuzKg: topHavuz,
          topAyristirmaKg: topAyristirmaCikan,
          toplamDurusDk: durusDk
        }
      }
    },
    [uretimGecmisi, makinaGecmisi, ayristirmaGecmisi]
  )

  const otomatikMailGonder = useCallback(
    async (hedefTarih, manuelTetik = false) => {
      if (CSR_URETIM_PILOT || mailKilidiRef.current) return
      mailKilidiRef.current = true
      setMailGonderiliyor(true)

      try {
        const paket = gunlukRaporMailiHazirla(hedefTarih)
        let hariciMailBasarili = false

        if (OTO_MAIL_ENDPOINT) {
          const resp = await fetch(OTO_MAIL_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(paket)
          })
          hariciMailBasarili = resp.ok
        }

        const logKaydi = {
          kime: paket.kime,
          konu: paket.konu,
          metin: paket.metin,
          rapor_tarihi: paket.rapor_tarihi,
          tetik_saati: '08:05',
          durum: hariciMailBasarili ? 'GONDERILDI' : OTO_MAIL_ENDPOINT ? 'HATA' : 'KUYRUKTA',
          olusturan_kullanici: aktifKullaniciAdi || (manuelTetik ? 'Manuel Test' : 'Sistem (08:05)'),
          olusturulma_zamani: paket.olusturulmaZamani
        }

        const oncekiLoglar = JSON.parse(localStorage.getItem('csr_0805_mail_loglari') || '[]')
        const guncelLoglar = [logKaydi, ...(Array.isArray(oncekiLoglar) ? oncekiLoglar : [])].slice(0, 50)
        localStorage.setItem('csr_0805_mail_loglari', JSON.stringify(guncelLoglar))

        if (!manuelTetik && (hariciMailBasarili || !OTO_MAIL_ENDPOINT)) {
          localStorage.setItem(OTO_MAIL_SON_GONDERIM_KEY, hedefTarih)
        }

        try {
          await supabase.from('otomatik_rapor_mailleri').insert([logKaydi])
        } catch {}

        if (hariciMailBasarili) {
          setMesaj(
            manuelTetik
              ? `✓ Test maili (${OTO_MAIL_ALICI}) başarıyla gönderildi.`
              : `✓ 08:05 otomatik raporu (${OTO_MAIL_ALICI}) başarıyla gönderildi.`
          )
        } else if (manuelTetik) {
          setMesaj(
            OTO_MAIL_ENDPOINT
              ? `08:05 endpoint yanıtı başarısız döndü (${OTO_MAIL_ALICI}).`
              : `✓ 08:05 mail paketi hazırlandı ve loglandı (${OTO_MAIL_ALICI}). Canlı gönderim için VITE_OTO_MAIL_ENDPOINT tanımlayın.`
          )
        }
      } catch (err) {
        if (manuelTetik) {
          setMesaj(`08:05 mail hazırlama hatası: ${err?.message || 'Bilinmeyen hata'}`)
        }
      } finally {
        setMailGonderiliyor(false)
        mailKilidiRef.current = false
      }
    },
    [aktifKullaniciAdi, gunlukRaporMailiHazirla]
  )

  useEffect(() => {
    if (CSR_URETIM_PILOT || !gecmisYuklendi || !tamYetkiliKullanici) return

    const kontrolEt = () => {
      const { tarihStr: istanbulTarihi, toplamDakika } = getIstanbulZamanBilgisi()
      const hedefDakika = OTO_MAIL_SAAT * 60 + OTO_MAIL_DAKIKA
      const sonGonderilenTarih = localStorage.getItem(OTO_MAIL_SON_GONDERIM_KEY)

      if (toplamDakika >= hedefDakika && sonGonderilenTarih !== istanbulTarihi) {
        otomatikMailGonder(istanbulTarihi, false)
      }
    }

    kontrolEt()
    const timer = setInterval(kontrolEt, 30000)
    return () => clearInterval(timer)
  }, [gecmisYuklendi, otomatikMailGonder, tamYetkiliKullanici])

  const hesaplananAyristirmaToplamKg =
    sayiCevir(acf.bal_kopugu_kg) +
    sayiCevir(acf.renkli_kg) +
    sayiCevir(acf.jelatin_kg) +
    sayiCevir(acf.pp_pet_serit_kg) +
    sayiCevir(acf.hammadde_torbasi_kg) +
    sayiCevir(acf.demir_kg) +
    sayiCevir(acf.kasa_kg) +
    sayiCevir(acf.cop_kg) +
    sayiCevir(acf.pres_ara_seffaf_kg) +
    sayiCevir(acf.pres_renkli_kg) +
    sayiCevir(acf.pres_bal_kopugu_kg) +
    sayiCevir(acf.pres_hammadde_torbasi_kg)

  const aktifAyristirmaToplamKg =
    String(acf.toplam_kg || '').trim() !== '' ? sayiCevir(acf.toplam_kg) : hesaplananAyristirmaToplamKg

  const verilenAyristirmaKg = sayiCevir(acf.verilen_toplam_kg)
  const ayristirmaFarkKg = verilenAyristirmaKg - aktifAyristirmaToplamKg

  function ayristirmaHatOzeti(kayit) {
    const hatlar = []
    if (kayit?.hat_1) hatlar.push('1.HAT')
    if (kayit?.hat_2) hatlar.push('2.HAT')
    if (kayit?.elle_ayristirma) hatlar.push('ELLE AYRIŞTIRMA')
    return hatlar.length > 0 ? hatlar.join(' + ') : 'Hat Seçilmedi'
  }

  async function ayristirmaFormuKaydet(e) {
    e.preventDefault()
    if (!ayrGiris || kaydediliyor || acfTaslak.blocked) return
    if (taslakKayitKilidi.current) return
    taslakKayitKilidi.current=true
    setKaydediliyor(true)
    try {
    await formEmriniDogrula()
    if (!await acfTaslak.flush()) { setMesaj('Taslak sunucuyla eşitlenmedi. İnterneti ve kayıt durumunu kontrol edin.'); return }
    setKaydediliyor(true)
    setMesaj('')

    const girenKg = sayiCevir(acf.verilen_toplam_kg)
    const cikanKg = aktifAyristirmaToplamKg
    const farkKg = girenKg - cikanKg

    const kayit = {
      ...acf,
      verilen_toplam_kg: girenKg,
      toplam_kg: cikanKg,
      fark_kg: farkKg,
      yerel_id: `ac-${Date.now()}`,
      olusturan_kullanici: aktifKullaniciAdi || acf.yapan || 'Operatör',
      olusturulma_zamani: new Date().toISOString()
    }

    const { error } = await supabase.from('ayristirma_cizelgeleri').insert([
      {
        dokuman_no: kayit.dokuman_no,
        is_emri_no: kayit.is_emri_no || null,
        is_emri_id: kayit.is_emri_id || null,
        tarih: kayit.tarih || null,
        vardiya: kayit.vardiya,
        verilen_balya_no: kayit.verilen_balya_no || null,
        verilen_toplam_kg: girenKg,
        hat_1: Boolean(kayit.hat_1),
        hat_2: Boolean(kayit.hat_2),
        elle_ayristirma: Boolean(kayit.elle_ayristirma),
        bal_kopugu_kg: sayiCevir(kayit.bal_kopugu_kg),
        renkli_kg: sayiCevir(kayit.renkli_kg),
        jelatin_kg: sayiCevir(kayit.jelatin_kg),
        pp_pet_serit_kg: sayiCevir(kayit.pp_pet_serit_kg),
        hammadde_torbasi_kg: sayiCevir(kayit.hammadde_torbasi_kg),
        demir_kg: sayiCevir(kayit.demir_kg),
        kasa_kg: sayiCevir(kayit.kasa_kg),
        cop_kg: sayiCevir(kayit.cop_kg),
        pres_ara_seffaf_kg: sayiCevir(kayit.pres_ara_seffaf_kg),
        pres_renkli_kg: sayiCevir(kayit.pres_renkli_kg),
        pres_bal_kopugu_kg: sayiCevir(kayit.pres_bal_kopugu_kg),
        pres_hammadde_torbasi_kg: sayiCevir(kayit.pres_hammadde_torbasi_kg),
        toplam_kg: cikanKg,
        fark_kg: farkKg,
        yapan: kayit.yapan || null,
        kontrol_eden: kayit.kontrol_eden || null,
        aciklama: kayit.aciklama || null,
        olusturan_kullanici: kayit.olusturan_kullanici
      }
    ])

    if (error) {
      setMesaj(`Ayrıştırma Çizelgesi kaydedilemedi: ${error.message}`)
    } else {
      try { await acfTaslak.finish() } catch (e) { setMesaj('Kayıt tamamlandı ancak taslak temizlenemedi. Tekrar göndermeden arşivi kontrol edin.'); gecmisiYukle(); return }
      setMesaj(
        `✓ Ayrıştırma Çizelgesi (${kayit.vardiya} • Giren: ${girenKg.toLocaleString('tr-TR')} kg / Çıkan: ${cikanKg.toLocaleString('tr-TR')} kg) kaydedildi.`
      )
      gecmisiYukle()
    }
    } catch(e) { setMesaj('Kayıt sonucu doğrulanamadı; taslak korundu. '+(e?.message||'')) } finally { taslakKayitKilidi.current=false; setKaydediliyor(false) }
  }

  function kontrolVardiyaSec(yeniVardiya) {
    setAktifSaatIndex(0)
    setKhf(prev => ({
      ...prev,
      vardiya_tipi: yeniVardiya,
      satirlar: vardiyaSaatSatirlariOlustur(yeniVardiya, prev.satirlar)
    }))
  }

  function kontrolSatirDegistir(satirIndex, alan, deger) {
    setKhf(prev => {
      const guncelSatirlar = [...prev.satirlar]
      guncelSatirlar[satirIndex] = {
        ...guncelSatirlar[satirIndex],
        [alan]: deger
      }
      return { ...prev, satirlar: guncelSatirlar }
    })
  }

  async function kontrolFormuKaydet(e) {
    e.preventDefault()
    if (!formGiris || kaydediliyor || khfTaslak.blocked) return
    if (pilotEnabled) { if (!pilotFormDisabled('hat_kontrol')) return onay.submit('hat_kontrol'); return }
    if (taslakKayitKilidi.current) return
    taslakKayitKilidi.current=true
    setKaydediliyor(true)
    try {
    await formEmriniDogrula()
    if (!await khfTaslak.flush()) { setMesaj('Taslak sunucuyla eşitlenmedi. İnterneti ve kayıt durumunu kontrol edin.'); return }
    setKaydediliyor(true)
    setMesaj('')

    const kayit = {
      ...khf,
      yerel_id: `kh-${Date.now()}`,
      olusturan_kullanici: aktifKullaniciAdi || khf.formu_dolduran || 'Operatör',
      olusturulma_zamani: new Date().toISOString()
    }

    const { error } = await supabase.from('uretim_hatti_kontrol_formlari').insert([
      {
        dokuman_no: kayit.dokuman_no,
        ilk_yayin_tarihi: kayit.ilk_yayin_tarihi,
        revizyon_tarihi_no: kayit.revizyon_tarihi_no || null,
        is_emri_no: kayit.is_emri_no || null,
        hammadde_lot_no: kayit.hammadde_lot_no || null,
        tarih: kayit.tarih || null,
        vardiya_tipi: kayit.vardiya_tipi,
        aktif_hatlar: kayit.aktif_hatlar,
        satirlar: kayit.satirlar,
        formu_dolduran: kayit.formu_dolduran || null,
        kontrol_eden: kayit.kontrol_eden || null,
        olusturan_kullanici: kayit.olusturan_kullanici
      }
    ])

    if (error) {
      setMesaj(`Kontrol formu veritabanına kaydedilemedi: ${error.message}`)
    } else {
      try { await khfTaslak.finish() } catch (e) { setMesaj('Kayıt tamamlandı ancak taslak temizlenemedi. Tekrar göndermeden arşivi kontrol edin.'); gecmisiYukle(); return }
      setMesaj(`✓ Üretim Hattı Kontrol Formu (ÜRT.FR.002 - ${kayit.vardiya_tipi}) kaydedildi.`)
      gecmisiYukle()
    }
    } catch(e) { setMesaj('Kayıt sonucu doğrulanamadı; taslak korundu. '+(e?.message||'')) } finally { taslakKayitKilidi.current=false; setKaydediliyor(false) }
  }

  function isEmriBul(isEmriNo) {
    const aranan = String(isEmriNo || '').trim().toLowerCase()
    if (!aranan) return null
    return isEmirleri.find(item => String(item.is_emri_no || '').trim().toLowerCase() === aranan) || null
  }

  function uretimFormunaIsEmriUygula(isEmriNo) {
    const eslesen = isEmriBul(isEmriNo)
    setUkf(prev => ({
      ...prev,
      is_emri_no: isEmriNo,
      ...(eslesen
        ? {
            tarih: pilotEnabled ? prev.tarih : eslesen.tarih || prev.tarih,
            hammadde_lot_no: eslesen.uretim_lot_no || prev.hammadde_lot_no,
            uretilen_urun: eslesen.urun_kodu || prev.uretilen_urun,
            hat_kombinasyonu: hatKombinasyonuEslestir(eslesen.extruder_hatti, eslesen.yikama_hatti),
            dolum_tipi: dolumTipi(eslesen.dolum_tipi) || prev.dolum_tipi
          }
        : {})
    }))
  }

  function makinaFormunaIsEmriUygula(isEmriNo) {
    const eslesen = isEmriBul(isEmriNo)
    setMkf(prev => ({
      ...prev,
      is_emri_no: isEmriNo,
      ...(eslesen
        ? {
            tarih: pilotEnabled ? prev.tarih : eslesen.tarih || prev.tarih,
            secili_extruder: String(eslesen.extruder_hatti || '').includes('2')
              ? '2.EXTRUDER'
              : '1.EXTRUDER',
            secili_yikama: String(eslesen.yikama_hatti || '').includes('2')
              ? '2.YIKAMA'
              : '1.YIKAMA'
          }
        : {})
    }))
  }

  async function isEmriKaydet(e) {
    e.preventDefault()
    if (!emirGiris || kaydediliyor || emirKayitKilidi.current) return
    emirKayitKilidi.current=true
    setKaydediliyor(true)
    setMesaj('')
    try {

    if (!dolumTipi(ief.dolum_tipi)) {setMesaj('En az bir dolum tipi seçin.');return}
    // Kaydetme stok düşümü yapmaz. Kaynakları sunucuda tekrar doğrulat.
    if (ekLot.trim()) {setMesaj('Ek LOT numarasını önce + LOT ekle ile listeye alın.');return}
    if (!hamSecim.length && !araSecim.length && !uretimLotlar.length) {setMesaj('En az bir stok bölgesi veya üretim LOT numarası girin.');return}
    const {data: stoklar, error: stokHatasi} = await supabase.rpc('csr_15_is_emri_stoklari')
    if (stokHatasi || !Array.isArray(stoklar)) {setMesaj('Stok doğrulanamadı: '+(stokHatasi?.message || 'Geçersiz yanıt'));return}
    const hamlar=stoklar.filter(s=>s.malzeme_turu==='HAM' && hamSecim.includes(String(s.kullanim_id)))
    const aralar=stoklar.filter(s=>['ARAŞEFFAF','BALKÖPÜĞÜ','RENKLİ'].includes(s.malzeme_turu) && araSecim.includes(String(s.kullanim_id)))
    if(hamlar.length!==hamSecim.length || aralar.length!==araSecim.length){setMesaj('Stok değişti. Sekmeyi yeniden açıp kaynakları kontrol edin.');return}
    const hamLotMetni=lotParcala(hamlar.map(s=>s.lot_no).join(', ')).join(', ')
    if(hamLotMetni!==hamLotlar.join(', ')){setMesaj('LOT değişti. Stok seçimini yenileyin.');return}

    const kayit = {
      ...ief,
      is_emri_no: null,
      yerel_id: `ie-${Date.now()}`,
      olusturan_kullanici: aktifKullaniciAdi || ief.imza || 'Planlama',
      olusturulma_zamani: new Date().toISOString()
    }

    const { data: yeniEmir, error } = await supabase.from('is_emirleri').insert([
      {
        dokuman_no: kayit.dokuman_no,
        is_emri_no: kayit.is_emri_no,
        tarih: kayit.tarih || null,
        ayristirma_lot_no: hamLotMetni || null,
        uretim_lot_no: uretimLotlar.join(', ') || null,
        stok_bolgesi_ayristirma: hamlar.map(s=>s.bolge_adi).join(', ') || null,
        stok_bolgesi_uretim: aralar.map(s=>s.bolge_adi).join(', ') || null,
        ayristirma_stok_kullanim_ids: hamlar.map(s=>s.kullanim_id),
        uretim_stok_kullanim_ids: aralar.map(s=>s.kullanim_id),
        urun_kodu: kayit.urun_kodu || null,
        ayristirma_hatti: kayit.ayristirma_hatti || null,
        manuel_ayristirma: Boolean(kayit.manuel_ayristirma),
        besleme_sekli: kayit.besleme_sekli || null,
        ayristirma_kapasitesi: kayit.ayristirma_kapasitesi || null,
        yikama_hatti: kayit.yikama_hatti || null,
        extruder_hatti: kayit.extruder_hatti || null,
        uretim_kapasitesi: kayit.uretim_kapasitesi || null,
        mesh_filtre_basinci: kayit.mesh_filtre_basinci || null,
        mesh_filtre_elek_tipi: kayit.mesh_filtre_elek_tipi || null,
        lazer_filtre_basinci: kayit.lazer_filtre_basinci || null,
        lazer_filtre_elek_tipi: kayit.lazer_filtre_elek_tipi || null,
        dolum_tipi: dolumTipi(kayit.dolum_tipi),
        silo_bosaltimi: kayit.silo_bosaltimi || null,
        not_aciklama: kayit.not_aciklama || null,
        imza: kayit.imza || null,
        olusturan_kullanici: kayit.olusturan_kullanici
      }
    ]).select('id,is_emri_no').single()

    if (error) {
      setMesaj(`İş emri veritabanına kaydedilemedi: ${error.message}`)
    } else {
      setMesaj(`✓ İş Emri (${yeniEmir.is_emri_no}) kaydedildi ve üretim formlarına aktarıldı.`)
      setNumaraYenile(v=>v+1)
      await gunluk.yenile()
      await gecmisiYukle()
    }
    } catch(e) {setMesaj('İş emri sonucu doğrulanamadı; tekrar kaydetmeden arşivi kontrol edin. '+(e.message||''))}
    finally {emirKayitKilidi.current=false;setKaydediliyor(false)}
  }

  function hatEtiketiOlustur(kayit) {
    if (kayit?.secili_extruder && kayit?.secili_yikama) {
      return `${kayit.secili_extruder} / ${kayit.secili_yikama}`
    }
    if (kayit?.secili_extruder) return kayit.secili_extruder
    if (kayit?.secili_yikama) return kayit.secili_yikama
    return kayit?.hat_secimi || 'Seçilmedi'
  }

  function raporPeriyotSec(mod) {
    setRaporModu(mod)
    if (mod === 'HAFTALIK') {
      setRaporBaslangic(tarihOtele(bugun, -6))
      setRaporBitis(bugun)
    } else if (mod === 'AYLIK') {
      setRaporBaslangic(tarihOtele(bugun, -29))
      setRaporBitis(bugun)
    }
  }

  const toplamBigBagKg = bigVar(ukf.dolum_tipi) ? (ukf.bigbag_listesi || []).reduce((top, b) => top + sayiCevir(b.kg), 0) : 0
  const netUretimKg = sayiCevir(dolumToplam(ukf))
  const araMamulToplamKg =
    sayiCevir(ukf.ara_mamul?.gaz) +
    sayiCevir(ukf.ara_mamul?.renk) +
    sayiCevir(ukf.ara_mamul?.koku) +
    sayiCevir(ukf.ara_mamul?.yanik) +
    sayiCevir(ukf.ara_mamul?.kirlilik)
  const toplamAlinanUrunKg = netUretimKg + araMamulToplamKg
  const kesintisizSaat = sayiCevir(ukf.kesintisiz_sure_saat)
  const hesaplananKapasite =
    ukf.saatlik_kapasite ||
    (toplamAlinanUrunKg > 0 && kesintisizSaat > 0
      ? (toplamAlinanUrunKg / kesintisizSaat).toFixed(1)
      : '')

  function bigbagSatirEkle() {
    setUkf(prev => ({
      ...prev,
      bigbag_listesi: [...prev.bigbag_listesi, { no: prev.bigbag_listesi.length + 1, kg: '' }]
    }))
  }

  function bigbagSatirDegistir(index, kg) {
    setUkf(prev => {
      const kopya = [...prev.bigbag_listesi]
      kopya[index] = { ...kopya[index], kg }
      return { ...prev, bigbag_listesi: kopya }
    })
  }

  function bigbagSatirSil(index) {
    setUkf(prev => {
      if (prev.bigbag_listesi.length <= 1) return prev
      const kalan = prev.bigbag_listesi
        .filter((_, i) => i !== index)
        .map((item, idx) => ({ ...item, no: idx + 1 }))
      return { ...prev, bigbag_listesi: kalan }
    })
  }

  function makinaSatirEkle(bolum) {
    setMkf(prev => ({
      ...prev,
      [bolum]: [...prev[bolum], yeniSatir(bolum)]
    }))
  }

  function makinaSatirDegistir(bolum, index, alan, deger) {
    setMkf(prev => {
      const liste = [...prev[bolum]]
      const satir = { ...liste[index], [alan]: deger }
      if ((alan === 'baslangic_saati' || alan === 'durus_saati') && satir.baslangic_saati && satir.durus_saati) {
        const otoSure = saatFarkiHesapla(satir.baslangic_saati, satir.durus_saati)
        if (otoSure) {
          satir.calisma_suresi = otoSure
        }
      }
      liste[index] = satir
      return { ...prev, [bolum]: liste }
    })
  }

  function makinaSatirSil(bolum, index) {
    setMkf(prev => {
      if (prev[bolum].length <= 1) return prev
      return { ...prev, [bolum]: prev[bolum].filter((_, i) => i !== index) }
    })
  }

  async function uretimFormuKaydet(e) {
    e.preventDefault()
    if (!formGiris || kaydediliyor || ukfTaslak.blocked) return
    if (taslakKayitKilidi.current || uretimKayitKilidi.current || pilotFormDisabled('uretim_kayit')) return
    const isEmri = String(ukf.is_emri_no || '').trim()
    const hatKg = ukf.besleme_hat_secili ? Number(ukf.besleme_hat_kg) : 0
    const stokKg = ukf.besleme_stok_secili ? Number(ukf.stok_balya_kg) : 0
    if (!isEmri) { setMesaj('İş emri numarası zorunludur.'); return }
    if ((!ukf.besleme_hat_secili && !ukf.besleme_stok_secili) ||
        (ukf.besleme_hat_secili && (!Number.isFinite(hatKg) || hatKg <= 0)) ||
        (ukf.besleme_stok_secili && (!Number.isFinite(stokKg) || stokKg <= 0))) {
      setMesaj('En az bir besleme kaynağı seçin ve seçilen her kaynak için sıfırdan büyük kg girin.')
      return
    }
    const beslemeTipi = [ukf.besleme_hat_secili && 'Ayrıştırma Hattı', ukf.besleme_stok_secili && 'Ayrıştırılmış Stok Balya'].filter(Boolean).join(' + ')
    const bagSatirlari = bigVar(ukf.dolum_tipi) ? ukf.bigbag_listesi.map(b => ({ no: b.no, kg: b.kg, is_emri_listesi: [isEmri] })) : []

    if (pilotEnabled) return onay.submit('uretim_kayit')
    if (dolumTipi(ukf.dolum_tipi) === BOTH) { setMesaj('Çift dolum yalnızca amir onay sistemiyle kaydedilebilir.'); return }
    if (taslakKayitKilidi.current) return
    taslakKayitKilidi.current=true
    setKaydediliyor(true)
    try {
    await formEmriniDogrula()
    if (!await ukfTaslak.flush()) { setMesaj('Taslak sunucuyla eşitlenmedi. İnterneti ve kayıt durumunu kontrol edin.'); return }

    uretimKayitKilidi.current = true
    setKaydediliyor(true)
    setMesaj('')

    try {
      const dbPayload = {
        dokuman_no: ukf.dokuman_no,
        is_emri_no: isEmri,
        vardiya: ukf.vardiya,
        tarih: ukf.tarih || null,
        hammadde: ukf.hammadde,
        hammadde_cinsi: ukf.hammadde_cinsi,
        hammadde_lot_no: ukf.hammadde_lot_no || null,
        hat_tipi: ukf.hat_kombinasyonu,
        besleme_tipi: beslemeTipi,
        besleme_ayristirma_kg: hatKg,
        besleme_stok_balya_kg: stokKg,
        uretilen_urun: ukf.uretilen_urun,
        uretilen_kg: netUretimKg,
        ara_mamul: ukf.ara_mamul,
        mesh_filtre_takoz_kg: sayiCevir(ukf.mesh_filtre_takoz_kg),
        lazer_filtre_takoz_kg: sayiCevir(ukf.lazer_filtre_takoz_kg),
        havuz_alti_kg: sayiCevir(ukf.havuz_alti_kg),
        lazer_filtre_elek: ukf.lazer_filtre_elek || null,
        mesh_filtre_elek_tip: ukf.mesh_filtre_elek_tip || null,
        mesh_filtre_elek_adet: ukf.mesh_filtre_elek_adet || null,
        kesintisiz_sure_saat: kesintisizSaat,
        saatlik_kapasite_kg_h: sayiCevir(hesaplananKapasite),
        dolum_tipi: ukf.dolum_tipi,
        bigbag_kg_listesi: bagSatirlari,
        formu_dolduran: ukf.formu_dolduran || null,
        kontrol_eden: ukf.kontrol_eden || null,
        olusturan_kullanici: aktifKullaniciAdi || ukf.formu_dolduran || 'Operatör',
        operator_aciklamasi: String(ukf.operator_aciklamasi || '').trim() || null
      }

      const bigbagler = bagSatirlari
        .map(bag => ({ kg: sayiCevir(bag.kg), is_emri: isEmri }))
        .filter(bag => bag.kg > 0)
      const depoUrunKodu = rLdpeKodNormalizeEt(ukf.uretilen_urun) || 'r-LDPE 1000'

      // Yanıt alınamadığında aynı formu yeniden göndermek aynı kayıt kimliğini kullanır.
      const icerik = JSON.stringify([dbPayload, bigbagler, depoUrunKodu])
      if (uretimKayitIstegi.current?.icerik !== icerik) {
        uretimKayitIstegi.current = { icerik, id: ukfTaslak.requestId || crypto.randomUUID() }
      }
      const { data, error } = await uretimVeBigBagKaydet(
        uretimKayitIstegi.current.id, dbPayload, bigbagler, depoUrunKodu
      )
      if (error) throw error

      let kayitMesaji = data.tekrar
        ? 'Bu üretim formu daha önce kaydedildi.'
        : data.bigbag_sayisi > 0
          ? `Üretim formu ve ${data.bigbag_sayisi} BigBag kaydedildi.`
          : 'Üretim formu kaydedildi. Aktarılacak BigBag satırı yok.'
      if (bigbagler.length && onDepoVerileriYenile) {
        const yenilendi = await onDepoVerileriYenile().catch(() => false)
        if (!yenilendi) kayitMesaji += ' Depo listesi yenilenemedi.'
      }

      try { await ukfTaslak.finish() } catch (e) { kayitMesaji += " Taslak temizlenemedi; tekrar kaydetmeden arşivi kontrol edin." }
      setMesaj(kayitMesaji)
      gecmisiYukle().catch(() => setMesaj(`${kayitMesaji} Üretim geçmişi yenilenemedi.`))
    } catch (error) {
      setMesaj(`Üretim kaydı doğrulanamadı. Formu değiştirmeden tekrar deneyebilirsiniz. ${error?.message || ''}`)
    } finally {
      uretimKayitKilidi.current = false
      setKaydediliyor(false)
    }
    } catch(e) { setMesaj('Kayıt sonucu doğrulanamadı; taslak korundu. '+(e?.message||'')) } finally { taslakKayitKilidi.current=false; setKaydediliyor(false) }
  }

  async function makinaFormuKaydet(e) {
    e.preventDefault()
    if (!formGiris || kaydediliyor || mkfTaslak.blocked) return
    if (taslakKayitKilidi.current || pilotFormDisabled('makina_kullanim')) return
    if (!mkf.secili_extruder && !mkf.secili_yikama) {
      setMesaj('Lütfen en az 1 Extruder veya 1 Yıkama hattı seçin.')
      return
    }

    if (pilotEnabled) return onay.submit('makina_kullanim')
    if (taslakKayitKilidi.current) return
    taslakKayitKilidi.current=true
    setKaydediliyor(true)
    try {
    await formEmriniDogrula()
    if (!await mkfTaslak.flush()) { setMesaj('Taslak sunucuyla eşitlenmedi. İnterneti ve kayıt durumunu kontrol edin.'); return }

    setKaydediliyor(true)
    setMesaj('')

    const birlesikHat = hatEtiketiOlustur(mkf)
    const kayit = {
      ...mkf,
      hat_secimi: birlesikHat,
      yerel_id: `m-${Date.now()}`,
      kaydeden: aktifKullaniciAdi || mkf.formu_dolduran || 'Operatör',
      olusturulma_zamani: new Date().toISOString()
    }

    const { error } = await supabase.from('makina_kullanim_formlari').insert([
      {
        dokuman_no: kayit.dokuman_no,
        is_emri_no: kayit.is_emri_no || null,
        hammadde_lot_no: kayit.hammadde_lot_no || null,
        vardiya: kayit.vardiya,
        hat_secimi: birlesikHat,
        tarih: kayit.tarih || null,
        yikama_satirlari: kayit.yikama_satirlari,
        granul_satirlari: kayit.granul_satirlari,
        formu_dolduran: kayit.formu_dolduran || null,
        kontrol_eden: kayit.kontrol_eden || null,
        olusturan_kullanici: kayit.kaydeden
      }
    ])

    if (error) {
      setMesaj(`Makina kullanım formu veritabanına kaydedilemedi: ${error.message}`)
    } else {
      try { await mkfTaslak.finish() } catch (e) { setMesaj('Kayıt tamamlandı ancak taslak temizlenemedi. Tekrar göndermeden arşivi kontrol edin.'); gecmisiYukle(); return }
      setMesaj('✓ Makina Kullanım Formu (ÜRT.FR.003) kaydedildi.')
      gecmisiYukle()
    }
    } catch(e) { setMesaj('Kayıt sonucu doğrulanamadı; taslak korundu. '+(e?.message||'')) } finally { taslakKayitKilidi.current=false; setKaydediliyor(false) }
  }

  async function kayitSil(tip, hedefKayit, index) {
    if (!silme) return
    if (!window.confirm('Bu form kaydını silmek istiyor musunuz?')) return

    const ayarlar = {
      uretim: {
        tablo: 'uretim_kayit_formlari',
        gecmis: uretimGecmisi,
        setGecmis: setUretimGecmisi,
        localKey: 'urt_fr_001_kayitlar'
      },
      is_emri: {
        tablo: 'is_emirleri',
        gecmis: isEmirleri,
        setGecmis: setIsEmirleri,
        localKey: 'urt_fr_008_is_emirleri'
      },
      kontrol: {
        tablo: 'uretim_hatti_kontrol_formlari',
        gecmis: kontrolGecmisi,
        setGecmis: setKontrolGecmisi,
        localKey: 'urt_fr_002_kontrol_kayitlar'
      },
      ayristirma: {
        tablo: 'ayristirma_cizelgeleri',
        gecmis: ayristirmaGecmisi,
        setGecmis: setAyristirmaGecmisi,
        localKey: 'urt_ayristirma_cizelgeleri'
      },
      makina: {
        tablo: 'makina_kullanim_formlari',
        gecmis: makinaGecmisi,
        setGecmis: setMakinaGecmisi,
        localKey: 'urt_fr_003_kayitlar'
      }
    }

    const secilen = ayarlar[tip] || ayarlar.makina

    try {
      if (hedefKayit.id) {
        const { data, error } = await supabase
          .from(secilen.tablo)
          .delete()
          .eq('id', hedefKayit.id)
          .select('id')
          .maybeSingle()

        if (error) {
          console.error('Kayıt silme hatası:', error)
          alert('Kayıt silinemedi: ' + error.message)
          return
        }

        if (!data) {
          alert('Kayıt veritabanında bulunamadı veya silme yetkiniz yok. Kayıt korunmuştur.')
          return
        }
      }

      const guncel = secilen.gecmis.filter(
        (item, idx) => !ayniKayitMi(item, hedefKayit, idx, index)
      )

      secilen.setGecmis(guncel)
      localStorage.setItem(secilen.localKey, JSON.stringify(guncel))

      setDetayModal(null)
      alert('Kayıt başarıyla silindi.')
    } catch (error) {
      console.error('Kayıt silme işlemi başarısız:', error)
      alert('Silme işlemi sırasında hata oluştu: ' + error.message)
    }
  }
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
  }, 0)

  const raporToplamCalismaSaati = raporUretimKayitlari.reduce((acc, k) => acc + sayiCevir(k.kesintisiz_sure_saat), 0)

  const urunBazliRapor = Object.values(
    raporUretimKayitlari.reduce((acc, k) => {
      const kod = k.uretilen_urun || 'Belirtilmemiş'
      if (!acc[kod]) acc[kod] = { urun: kod, kg: 0, formSayisi: 0 }
      acc[kod].kg += sayiCevir(k.uretilen_kg)
      acc[kod].formSayisi += 1
      return acc
    }, {})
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

  const aktifSaatSatir = khf.satirlar[aktifSaatIndex] || khf.satirlar[0]
  const doluSaatSayisi = khf.satirlar.filter(satirDoluMu).length

  const kartStil = {
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    border: '1.5px solid #4ade80',
    padding: '16px',
    boxShadow: '0 6px 18px -6px rgba(22, 163, 74, 0.15)',
    display: 'flex',
    flexDirection: 'column',
    gap: '13px'
  }

  const baslikStil = {
    fontSize: '12px',
    fontWeight: 800,
    color: '#14532d',
    backgroundColor: '#dcfce7',
    padding: '7px 10px',
    borderRadius: '8px'
  }

  const etiketStil = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#14532d',
    display: 'block'
  }

  const inputStil = {
    width: '100%',
    padding: '10px',
    marginTop: '4px',
    borderRadius: '9px',
    border: '1.5px solid #86efac',
    backgroundColor: '#ffffff',
    color: '#14532d',
    fontSize: '14px',
    fontWeight: 600,
    boxSizing: 'border-box'
  }

  const kucukInputStil = {
    width: '100%',
    padding: '8px 9px',
    marginTop: '3px',
    borderRadius: '8px',
    border: '1.5px solid #86efac',
    backgroundColor: '#ffffff',
    color: '#14532d',
    fontSize: '13px',
    fontWeight: 600,
    boxSizing: 'border-box'
  }

  const secimButon = aktif => ({
    padding: '8px 10px',
    borderRadius: '9px',
    border: aktif ? '2px solid #14532d' : '1px solid #86efac',
    backgroundColor: aktif ? '#16a34a' : '#f0fdf4',
    color: aktif ? '#ffffff' : '#14532d',
    fontWeight: 800,
    fontSize: '11px',
    cursor: 'pointer'
  })

  return (
    <div id="uretim-formlari-alani" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #yazdirilacak-uretim-detay, #yazdirilacak-uretim-detay *,
          #yazdirilacak-uretim-rapor, #yazdirilacak-uretim-rapor * { visibility: visible; }
          #yazdirilacak-uretim-detay, #yazdirilacak-uretim-rapor {
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
            padding: 12px !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      {!arsivModu && !sadeceAyristirma && <div
        className="no-print"
        style={{
          display: 'grid',
          gridTemplateColumns: tamYetkiliKullanici ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
          gap: '6px',
          backgroundColor: '#bbf7d0',
          padding: '6px',
          borderRadius: '13px'
        }}
      >
        {formGor && (
        <button
          type="button"
          onClick={() => {
            setAktifForm('uretim_kayit')
            setMesaj('')
          }}
          style={{
            padding: '10px 6px',
            borderRadius: '10px',
            border: 'none',
            fontWeight: 800,
            fontSize: '11px',
            cursor: 'pointer',
            backgroundColor: aktifForm === 'uretim_kayit' ? '#15803d' : 'transparent',
            color: aktifForm === 'uretim_kayit' ? '#ffffff' : '#14532d'
          }}
        >
          Üretim Kayıt (ÜRT.FR.001)
        </button>
        )}

        {formGor && (
        <button
          type="button"
          onClick={() => {
            setAktifForm('makina_kullanim')
            setMesaj('')
          }}
          style={{
            padding: '10px 6px',
            borderRadius: '10px',
            border: 'none',
            fontWeight: 800,
            fontSize: '11px',
            cursor: 'pointer',
            backgroundColor: aktifForm === 'makina_kullanim' ? '#15803d' : 'transparent',
            color: aktifForm === 'makina_kullanim' ? '#ffffff' : '#14532d'
          }}
        >
          Makina Kullanım (ÜRT.FR.003)
        </button>
        )}

        {formGor && (
        <button
          type="button"
          onClick={() => {
            setAktifForm('hat_kontrol')
            setMesaj('')
          }}
          style={{
            padding: '10px 6px',
            borderRadius: '10px',
            border: 'none',
            fontWeight: 800,
            fontSize: '11px',
            cursor: 'pointer',
            backgroundColor: aktifForm === 'hat_kontrol' ? '#15803d' : 'transparent',
            color: aktifForm === 'hat_kontrol' ? '#ffffff' : '#14532d'
          }}
        >
          Hat Kontrol (ÜRT.FR.002)
        </button>
        )}

        {raporGor && (
            <button
              type="button"
              onClick={() => {
                setAktifForm('rapor')
                setMesaj('')
              }}
              style={{
                padding: '10px 6px',
                borderRadius: '10px',
                border: 'none',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer',
                backgroundColor: aktifForm === 'rapor' ? '#0369a1' : 'transparent',
                color: aktifForm === 'rapor' ? '#ffffff' : '#0c4a6e'
              }}
            >
              📊 Haftalık / Aylık Rapor
            </button>
        )}
        {emirGor && (
            <button
              type="button"
              onClick={() => {
                setAktifForm('is_emri')
                setMesaj('')
              }}
              style={{
                padding: '10px 6px',
                borderRadius: '10px',
                border: 'none',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer',
                backgroundColor: aktifForm === 'is_emri' ? '#0f766e' : 'transparent',
                color: aktifForm === 'is_emri' ? '#ffffff' : '#134e4a'
              }}
            >
              📋 İş Emri (ÜRT.FR.008)
            </button>
        )}
      </div>}

      {pilotEnabled && <UretimOnayPanel flow={onay} testMode={CSR_URETIM_PILOT} />}

      {mesaj && (
        <div
          className="no-print"
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: '#dcfce7',
            border: '1.5px solid #16a34a',
            color: '#14532d',
            fontWeight: 800,
            fontSize: '12px'
          }}
        >
          {mesaj}
        </div>
      )}

      {detayModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(5, 46, 22, 0.72)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1350,
            padding: '12px',
            overflowY: 'auto'
          }}
        >
          <div
            id="yazdirilacak-uretim-detay"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '720px',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '18px',
              border: '2px solid #15803d',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              color: '#0f172a',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#16a34a' }}>
                  {detayModal.tip === 'uretim'
                    ? 'ÜRETİM KAYIT FORMU DETAYI (ÜRT.FR.001)'
                    : detayModal.tip === 'is_emri'
                    ? 'İŞ EMRİ FORMU DETAYI (ÜRT.FR.008)'
                    : detayModal.tip === 'kontrol'
                    ? 'ÜRETİM HATTI KONTROL FORMU DETAYI (ÜRT.FR.002)'
                    : detayModal.tip === 'ayristirma'
                    ? 'AYRIŞTIRMA ÇİZELGESİ DETAYI'
                    : 'MAKİNA KULLANIM FORMU DETAYI (ÜRT.FR.003)'}
                </div>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#14532d' }}>
                  {detayModal.kayit.tarih || '-'}
                  {detayModal.kayit.vardiya_tipi ? ` • ${detayModal.kayit.vardiya_tipi}` : ''}
                  {detayModal.kayit.vardiya ? ` • ${detayModal.kayit.vardiya}` : ''}
                  {detayModal.kayit.is_emri_no ? ` • İş Emri: ${detayModal.kayit.is_emri_no}` : ''}{detayModal.kayit.hammadde_lot_no ? ` • LOT: ${detayModal.kayit.hammadde_lot_no}` : ''}
                </h3>
              </div>
              <button
                type="button"
                className="no-print"
                onClick={() => setDetayModal(null)}
                style={{ padding: '7px 12px', backgroundColor: '#dcfce7', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
              >
                X
              </button>
            </div>

            {detayModal.tip === 'ayristirma' ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', backgroundColor: '#f0fdf4', padding: '12px', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
                  <div><b>Hat / Yöntem:</b> {ayristirmaHatOzeti(detayModal.kayit)}</div>
                  <div><b>Verilen Balya No:</b> {detayModal.kayit.verilen_balya_no || '-'}</div>
                  <div><b>Yapan:</b> {detayModal.kayit.yapan || '-'}</div>
                  <div><b>Kontrol Eden:</b> {detayModal.kayit.kontrol_eden || '-'}</div>
                </div>

                {(() => {
                  const giren = sayiCevir(detayModal.kayit.verilen_toplam_kg)
                  const cikan = sayiCevir(detayModal.kayit.toplam_kg)
                  const fark = giren - cikan
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '13px', fontWeight: 800, padding: '11px 12px', borderRadius: '10px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', color: '#14532d' }}>
                      <div>Hatta Verilen: {giren.toLocaleString('tr-TR')} kg</div>
                      <div>Toplam Çıkan: {cikan.toLocaleString('tr-TR')} kg</div>
                      <div style={{ color: fark > 0 ? '#b45309' : fark < 0 ? '#dc2626' : '#15803d' }}>
                        Fark: {giren > 0 ? `${fark > 0 ? '-' : fark < 0 ? '+' : ''}${Math.abs(fark).toLocaleString('tr-TR')} kg` : 'Giriş kg yok'}
                      </div>
                    </div>
                  )
                })()}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '12px', backgroundColor: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                  <div><b>Bal Köpüğü:</b> {sayiCevir(detayModal.kayit.bal_kopugu_kg)} kg</div>
                  <div><b>Renkli:</b> {sayiCevir(detayModal.kayit.renkli_kg)} kg</div>
                  <div><b>Jelatin:</b> {sayiCevir(detayModal.kayit.jelatin_kg)} kg</div>
                  <div><b>PP-PET Şerit:</b> {sayiCevir(detayModal.kayit.pp_pet_serit_kg)} kg</div>
                  <div><b>Hammadde Torbası:</b> {sayiCevir(detayModal.kayit.hammadde_torbasi_kg)} kg</div>
                  <div><b>Demir:</b> {sayiCevir(detayModal.kayit.demir_kg)} kg</div>
                  <div><b>Kasa:</b> {sayiCevir(detayModal.kayit.kasa_kg)} kg</div>
                  <div><b>Çöp:</b> {sayiCevir(detayModal.kayit.cop_kg)} kg</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '12px', backgroundColor: '#fffbeb', padding: '10px', borderRadius: '10px', border: '1px solid #fde68a', color: '#92400e' }}>
                  <div><b>Pres Ara Şeffaf:</b> {sayiCevir(detayModal.kayit.pres_ara_seffaf_kg)} kg</div>
                  <div><b>Pres Renkli:</b> {sayiCevir(detayModal.kayit.pres_renkli_kg)} kg</div>
                  <div><b>Pres Bal/Köpüğü:</b> {sayiCevir(detayModal.kayit.pres_bal_kopugu_kg)} kg</div>
                  <div><b>Pres Hammadde Torba:</b> {sayiCevir(detayModal.kayit.pres_hammadde_torbasi_kg)} kg</div>
                </div>
                {detayModal.kayit.aciklama && (
                  <div style={{ fontSize: '12px', padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac' }}>
                    <b>Açıklama:</b> {detayModal.kayit.aciklama}
                  </div>
                )}
              </>
            ) : detayModal.tip === 'kontrol' ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#14532d', color: '#ffffff', textAlign: 'left' }}>
                      <th style={{ padding: '6px' }}>Saat</th>
                      <th style={{ padding: '6px' }}>Kap. (kg/h)</th>
                      <th style={{ padding: '6px' }}>Lazer (Bar)</th>
                      <th style={{ padding: '6px' }}>Agromel</th>
                      <th style={{ padding: '6px' }}>Silo %</th>
                      <th style={{ padding: '6px' }}>Çökme</th>
                      <th style={{ padding: '6px' }}>Debi m³/h</th>
                      <th style={{ padding: '6px' }}>Chiller ✓/X</th>
                      <th style={{ padding: '6px' }}>Chiller Bar</th>
                      <th style={{ padding: '6px' }}>Soğutma °C</th>
                      <th style={{ padding: '6px' }}>Kompr. Bar</th>
                      <th style={{ padding: '6px' }}>Temizlik</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detayModal.kayit.satirlar || []).map((s, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '6px', fontWeight: 800 }}>{s.saat}</td>
                        <td style={{ padding: '6px' }}>{s.kapasite_kg_h || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.lazer_filtre_basinc_bar || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.agromel_sicaklik || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.dengeleme_silo_doluluk_yuzde || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.yikama_havuz_cokme || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.temiz_su_debi_m3h || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.chiller_pompa_kontrol || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.chiller_su_seviyesi_bar || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.chiller_aktif_sogutma_c || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.kompresor_hava_basinci_bar || '-'}</td>
                        <td style={{ padding: '6px' }}>{s.makine_etrafi_temizlik || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : detayModal.tip === 'is_emri' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', backgroundColor: '#f0fdfa', padding: '12px', borderRadius: '10px', border: '1px solid #99f6e4' }}>
                <div><b>Ayrıştırma Lot No:</b> {detayModal.kayit.ayristirma_lot_no || '-'}</div>
                <div><b>Üretim Lot No:</b> {detayModal.kayit.uretim_lot_no || '-'}</div>
                <div><b>Ürün Kodu:</b> {detayModal.kayit.urun_kodu || '-'}</div>
                <div><b>Besleme Şekli:</b> {detayModal.kayit.besleme_sekli || '-'}</div>
                <div><b>Yıkama / Extruder:</b> {detayModal.kayit.yikama_hatti || '-'} / {detayModal.kayit.extruder_hatti || '-'}</div>
                <div><b>Dolum Tipi:</b> {detayModal.kayit.dolum_tipi || '-'}</div>
                <div style={{ gridColumn: '1 / -1' }}><b>Not:</b> {detayModal.kayit.not_aciklama || '-'}</div>
              </div>
            ) : detayModal.tip === 'uretim' ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px', backgroundColor: '#f0fdf4', padding: '12px', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
                  <div><b>Hammadde:</b> {detayModal.kayit.hammadde || '-'} ({detayModal.kayit.hammadde_cinsi || '-'})</div>
                  <div><b>Hat:</b> {detayModal.kayit.hat_tipi || detayModal.kayit.hat_kombinasyonu || '-'}</div>
                  <div><b>Besleme Tipi:</b> {detayModal.kayit.besleme_tipi || '-'}</div>
                  {detayModal.kayit.besleme_ayristirma_kg != null && detayModal.kayit.besleme_stok_balya_kg != null && <>
                    <div><b>Ayrıştırma Hattı:</b> {Number(detayModal.kayit.besleme_ayristirma_kg).toLocaleString('tr-TR')} kg</div>
                    <div><b>Ayrıştırılmış Stok Balya:</b> {Number(detayModal.kayit.besleme_stok_balya_kg).toLocaleString('tr-TR')} kg</div>
                    <div><b>Toplam Besleme:</b> {(Number(detayModal.kayit.besleme_ayristirma_kg) + Number(detayModal.kayit.besleme_stok_balya_kg)).toLocaleString('tr-TR')} kg</div>
                  </>}
                  <div><b>Dolum Tipi:</b> {detayModal.kayit.dolum_tipi || '-'}</div>
                  <div style={{ gridColumn: '1 / -1', whiteSpace: 'pre-line' }}>
                    <b>Hammadde Lot No:</b> {detayModal.kayit.hammadde_lot_no || '-'}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '13px', backgroundColor: '#dcfce7', padding: '12px', borderRadius: '10px', border: '1.5px solid #16a34a', color: '#14532d' }}>
                  <div><b>Üretilen Ürün:</b> {detayModal.kayit.uretilen_urun || '-'}</div>
                  <div><b>Üretilen Miktar:</b> {sayiCevir(detayModal.kayit.uretilen_kg).toLocaleString('tr-TR')} kg</div>
                  {detayModal.kayit.silo_kg != null && <div><b>Silo KG:</b> {Number(detayModal.kayit.silo_kg).toLocaleString('tr-TR')} kg</div>}
                  <div><b>Kesintisiz Süre:</b> {detayModal.kayit.kesintisiz_sure_saat || '-'} saat</div>
                  <div><b>Saatlik Kapasite:</b> {detayModal.kayit.saatlik_kapasite_kg_h || detayModal.kayit.saatlik_kapasite || '-'} kg/h</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '12px', backgroundColor: '#fef2f2', padding: '10px', borderRadius: '10px', border: '1px solid #fecaca', color: '#991b1b' }}>
                  <div><b>Mesh Takoz:</b> {sayiCevir(detayModal.kayit.mesh_filtre_takoz_kg)} kg</div>
                  <div><b>Lazer Takoz:</b> {sayiCevir(detayModal.kayit.lazer_filtre_takoz_kg)} kg</div>
                  <div><b>Havuz Altı:</b> {sayiCevir(detayModal.kayit.havuz_alti_kg)} kg</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '12px', backgroundColor: '#f8fafc', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                  <div><b>Lazer Elek:</b> {detayModal.kayit.lazer_filtre_elek || '-'} µ</div>
                  <div><b>Mesh Elek Tip:</b> {detayModal.kayit.mesh_filtre_elek_tip || '-'}</div>
                  <div><b>Mesh Adet:</b> {detayModal.kayit.mesh_filtre_elek_adet || '-'}</div>
                </div>

                {detayModal.kayit.ara_mamul && (
                  <div style={{ fontSize: '12px', padding: '10px', borderRadius: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}>
                    <b>Ara Mamul (kg):</b> Gaz: {detayModal.kayit.ara_mamul.gaz || 0} • Renk: {detayModal.kayit.ara_mamul.renk || 0} • Koku: {detayModal.kayit.ara_mamul.koku || 0} • Yanık: {detayModal.kayit.ara_mamul.yanik || 0} • Kirlilik: {detayModal.kayit.ara_mamul.kirlilik || 0}
                  </div>
                )}

                {(detayModal.kayit.operator_aciklamasi || detayModal.kayit.lab_notu) && (
                  <div style={{ fontSize: '12px', padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', color: '#14532d' }}>
                    <b>Operatör Açıklaması:</b> {detayModal.kayit.operator_aciklamasi || detayModal.kayit.lab_notu}
                  </div>
                )}

                {Array.isArray(detayModal.kayit.bigbag_kg_listesi || detayModal.kayit.bigbag_listesi) && (
                  <div style={{ fontSize: '12px', padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac' }}>
                    <b>BigBag Kg Listesi:</b>{' '}
                    {(detayModal.kayit.bigbag_kg_listesi || detayModal.kayit.bigbag_listesi)
                      .map(b => `#${b.no}: ${b.kg || 0} kg`)
                      .join(' | ')}
                  </div>
                )}
              </>
            ) : (
              <>
                <div style={{ fontSize: '12px', padding: '10px 12px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                  <b>Seçili Hat:</b> {hatEtiketiOlustur(detayModal.kayit)}
                </div>

                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#14532d', marginBottom: '6px' }}>YIKAMA HATTI SATIRLARI</div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14532d', color: '#ffffff', textAlign: 'left' }}>
                        <th style={{ padding: '6px' }}>Başlangıç</th>
                        <th style={{ padding: '6px' }}>Duruş</th>
                        <th style={{ padding: '6px' }}>Çalışma</th>
                        <th style={{ padding: '6px' }}>Durma</th>
                        <th style={{ padding: '6px' }}>Durma Sebebi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detayModal.kayit.yikama_satirlari || []).map((s, idx) => (
                        <tr key={s.id || idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '6px' }}>{s.baslangic_saati || '-'}</td>
                          <td style={{ padding: '6px' }}>{s.durus_saati || '-'}</td>
                          <td style={{ padding: '6px', fontWeight: 700 }}>{s.calisma_suresi || '-'}</td>
                          <td style={{ padding: '6px', fontWeight: 700, color: '#dc2626' }}>{s.durma_suresi || '-'}</td>
                          <td style={{ padding: '6px' }}>{s.durma_sebebi || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#14532d', marginBottom: '6px' }}>GRANÜL HATTI SATIRLARI</div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#15803d', color: '#ffffff', textAlign: 'left' }}>
                        <th style={{ padding: '6px' }}>Başlangıç</th>
                        <th style={{ padding: '6px' }}>Duruş</th>
                        <th style={{ padding: '6px' }}>Çalışma</th>
                        <th style={{ padding: '6px' }}>Durma</th>
                        <th style={{ padding: '6px' }}>Durma Sebebi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detayModal.kayit.granul_satirlari || []).map((s, idx) => (
                        <tr key={s.id || idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '6px' }}>{s.baslangic_saati || '-'}</td>
                          <td style={{ padding: '6px' }}>{s.durus_saati || '-'}</td>
                          <td style={{ padding: '6px', fontWeight: 700 }}>{s.calisma_suresi || '-'}</td>
                          <td style={{ padding: '6px', fontWeight: 700, color: '#dc2626' }}>{s.durma_suresi || '-'}</td>
                          <td style={{ padding: '6px' }}>{s.durma_sebebi || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '4px' }}>
              {yazdir(detayModal.tip) && (
              <button
                type="button"
                onClick={() => window.print()}
                style={{ padding: '11px', borderRadius: '9px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
              >
                🖨️ Yazdır
              </button>
              )}
              {silme && (
              <button
                type="button"
                onClick={() => kayitSil(detayModal.tip, detayModal.kayit, detayModal.index)}
                style={{ padding: '11px', borderRadius: '9px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
              >
                🗑️ Kaydı Sil
              </button>
              )}
              <button
                type="button"
                onClick={() => setDetayModal(null)}
                style={{ padding: '11px', borderRadius: '9px', border: 'none', backgroundColor: '#64748b', color: '#ffffff', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {!arsivModu && sadeceAyristirma && ayrGiris && aktifForm === 'ayristirma' && (
        <form onSubmit={ayristirmaFormuKaydet} style={kartStil}>
          {gunlukBilgi}
          <FormTaslakDurum taslak={acfTaslak}/><fieldset disabled={acfTaslak.blocked || kaydediliyor || (emirBaglaAktif && !emirHazir)} style={{border:0,padding:0,margin:0,minWidth:0}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>CSR PLASTIC • AYRIŞTIRMA ÇİZELGESİ</div>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#14532d' }}>
                {acf.dokuman_no}
              </h3>
            </div>
            <div style={{ fontSize: '11px', color: '#334155', textAlign: 'right' }}>
              <div><b>İlk Yayın:</b> {acf.ilk_yayin_tarihi}</div>
              <div><b>Toplam Çıkan:</b> {aktifAyristirmaToplamKg.toLocaleString('tr-TR')} kg</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              TARİH
              <input type="date" readOnly={emirBaglaAktif} value={acf.tarih} onChange={e => setAcf({ ...acf, tarih: e.target.value })} style={inputStil} />
            </label>
            <label style={etiketStil}>
              VERİLEN BALYA / LOT NO
              <input
                type="text"
                value={emirBaglaAktif && !gunlukHata ? emirLot(gunlukEmir,emirBolum) : acf.verilen_balya_no}
                readOnly={emirBaglaAktif}
                onChange={e => setAcf({ ...acf, verilen_balya_no: e.target.value })}
                placeholder="Örn: YLMZ20261116-1421"
                style={inputStil}
              />
            </label>
          </div>

          <div style={{ padding: '11px', borderRadius: '12px', backgroundColor: '#f0fdf4', border: '1.5px solid #4ade80', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={etiketStil}>
              AYRIŞTIRMA HATTINA VERİLEN TOPLAM HAMMADDE / ÜRÜN (KG)
              <input
                type="number"
                min="0"
                step="any"
                value={acf.verilen_toplam_kg}
                onChange={e => setAcf({ ...acf, verilen_toplam_kg: e.target.value })}
                placeholder="Hatta giren toplam kg (Örn: 6000)"
                style={inputStil}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#15803d' }}>HATTA GİREN</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#14532d' }}>
                  {verilenAyristirmaKg.toLocaleString('tr-TR')} kg
                </div>
              </div>
              <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#15803d' }}>TOPLAM ÇIKAN</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#14532d' }}>
                  {aktifAyristirmaToplamKg.toLocaleString('tr-TR')} kg
                </div>
              </div>
              <div
                style={{
                  padding: '8px',
                  borderRadius: '8px',
                  backgroundColor:
                    verilenAyristirmaKg === 0
                      ? '#f8fafc'
                      : ayristirmaFarkKg === 0
                      ? '#dcfce7'
                      : ayristirmaFarkKg > 0
                      ? '#fef3c7'
                      : '#fee2e2',
                  border:
                    verilenAyristirmaKg === 0
                      ? '1px solid #cbd5e1'
                      : ayristirmaFarkKg === 0
                      ? '1px solid #16a34a'
                      : ayristirmaFarkKg > 0
                      ? '1px solid #d97706'
                      : '1px solid #dc2626',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#334155' }}>
                  {verilenAyristirmaKg === 0
                    ? 'FARK'
                    : ayristirmaFarkKg === 0
                    ? 'FARK YOK'
                    : ayristirmaFarkKg > 0
                    ? 'EKSİK / FİRE'
                    : 'FAZLA ÇIKIŞ'}
                </div>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 800,
                    color:
                      verilenAyristirmaKg === 0
                        ? '#64748b'
                        : ayristirmaFarkKg === 0
                        ? '#15803d'
                        : ayristirmaFarkKg > 0
                        ? '#b45309'
                        : '#dc2626'
                  }}
                >
                  {verilenAyristirmaKg === 0
                    ? '-'
                    : ayristirmaFarkKg === 0
                    ? '0 kg'
                    : `${ayristirmaFarkKg > 0 ? '-' : '+'}${Math.abs(ayristirmaFarkKg).toLocaleString('tr-TR')} kg`}
                </div>
              </div>
            </div>
          </div>

          <div>
            <span style={etiketStil}>VARDİYA</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '6px' }}>
              {VARDIYALAR.map(v => (
                <button key={v} type="button" onClick={() => setAcf({ ...acf, vardiya: v })} style={secimButon(acf.vardiya === v)}>
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span style={etiketStil}>HAT / AYRIŞTIRMA TİPİ</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '6px' }}>
              <button type="button" disabled={emirBaglaAktif} onClick={() => setAcf({ ...acf, hat_1: !acf.hat_1 })} style={secimButon(acf.hat_1)}>
                1. HAT {acf.hat_1 ? '✓' : ''}
              </button>
              <button type="button" disabled={emirBaglaAktif} onClick={() => setAcf({ ...acf, hat_2: !acf.hat_2 })} style={secimButon(acf.hat_2)}>
                2. HAT {acf.hat_2 ? '✓' : ''}
              </button>
              <button type="button" disabled={emirBaglaAktif} onClick={() => setAcf({ ...acf, elle_ayristirma: !acf.elle_ayristirma })} style={secimButon(acf.elle_ayristirma)}>
                ELLE AYRIŞTIRMA {acf.elle_ayristirma ? '✓' : ''}
              </button>
            </div>
          </div>

          <div style={baslikStil}>AYRIŞTIRMA KALEMLERİ (KG)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <label style={etiketStil}>
              BAL KÖPÜĞÜ (KG)
              <input type="number" min="0" step="any" value={acf.bal_kopugu_kg} onChange={e => setAcf({ ...acf, bal_kopugu_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              RENKLİ (KG)
              <input type="number" min="0" step="any" value={acf.renkli_kg} onChange={e => setAcf({ ...acf, renkli_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              JELATİN (KG)
              <input type="number" min="0" step="any" value={acf.jelatin_kg} onChange={e => setAcf({ ...acf, jelatin_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              PP-PET ŞERİT (KG)
              <input type="number" min="0" step="any" value={acf.pp_pet_serit_kg} onChange={e => setAcf({ ...acf, pp_pet_serit_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              HAMMADDE TORBASI (KG)
              <input type="number" min="0" step="any" value={acf.hammadde_torbasi_kg} onChange={e => setAcf({ ...acf, hammadde_torbasi_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              DEMİR (KG)
              <input type="number" min="0" step="any" value={acf.demir_kg} onChange={e => setAcf({ ...acf, demir_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              KASA (KG)
              <input type="number" min="0" step="any" value={acf.kasa_kg} onChange={e => setAcf({ ...acf, kasa_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              ÇÖP (KG)
              <input type="number" min="0" step="any" value={acf.cop_kg} onChange={e => setAcf({ ...acf, cop_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
          </div>

          <div style={baslikStil}>PRES ÇIKTILARI (KG)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <label style={etiketStil}>
              PRES • ARA ŞEFFAF (KG)
              <input type="number" min="0" step="any" value={acf.pres_ara_seffaf_kg} onChange={e => setAcf({ ...acf, pres_ara_seffaf_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              PRES • RENKLİ (KG)
              <input type="number" min="0" step="any" value={acf.pres_renkli_kg} onChange={e => setAcf({ ...acf, pres_renkli_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              PRES • BAL / KÖPÜĞÜ (KG)
              <input type="number" min="0" step="any" value={acf.pres_bal_kopugu_kg} onChange={e => setAcf({ ...acf, pres_bal_kopugu_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
            <label style={etiketStil}>
              PRES • HAMMADDE TORBASI (KG)
              <input type="number" min="0" step="any" value={acf.pres_hammadde_torbasi_kg} onChange={e => setAcf({ ...acf, pres_hammadde_torbasi_kg: e.target.value })} placeholder="kg" style={inputStil} />
            </label>
          </div>

          <label style={etiketStil}>
            TOPLAM ÇIKAN (KG) — Boş bırakılırsa kalemler otomatik toplanır
            <input
              type="number"
              min="0"
              step="any"
              value={acf.toplam_kg}
              onChange={e => setAcf({ ...acf, toplam_kg: e.target.value })}
              placeholder={`Otomatik Toplam: ${hesaplananAyristirmaToplamKg} kg`}
              style={inputStil}
            />
          </label>

          <label style={etiketStil}>
            AÇIKLAMA / NOT
            <input type="text" value={acf.aciklama} onChange={e => setAcf({ ...acf, aciklama: e.target.value })} placeholder="Opsiyonel not..." style={inputStil} />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              YAPAN / İMZA
              <input type="text" value={acf.yapan} onChange={e => setAcf({ ...acf, yapan: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
            <label style={etiketStil}>
              KONTROL EDEN / İMZA
              <input type="text" value={acf.kontrol_eden} onChange={e => setAcf({ ...acf, kontrol_eden: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
          </div>

          <button type="submit" disabled={kaydediliyor} style={{ padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
            {kaydediliyor ? 'Kaydediliyor...' : 'Ayrıştırma Çizelgesini Kaydet'}
          </button>
        </fieldset></form>
      )}

      {!arsivModu && formGiris && aktifForm === 'hat_kontrol' && (!pilotEnabled || onay.session?.tab === 'hat_kontrol') && (
        <form onSubmit={kontrolFormuKaydet} style={kartStil}>
          {gunlukBilgi}
          {!pilotEnabled && <FormTaslakDurum taslak={khfTaslak}/>}<fieldset disabled={pilotEnabled ? pilotFormDisabled('hat_kontrol') : khfTaslak.blocked || kaydediliyor || (emirBaglaAktif && !emirHazir)} style={{border:0,padding:0,margin:0,minWidth:0}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>CSR PLASTIC • ÜRETİM HATTI KONTROL FORMU</div>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#14532d' }}>ÜRT.FR.002</h3>
            </div>
            <div style={{ fontSize: '11px', color: '#334155', textAlign: 'right' }}>
              <div><b>İlk Yayın:</b> {khf.ilk_yayin_tarihi}</div>
              <div><b>Dolu Saat:</b> {doluSaatSayisi} / {khf.satirlar.length}</div>
            </div>
          </div>

          <div>
            <span style={etiketStil}>VARDİYA SEÇİMİ (TEK FORMDA GÜNDÜZ / GECE)</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
              <button type="button" disabled={pilotEnabled} onClick={() => kontrolVardiyaSec('GÜNDÜZ')} style={secimButon(khf.vardiya_tipi === 'GÜNDÜZ')}>
                ☀️ GÜNDÜZ (08:00 - 19:00)
              </button>
              <button type="button" disabled={pilotEnabled} onClick={() => kontrolVardiyaSec('GECE')} style={secimButon(khf.vardiya_tipi === 'GECE')}>
                🌙 GECE (20:00 - 07:00)
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              TARİH
              <input type="date" readOnly={pilotEnabled || emirBaglaAktif} value={khf.tarih} onChange={e => setKhf({ ...khf, tarih: e.target.value })} style={inputStil} />
            </label>
            <label style={etiketStil}>
              REVİZYON TARİHİ / NO
              <input type="text" value={khf.revizyon_tarihi_no} onChange={e => setKhf({ ...khf, revizyon_tarihi_no: e.target.value })} placeholder="Opsiyonel" style={inputStil} />
            </label>
          </div>

          <div>
            <span style={etiketStil}>SAAT BAŞI SEKMELERİ ({khf.vardiya_tipi})</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginTop: '6px' }}>
              {khf.satirlar.map((s, idx) => {
                const aktif = idx === aktifSaatIndex
                const dolu = satirDoluMu(s)
                return (
                  <button
                    key={s.saat}
                    type="button"
                    onClick={() => setAktifSaatIndex(idx)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: '9px',
                      border: aktif ? '2px solid #14532d' : dolu ? '1.5px solid #16a34a' : '1px solid #86efac',
                      backgroundColor: aktif ? '#15803d' : dolu ? '#dcfce7' : '#f0fdf4',
                      color: aktif ? '#ffffff' : '#14532d',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span>{s.saat}</span>
                    {dolu && <span style={{ fontSize: '10px' }}>✓</span>}
                  </button>
                )
              })}
            </div>
          </div>

          {aktifSaatSatir && (
            <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#f0fdf4', border: '1.5px solid #4ade80', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #86efac', paddingBottom: '8px' }}>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#14532d' }}>
                  🕒 {aktifSaatSatir.saat} Kontrol Verileri
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    disabled={aktifSaatIndex === 0}
                    onClick={() => setAktifSaatIndex(i => Math.max(0, i - 1))}
                    style={{
                      padding: '5px 9px',
                      borderRadius: '7px',
                      border: '1px solid #86efac',
                      backgroundColor: '#ffffff',
                      color: '#14532d',
                      fontWeight: 800,
                      fontSize: '11px',
                      cursor: aktifSaatIndex === 0 ? 'not-allowed' : 'pointer',
                      opacity: aktifSaatIndex === 0 ? 0.45 : 1
                    }}
                  >
                    ← Önceki
                  </button>
                  <button
                    type="button"
                    disabled={aktifSaatIndex === khf.satirlar.length - 1}
                    onClick={() => setAktifSaatIndex(i => Math.min(khf.satirlar.length - 1, i + 1))}
                    style={{
                      padding: '5px 9px',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '11px',
                      cursor: aktifSaatIndex === khf.satirlar.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: aktifSaatIndex === khf.satirlar.length - 1 ? 0.45 : 1
                    }}
                  >
                    Sonraki →
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <label style={etiketStil}>
                  KAPASİTE (KG/H)
                  <input type="text" value={aktifSaatSatir.kapasite_kg_h} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'kapasite_kg_h', e.target.value)} placeholder="Örn: 850" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  LAZER FİLTRE BASINÇ (BAR)
                  <input type="text" value={aktifSaatSatir.lazer_filtre_basinc_bar} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'lazer_filtre_basinc_bar', e.target.value)} placeholder="Örn: 140" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  AGROMEL SICAKLIK (°C)
                  <input type="text" value={aktifSaatSatir.agromel_sicaklik} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'agromel_sicaklik', e.target.value)} placeholder="Örn: 65" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  DENGELEME SİLOSU DOLULUK (%)
                  <input type="text" value={aktifSaatSatir.dengeleme_silo_doluluk_yuzde} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'dengeleme_silo_doluluk_yuzde', e.target.value)} placeholder="Örn: %75" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  YIKAMA HAVUZLARINDA ÇÖKME (E/H)
                  <input type="text" value={aktifSaatSatir.yikama_havuz_cokme} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'yikama_havuz_cokme', e.target.value)} placeholder="Evet / Hayır" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  TEMİZ SU SEVİYE DEBİ (M³/SAAT)
                  <input type="text" value={aktifSaatSatir.temiz_su_debi_m3h} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'temiz_su_debi_m3h', e.target.value)} placeholder="Örn: 45" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  CHİLLER POMPA KONTROL (✓ / X)
                  <input type="text" value={aktifSaatSatir.chiller_pompa_kontrol} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'chiller_pompa_kontrol', e.target.value)} placeholder="✓ veya X" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  CHİLLER SU SEVİYESİ (BAR)
                  <input type="text" value={aktifSaatSatir.chiller_su_seviyesi_bar} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'chiller_su_seviyesi_bar', e.target.value)} placeholder="Örn: 2.4" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  CHİLLER AKTİF SOĞUTMA (°C)
                  <input type="text" value={aktifSaatSatir.chiller_aktif_sogutma_c} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'chiller_aktif_sogutma_c', e.target.value)} placeholder="Örn: 14" style={kucukInputStil} />
                </label>
                <label style={etiketStil}>
                  KOMPRESÖR HAVA BASINCI (BAR)
                  <input type="text" value={aktifSaatSatir.kompresor_hava_basinci_bar} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'kompresor_hava_basinci_bar', e.target.value)} placeholder="Örn: 7.5" style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, gridColumn: '1 / -1' }}>
                  MAKİNE ETRAFI TEMİZLİK (EVET / HAYIR)
                  <input type="text" value={aktifSaatSatir.makine_etrafi_temizlik} onChange={e => kontrolSatirDegistir(aktifSaatIndex, 'makine_etrafi_temizlik', e.target.value)} placeholder="Evet / Hayır" style={kucukInputStil} />
                </label>
              </div>
            </div>
          )}

          <div style={{ fontSize: '11px', color: '#334155', backgroundColor: '#f8fafc', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
            <div>¹ Granül Kalite Kontrolü zaman aralığı olmaksızın sürekli yapılacaktır.</div>
            <div>² Kirlilik veya renk değişimlerinde vardiya amirine bilgi veriniz.</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              FORMU DOLDURAN / İMZA
              <input type="text" readOnly={pilotEnabled} value={khf.formu_dolduran} onChange={e => setKhf({ ...khf, formu_dolduran: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
            <label style={etiketStil}>
              KONTROL EDEN / İMZA
              <input type="text" readOnly={pilotEnabled} value={khf.kontrol_eden} onChange={e => setKhf({ ...khf, kontrol_eden: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
          </div>

          <button type="submit" disabled={kaydediliyor} style={{ padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
            {kaydediliyor ? 'Kaydediliyor...' : pilotEnabled ? 'Amir onayına gönder' : 'Hat Kontrol Formunu Kaydet'}
          </button>
        </fieldset></form>
      )}

      {!arsivModu && emirGiris && aktifForm === 'is_emri' && (
        <form onSubmit={isEmriKaydet} style={kartStil}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #0f766e', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#0f766e' }}>CSR PLASTIC • GÜNLÜK İŞ PLANLAMA</div>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#134e4a' }}>İŞ EMRİ FORMU (ÜRT.FR.008)</h3>
            </div>
            <div style={{ fontSize: '11px', color: '#334155', textAlign: 'right' }}>
              <div><b>İlk Yayın:</b> {ief.ilk_yayin_tarihi}</div>
              <div><b>Revizyon:</b> {ief.revizyon_tarihi_no}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              İŞ EMRİ NO
              <input type="text" readOnly value={numaraOnizleme} placeholder="Kaydederken otomatik atanır" style={inputStil} />
              <small>Sonraki numara (önizleme); kesin numara kayıtta atanır.</small>
            </label>
            <label style={etiketStil}>
              TARİH
              <input type="date" value={ief.tarih} onChange={e => setIef({ ...ief, tarih: e.target.value })} style={inputStil} />
            </label>
          </div>

          <div style={baslikStil}>HAMMADDE & LOT NUMARALARI</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10}}>
            <div style={etiketStil}>AYRIŞTIRMA HATTINA VERİLEN LOT NO
              <div style={{...inputStil,minHeight:40,display:'grid',gap:5}}>{hamLotlar.length?hamLotlar.map(lot=><div key={lot} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:6}}><span>{lot}</span><button type="button" disabled={kaydediliyor} onClick={()=>lotEkle(lot)}>Üretime aktar →</button></div>):<span>Stok bölgesi seçiniz</span>}</div>
              <button type="button" disabled={!hamLotlar.length||kaydediliyor} onClick={()=>lotEkle(hamLotlar.join(', '))}>Tüm LOT'ları üretime aktar →</button>
            </div>
            <div style={etiketStil}>ÜRETİM HATTINA VERİLEN LOT NO
              <div style={{...inputStil,minHeight:40,display:'grid',gap:5}}>{uretimLotlar.map(lot=><div key={lot} style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:6}}><span>{lot}</span><button type="button" disabled={kaydediliyor} aria-label={lot+' kaldır'} onClick={()=>setIef(prev=>({...prev,uretim_lot_no:lotParcala(prev.uretim_lot_no).filter(x=>x!==lot).join(', ')}))}>×</button></div>)}</div>
              <input type="text" value={ekLot} onChange={e=>setEkLot(e.target.value)} placeholder="Ek LOT numarası" style={inputStil} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();lotEkle(ekLot);setEkLot('')}}}/>
              <button type="button" disabled={!ekLot.trim()||kaydediliyor} onClick={()=>{lotEkle(ekLot);setEkLot('')}}>+ LOT ekle</button>
            </div>
            <div style={etiketStil}>STOK BÖLGESİ (AYRIŞTIRMA)
              <div style={{...inputStil,maxHeight:200,overflowY:'auto',display:'grid',gap:6}}>{emirHamStoklari.map(s=><label key={s.kullanim_id} style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" disabled={kaydediliyor||emirStokYukleniyor||!!emirStokHata} checked={hamSecim.includes(String(s.kullanim_id))} onChange={e=>secimDegistir(setHamSecim,String(s.kullanim_id),e.target.checked)}/><span>{s.bolge_adi} · {s.hammadde_cinsi} {s.oran} · {s.balya_adedi} balya{s.daginik_malzeme?' + dağınık':''}</span></label>)}{!emirHamStoklari.length&&<span>{emirStokYukleniyor?'Yükleniyor…':'Onaylı stok yok'}</span>}</div>
            </div>
            <div style={etiketStil}>STOK BÖLGESİ (ÜRETİM)
              <div style={{...inputStil,maxHeight:200,overflowY:'auto',display:'grid',gap:6}}>{emirAraStoklari.map(s=><label key={s.kullanim_id} style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" disabled={kaydediliyor||emirStokYukleniyor||!!emirStokHata} checked={araSecim.includes(String(s.kullanim_id))} onChange={e=>{secimDegistir(setAraSecim,String(s.kullanim_id),e.target.checked);if(e.target.checked&&s.lot_no)lotEkle(s.lot_no)}}/><span>{s.bolge_adi} · {s.malzeme_turu} · {s.balya_adedi} balya · {s.kg} kg</span></label>)}{!emirAraStoklari.length&&<span>{emirStokYukleniyor?'Yükleniyor…':'Hazır ara mamul yok'}</span>}</div>
              <small>Kesin kaynak LOT bilinmiyorsa gerçek LOT'u ayrıca ekleyin. Stok düşümü forklift taşımasında olur.</small>
            </div>
          </div>

          {emirStokHata && <div role="alert" style={{color:'#b91c1c',fontSize:'12px'}}>Stoklar alınamadı: {emirStokHata}. İş emri sekmesini yeniden açın.</div>}
          <div style={baslikStil}>ÜRETİM PROSESLERİ</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              ÜRÜN KODU
              <select value={ief.urun_kodu} onChange={e => setIef({ ...ief, urun_kodu: e.target.value })} style={inputStil}>
                {URETIM_URUN_KODLARI.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </label>
            <label style={etiketStil}>
              BESLEME ŞEKLİ
              <input type="text" value={ief.besleme_sekli} onChange={e => setIef({ ...ief, besleme_sekli: e.target.value })} placeholder="DIŞAN HATTI" style={inputStil} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <label style={etiketStil}>
              AYRIŞTIRMA HATTI
              <select value={ief.ayristirma_hatti} onChange={e => setIef({ ...ief, ayristirma_hatti: e.target.value })} style={inputStil}>
                <option value="1. Hat">1. Hat</option>
                <option value="2. Hat">2. Hat</option>
              </select>
            </label>
            <label style={etiketStil}>
              YIKAMA HATTI
              <select value={ief.yikama_hatti} onChange={e => setIef({ ...ief, yikama_hatti: e.target.value })} style={inputStil}>
                <option value="1. Hat">1. Hat</option>
                <option value="2. Hat">2. Hat</option>
              </select>
            </label>
            <label style={etiketStil}>
              EXTRUDER HATTI
              <select value={ief.extruder_hatti} onChange={e => setIef({ ...ief, extruder_hatti: e.target.value })} style={inputStil}>
                <option value="1. Extruder">1. Extruder</option>
                <option value="2. Extruder">2. Extruder</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              AYRIŞTIRMA KAPASİTESİ (KG/H)
              <input type="text" value={ief.ayristirma_kapasitesi} onChange={e => setIef({ ...ief, ayristirma_kapasitesi: e.target.value })} style={inputStil} />
            </label>
            <label style={etiketStil}>
              ÜRETİM KAPASİTESİ (KG/H)
              <input type="text" value={ief.uretim_kapasitesi} onChange={e => setIef({ ...ief, uretim_kapasitesi: e.target.value })} style={inputStil} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              MESH FİLTRE BASINCI (BAR) / ELEK
              <input type="text" value={ief.mesh_filtre_basinci} onChange={e => setIef({ ...ief, mesh_filtre_basinci: e.target.value })} placeholder="Örn: 120 bar" style={inputStil} />
            </label>
            <label style={etiketStil}>
              LAZER FİLTRE BASINCI (BAR) / ELEK
              <input type="text" value={ief.lazer_filtre_basinci} onChange={e => setIef({ ...ief, lazer_filtre_basinci: e.target.value })} placeholder="Örn: 140 bar" style={inputStil} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={etiketStil}>
              DOLUM TİPİ
              <span style={{display:'flex',flexWrap:'wrap',gap:8}}>
                {[BIG,SILO].map(t => <label key={t} style={{display:'flex',alignItems:'center',gap:4}}><input type="checkbox" checked={t===BIG?bigVar(ief.dolum_tipi):siloVar(ief.dolum_tipi)} onChange={() => setIef(prev=>({...prev,dolum_tipi:dolumToggle(prev.dolum_tipi,t)}))}/>{t}</label>)}
              </span>
            </div>
            <label style={etiketStil}>
              SİLO BOŞALTIMI
              <input type="text" value={ief.silo_bosaltimi} onChange={e => setIef({ ...ief, silo_bosaltimi: e.target.value })} style={inputStil} />
            </label>
          </div>

          <label style={etiketStil}>
            NOT
            <textarea rows={2} value={ief.not_aciklama} onChange={e => setIef({ ...ief, not_aciklama: e.target.value })} placeholder="Vardiya ve hat notları..." style={{ ...inputStil, resize: 'vertical' }} />
          </label>

          <label style={etiketStil}>
            İMZA / HAZIRLAYAN
            <input type="text" value={ief.imza} onChange={e => setIef({ ...ief, imza: e.target.value })} placeholder="Mustafa Ayan" style={inputStil} />
          </label>

          <button type="submit" disabled={kaydediliyor} style={{ padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: '#0f766e', color: '#ffffff', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
            {kaydediliyor ? 'Kaydediliyor...' : 'İş Emrini Kaydet ve Formlara Aktar'}
          </button>
        </form>
      )}

      {!arsivModu && raporGor && aktifForm === 'rapor' && (
        <div id="yazdirilacak-uretim-rapor" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={kartStil}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #0284c7', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#0284c7' }}>CSR PLASTIC • ÜRETİM, TAKOZ VE DURUŞ ANALİZİ</div>
                <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#0c4a6e' }}>
                  Dönemsel Üretim Raporu
                </h3>
              </div>
              <div className="no-print" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {tamYetkiliKullanici && (
                  <button
                    type="button"
                    disabled={mailGonderiliyor}
                    onClick={() => otomatikMailGonder(getIstanbulZamanBilgisi().tarihStr || bugun, true)}
                    style={{ padding: '8px 11px', borderRadius: '9px', border: '1.5px solid #0f766e', backgroundColor: '#f0fdfa', color: '#134e4a', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}
                  >
                    {mailGonderiliyor ? 'Hazırlanıyor...' : '✉️ 08:05 Mailini Test Et'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{ padding: '8px 12px', borderRadius: '9px', border: '1.5px solid #0284c7', backgroundColor: '#e0f2fe', color: '#0c4a6e', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                >
                  🖨️ Raporu Yazdır
                </button>
              </div>
            </div>

            <div style={{ fontSize: '11px', color: '#0c4a6e', backgroundColor: '#f0f9ff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #bae6fd' }}>
              <b>08:05 Otomatik Mail:</b> Her gün saat <b>08:05 (Türkiye Saati)</b>'te <b>{OTO_MAIL_ALICI}</b> adresine son 24 saatin üretim/takoz/duruş özeti otomatik hazırlanır.
            </div>

            <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <button
                type="button"
                onClick={() => raporPeriyotSec('HAFTALIK')}
                style={{
                  padding: '9px',
                  borderRadius: '9px',
                  border: raporModu === 'HAFTALIK' ? '2px solid #0c4a6e' : '1px solid #7dd3fc',
                  backgroundColor: raporModu === 'HAFTALIK' ? '#0284c7' : '#f0f9ff',
                  color: raporModu === 'HAFTALIK' ? '#ffffff' : '#0c4a6e',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Son 7 Gün (Haftalık)
              </button>

              <button
                type="button"
                onClick={() => raporPeriyotSec('AYLIK')}
                style={{
                  padding: '9px',
                  borderRadius: '9px',
                  border: raporModu === 'AYLIK' ? '2px solid #0c4a6e' : '1px solid #7dd3fc',
                  backgroundColor: raporModu === 'AYLIK' ? '#0284c7' : '#f0f9ff',
                  color: raporModu === 'AYLIK' ? '#ffffff' : '#0c4a6e',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Son 30 Gün (Aylık)
              </button>

              <button
                type="button"
                onClick={() => setRaporModu('OZEL')}
                style={{
                  padding: '9px',
                  borderRadius: '9px',
                  border: raporModu === 'OZEL' ? '2px solid #0c4a6e' : '1px solid #7dd3fc',
                  backgroundColor: raporModu === 'OZEL' ? '#0284c7' : '#f0f9ff',
                  color: raporModu === 'OZEL' ? '#ffffff' : '#0c4a6e',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Özel Tarih Aralığı
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={etiketStil}>
                BAŞLANGIÇ TARİHİ
                <input
                  type="date"
                  value={raporBaslangic}
                  onChange={e => {
                    setRaporModu('OZEL')
                    setRaporBaslangic(e.target.value)
                  }}
                  style={inputStil}
                />
              </label>

              <label style={etiketStil}>
                BİTİŞ TARİHİ
                <input
                  type="date"
                  value={raporBitis}
                  onChange={e => {
                    setRaporModu('OZEL')
                    setRaporBitis(e.target.value)
                  }}
                  style={inputStil}
                />
              </label>
            </div>

            <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={etiketStil}>
                VARDİYA FİLTRESİ
                <select value={raporVardiya} onChange={e => setRaporVardiya(e.target.value)} style={inputStil}>
                  <option value="TUMU">Tüm Vardiyalar</option>
                  {VARDIYALAR.map(v => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>

              <label style={etiketStil}>
                HAT FİLTRESİ
                <select value={raporHat} onChange={e => setRaporHat(e.target.value)} style={inputStil}>
                  <option value="TUMU">Tüm Hatlar</option>
                  <option value="1.EXTRUDER">1.EXTRUDER</option>
                  <option value="2.EXTRUDER">2.EXTRUDER</option>
                  <option value="1.YIKAMA">1.YIKAMA</option>
                  <option value="2.YIKAMA">2.YIKAMA</option>
                </select>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
              <div style={{ padding: '14px', borderRadius: '13px', background: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)', border: '1.5px solid #16a34a' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>TOPLAM NET ÜRETİM</div>
                <div style={{ fontSize: '23px', fontWeight: 800, color: '#14532d', marginTop: '4px' }}>
                  {raporToplamUretimKg.toLocaleString('tr-TR')} kg
                </div>
                <div style={{ fontSize: '11px', color: '#15803d', marginTop: '2px' }}>
                  {raporUretimKayitlari.length} vardiya formu • {raporToplamCalismaSaati} saat kesintisiz
                </div>
              </div>

              <div style={{ padding: '14px', borderRadius: '13px', background: 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)', border: '1.5px solid #dc2626' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#991b1b' }}>TOPLAM TAKOZ (MESH + LAZER)</div>
                <div style={{ fontSize: '23px', fontWeight: 800, color: '#7f1d1d', marginTop: '4px' }}>
                  {raporToplamTakozKg.toLocaleString('tr-TR')} kg
                </div>
                <div style={{ fontSize: '11px', color: '#991b1b', marginTop: '2px' }}>
                  Mesh: {raporMeshTakozKg} kg • Lazer: {raporLazerTakozKg} kg
                </div>
              </div>

              <div style={{ padding: '14px', borderRadius: '13px', background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', border: '1.5px solid #d97706' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#92400e' }}>HAVUZ ALTI & ARA MAMUL</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#78350f', marginTop: '4px' }}>
                  {raporHavuzAltiKg.toLocaleString('tr-TR')} kg <span style={{ fontSize: '12px' }}>(Havuz Altı)</span>
                </div>
                <div style={{ fontSize: '11px', color: '#92400e', marginTop: '2px' }}>
                  Ara Mamul: {raporAraMamulToplamKg.toLocaleString('tr-TR')} kg • Takoz+Havuz: {raporToplamFireVeTakozKg.toLocaleString('tr-TR')} kg
                </div>
              </div>

              <div style={{ padding: '14px', borderRadius: '13px', background: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)', border: '1.5px solid #0284c7' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#0369a1' }}>TOPLAM HAT DURUŞ SÜRESİ</div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: '#0c4a6e', marginTop: '4px' }}>
                  {dakikayiSaatMetnineCevir(toplamDurusDk)}
                </div>
                <div style={{ fontSize: '11px', color: '#0369a1', marginTop: '2px' }}>
                  Yıkama: {dakikayiSaatMetnineCevir(yikamaDurusDk)} • Granül: {dakikayiSaatMetnineCevir(granulDurusDk)}
                </div>
              </div>
            </div>
          </div>

          <div style={kartStil}>
            <div style={baslikStil}>ÜRÜN KODU BAZLI ÜRETİM DAĞILIMI ({raporBaslangic} → {raporBitis})</div>
            {urunBazliRapor.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {urunBazliRapor.map(u => {
                  const yuzde = raporToplamUretimKg > 0 ? Math.round((u.kg / raporToplamUretimKg) * 100) : 0
                  return (
                    <div key={u.urun} style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 800 }}>
                        <span>{u.urun} ({u.formSayisi} kayıt)</span>
                        <span>{u.kg.toLocaleString('tr-TR')} kg (%{yuzde})</span>
                      </div>
                      <div style={{ marginTop: '6px', height: '8px', borderRadius: '999px', backgroundColor: '#dcfce7', overflow: 'hidden' }}>
                        <div style={{ width: `${yuzde}%`, height: '100%', backgroundColor: '#16a34a' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Seçilen tarih aralığında Üretim Kayıt Formu bulunamadı.</div>
            )}
          </div>

          <div style={kartStil}>
            <div style={baslikStil}>
              DURUŞ SÜRELERİ VE DURUŞ SEBEPLERİ ({durusSebepListesi.length} Kayıt • Toplam Çalışma: {dakikayiSaatMetnineCevir(toplamMakinaCalismaDk)})
            </div>
            {durusSebepListesi.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {durusSebepListesi.map((d, idx) => (
                  <div key={idx} style={{ padding: '9px 12px', borderRadius: '9px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', fontSize: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: '#991b1b' }}>
                      <span>{d.tarih} • {d.vardiya} • {d.hat}</span>
                      <span>Duruş: {d.sure}</span>
                    </div>
                    <div style={{ color: '#7f1d1d', marginTop: '3px' }}>
                      <b>Sebep:</b> {d.sebep}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Seçilen tarih aralığında kayıtlı makina duruşu bulunamadı.</div>
            )}
          </div>
        </div>
      )}

      {!arsivModu && formGiris && aktifForm === 'uretim_kayit' && (!pilotEnabled || onay.session?.tab === 'uretim_kayit') && (
        <form onSubmit={uretimFormuKaydet} style={kartStil}>
          {gunlukBilgi}
          {!pilotEnabled && <FormTaslakDurum taslak={ukfTaslak}/>}<fieldset disabled={pilotEnabled ? pilotFormDisabled('uretim_kayit') : ukfTaslak.blocked || kaydediliyor || (emirBaglaAktif && !emirHazir)} style={{border:0,padding:0,margin:0,minWidth:0}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>CSR PLASTIC • ÜRETİM KAYIT FORMU</div>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#14532d' }}>ÜRT.FR.001</h3>
            </div>
            <div style={{ fontSize: '11px', color: '#334155', textAlign: 'right' }}>
              <div><b>İlk Yayın:</b> {ukf.ilk_yayin_tarihi}</div>
              <div><b>Revizyon:</b> {ukf.revizyon_tarihi_no}</div>
            </div>
          </div>

          <div style={baslikStil}>İŞ EMRİ, VARDİYA VE TARİH</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              İŞ EMRİ NUMARASI
              <input
                type="text"
                list="is-emri-secenekleri"
                value={emirBaglaAktif && !gunlukHata ? gunlukEmir?.is_emri_no || '' : ukf.is_emri_no}
                readOnly={pilotEnabled || emirBaglaAktif}
                onChange={e => uretimFormunaIsEmriUygula(e.target.value)}
                placeholder="L-181-2026"
                style={inputStil}
              />
              <datalist id="is-emri-secenekleri">
                {isEmirleri.map(ie => (
                  <option key={ie.id || ie.yerel_id || ie.is_emri_no} value={ie.is_emri_no}>
                    {ie.is_emri_no} ({ie.tarih || '-'})
                  </option>
                ))}
              </datalist>
            </label>
            <label style={etiketStil}>
              TARİH
              <input type="date" readOnly={pilotEnabled || emirBaglaAktif} value={ukf.tarih} onChange={e => setUkf({ ...ukf, tarih: e.target.value })} style={inputStil} />
            </label>
          </div>

          <div>
            <span style={etiketStil}>VARDİYA BİLGİSİ</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '6px' }}>
              {VARDIYALAR.map(v => (
                <button key={v} type="button" disabled={pilotEnabled} onClick={() => setUkf({ ...ukf, vardiya: v })} style={secimButon(ukf.vardiya === v)}>
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div style={baslikStil}>HAMMADDE, LOT NO, HAT VE BESLEME</div>
          <div>
            <span style={etiketStil}>ÜRETİME GİRİLEN HAMMADDE</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginTop: '6px' }}>
              {HAMMADDELER.map(h => (
                <button key={h} type="button" onClick={() => setUkf({ ...ukf, hammadde: h })} style={secimButon(ukf.hammadde === h)}>
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span style={etiketStil}>HAMMADDE CİNSİ</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginTop: '6px' }}>
              {HAMMADDE_CINSLERI.map(c => (
                <button key={c} type="button" onClick={() => setUkf({ ...ukf, hammadde_cinsi: c })} style={secimButon(ukf.hammadde_cinsi === c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          {ukf.hammadde_cinsi === 'RENKLİ' && (
            <label style={etiketStil}>
              RENK BELİRTİNİZ
              <input type="text" value={ukf.renkli_detay} onChange={e => setUkf({ ...ukf, renkli_detay: e.target.value })} placeholder="Renk detayı..." style={inputStil} />
            </label>
          )}

          <label style={etiketStil}>
            HAMMADDE LOT NO
            <textarea
              rows={3}
              value={emirBaglaAktif && !gunlukHata ? emirLot(gunlukEmir,emirBolum) : ukf.hammadde_lot_no}
              readOnly={pilotEnabled || emirBaglaAktif}
              onChange={e => setUkf({ ...ukf, hammadde_lot_no: e.target.value })}
              placeholder={'YLMZ20261009-1385\nYLMZ20261015-1391'}
              style={{ ...inputStil, resize: 'vertical' }}
            />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              EXTRUDER & YIKAMA HATTI
              <select disabled={pilotEnabled || emirBaglaAktif} value={ukf.hat_kombinasyonu} onChange={e => setUkf({ ...ukf, hat_kombinasyonu: e.target.value })} style={inputStil}>
                {HAT_KOMBINSYONLARI.map(h => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>

          </div>

          <div style={baslikStil}>BESLEME TİPİ</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 10 }}>
            {[
              ['Ayrıştırma Hattı', 'besleme_hat_secili', 'besleme_hat_kg'],
              ['Ayrıştırılmış Stok Balya', 'besleme_stok_secili', 'stok_balya_kg']
            ].map(([ad, secim, miktar]) => (
              <div key={secim} style={{ padding: 10, border: '1px solid #86efac', borderRadius: 10, backgroundColor: '#f0fdf4' }}>
                <label style={{ ...etiketStil, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={ukf[secim]} onChange={e => setUkf(prev => ({ ...prev, [secim]: e.target.checked, ...(e.target.checked ? {} : { [miktar]: '' }) }))} />
                  {ad}
                </label>
                {ukf[secim] && <label style={{ ...etiketStil, marginTop: 8 }}>
                  BESLEME MİKTARI (KG)
                  <input type="number" min="0" step="any" required value={ukf[miktar]} onChange={e => setUkf(prev => ({ ...prev, [miktar]: e.target.value }))} placeholder="Kg giriniz" style={inputStil} />
                </label>}
              </div>
            ))}
          </div>
          <div style={{ fontWeight: 800, color: '#166534' }}>
            TOPLAM BESLEME: {((ukf.besleme_hat_secili ? Number(ukf.besleme_hat_kg) || 0 : 0) + (ukf.besleme_stok_secili ? Number(ukf.stok_balya_kg) || 0 : 0)).toLocaleString('tr-TR')} kg
          </div>

          <div style={baslikStil}>ÜRETİLEN ÜRÜN, ARA MAMUL VE TAKOZ / KAYIP (KG)</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              ÜRETİLEN ÜRÜN
              <select disabled={pilotEnabled || (emirBaglaAktif && !!gunlukEmir?.urun_kodu)} value={ukf.uretilen_urun} onChange={e => setUkf({ ...ukf, uretilen_urun: e.target.value })} style={inputStil}>
                {URETIM_URUN_KODLARI.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </label>

            <label style={etiketStil}>
              ÜRETİLEN ÜRÜN (KG)
              <input
                type="number"
                min="0"
                step="any"
                value={dolumToplam(ukf)}
                readOnly
                placeholder="Otomatik toplam"
                style={inputStil}
              />
            </label>
          </div>

          <div>
            <span style={etiketStil}>ARA MAMUL (KG)</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginTop: '6px' }}>
              {[
                { key: 'gaz', ad: 'Gaz' },
                { key: 'renk', ad: 'Renk' },
                { key: 'koku', ad: 'Koku' },
                { key: 'yanik', ad: 'Yanık' },
                { key: 'kirlilik', ad: 'Kirlilik' }
              ].map(m => (
                <label key={m.key} style={{ ...etiketStil, textAlign: 'center', fontSize: '10px' }}>
                  {m.ad}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={ukf.ara_mamul[m.key]}
                    onChange={e => setUkf({ ...ukf, ara_mamul: { ...ukf.ara_mamul, [m.key]: e.target.value } })}
                    placeholder="kg"
                    style={kucukInputStil}
                  />
                </label>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <label style={etiketStil}>
              MESH FİLTRE TAKOZ (KG)
              <input type="number" min="0" step="any" value={ukf.mesh_filtre_takoz_kg} onChange={e => setUkf({ ...ukf, mesh_filtre_takoz_kg: e.target.value })} placeholder="30" style={inputStil} />
            </label>
            <label style={etiketStil}>
              LAZER FİLTRE TAKOZ (KG)
              <input type="number" min="0" step="any" value={ukf.lazer_filtre_takoz_kg} onChange={e => setUkf({ ...ukf, lazer_filtre_takoz_kg: e.target.value })} placeholder="175" style={inputStil} />
            </label>
            <label style={etiketStil}>
              HAVUZ ALTI (KG)
              <input type="number" min="0" step="any" value={ukf.havuz_alti_kg} onChange={e => setUkf({ ...ukf, havuz_alti_kg: e.target.value })} placeholder="400" style={inputStil} />
            </label>
          </div>

          <div style={baslikStil}>ELEK, KAPASİTE VE DOLUM TİPİ</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <label style={etiketStil}>
              LAZER FİLTRE ELEK (µ)
              <input type="text" value={ukf.lazer_filtre_elek} readOnly={emirBaglaAktif && !!gunlukEmir?.lazer_filtre_elek_tipi} onChange={e => setUkf({ ...ukf, lazer_filtre_elek: e.target.value })} placeholder="200" style={inputStil} />
            </label>
            <label style={etiketStil}>
              MESH FİLTRE ELEK TİP
              <input type="text" value={ukf.mesh_filtre_elek_tip} readOnly={emirBaglaAktif && !!gunlukEmir?.mesh_filtre_elek_tipi} onChange={e => setUkf({ ...ukf, mesh_filtre_elek_tip: e.target.value })} placeholder="20-30" style={inputStil} />
            </label>
            <label style={etiketStil}>
              MESH FİLTRE ADET
              <input type="text" value={ukf.mesh_filtre_elek_adet} onChange={e => setUkf({ ...ukf, mesh_filtre_elek_adet: e.target.value })} placeholder="24" style={inputStil} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              KESİNTİSİZ ÜRETİM SÜRESİ (SAAT)
              <input type="number" min="0" step="any" value={ukf.kesintisiz_sure_saat} onChange={e => setUkf({ ...ukf, kesintisiz_sure_saat: e.target.value })} placeholder="12" style={inputStil} />
            </label>
            <label style={etiketStil}>
              SAATLİK KAPASİTE (KG/H)
              <input type="text" value={ukf.saatlik_kapasite || hesaplananKapasite} onChange={e => setUkf({ ...ukf, saatlik_kapasite: e.target.value })} placeholder="Otomatik" style={inputStil} />
            </label>
          </div>

          <div>
            <span style={etiketStil}>DOLUM TİPİ</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
              {[SILO,BIG].map(t => <button key={t} type="button" aria-pressed={t===BIG?bigVar(ukf.dolum_tipi):siloVar(ukf.dolum_tipi)} onClick={() => {
                const next = dolumToggle(ukf.dolum_tipi,t)
                if (!next) {setMesaj('En az bir dolum tipi seçilmelidir.');return}
                if (bigVar(ukf.dolum_tipi) && !bigVar(next) && (ukf.bigbag_listesi||[]).some(b=>kgDolu(b.kg)) && !window.confirm('Girilen BigBag satırları kaldırılacak. Devam edilsin mi?')) return
                if (siloVar(ukf.dolum_tipi) && !siloVar(next) && kgDolu(siloDegeri(ukf)) && !window.confirm('Silo kilogramı kaldırılacak. Devam edilsin mi?')) return
                setUkf(prev=>dolumDegistir(prev,next))
              }} style={secimButon(t===BIG?bigVar(ukf.dolum_tipi):siloVar(ukf.dolum_tipi))}>{t}</button>)}
            </div>
          </div>

          {siloVar(ukf.dolum_tipi) && <label style={etiketStil}>
            HOMOJENİZASYON SİLOSUNA GİDEN (KG)
            <input type="number" min="0" step="any" value={siloDegeri(ukf)} onChange={e=>setUkf(prev=>({...prev,silo_kg:e.target.value}))} style={inputStil}/>
          </label>}
          {ukf.onceki_beyan_kg != null && <div style={{color:'#92400e',fontSize:12}}>Eski taslaktaki toplam beyan: {String(ukf.onceki_beyan_kg)} kg. Yeni toplam dolum satırlarından hesaplanır; kontrol edin.</div>}
          {bigVar(ukf.dolum_tipi) && (
            <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#14532d' }}>
                  BİGBAG KG (Toplam: {toplamBigBagKg.toLocaleString('tr-TR')} kg)
                </span>
                <button type="button" onClick={bigbagSatirEkle} style={{ padding: '5px 9px', borderRadius: '7px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>
                  + BigBag Ekle
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {ukf.bigbag_listesi.map((b, idx) => (
                  <div key={b.no} style={{ backgroundColor: '#ffffff', padding: '6px', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, color: '#15803d', marginBottom: '2px' }}>
                      <span>#{b.no}</span>
                      {ukf.bigbag_listesi.length > 1 && (
                        <button type="button" onClick={() => bigbagSatirSil(idx)} style={{ background: 'none', border: 'none', color: '#dc2626', fontWeight: 800, cursor: 'pointer', padding: 0 }}>
                          ×
                        </button>
                      )}
                    </div>
                    <input type="number" min="0" step="any" value={b.kg} onChange={e => bigbagSatirDegistir(idx, e.target.value)} placeholder="Kg" style={kucukInputStil} />
                    <div style={{ marginTop: 6, fontSize: 10, color: '#166534', fontWeight: 700 }}>İş emri: {ukf.is_emri_no || '-'}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <label style={etiketStil}>
            OPERATÖR AÇIKLAMASI
            <input type="text" value={ukf.operator_aciklamasi} onChange={e => setUkf({ ...ukf, operator_aciklamasi: e.target.value })} placeholder="Vardiya veya hat ile ilgili operatör açıklaması..." style={inputStil} />
          </label>

          <div style={baslikStil}>FORMU DOLDURAN VE KONTROL EDEN</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              FORMU DOLDURAN / İMZA
              <input type="text" readOnly={pilotEnabled} value={ukf.formu_dolduran} onChange={e => setUkf({ ...ukf, formu_dolduran: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
            <label style={etiketStil}>
              KONTROL EDEN / İMZA
              <input type="text" readOnly={pilotEnabled} value={ukf.kontrol_eden} onChange={e => setUkf({ ...ukf, kontrol_eden: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
          </div>

          <button type="submit" disabled={kaydediliyor} style={{ padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
            {kaydediliyor ? 'Kaydediliyor...' : pilotEnabled ? 'Amir onayına gönder' : 'Üretim Kayıt Formunu Kaydet'}
          </button>
        </fieldset></form>
      )}

      {!arsivModu && formGiris && aktifForm === 'makina_kullanim' && (!pilotEnabled || onay.session?.tab === 'makina_kullanim') && (
        <form onSubmit={makinaFormuKaydet} style={kartStil}>
          {gunlukBilgi}
          {!pilotEnabled && <FormTaslakDurum taslak={mkfTaslak}/>}<fieldset disabled={pilotEnabled ? pilotFormDisabled('makina_kullanim') : mkfTaslak.blocked || kaydediliyor || (emirBaglaAktif && !emirHazir)} style={{border:0,padding:0,margin:0,minWidth:0}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>CSR PLASTIC • ÜRETİM HATTI MAKİNA KULLANIM FORMU</div>
              <h3 style={{ margin: '2px 0 0 0', fontSize: '18px', fontWeight: 800, color: '#14532d' }}>ÜRT.FR.003</h3>
            </div>
            <div style={{ fontSize: '11px', color: '#334155', textAlign: 'right' }}>
              <div><b>İlk Yayın:</b> {mkf.ilk_yayin_tarihi}</div>
              <div><b>Revizyon:</b> {mkf.revizyon_tarihi_no}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              İŞ EMRİ NUMARASI
              <input
                type="text"
                list="is-emri-secenekleri-mkf"
                value={emirBaglaAktif && !gunlukHata ? gunlukEmir?.is_emri_no || '' : mkf.is_emri_no}
                readOnly={pilotEnabled || emirBaglaAktif}
                onChange={e => makinaFormunaIsEmriUygula(e.target.value)}
                placeholder="L-181-2026"
                style={inputStil}
              />
              <datalist id="is-emri-secenekleri-mkf">
                {isEmirleri.map(ie => (
                  <option key={ie.id || ie.yerel_id || ie.is_emri_no} value={ie.is_emri_no}>
                    {ie.is_emri_no} ({ie.tarih || '-'})
                  </option>
                ))}
              </datalist>
            </label>
            <label style={etiketStil}>
              TARİH
              <input type="date" readOnly={pilotEnabled || emirBaglaAktif} value={mkf.tarih} onChange={e => setMkf({ ...mkf, tarih: e.target.value })} style={inputStil} />
            </label>
          </div>

          <div>
            <span style={etiketStil}>VARDİYA BİLGİSİ</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '6px' }}>
              {VARDIYALAR.map(v => (
                <button key={v} type="button" disabled={pilotEnabled} onClick={() => setMkf({ ...mkf, vardiya: v })} style={secimButon(mkf.vardiya === v)}>
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={etiketStil}>EXTRUDER & YIKAMA HATTI (Tekrar tıklayarak kaldırabilirsiniz)</span>
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#15803d' }}>
                Seçili: {hatEtiketiOlustur(mkf)}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {EXTRUDER_HATLARI.map(ext => (
                  <button
                    key={ext}
                    type="button"
                    disabled={pilotEnabled || emirBaglaAktif}
                    onClick={() => setMkf({ ...mkf, secili_extruder: mkf.secili_extruder === ext ? '' : ext })}
                    style={secimButon(mkf.secili_extruder === ext)}
                  >
                    {ext}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {YIKAMA_HATLARI.map(yik => (
                  <button
                    key={yik}
                    type="button"
                    disabled={pilotEnabled || emirBaglaAktif}
                    onClick={() => setMkf({ ...mkf, secili_yikama: mkf.secili_yikama === yik ? '' : yik })}
                    style={secimButon(mkf.secili_yikama === yik)}
                  >
                    {yik}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...baslikStil, flex: 1 }}>YIKAMA HATTI</span>
            <button type="button" onClick={() => makinaSatirEkle('yikama_satirlari')} style={{ marginLeft: '8px', padding: '6px 10px', borderRadius: '8px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>
              + Satır Ekle
            </button>
          </div>

          {mkf.yikama_satirlari.map((s, idx) => (
            <div key={s.id} style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 800, color: '#14532d' }}>
                <span>Yıkama Satırı #{idx + 1}</span>
                {mkf.yikama_satirlari.length > 1 && (
                  <button type="button" onClick={() => makinaSatirSil('yikama_satirlari', idx)} style={{ background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', padding: '2px 7px', fontWeight: 700, cursor: 'pointer' }}>
                    Sil
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Başlangıç
                  <input type="time" value={s.baslangic_saati} onChange={e => makinaSatirDegistir('yikama_satirlari', idx, 'baslangic_saati', e.target.value)} style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Duruş
                  <input type="time" value={s.durus_saati} onChange={e => makinaSatirDegistir('yikama_satirlari', idx, 'durus_saati', e.target.value)} style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Çalışma Süresi
                  <input type="text" value={s.calisma_suresi} onChange={e => makinaSatirDegistir('yikama_satirlari', idx, 'calisma_suresi', e.target.value)} placeholder="Örn: 6 saat" style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Durma Süresi (dk)
                  <input type="text" value={s.durma_suresi} onChange={e => makinaSatirDegistir('yikama_satirlari', idx, 'durma_suresi', e.target.value)} placeholder="Örn: 30 dk" style={kucukInputStil} />
                </label>
              </div>
              <label style={{ ...etiketStil, fontSize: '10px' }}>
                Durma Sebebi
                <input type="text" value={s.durma_sebebi} onChange={e => makinaSatirDegistir('yikama_satirlari', idx, 'durma_sebebi', e.target.value)} placeholder="Durma sebebi..." style={kucukInputStil} />
              </label>
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...baslikStil, flex: 1 }}>GRANÜL HATTI</span>
            <button type="button" onClick={() => makinaSatirEkle('granul_satirlari')} style={{ marginLeft: '8px', padding: '6px 10px', borderRadius: '8px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 700, fontSize: '11px', cursor: 'pointer' }}>
              + Satır Ekle
            </button>
          </div>

          {mkf.granul_satirlari.map((s, idx) => (
            <div key={s.id} style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 800, color: '#14532d' }}>
                <span>Granül Satırı #{idx + 1}</span>
                {mkf.granul_satirlari.length > 1 && (
                  <button type="button" onClick={() => makinaSatirSil('granul_satirlari', idx)} style={{ background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', padding: '2px 7px', fontWeight: 700, cursor: 'pointer' }}>
                    Sil
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Başlangıç
                  <input type="time" value={s.baslangic_saati} onChange={e => makinaSatirDegistir('granul_satirlari', idx, 'baslangic_saati', e.target.value)} style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Duruş
                  <input type="time" value={s.durus_saati} onChange={e => makinaSatirDegistir('granul_satirlari', idx, 'durus_saati', e.target.value)} style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Çalışma Süresi
                  <input type="text" value={s.calisma_suresi} onChange={e => makinaSatirDegistir('granul_satirlari', idx, 'calisma_suresi', e.target.value)} placeholder="Örn: 12 saat" style={kucukInputStil} />
                </label>
                <label style={{ ...etiketStil, fontSize: '10px' }}>
                  Durma Süresi (dk)
                  <input type="text" value={s.durma_suresi} onChange={e => makinaSatirDegistir('granul_satirlari', idx, 'durma_suresi', e.target.value)} placeholder="Örn: -" style={kucukInputStil} />
                </label>
              </div>
              <label style={{ ...etiketStil, fontSize: '10px' }}>
                Durma Sebebi
                <input type="text" value={s.durma_sebebi} onChange={e => makinaSatirDegistir('granul_satirlari', idx, 'durma_sebebi', e.target.value)} placeholder="Durma sebebi..." style={kucukInputStil} />
              </label>
            </div>
          ))}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={etiketStil}>
              FORMU DOLDURAN / İMZA
              <input type="text" readOnly={pilotEnabled} value={mkf.formu_dolduran} onChange={e => setMkf({ ...mkf, formu_dolduran: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
            <label style={etiketStil}>
              KONTROL EDEN / İMZA
              <input type="text" readOnly={pilotEnabled} value={mkf.kontrol_eden} onChange={e => setMkf({ ...mkf, kontrol_eden: e.target.value })} placeholder="Ad Soyad" style={inputStil} />
            </label>
          </div>

          <button type="submit" disabled={kaydediliyor} style={{ padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
            {kaydediliyor ? 'Kaydediliyor...' : pilotEnabled ? 'Amir onayına gönder' : 'Makina Kullanım Formunu Kaydet'}
          </button>
        </fieldset></form>
      )}

      {!arsivModu && arsivIzni && <div className="csr-archive-shortcut no-print"><span>Kaydedilen formlar Dijital Arşiv'de saklanır.</span><button type="button" onClick={()=>arsiveGit?.(aktifForm === 'ayristirma' ? 'ayristirma' : 'uretim',aktifForm)}>📁 Arşivi aç ›</button></div>}
      {arsivModu && !arsivIzni && <p role="alert">Bu arşive erişim yetkiniz yok.</p>}
      {arsivModu && arsivIzni && !gecmisYuklendi && <p role="status">Arşiv kayıtları yükleniyor…</p>}
      {arsivModu && arsivIzni && arsivHatasi && <div role="alert" className="csr-archive-shortcut"><span>{arsivHatasi}</span><button type="button" onClick={gecmisiYukle}>Yenile</button></div>}
      {arsivModu && arsivIzni && gecmisYuklendi && !arsivHatasi && (
        <div id="csr-uretim-arsiv" className="no-print" style={kartStil}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#14532d' }}>
              DİJİTAL ARŞİV (
              {aktifForm === 'hat_kontrol'
                ? kontrolGecmisi.length
                : aktifForm === 'is_emri'
                ? isEmirleri.length
                : aktifForm === 'ayristirma'
                ? ayristirmaGecmisi.length
                : aktifForm === 'uretim_kayit'
                ? uretimGecmisi.length
                : makinaGecmisi.length}
              )
            </span>
            <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>
              <button type="button" className="csr-archive-action" onClick={gecmisiYukle}>Yenile</button>
            </span>
          </div>

          {aktifForm === 'ayristirma' ? (
            ayristirmaGecmisi.length > 0 ? (
              <KayitArsivi key="ayristirmaGecmisi" records={ayristirmaGecmisi} renderRecord={(item, i) => {
                const giren = sayiCevir(item.verilen_toplam_kg)
                const cikan = sayiCevir(item.toplam_kg)
                const fark = giren - cikan
                return (
                  <div
                    key={item.id || item.yerel_id || i}
                    onClick={() => setDetayModal({ tip: 'ayristirma', kayit: item, index: i })}
                    style={{
                      padding: '11px 13px',
                      borderRadius: '10px',
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#14532d' }}>
                        {item.tarih || '-'} • {item.vardiya || '-'} • {ayristirmaHatOzeti(item)}
                      </div>
                      <div style={{ color: '#15803d', marginTop: '3px' }}>
                        {giren > 0 ? `Verilen: ${giren.toLocaleString('tr-TR')} kg • ` : ''}
                        Çıkan: <b>{cikan.toLocaleString('tr-TR')} kg</b>
                        {giren > 0 ? ` • Fark: ${fark > 0 ? '-' : fark < 0 ? '+' : ''}${Math.abs(fark).toLocaleString('tr-TR')} kg` : ''}
                        {' '}• Yapan: {item.yapan || '-'}
                      </div>
                    </div>
                    <span style={{ padding: '5px 9px', borderRadius: '7px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '11px', flexShrink: 0 }}>
                      Detay
                    </span>
                  </div>
                )
              }} />
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Henüz kaydedilmiş Ayrıştırma Çizelgesi yok.</div>
            )
          ) : aktifForm === 'hat_kontrol' ? (
            kontrolGecmisi.length > 0 ? (
              <KayitArsivi key="kontrolGecmisi" records={kontrolGecmisi} renderRecord={(item, i) => (
                <div
                  key={item.id || item.yerel_id || i}
                  onClick={() => setDetayModal({ tip: 'kontrol', kayit: item, index: i })}
                  style={{
                    padding: '11px 13px',
                    borderRadius: '10px',
                    backgroundColor: '#f0fdf4',
                    border: '1.5px solid #86efac',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, color: '#14532d' }}>
                      {item.tarih || '-'} • {item.vardiya_tipi || '-'} ({item.vardiya_tipi === 'GÜNDÜZ' ? '08:00-19:00' : '20:00-07:00'})
                    </div>
                    <div style={{ color: '#15803d', marginTop: '3px' }}>
                      {(item.satirlar || []).filter(satirDoluMu).length}/12 saat dolu • Dolduran: {item.formu_dolduran || '-'}
                    </div>
                  </div>
                  <span style={{ padding: '5px 9px', borderRadius: '7px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '11px', flexShrink: 0 }}>
                    Detay
                  </span>
                </div>
              )} />
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Henüz kaydedilmiş Hat Kontrol Formu yok.</div>
            )
          ) : aktifForm === 'is_emri' ? (
            isEmirleri.length > 0 ? (
              <KayitArsivi key="isEmirleri" records={isEmirleri} getGroup={()=>''} renderRecord={(item, i) => (
                <div
                  key={item.id || item.yerel_id || i}
                  onClick={() => setDetayModal({ tip: 'is_emri', kayit: item, index: i })}
                  style={{
                    padding: '11px 13px',
                    borderRadius: '10px',
                    backgroundColor: '#f0fdfa',
                    border: '1.5px solid #5eead4',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, color: '#134e4a' }}>
                      {item.tarih || '-'} • İş Emri: {item.is_emri_no || '-'} • {item.urun_kodu || '-'}
                    </div>
                    <div style={{ color: '#0f766e', marginTop: '3px' }}>
                      Üretim Lot: <b>{item.uretim_lot_no || '-'}</b> • Ayrıştırma Lot: {item.ayristirma_lot_no || '-'}
                    </div>
                  </div>
                  <span style={{ padding: '5px 9px', borderRadius: '7px', backgroundColor: '#0f766e', color: '#ffffff', fontWeight: 800, fontSize: '11px', flexShrink: 0 }}>
                    Detay
                  </span>
                </div>
              )} />
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Henüz kaydedilmiş İş Emri yok.</div>
            )
          ) : aktifForm === 'uretim_kayit' ? (
            uretimGecmisi.length > 0 ? (
              <KayitArsivi key="uretimGecmisi" records={uretimGecmisi} renderRecord={(item, i) => {
                const takozTop = sayiCevir(item.mesh_filtre_takoz_kg) + sayiCevir(item.lazer_filtre_takoz_kg)
                return (
                  <div
                    key={item.id || item.yerel_id || i}
                    onClick={() => setDetayModal({ tip: 'uretim', kayit: item, index: i })}
                    style={{
                      padding: '11px 13px',
                      borderRadius: '10px',
                      backgroundColor: '#f0fdf4',
                      border: '1.5px solid #86efac',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#14532d' }}>
                        {item.tarih || '-'} • {item.vardiya || '-'} • İş Emri: {item.is_emri_no || '-'}
                      </div>
                      <div style={{ color: '#15803d', marginTop: '3px' }}>
                        {item.uretilen_urun || ''} • <b>{sayiCevir(item.uretilen_kg).toLocaleString('tr-TR')} kg</b> • Takoz: {takozTop} kg • Dolduran: {item.formu_dolduran || '-'}
                      </div>
                    </div>
                    <span style={{ padding: '5px 9px', borderRadius: '7px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '11px', flexShrink: 0 }}>
                      Detay
                    </span>
                  </div>
                )
              }} />
            ) : (
              <div style={{ fontSize: '12px', color: '#475569' }}>Henüz kaydedilmiş Üretim Kayıt Formu yok.</div>
            )
          ) : makinaGecmisi.length > 0 ? (
            <KayitArsivi key="makinaGecmisi" records={makinaGecmisi} getGroup={hatEtiketiOlustur} groupLabel="Makine / Hat" renderRecord={(item, i) => (
              <div
                key={item.id || item.yerel_id || i}
                onClick={() => setDetayModal({ tip: 'makina', kayit: item, index: i })}
                style={{
                  padding: '11px 13px',
                  borderRadius: '10px',
                  backgroundColor: '#f0fdf4',
                  border: '1.5px solid #86efac',
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, color: '#14532d' }}>
                    {item.tarih || '-'} • {item.vardiya || '-'} • Hat: {hatEtiketiOlustur(item)} • İş Emri: {item.is_emri_no || '-'}
                  </div>
                  <div style={{ color: '#15803d', marginTop: '3px' }}>
                    Yıkama: {(item.yikama_satirlari || []).length} satır • Granül: {(item.granul_satirlari || []).length} satır • Dolduran: {item.formu_dolduran || '-'}
                  </div>
                </div>
                <span style={{ padding: '5px 9px', borderRadius: '7px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '11px', flexShrink: 0 }}>
                  Detay
                </span>
              </div>
            )} />
          ) : (
            <div style={{ fontSize: '12px', color: '#475569' }}>Henüz kaydedilmiş Makina Kullanım Formu yok.</div>
          )}
        </div>
      )}
    </div>
  )
}