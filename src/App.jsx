import UretimSayfasi from './UretimSayfasi'
import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import { QRCodeSVG } from 'qrcode.react'
import { Html5QrcodeScanner } from 'html5-qrcode'

const LAB_EMAIL = 'lab@csrplastic.com'

const URUN_KODLARI = [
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

const URUN_RENKLERI = {
  'r-LDPE 1000': '#16a34a',
  'r-LDPE 2000': '#0284c7',
  'r-LDPE 3000': '#d97706',
  'r-LDPE 4000': '#7c3aed',
  'r-LDPE 5000': '#0d9488',
  'r-LDPE 6000': '#db2777',
  'r-LDPE 6001': '#4f46e5',
  'r-LDPE 6003': '#ca8a04',
  'r-LDPE 6005': '#ea580c'
}

function rLdpeKodNormalizeEt(kod) {
  if (!kod) return ''
  const temiz = String(kod).trim()
  if (!temiz) return ''
  if (/^r-LDPE/i.test(temiz)) {
    return temiz.replace(/^r-ldpe/i, 'r-LDPE')
  }
  if (/^LDPE/i.test(temiz)) {
    return `r-${temiz.replace(/^ldpe/i, 'LDPE')}`
  }
  return temiz
}

function rLdpeKayitMi(kayit) {
  const kod = (kayit?.urun_kodu || '').trim()
  return /^r-LDPE/i.test(kod)
}

function urunRengiGetir(kod) {
  const normKod = rLdpeKodNormalizeEt(kod)
  if (URUN_RENKLERI[normKod]) return URUN_RENKLERI[normKod]
  if (URUN_RENKLERI[kod]) return URUN_RENKLERI[kod]
  const yedekRenkler = ['#15803d', '#0369a1', '#b45309', '#6d28d9', '#0f766e', '#be185d']
  let toplam = 0
  for (let i = 0; i < (normKod || '').length; i += 1) {
    toplam += normKod.charCodeAt(i)
  }
  return yedekRenkler[toplam % yedekRenkler.length]
}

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
  'AGROMELDEN BESLEME': '#d97706'
}

function sayisalDegerCikar(deger) {
  if (deger === null || deger === undefined || deger === '') return null
  const temiz = String(deger).replace('%', '').replace(',', '.').trim()
  const eslesme = temiz.match(/-?\d+(\.\d+)?/)
  if (!eslesme) return null
  const sayi = parseFloat(eslesme[0])
  return Number.isNaN(sayi) ? null : sayi
}

function gecmisDizisiAl(kayit) {
  if (!kayit?.islem_gecmisi) return []
  if (Array.isArray(kayit.islem_gecmisi)) return kayit.islem_gecmisi
  if (typeof kayit.islem_gecmisi === 'string') {
    try {
      const parsed = JSON.parse(kayit.islem_gecmisi)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function kullaniciEtiketiOlustur(oturum) {
  const email = (oturum?.user?.email || '').trim().toLowerCase()
  if (!email) return 'Bilinmeyen Kullanıcı'
  const ad = email.split('@')[0]
  return `${ad} (${email})`
}

function yeniGecmisKaydiOlustur(oturum, ozet, detaylar = []) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kullanici: kullaniciEtiketiOlustur(oturum),
    zaman: new Date().toISOString(),
    ozet,
    detaylar
  }
}

function gorselSikistir(dosya) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxGenislik = 900
        let genislik = img.width
        let yukseklik = img.height

        if (genislik > maxGenislik) {
          yukseklik = Math.round((yukseklik * maxGenislik) / genislik)
          genislik = maxGenislik
        }

        canvas.width = genislik
        canvas.height = yukseklik
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, genislik, yukseklik)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      img.src = event.target.result
    }
    reader.readAsDataURL(dosya)
  })
}

function yerelTarihStr(tarihDegeri) {
  if (!tarihDegeri) return ''
  const hamStr = String(tarihDegeri)
  if (/^\d{4}-\d{2}-\d{2}$/.test(hamStr.trim())) return hamStr.trim()
  const d = new Date(tarihDegeri)
  if (Number.isNaN(d.getTime())) return hamStr.slice(0, 10)
  const yil = d.getFullYear()
  const ay = String(d.getMonth() + 1).padStart(2, '0')
  const gun = String(d.getDate()).padStart(2, '0')
  return `${yil}-${ay}-${gun}`
}

function AlanEtiketi({ ikon, baslik, ozelRozet }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#14532d', fontWeight: 700, fontSize: '12px', letterSpacing: '0.3px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '6px', backgroundColor: '#dcfce7', color: '#15803d', fontSize: '12px' }}>
          {ikon}
        </span>
        <span>{baslik}</span>
      </span>
      {ozelRozet && (
        <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#e0e7ff', color: '#3730a3' }}>
          {ozelRozet}
        </span>
      )}
    </div>
  )
}

function OzelGrafikTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  const veri = payload[0].payload
  const vurguRengi = veri.color || veri.renk || '#86efac'
  return (
    <div
      style={{
        backgroundColor: '#14532d',
        color: '#f0fdf4',
        padding: '10px 12px',
        borderRadius: '10px',
        boxShadow: '0 8px 20px rgba(20, 83, 45, 0.28)',
        fontSize: '12px',
        border: '1px solid #4ade80'
      }}
    >
      <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '4px', color: vurguRengi }}>
        {label || veri.name}
      </div>
      <div>
        Toplam: <b>{Number(veri.toplamKg ?? veri.value ?? 0).toLocaleString('tr-TR')} kg</b>
      </div>
      {typeof veri.adet === 'number' && (
        <div style={{ color: '#bbf7d0', marginTop: '2px' }}>Adet: {veri.adet} BigBag</div>
      )}
    </div>
  )
}

export default function App() {
  const bugunTarih = yerelTarihStr(new Date())

  const [anaBolum, setAnaBolum] = useState(null)

  const [oturum, setOturum] = useState(null)
  const [oturumKontrolEdildi, setOturumKontrolEdildi] = useState(false)
  const [girisModalAcik, setGirisModalAcik] = useState(false)
  const [girisEmail, setGirisEmail] = useState('')
  const [girisSifre, setGirisSifre] = useState('')
  const [girisYukleniyor, setGirisYukleniyor] = useState(false)
  const [girisHatasi, setGirisHatasi] = useState('')

  const [kayitlar, setKayitlar] = useState([])
  const [sekme, setSekme] = useState('dashboard')
  const [seciliListeFiltre, setSeciliListeFiltre] = useState(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [arama, setArama] = useState('')
  const [seciliEtiket, setSeciliEtiket] = useState(null)
  const [detayKayit, setDetayKayit] = useState(null)
  const [buyukGorsel, setBuyukGorsel] = useState(null)
  const [manuelCsrArama, setManuelCsrArama] = useState('')

  const [hizliSayimModu, setHizliSayimModu] = useState(false)
  const [qrSayimModu, setQrSayimModu] = useState(false)
  const [sonSayimBildirimi, setSonSayimBildirimi] = useState('')

  const [seciliSevkiyatIdler, setSeciliSevkiyatIdler] = useState([])
  const [sevkiyatModalAcik, setSevkiyatModalAcik] = useState(false)
  const [sevkiyatMusteriNotu, setSevkiyatMusteriNotu] = useState('')
  const [sevkiyatAracPlaka, setSevkiyatAracPlaka] = useState('')
  const [sevkiyatNot, setSevkiyatNot] = useState('')
  const [kopyalandiBilgi, setKopyalandiBilgi] = useState(false)

  const [filtreMenuAcik, setFiltreMenuAcik] = useState(false)
  const [filtreTarihModu, setFiltreTarihModu] = useState('TUMU')
  const [filtreOzelTarih, setFiltreOzelTarih] = useState(bugunTarih)
  const [filtreBaslangicTarih, setFiltreBaslangicTarih] = useState(bugunTarih)
  const [filtreBitisTarih, setFiltreBitisTarih] = useState(bugunTarih)
  const [filtreKaynak, setFiltreKaynak] = useState('TUMU')
  const [filtreHat, setFiltreHat] = useState('TUMU')
  const [filtreSayim, setFiltreSayim] = useState('TUMU')
  const [filtreMusteri, setFiltreMusteri] = useState('TUMU')
  const [filtreBolge, setFiltreBolge] = useState('')
  const [filtreIsEmri, setFiltreIsEmri] = useState('')
  const [filtreFiltreMesh, setFiltreFiltreMesh] = useState('')

  const [filtreMfiMin, setFiltreMfiMin] = useState('')
  const [filtreMfiMax, setFiltreMfiMax] = useState('')
  const [filtreKulMin, setFiltreKulMin] = useState('')
  const [filtreKulMax, setFiltreKulMax] = useState('')

  const [satisModaliKayit, setSatisModaliKayit] = useState(null)
  const [modalMusteri, setModalMusteri] = useState('')
  const [modalSatisTarihi, setModalSatisTarihi] = useState(bugunTarih)

  const [uretimTarihi, setUretimTarihi] = useState(bugunTarih)
  const [bigbagNo, setBigbagNo] = useState('')
  const [miktar, setMiktar] = useState('')
  const [urunKodu, setUrunKodu] = useState('r-LDPE 1000')
  const [backFlushFiltre, setBackFlushFiltre] = useState('')
  const [hatSecimi, setHatSecimi] = useState('1.YIKAMA 1.EXTRUDER')
  const [durum, setDurum] = useState('DEPO SEVK')
  const [musteri, setMusteri] = useState('')
  const [satisTarihi, setSatisTarihi] = useState(bugunTarih)
  const [sayimDurumu, setSayimDurumu] = useState('Sayılmadı')
  const [bigbagBolgesi, setBigbagBolgesi] = useState('')
  const [isEmri, setIsEmri] = useState('')
  const [kaynak, setKaynak] = useState('HOMOJENİZASYON SİLOSU')
  const [numuneGorsel, setNumuneGorsel] = useState('')
  const [referansSeri, setReferansSeri] = useState('')

  const aktifEmail = (oturum?.user?.email || '').trim().toLowerCase()
  const labYetkisiVar = aktifEmail === LAB_EMAIL

  const [meltFlowIndex, setMeltFlowIndex] = useState('')
  const [kulOrani, setKulOrani] = useState('')
  const [aciklama, setAciklama] = useState('')

  const sadeceRLdpeKayitlar = kayitlar.filter(rLdpeKayitMi)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setOturum(session)
      setOturumKontrolEdildi(true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setOturum(session)
      setOturumKontrolEdildi(true)
      if (session) {
        setGirisModalAcik(false)
      } else {
        setAnaBolum(null)
        setKayitlar([])
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (oturum) {
      verileriGetir()
    } else {
      setKayitlar([])
    }
  }, [oturum])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const okunanSeri = params.get('seri')
    if (okunanSeri && oturum && sadeceRLdpeKayitlar.length > 0) {
      setAnaBolum('depo')
      formuOtomatikDoldur(okunanSeri)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [kayitlar, oturum])

  function bolumSec(hedefBolum) {
    if (!oturum) {
      setGirisHatasi('Depo ve Üretim ekranlarına erişmek için önce giriş yapmalısınız.')
      setGirisModalAcik(true)
      return
    }
    if (hedefBolum === 'depo') {
      setSekme('dashboard')
    }
    setAnaBolum(hedefBolum)
  }

  async function girisYap(e) {
    e.preventDefault()
    setGirisHatasi('')
    setGirisYukleniyor(true)

    const { data, error } = await supabase.auth.signInWithPassword({
      email: girisEmail.trim(),
      password: girisSifre
    })

    if (error) {
      setGirisHatasi('Giriş başarısız: E-posta veya şifre hatalı.')
    } else {
      setOturum(data.session)
      setGirisSifre('')
      setGirisModalAcik(false)
      await verileriGetir()
    }
    setGirisYukleniyor(false)
  }

  async function cikisYap() {
    if (!window.confirm('Oturumdan çıkış yapmak istiyor musunuz?')) return
    await supabase.auth.signOut()
    setOturum(null)
    setKayitlar([])
    setAnaBolum(null)
    setGirisModalAcik(false)
  }

  function kartGrubunaGit(filtreObj) {
    setSeciliListeFiltre(filtreObj)
    setArama('')
    setSekme('liste')
  }

  function siradakiCsrKimlikUret(liste) {
    let enBuyukNo = 0
    liste.forEach(k => {
      if (k.seri_no) {
        const eslesme = k.seri_no.match(/^CSR(\d{4,})$/i)
        if (eslesme) {
          const sayi = parseInt(eslesme[1], 10)
          if (sayi > enBuyukNo) enBuyukNo = sayi
        }
      }
    })
    return `CSR${String(enBuyukNo + 1).padStart(4, '0')}`
  }

  const siradakiCsrKimlik = siradakiCsrKimlikUret(sadeceRLdpeKayitlar)

  function csrKoduNormalizeEt(giris) {
    let temiz = giris.trim().toUpperCase()
    if (temiz.includes('SERI=')) {
      try {
        const urlObj = new URL(giris.trim())
        temiz = (urlObj.searchParams.get('seri') || temiz).toUpperCase()
      } catch {
        temiz = (temiz.split('SERI=')[1]?.split('&')[0] || temiz).toUpperCase()
      }
    }
    if (/^\d+$/.test(temiz)) {
      return `CSR${temiz.padStart(4, '0')}`
    }
    const csrSayi = temiz.match(/^CSR(\d+)$/)
    if (csrSayi) {
      return `CSR${csrSayi[1].padStart(4, '0')}`
    }
    return temiz
  }

  async function qrSayimIleIsaretle(okunanMetin, onResetScanner) {
    if (!oturum) {
      setGirisModalAcik(true)
      alert('QR ile sayım yapmak için önce operatör girişi yapmalısınız!')
      if (onResetScanner) onResetScanner()
      return
    }

    const arananKod = csrKoduNormalizeEt(okunanMetin)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)

    if (!bulunan) {
      setSonSayimBildirimi(`${arananKod} bulunamadı!`)
      if (onResetScanner) onResetScanner()
      return
    }

    const oncekiSayim = bulunan.sayim_durumu || 'Sayılmadı'
    const yeniGecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      'QR Okutularak Sayıldı',
      [`Sayım: ${oncekiSayim} → Sayıldı`]
    )
    const guncelGecmis = [yeniGecmisSatiri, ...gecmisDizisiAl(bulunan)].slice(0, 30)

    const { error } = await supabase
      .from('bigbag_kayitlari')
      .update({
        sayim_durumu: 'Sayıldı',
        son_islem_yapan: yeniGecmisSatiri.kullanici,
        son_islem_zamani: yeniGecmisSatiri.zaman,
        islem_gecmisi: guncelGecmis
      })
      .eq('id', bulunan.id)

    if (error) {
      setSonSayimBildirimi(`Hata (${arananKod}): ${error.message}`)
    } else {
      setSonSayimBildirimi(`✓ ${bulunan.seri_no} (${rLdpeKodNormalizeEt(bulunan.urun_kodu)} - ${bulunan.miktar} kg) SAYILDI olarak işaretlendi.`)
      await verileriGetir()
    }

    if (onResetScanner) onResetScanner()
  }

  function formuOtomatikDoldur(okunanMetin) {
    const arananKod = csrKoduNormalizeEt(okunanMetin)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)
    setReferansSeri(arananKod)

    if (bulunan) {
      const normUrun = rLdpeKodNormalizeEt(bulunan.urun_kodu)
      setBigbagNo(String(Number(bulunan.bigbag_no || 0) + 1))
      setUrunKodu(URUN_KODLARI.includes(normUrun) ? normUrun : 'r-LDPE 1000')
      setHatSecimi(HAT_SECENEKLERI.includes(bulunan.hat_secimi) ? bulunan.hat_secimi : '1.YIKAMA 1.EXTRUDER')
      setBackFlushFiltre(bulunan.back_flush_filtre || '')
      setMusteri(bulunan.musteri || '')
      setBigbagBolgesi(bulunan.bigbag_bolgesi || '')
      setIsEmri(bulunan.is_emri || '')
      setKaynak(HAMMADDE_KAYNAKLARI.includes(bulunan.kaynak) ? bulunan.kaynak : 'HOMOJENİZASYON SİLOSU')
      if (bulunan.uretim_tarihi) {
        setUretimTarihi(yerelTarihStr(bulunan.uretim_tarihi))
      }
    }

    setSekme('ekle')
  }

  function manuelCsrSorgula(mod) {
    if (!manuelCsrArama.trim()) return alert('Lütfen CSR Kimlik Numarası giriniz (Örn: CSR0001 veya 1)')
    const arananKod = csrKoduNormalizeEt(manuelCsrArama)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)

    if (!bulunan) {
      return alert(`${arananKod} numaralı r-LDPE BigBag kaydı bulunamadı!`)
    }

    setManuelCsrArama('')
    if (mod === 'sayim') {
      qrSayimIleIsaretle(arananKod)
    } else if (mod === 'detay') {
      setDetayKayit({ ...bulunan, urun_kodu: rLdpeKodNormalizeEt(bulunan.urun_kodu) })
    } else {
      formuOtomatikDoldur(arananKod)
    }
  }

  useEffect(() => {
    let scanner = null
    let isMounted = true

    if (oturum && anaBolum === 'depo' && sekme === 'qr') {
      scanner = new Html5QrcodeScanner('qr-okuyucu', { fps: 10, qrbox: { width: 250, height: 250 } }, false)
      scanner.render(
        async (okunanMetin) => {
          if (!isMounted) return
          if (qrSayimModu) {
            try {
              await scanner.pause(true)
            } catch {}
            await qrSayimIleIsaretle(okunanMetin, () => {
              setTimeout(() => {
                if (isMounted && scanner) {
                  try {
                    scanner.resume()
                  } catch {}
                }
              }, 900)
            })
          } else {
            scanner.clear().catch(() => {})
            formuOtomatikDoldur(okunanMetin)
          }
        },
        () => {}
      )
    }
    return () => {
      isMounted = false
      if (scanner) {
        scanner.clear().catch(() => {})
      }
    }
  }, [oturum, anaBolum, sekme, kayitlar, qrSayimModu])

  async function verileriGetir() {
    setYukleniyor(true)
    const { data, error } = await supabase
      .from('bigbag_kayitlari')
      .select('*')
      .order('id', { ascending: false })

    if (!error && data) {
      setKayitlar(data)
    }
    setYukleniyor(false)
  }

  function qrLinkiOlustur(seriNo) {
    return `${window.location.origin}/?seri=${encodeURIComponent(seriNo)}`
  }

  async function yeniGorselSecildi(e) {
    const dosya = e.target.files?.[0]
    if (!dosya) return
    const sikistirilmis = await gorselSikistir(dosya)
    setNumuneGorsel(sikistirilmis)
  }

  async function detayGorselSecildi(e) {
    const dosya = e.target.files?.[0]
    if (!dosya) return
    const sikistirilmis = await gorselSikistir(dosya)
    setDetayKayit({ ...detayKayit, numune_gorsel: sikistirilmis })
  }

  async function yeniKayitEkle(e) {
    e.preventDefault()
    if (!oturum) {
      setGirisModalAcik(true)
      return alert('Kayıt eklemek için önce operatör girişi yapmalısınız!')
    }
    if (!bigbagNo || !miktar) return alert('Günlük BigBag No ve Net Miktar zorunludur!')
    if (durum === 'SATILDI' && !musteri) return alert('Satıldı durumunda Müşteri seçimi zorunludur!')

    const secilenUretimTarihi = uretimTarihi || bugunTarih
    const kaydedilecekUrunKodu = rLdpeKodNormalizeEt(urunKodu) || 'r-LDPE 1000'

    const ilkGecmis = yeniGecmisKaydiOlustur(
      oturum,
      'Yeni BigBag Kaydı Oluşturuldu',
      [
        `Ürün: ${kaydedilecekUrunKodu} • ${miktar} kg`,
        `Durum: ${durum} • Sayım: ${sayimDurumu}`,
        ...(labYetkisiVar && (meltFlowIndex.trim() || kulOrani.trim() || aciklama.trim())
          ? [`Lab: MFI=${meltFlowIndex.trim() || '-'}, Kül=${kulOrani.trim() || '-'}`]
          : [])
      ]
    )

    const yeniVeri = {
      seri_no: siradakiCsrKimlik,
      bigbag_no: parseInt(bigbagNo),
      miktar: parseFloat(miktar),
      urun_kodu: kaydedilecekUrunKodu,
      uretim_tarihi: secilenUretimTarihi,
      back_flush_filtre: backFlushFiltre,
      hat_secimi: hatSecimi,
      durum: durum,
      musteri: musteri,
      satis_tarihi: durum === 'SATILDI' ? satisTarihi : null,
      sayim_durumu: sayimDurumu,
      bigbag_bolgesi: bigbagBolgesi,
      is_emri: isEmri,
      kaynak: kaynak,
      numune_gorsel: numuneGorsel || null,
      son_islem_yapan: ilkGecmis.kullanici,
      son_islem_zamani: ilkGecmis.zaman,
      islem_gecmisi: [ilkGecmis],
      ...(labYetkisiVar
        ? {
            melt_flow_index: meltFlowIndex.trim() || null,
            kul_orani: kulOrani.trim() || null,
            aciklama: aciklama.trim() || null
          }
        : {})
    }

    let { data, error } = await supabase.from('bigbag_kayitlari').insert([yeniVeri]).select()

    if (error && (error.message?.toLowerCase().includes('uretim_tarihi') || error.message?.toLowerCase().includes('column'))) {
      const { uretim_tarihi: _t, melt_flow_index: _m, kul_orani: _k, aciklama: _a, son_islem_yapan: _sy, son_islem_zamani: _sz, islem_gecmisi: _ig, ...temelVeri } = yeniVeri
      const ikinciDeneme = await supabase.from('bigbag_kayitlari').insert([temelVeri]).select()
      data = ikinciDeneme.data
      error = ikinciDeneme.error
    }

    if (error) {
      alert('Hata: ' + error.message)
    } else {
      setBigbagNo('')
      setMiktar('')
      setNumuneGorsel('')
      setReferansSeri('')
      if (labYetkisiVar) {
        setMeltFlowIndex('')
        setKulOrani('')
        setAciklama('')
      }
      verileriGetir()
      setSeciliEtiket(data ? { ...data[0], uretim_tarihi: data[0]?.uretim_tarihi || secilenUretimTarihi } : yeniVeri)
    }
  }

  async function hizliSayimDegistir(kayit) {
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    const mevcutSayim = kayit.sayim_durumu || 'Sayılmadı'
    const yeniSayim = mevcutSayim === 'Sayıldı' ? 'Sayılmadı' : 'Sayıldı'

    const gecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      'Hızlı Sayım Güncellendi',
      [`Sayım: ${mevcutSayim} → ${yeniSayim}`]
    )
    const guncelGecmis = [gecmisSatiri, ...gecmisDizisiAl(kayit)].slice(0, 30)

    const { error } = await supabase
      .from('bigbag_kayitlari')
      .update({
        sayim_durumu: yeniSayim,
        son_islem_yapan: gecmisSatiri.kullanici,
        son_islem_zamani: gecmisSatiri.zaman,
        islem_gecmisi: guncelGecmis
      })
      .eq('id', kayit.id)

    if (!error) {
      setSonSayimBildirimi(`${kayit.seri_no} → ${yeniSayim} (${gecmisSatiri.kullanici.split(' ')[0]})`)
      verileriGetir()
    }
  }

  async function durumDegisikligiYonet(kayit, yeniDurum) {
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    if (yeniDurum === 'SATILDI') {
      setSatisModaliKayit(kayit)
      setModalMusteri(kayit.musteri || '')
      setModalSatisTarihi(kayit.satis_tarihi || bugunTarih)
      return
    }

    const gecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      'Durum Değiştirildi',
      [`Durum: ${kayit.durum || '-'} → ${yeniDurum}`]
    )
    const guncelGecmis = [gecmisSatiri, ...gecmisDizisiAl(kayit)].slice(0, 30)

    const { error } = await supabase
      .from('bigbag_kayitlari')
      .update({
        durum: yeniDurum,
        satis_tarihi: null,
        son_islem_yapan: gecmisSatiri.kullanici,
        son_islem_zamani: gecmisSatiri.zaman,
        islem_gecmisi: guncelGecmis
      })
      .eq('id', kayit.id)

    if (!error) verileriGetir()
  }

  async function satisBilgisiKaydet(e) {
    e.preventDefault()
    if (!modalMusteri) return alert('Lütfen müşteri seçiniz!')

    const gecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      'Satış Kaydı Yapıldı',
      [
        `Durum: ${satisModaliKayit.durum || '-'} → SATILDI`,
        `Müşteri: ${modalMusteri} • Tarih: ${modalSatisTarihi}`
      ]
    )
    const guncelGecmis = [gecmisSatiri, ...gecmisDizisiAl(satisModaliKayit)].slice(0, 30)

    const { error } = await supabase
      .from('bigbag_kayitlari')
      .update({
        durum: 'SATILDI',
        musteri: modalMusteri,
        satis_tarihi: modalSatisTarihi,
        son_islem_yapan: gecmisSatiri.kullanici,
        son_islem_zamani: gecmisSatiri.zaman,
        islem_gecmisi: guncelGecmis
      })
      .eq('id', satisModaliKayit.id)

    if (error) {
      alert('Hata: ' + error.message)
    } else {
      setSatisModaliKayit(null)
      verileriGetir()
    }
  }

  async function detayGuncelle(e) {
    e.preventDefault()
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    if (detayKayit.durum === 'SATILDI' && !detayKayit.musteri) {
      return alert('Satıldı durumunda Müşteri seçimi zorunludur!')
    }

    const orijinalKayit = kayitlar.find(item => item.id === detayKayit.id) || detayKayit
    const guncelUrunKodu = rLdpeKodNormalizeEt(detayKayit.urun_kodu) || 'r-LDPE 1000'
    const yeniSatisTarihi = detayKayit.durum === 'SATILDI' ? (detayKayit.satis_tarihi || bugunTarih) : null

    const degisiklikler = []
    if ((orijinalKayit.durum || '') !== (detayKayit.durum || '')) {
      degisiklikler.push(`Durum: ${orijinalKayit.durum || '-'} → ${detayKayit.durum}`)
    }
    if ((orijinalKayit.sayim_durumu || 'Sayılmadı') !== (detayKayit.sayim_durumu || 'Sayılmadı')) {
      degisiklikler.push(`Sayım: ${orijinalKayit.sayim_durumu || 'Sayılmadı'} → ${detayKayit.sayim_durumu}`)
    }
    if (String(orijinalKayit.miktar ?? '') !== String(detayKayit.miktar ?? '')) {
      degisiklikler.push(`Net Kg: ${orijinalKayit.miktar ?? '-'} → ${detayKayit.miktar}`)
    }
    if (rLdpeKodNormalizeEt(orijinalKayit.urun_kodu) !== guncelUrunKodu) {
      degisiklikler.push(`Ürün: ${rLdpeKodNormalizeEt(orijinalKayit.urun_kodu) || '-'} → ${guncelUrunKodu}`)
    }
    if ((orijinalKayit.bigbag_bolgesi || '') !== (detayKayit.bigbag_bolgesi || '')) {
      degisiklikler.push(`Bölge: ${orijinalKayit.bigbag_bolgesi || '-'} → ${detayKayit.bigbag_bolgesi || '-'}`)
    }
    if ((orijinalKayit.musteri || '') !== (detayKayit.musteri || '')) {
      degisiklikler.push(`Müşteri: ${orijinalKayit.musteri || '-'} → ${detayKayit.musteri || '-'}`)
    }
    if (labYetkisiVar) {
      const yeniMfi = (detayKayit.melt_flow_index || '').trim()
      const yeniKul = (detayKayit.kul_orani || '').trim()
      const yeniAciklama = (detayKayit.aciklama || '').trim()
      if ((orijinalKayit.melt_flow_index || '').trim() !== yeniMfi) {
        degisiklikler.push(`MFI: ${orijinalKayit.melt_flow_index || '-'} → ${yeniMfi || '-'}`)
      }
      if ((orijinalKayit.kul_orani || '').trim() !== yeniKul) {
        degisiklikler.push(`Kül %: ${orijinalKayit.kul_orani || '-'} → ${yeniKul || '-'}`)
      }
      if ((orijinalKayit.aciklama || '').trim() !== yeniAciklama) {
        degisiklikler.push('Lab Açıklama güncellendi')
      }
    }

    const gecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      degisiklikler.length > 0 ? 'Kayıt Güncellendi' : 'Kayıt Onaylandı / Kaydedildi',
      degisiklikler
    )
    const guncelGecmis = [gecmisSatiri, ...gecmisDizisiAl(orijinalKayit)].slice(0, 30)

    const guncelAlanlar = {
      bigbag_no: parseInt(detayKayit.bigbag_no),
      miktar: parseFloat(detayKayit.miktar),
      urun_kodu: guncelUrunKodu,
      uretim_tarihi: detayKayit.uretim_tarihi || yerelTarihStr(detayKayit.created_at) || bugunTarih,
      back_flush_filtre: detayKayit.back_flush_filtre,
      hat_secimi: detayKayit.hat_secimi,
      durum: detayKayit.durum,
      musteri: detayKayit.musteri,
      satis_tarihi: yeniSatisTarihi,
      sayim_durumu: detayKayit.sayim_durumu,
      bigbag_bolgesi: detayKayit.bigbag_bolgesi,
      is_emri: detayKayit.is_emri,
      kaynak: detayKayit.kaynak,
      numune_gorsel: detayKayit.numune_gorsel || null,
      son_islem_yapan: gecmisSatiri.kullanici,
      son_islem_zamani: gecmisSatiri.zaman,
      islem_gecmisi: guncelGecmis,
      ...(labYetkisiVar
        ? {
            melt_flow_index: (detayKayit.melt_flow_index || '').trim() || null,
            kul_orani: (detayKayit.kul_orani || '').trim() || null,
            aciklama: (detayKayit.aciklama || '').trim() || null
          }
        : {})
    }

    let { error } = await supabase
      .from('bigbag_kayitlari')
      .update(guncelAlanlar)
      .eq('id', detayKayit.id)

    if (error && (error.message?.toLowerCase().includes('uretim_tarihi') || error.message?.toLowerCase().includes('column'))) {
      const { uretim_tarihi: _t, melt_flow_index: _m, kul_orani: _k, aciklama: _a, son_islem_yapan: _sy, son_islem_zamani: _sz, islem_gecmisi: _ig, ...temelGuncel } = guncelAlanlar
      const ikinciDeneme = await supabase
        .from('bigbag_kayitlari')
        .update(temelGuncel)
        .eq('id', detayKayit.id)
      error = ikinciDeneme.error
    }

    if (error) {
      alert('Hata: ' + error.message)
    } else {
      setDetayKayit(null)
      verileriGetir()
    }
  }

  async function kayitSil(id) {
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    if (!window.confirm('Bu BigBag kaydını kalıcı olarak silmek istiyor musunuz?')) return
    const { error } = await supabase.from('bigbag_kayitlari').delete().eq('id', id)
    if (!error) {
      if (detayKayit?.id === id) setDetayKayit(null)
      setSeciliSevkiyatIdler(prev => prev.filter(item => item !== id))
      verileriGetir()
    }
  }

  function sevkiyatSecimDegistir(id) {
    setSeciliSevkiyatIdler(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    )
  }

  function kayitTarihiniAl(k) {
    const ham = k.uretim_tarihi || k.created_at
    return yerelTarihStr(ham)
  }

  const dunTarih = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return yerelTarihStr(d)
  })()

  const yediGunOnceTarih = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    return yerelTarihStr(d)
  })()

  const mfiMinSayi = sayisalDegerCikar(filtreMfiMin)
  const mfiMaxSayi = sayisalDegerCikar(filtreMfiMax)
  const kulMinSayi = sayisalDegerCikar(filtreKulMin)
  const kulMaxSayi = sayisalDegerCikar(filtreKulMax)

  const genelFiltreliKayitlar = sadeceRLdpeKayitlar.filter(k => {
    const kayitTarihi = kayitTarihiniAl(k)

    if (filtreTarihModu === 'BUGUN' && kayitTarihi !== bugunTarih) return false
    if (filtreTarihModu === 'DUN' && kayitTarihi !== dunTarih) return false
    if (filtreTarihModu === 'SON7GUN' && (!kayitTarihi || kayitTarihi < yediGunOnceTarih)) return false
    if (filtreTarihModu === 'OZEL' && kayitTarihi !== filtreOzelTarih) return false
    if (filtreTarihModu === 'ARALIK') {
      if (!kayitTarihi) return false
      if (filtreBaslangicTarih && kayitTarihi < filtreBaslangicTarih) return false
      if (filtreBitisTarih && kayitTarihi > filtreBitisTarih) return false
    }

    if (filtreKaynak !== 'TUMU' && k.kaynak !== filtreKaynak) return false
    if (filtreHat !== 'TUMU' && k.hat_secimi !== filtreHat) return false
    if (filtreSayim !== 'TUMU' && (k.sayim_durumu || 'Sayılmadı') !== filtreSayim) return false
    if (filtreMusteri !== 'TUMU' && k.musteri !== filtreMusteri) return false

    if (filtreBolge.trim() && !(k.bigbag_bolgesi || '').toLowerCase().includes(filtreBolge.trim().toLowerCase())) return false
    if (filtreIsEmri.trim() && !(k.is_emri || '').toLowerCase().includes(filtreIsEmri.trim().toLowerCase())) return false
    if (filtreFiltreMesh.trim() && !(k.back_flush_filtre || '').toLowerCase().includes(filtreFiltreMesh.trim().toLowerCase())) return false

    if (mfiMinSayi !== null || mfiMaxSayi !== null) {
      const kayitMfi = sayisalDegerCikar(k.melt_flow_index)
      if (kayitMfi === null) return false
      if (mfiMinSayi !== null && kayitMfi < mfiMinSayi) return false
      if (mfiMaxSayi !== null && kayitMfi > mfiMaxSayi) return false
    }

    if (kulMinSayi !== null || kulMaxSayi !== null) {
      const kayitKul = sayisalDegerCikar(k.kul_orani)
      if (kayitKul === null) return false
      if (kulMinSayi !== null && kayitKul < kulMinSayi) return false
      if (kulMaxSayi !== null && kayitKul > kulMaxSayi) return false
    }

    return true
  })

  const aktifFiltreEtiketleri = []
  if (filtreTarihModu === 'BUGUN') aktifFiltreEtiketleri.push('Bugün Üretilenler')
  else if (filtreTarihModu === 'DUN') aktifFiltreEtiketleri.push('Dün Üretilenler')
  else if (filtreTarihModu === 'SON7GUN') aktifFiltreEtiketleri.push('Son 7 Gün')
  else if (filtreTarihModu === 'OZEL') aktifFiltreEtiketleri.push(`Tarih: ${filtreOzelTarih}`)
  else if (filtreTarihModu === 'ARALIK') {
    aktifFiltreEtiketleri.push(`Aralık: ${filtreBaslangicTarih || 'Başlangıç'} → ${filtreBitisTarih || 'Bitiş'}`)
  }

  if (filtreKaynak !== 'TUMU') aktifFiltreEtiketleri.push(`Kaynak: ${filtreKaynak}`)
  if (filtreHat !== 'TUMU') aktifFiltreEtiketleri.push(`Hat: ${filtreHat}`)
  if (filtreSayim !== 'TUMU') aktifFiltreEtiketleri.push(`Sayım: ${filtreSayim}`)
  if (filtreMusteri !== 'TUMU') aktifFiltreEtiketleri.push(`Müşteri: ${filtreMusteri}`)
  if (filtreBolge.trim()) aktifFiltreEtiketleri.push(`Bölge: ${filtreBolge.trim()}`)
  if (filtreIsEmri.trim()) aktifFiltreEtiketleri.push(`İş Emri: ${filtreIsEmri.trim()}`)
  if (filtreFiltreMesh.trim()) aktifFiltreEtiketleri.push(`Filtre: ${filtreFiltreMesh.trim()}`)
  if (filtreMfiMin.trim() || filtreMfiMax.trim()) {
    aktifFiltreEtiketleri.push(`MFI: ${filtreMfiMin || '0'} - ${filtreMfiMax || '∞'}`)
  }
  if (filtreKulMin.trim() || filtreKulMax.trim()) {
    aktifFiltreEtiketleri.push(`Kül: %${filtreKulMin || '0'} - %${filtreKulMax || '∞'}`)
  }

  function tumFiltreleriSifirla() {
    setFiltreTarihModu('TUMU')
    setFiltreOzelTarih(bugunTarih)
    setFiltreBaslangicTarih(bugunTarih)
    setFiltreBitisTarih(bugunTarih)
    setFiltreKaynak('TUMU')
    setFiltreHat('TUMU')
    setFiltreSayim('TUMU')
    setFiltreMusteri('TUMU')
    setFiltreBolge('')
    setFiltreIsEmri('')
    setFiltreFiltreMesh('')
    setFiltreMfiMin('')
    setFiltreMfiMax('')
    setFiltreKulMin('')
    setFiltreKulMax('')
  }

  const depoStok = genelFiltreliKayitlar.filter(k => k.durum === 'DEPO SEVK')
  const satilanStok = genelFiltreliKayitlar.filter(k => k.durum === 'SATILDI')
  const agromelStok = genelFiltreliKayitlar.filter(k => k.durum === 'AGROMELDEN BESLEME')

  const toplamDepoKg = depoStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamSatilanKg = satilanStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamAgromelKg = agromelStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamTumKg = genelFiltreliKayitlar.reduce((acc, item) => acc + Number(item.miktar || 0), 0)

  const tumUrunGruplari = Array.from(
    new Set([
      ...URUN_KODLARI,
      ...sadeceRLdpeKayitlar.map(k => rLdpeKodNormalizeEt(k.urun_kodu)).filter(Boolean)
    ])
  ).map(kod => {
    const eslesenler = genelFiltreliKayitlar.filter(k => rLdpeKodNormalizeEt(k.urun_kodu) === kod)
    const toplamKg = eslesenler.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
    return { kod, adet: eslesenler.length, toplamKg, renk: urunRengiGetir(kod) }
  })

  const urunGrafikVerisi = Object.values(
    genelFiltreliKayitlar.reduce((acc, item) => {
      const kod = rLdpeKodNormalizeEt(item.urun_kodu) || 'r-LDPE DİĞER'
      if (!acc[kod]) acc[kod] = { urun: kod, toplamKg: 0, adet: 0, renk: urunRengiGetir(kod) }
      acc[kod].toplamKg += Number(item.miktar || 0)
      acc[kod].adet += 1
      return acc
    }, {})
  )

  const durumPastaVerisi = [
    { name: 'DEPO SEVK', value: toplamDepoKg, adet: depoStok.length, color: DURUM_RENKLERI['DEPO SEVK'] },
    { name: 'SATILDI', value: toplamSatilanKg, adet: satilanStok.length, color: DURUM_RENKLERI.SATILDI },
    { name: 'AGROMELDEN BESLEME', value: toplamAgromelKg, adet: agromelStok.length, color: DURUM_RENKLERI['AGROMELDEN BESLEME'] }
  ].filter(d => d.value > 0)

  const grupKayitlari = !seciliListeFiltre
    ? []
    : seciliListeFiltre.tip === 'urun'
    ? genelFiltreliKayitlar.filter(k => rLdpeKodNormalizeEt(k.urun_kodu) === seciliListeFiltre.deger)
    : seciliListeFiltre.deger === 'TUMU'
    ? genelFiltreliKayitlar
    : genelFiltreliKayitlar.filter(k => k.durum === seciliListeFiltre.deger)

  const sayilmisGrupKayitlari = grupKayitlari.filter(k => (k.sayim_durumu || 'Sayılmadı') === 'Sayıldı')
  const sayilmamisGrupKayitlari = grupKayitlari.filter(k => (k.sayim_durumu || 'Sayılmadı') !== 'Sayıldı')
  const sayilmisToplamKg = sayilmisGrupKayitlari.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const sayilmamisToplamKg = sayilmamisGrupKayitlari.reduce((acc, item) => acc + Number(item.miktar || 0), 0)

  const filtrelenmisKayitlar = grupKayitlari.filter(k =>
    k.seri_no?.toLowerCase().includes(arama.toLowerCase()) ||
    k.urun_kodu?.toLowerCase().includes(arama.toLowerCase()) ||
    k.hat_secimi?.toLowerCase().includes(arama.toLowerCase()) ||
    k.musteri?.toLowerCase().includes(arama.toLowerCase()) ||
    k.bigbag_bolgesi?.toLowerCase().includes(arama.toLowerCase()) ||
    k.kaynak?.toLowerCase().includes(arama.toLowerCase()) ||
    k.is_emri?.toLowerCase().includes(arama.toLowerCase()) ||
    k.back_flush_filtre?.toLowerCase().includes(arama.toLowerCase()) ||
    k.durum?.toLowerCase().includes(arama.toLowerCase()) ||
    (k.melt_flow_index || '').toLowerCase().includes(arama.toLowerCase()) ||
    (k.kul_orani || '').toLowerCase().includes(arama.toLowerCase()) ||
    String(k.bigbag_no).includes(arama)
  )

  const seciliSevkiyatKayitlari = sadeceRLdpeKayitlar.filter(k => seciliSevkiyatIdler.includes(k.id))
  const seciliSevkiyatToplamKg = seciliSevkiyatKayitlari.reduce((acc, item) => acc + Number(item.miktar || 0), 0)

  const gorunenHepsiSecili =
    filtrelenmisKayitlar.length > 0 &&
    filtrelenmisKayitlar.every(k => seciliSevkiyatIdler.includes(k.id))

  function gorunenlerinTumunuSecVeyaKaldir() {
    const gorunenIdler = filtrelenmisKayitlar.map(k => k.id)
    if (gorunenHepsiSecili) {
      setSeciliSevkiyatIdler(prev => prev.filter(id => !gorunenIdler.includes(id)))
    } else {
      setSeciliSevkiyatIdler(prev => Array.from(new Set([...prev, ...gorunenIdler])))
    }
  }

  function sevkiyatMetniKopyala() {
    const satirlar = [
      'CSR PLASTIC - DEPO SEVKİYAT HAZIRLAMA LİSTESİ',
      `Tarih: ${new Date().toLocaleString('tr-TR')}`,
      sevkiyatMusteriNotu ? `Müşteri / Firma: ${sevkiyatMusteriNotu}` : '',
      sevkiyatAracPlaka ? `Araç Plaka: ${sevkiyatAracPlaka}` : '',
      '----------------------------------------',
      ...seciliSevkiyatKayitlari.map(
        (k, idx) =>
          `${idx + 1}. ${k.seri_no} | ${rLdpeKodNormalizeEt(k.urun_kodu)} | ${k.miktar} kg | Bölge: ${k.bigbag_bolgesi || '-'} | MFI: ${k.melt_flow_index || '-'} | Kül: ${k.kul_orani || '-'}`
      ),
      '----------------------------------------',
      `TOPLAM ADET: ${seciliSevkiyatKayitlari.length} BigBag`,
      `TOPLAM NET AĞIRLIK: ${seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg`,
      sevkiyatNot ? `Not: ${sevkiyatNot}` : ''
    ].filter(Boolean)

    navigator.clipboard.writeText(satirlar.join('\n')).then(() => {
      setKopyalandiBilgi(true)
      setTimeout(() => setKopyalandiBilgi(false), 2500)
    })
  }

  const aktifListeBasligi = !seciliListeFiltre
    ? ''
    : seciliListeFiltre.tip === 'urun'
    ? `Ürün Grubu: ${seciliListeFiltre.deger}`
    : {
        TUMU: 'Tüm r-LDPE BigBag Kayıtları',
        'DEPO SEVK': 'Depodaki Tüm Ürünler (DEPO SEVK)',
        SATILDI: 'Satılan Ürünler (SATILDI)',
        'AGROMELDEN BESLEME': 'Agromelden Beslenen Ürünler'
      }[seciliListeFiltre.deger]

  const inputStil = {
    width: '100%',
    padding: '12px 13px',
    marginTop: '7px',
    borderRadius: '11px',
    border: '1.5px solid #86efac',
    backgroundColor: '#ffffff',
    color: '#14532d',
    fontSize: '15px',
    fontWeight: 500,
    boxSizing: 'border-box',
    outline: 'none'
  }

  const kilitliInputStil = {
    ...inputStil,
    backgroundColor: '#f1f5f9',
    border: '1.5px solid #cbd5e1',
    color: '#475569',
    cursor: 'not-allowed'
  }

  const miniInputStil = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: '8px',
    border: '1px solid #86efac',
    backgroundColor: '#ffffff',
    color: '#14532d',
    fontSize: '13px',
    boxSizing: 'border-box'
  }

  const labelStil = {
    color: '#14532d',
    fontWeight: 'bold',
    fontSize: '12px',
    display: 'block'
  }

  const durumButonStil = (secenek, aktifDurum) => ({
    padding: '13px 10px',
    borderRadius: '11px',
    border: aktifDurum === secenek ? '2px solid #14532d' : '1.5px solid #86efac',
    backgroundColor:
      aktifDurum === secenek
        ? secenek === 'DEPO SEVK'
          ? '#16a34a'
          : secenek === 'SATILDI'
          ? '#dc2626'
          : '#d97706'
        : '#f0fdf4',
    color: aktifDurum === secenek ? '#ffffff' : '#14532d',
    fontWeight: 800,
    fontSize: '12px',
    cursor: 'pointer',
    textAlign: 'center',
    letterSpacing: '0.3px'
  })

  const aktifKullaniciAdi = oturum ? (oturum.user?.email || '').split('@')[0] : ''
  const detayGecmisi = detayKayit ? gecmisDizisiAl(detayKayit) : []

  if (!oturumKontrolEdildi) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
          color: '#14532d',
          fontWeight: 700,
          fontSize: '14px'
        }}
      >
        Oturum kontrol ediliyor...
      </div>
    )
  }

  // UYGULAMAYA İLK GİRİŞTE 2 SEÇENEK: DEPO | ÜRETİM (Giriş yapmayan giremez)
  if (!oturum || !anaBolum) {
    return (
      <div
        style={{
          maxWidth: '640px',
          margin: '0 auto',
          padding: '20px 14px',
          fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
          background: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: '16px',
          color: '#14532d'
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #14532d 0%, #15803d 60%, #16a34a 100%)',
            color: '#f0fdf4',
            padding: '22px 20px',
            borderRadius: '18px',
            boxShadow: '0 12px 26px -8px rgba(22, 163, 74, 0.35)',
            textAlign: 'center'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#bbf7d0', letterSpacing: '0.8px' }}>
            CSR PLASTIC OPERASYON PANELİ
          </div>
          <h2 style={{ margin: '6px 0 4px 0', fontSize: '24px', fontWeight: 800 }}>
            {oturum ? 'Bölüm Seçin' : 'Operatör Girişi Gerekli'}
          </h2>
          <div style={{ fontSize: '13px', color: '#dcfce7' }}>
            {oturum
              ? `Aktif Kullanıcı: ${aktifKullaniciAdi} — Depo ve Üretim açık`
              : 'Depo ve Üretim ekranlarını görmek için önce giriş yapın'}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          <button
            type="button"
            onClick={() => bolumSec('depo')}
            style={{
              padding: '26px 18px',
              borderRadius: '18px',
              border: '2px solid #16a34a',
              background: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 100%)',
              color: '#14532d',
              textAlign: 'left',
              cursor: 'pointer',
              boxShadow: '0 8px 20px -6px rgba(22, 163, 74, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <span style={{ fontSize: '28px' }}>{oturum ? '📦' : '🔒'}</span>
            <span style={{ fontSize: '20px', fontWeight: 800 }}>Depo</span>
            <span style={{ fontSize: '12px', color: '#15803d', lineHeight: 1.4 }}>
              BigBag stok, QR sorgu, sayım ve sevkiyat ekranları
            </span>
          </button>

          <button
            type="button"
            onClick={() => bolumSec('uretim')}
            style={{
              padding: '26px 18px',
              borderRadius: '18px',
              border: '2px solid #0284c7',
              background: 'linear-gradient(135deg, #ffffff 0%, #e0f2fe 100%)',
              color: '#0c4a6e',
              textAlign: 'left',
              cursor: 'pointer',
              boxShadow: '0 8px 20px -6px rgba(2, 132, 199, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <span style={{ fontSize: '28px' }}>{oturum ? '🏭' : '🔒'}</span>
            <span style={{ fontSize: '20px', fontWeight: 800 }}>Üretim</span>
            <span style={{ fontSize: '12px', color: '#0369a1', lineHeight: 1.4 }}>
              Üretim kayıt, makina kullanım ve dönem raporları
            </span>
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          {oturum ? (
            <button
              type="button"
              onClick={cikisYap}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid #fca5a5',
                backgroundColor: '#fef2f2',
                color: '#991b1b',
                fontWeight: 700,
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Oturumu Kapat ({aktifKullaniciAdi})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGirisHatasi('')
                setGirisModalAcik(true)
              }}
              style={{
                padding: '11px 20px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 6px 14px rgba(22, 163, 74, 0.3)'
              }}
            >
              Operatör Girişi Yap →
            </button>
          )}
        </div>

        {girisModalAcik && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(5, 46, 22, 0.72)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 1400,
              padding: '16px'
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '400px',
                backgroundColor: '#ffffff',
                borderRadius: '18px',
                overflow: 'hidden',
                border: '2px solid #22c55e',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.35)'
              }}
            >
              <div
                style={{
                  padding: '18px 20px',
                  background: 'linear-gradient(135deg, #14532d 0%, #15803d 60%, #16a34a 100%)',
                  color: '#f0fdf4',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Operatör Girişi</h3>
                  <small style={{ color: '#bbf7d0', fontSize: '12px' }}>Csr Plastic Stok & Üretim Sistemi</small>
                </div>
                <button
                  type="button"
                  onClick={() => setGirisModalAcik(false)}
                  style={{
                    padding: '6px 11px',
                    backgroundColor: 'rgba(255,255,255,0.18)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  X
                </button>
              </div>

              <form onSubmit={girisYap} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {girisHatasi && (
                  <div
                    style={{
                      padding: '10px 12px',
                      backgroundColor: '#fef2f2',
                      border: '1px solid #ef4444',
                      color: '#991b1b',
                      borderRadius: '10px',
                      fontSize: '13px',
                      fontWeight: 'bold'
                    }}
                  >
                    {girisHatasi}
                  </div>
                )}

                <label style={labelStil}>
                  OPERATÖR E-POSTA *
                  <input
                    type="email"
                    value={girisEmail}
                    onChange={e => setGirisEmail(e.target.value)}
                    placeholder="operator@csrplastic.com"
                    required
                    autoComplete="username"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  ŞİFRE *
                  <input
                    type="password"
                    value={girisSifre}
                    onChange={e => setGirisSifre(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    style={inputStil}
                  />
                </label>

                <button
                  type="submit"
                  disabled={girisYukleniyor}
                  style={{
                    padding: '14px',
                    marginTop: '4px',
                    backgroundColor: '#16a34a',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    fontSize: '15px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {girisYukleniyor ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      style={{
        maxWidth: '820px',
        margin: '0 auto',
        padding: '14px',
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        background: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
        minHeight: '100vh',
        color: '#14532d'
      }}
    >
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #yazdirilacak-etiket, #yazdirilacak-etiket *,
          #yazdirilacak-sevkiyat-listesi, #yazdirilacak-sevkiyat-listesi * { visibility: visible; }
          #yazdirilacak-etiket { position: fixed; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; }
          #yazdirilacak-sevkiyat-listesi { position: fixed; left: 0; top: 0; width: 100%; max-width: 100% !important; max-height: none !important; overflow: visible !important; border: none !important; box-shadow: none !important; padding: 12px !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <header
        style={{
          position: 'relative',
          overflow: 'visible',
          background: 'linear-gradient(135deg, #14532d 0%, #15803d 60%, #16a34a 100%)',
          color: '#f0fdf4',
          padding: '18px',
          minHeight: '84px',
          borderRadius: '16px',
          marginBottom: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          boxShadow: '0 10px 24px -6px rgba(22, 163, 74, 0.35)'
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '16px',
            overflow: 'hidden',
            zIndex: 0
          }}
        >
          <img
            src="/icon-192.png"
            alt="Csr Plastic Banner"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover'
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(90deg, rgba(5, 46, 22, 0.78) 0%, rgba(20, 83, 45, 0.58) 55%, rgba(5, 46, 22, 0.76) 100%)'
            }}
          />
        </div>

        <div style={{ position: 'relative', zIndex: 2, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, letterSpacing: '-0.2px', lineHeight: 1.2 }}>
              Csr Plastic
            </h2>
            <button
              type="button"
              onClick={() => {
                setFiltreMenuAcik(false)
                setAnaBolum(null)
              }}
              style={{
                padding: '3px 8px',
                borderRadius: '7px',
                border: '1px solid rgba(187, 247, 208, 0.6)',
                backgroundColor: 'rgba(5, 46, 22, 0.65)',
                color: '#dcfce7',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ← Bölüm Değiştir
            </button>
          </div>
          <small style={{ color: '#dcfce7', fontSize: '12px', display: 'block', marginTop: '3px', fontWeight: 500 }}>
            {anaBolum === 'uretim' ? 'Üretim Sayfası' : 'Depo • Üretim & QR Stok Takip'}
            {oturum ? ` • ${aktifKullaniciAdi}` : ''}
          </small>
        </div>

        <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
          {anaBolum === 'depo' && seciliSevkiyatIdler.length > 0 && (
            <button
              type="button"
              onClick={() => setSevkiyatModalAcik(true)}
              style={{
                height: '36px',
                padding: '0 10px',
                borderRadius: '9px',
                border: '1.5px solid #fde047',
                backgroundColor: '#ca8a04',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              Sevkiyat ({seciliSevkiyatIdler.length})
            </button>
          )}

          {anaBolum === 'depo' && (
            <>
              <button
                type="button"
                onClick={verileriGetir}
                style={{
                  padding: '8px 12px',
                  borderRadius: '9px',
                  border: '1px solid rgba(187, 247, 208, 0.55)',
                  backgroundColor: '#22c55e',
                  color: '#052e16',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {yukleniyor ? '...' : 'Yenile'}
              </button>

              <button
                type="button"
                onClick={() => setFiltreMenuAcik(prev => !prev)}
                title="Genel Filtreleme"
                style={{
                  position: 'relative',
                  width: '36px',
                  height: '36px',
                  borderRadius: '9px',
                  border: aktifFiltreEtiketleri.length > 0 ? '2px solid #bbf7d0' : '1px solid rgba(187, 247, 208, 0.45)',
                  backgroundColor: aktifFiltreEtiketleri.length > 0 ? '#16a34a' : 'rgba(5, 46, 22, 0.72)',
                  color: '#f0fdf4',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                {aktifFiltreEtiketleri.length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-5px',
                      right: '-5px',
                      minWidth: '16px',
                      height: '16px',
                      borderRadius: '999px',
                      backgroundColor: '#4ade80',
                      color: '#052e16',
                      fontSize: '10px',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 3px',
                      border: '1px solid #14532d'
                    }}
                  >
                    {aktifFiltreEtiketleri.length}
                  </span>
                )}
              </button>
            </>
          )}

          {oturum ? (
            <button
              type="button"
              onClick={cikisYap}
              title={`Çıkış Yap (${oturum.user?.email})`}
              style={{
                height: '36px',
                padding: '0 10px',
                borderRadius: '9px',
                border: '1px solid rgba(254, 202, 202, 0.65)',
                backgroundColor: 'rgba(153, 27, 27, 0.88)',
                color: '#fef2f2',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Çıkış</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setGirisModalAcik(true)}
              title="Operatör Girişi Yap"
              style={{
                height: '36px',
                padding: '0 10px',
                borderRadius: '9px',
                border: '1.5px solid #bbf7d0',
                backgroundColor: '#15803d',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontWeight: 800,
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Giriş</span>
            </button>
          )}
        </div>

        {anaBolum === 'depo' && filtreMenuAcik && (
          <div
            style={{
              position: 'absolute',
              top: '76px',
              right: '8px',
              width: '346px',
              maxWidth: 'calc(100vw - 24px)',
              maxHeight: '82vh',
              overflowY: 'auto',
              backgroundColor: '#ffffff',
              color: '#14532d',
              borderRadius: '14px',
              boxShadow: '0 16px 32px rgba(20, 83, 45, 0.28)',
              border: '1.5px solid #4ade80',
              padding: '14px',
              zIndex: 1200,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #dcfce7', paddingBottom: '8px' }}>
              <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#14532d' }}>Genel Filtreleme</span>
              <button
                type="button"
                onClick={tumFiltreleriSifirla}
                style={{ background: 'none', border: 'none', color: '#dc2626', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}
              >
                Tümünü Sıfırla
              </button>
            </div>

            <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#eef2ff', border: '1px solid #a5b4fc', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#3730a3' }}>
                LABORATUVAR DEĞER FİLTRESİ
              </div>

              <div>
                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#1e1b4b', marginBottom: '3px' }}>
                  MELT FLOW İNDEX (g/10min)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <input
                    type="number"
                    step="any"
                    value={filtreMfiMin}
                    onChange={e => setFiltreMfiMin(e.target.value)}
                    placeholder="Min (Örn: 1.5)"
                    style={{ ...miniInputStil, borderColor: '#818cf8' }}
                  />
                  <input
                    type="number"
                    step="any"
                    value={filtreMfiMax}
                    onChange={e => setFiltreMfiMax(e.target.value)}
                    placeholder="Max (Örn: 3.0)"
                    style={{ ...miniInputStil, borderColor: '#818cf8' }}
                  />
                </div>
              </div>

              <div>
                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#1e1b4b', marginBottom: '3px' }}>
                  KÜL ORANI (%)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <input
                    type="number"
                    step="any"
                    value={filtreKulMin}
                    onChange={e => setFiltreKulMin(e.target.value)}
                    placeholder="Min % (Örn: 0.5)"
                    style={{ ...miniInputStil, borderColor: '#818cf8' }}
                  />
                  <input
                    type="number"
                    step="any"
                    value={filtreKulMax}
                    onChange={e => setFiltreKulMax(e.target.value)}
                    placeholder="Max % (Örn: 2.0)"
                    style={{ ...miniInputStil, borderColor: '#818cf8' }}
                  />
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '5px' }}>ÜRETİM ZAMANI / TARİH</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                {[
                  { key: 'TUMU', label: 'Tüm Zamanlar' },
                  { key: 'BUGUN', label: 'Bugün Üretilenler' },
                  { key: 'DUN', label: 'Dün Üretilenler' },
                  { key: 'SON7GUN', label: 'Son 7 Gün' },
                  { key: 'OZEL', label: 'Tek Tarih Seç' },
                  { key: 'ARALIK', label: 'İki Tarih Arası' }
                ].map(t => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFiltreTarihModu(t.key)}
                    style={{
                      padding: '6px 8px',
                      borderRadius: '7px',
                      border: filtreTarihModu === t.key ? '1.5px solid #15803d' : '1px solid #86efac',
                      backgroundColor: filtreTarihModu === t.key ? '#16a34a' : '#f0fdf4',
                      color: filtreTarihModu === t.key ? 'white' : '#14532d',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {filtreTarihModu === 'OZEL' && (
                <input
                  type="date"
                  value={filtreOzelTarih}
                  onChange={e => setFiltreOzelTarih(e.target.value)}
                  style={{ ...miniInputStil, marginTop: '6px' }}
                />
              )}

              {filtreTarihModu === 'ARALIK' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px', padding: '8px', backgroundColor: '#f0fdf4', borderRadius: '8px', border: '1px solid #86efac' }}>
                  <label style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d' }}>
                    BAŞLANGIÇ
                    <input
                      type="date"
                      value={filtreBaslangicTarih}
                      onChange={e => setFiltreBaslangicTarih(e.target.value)}
                      style={{ ...miniInputStil, marginTop: '3px', padding: '6px 8px', fontSize: '12px' }}
                    />
                  </label>
                  <label style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d' }}>
                    BİTİŞ
                    <input
                      type="date"
                      value={filtreBitisTarih}
                      onChange={e => setFiltreBitisTarih(e.target.value)}
                      style={{ ...miniInputStil, marginTop: '3px', padding: '6px 8px', fontSize: '12px' }}
                    />
                  </label>
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>HAMMADDE KAYNAĞI</div>
              <select value={filtreKaynak} onChange={e => setFiltreKaynak(e.target.value)} style={miniInputStil}>
                <option value="TUMU">Tümü</option>
                {HAMMADDE_KAYNAKLARI.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>HAT SEÇİMİ</div>
              <select value={filtreHat} onChange={e => setFiltreHat(e.target.value)} style={miniInputStil}>
                <option value="TUMU">Tüm Hatlar</option>
                {HAT_SECENEKLERI.map(h => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>SAYIM DURUMU</div>
                <select value={filtreSayim} onChange={e => setFiltreSayim(e.target.value)} style={miniInputStil}>
                  <option value="TUMU">Tümü</option>
                  <option value="Sayılmadı">Sayılmadı</option>
                  <option value="Sayıldı">Sayıldı</option>
                </select>
              </div>

              <div>
                <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>MÜŞTERİ</div>
                <select value={filtreMusteri} onChange={e => setFiltreMusteri(e.target.value)} style={miniInputStil}>
                  <option value="TUMU">Tümü</option>
                  {MUSTERI_LISTESI.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>BİGBAG BÖLGESİ</div>
                <input
                  type="text"
                  value={filtreBolge}
                  onChange={e => setFiltreBolge(e.target.value)}
                  placeholder="Örn: A-1"
                  style={miniInputStil}
                />
              </div>

              <div>
                <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>İŞ EMRİ NO</div>
                <input
                  type="text"
                  value={filtreIsEmri}
                  onChange={e => setFiltreIsEmri(e.target.value)}
                  placeholder="Örn: 104"
                  style={miniInputStil}
                />
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>BACK-FLUSH FİLTRE</div>
              <input
                type="text"
                value={filtreFiltreMesh}
                onChange={e => setFiltreFiltreMesh(e.target.value)}
                placeholder="Mesh / filtre bilgisi ara..."
                style={miniInputStil}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setFiltreMenuAcik(false)}
                style={{ width: '100%', padding: '10px 8px', borderRadius: '8px', border: 'none', backgroundColor: '#16a34a', color: 'white', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
              >
                Uygula ({genelFiltreliKayitlar.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiltreMenuAcik(false)
                  setSeciliListeFiltre({ tip: 'durum', deger: 'DEPO SEVK' })
                  setSekme('liste')
                }}
                style={{ width: '100%', padding: '10px 8px', borderRadius: '8px', border: 'none', backgroundColor: '#14532d', color: 'white', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
              >
                Depo Listesine Git →
              </button>
            </div>
          </div>
        )}
      </header>

      {anaBolum === 'uretim' ? (
        <UretimSayfasi aktifKullaniciAdi={aktifKullaniciAdi} bugunTarih={bugunTarih} />
      ) : (
        <>
          {aktifFiltreEtiketleri.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#bbf7d0',
                border: '1px solid #4ade80',
                color: '#14532d',
                padding: '8px 12px',
                borderRadius: '10px',
                marginBottom: '12px',
                fontSize: '12px',
                fontWeight: 'bold'
              }}
            >
              <span style={{ lineHeight: '1.4' }}>Aktif Filtre: {aktifFiltreEtiketleri.join(' • ')}</span>
              <button
                type="button"
                onClick={tumFiltreleriSifirla}
                style={{ background: 'none', border: 'none', color: '#14532d', textDecoration: 'underline', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer', flexShrink: 0 }}
              >
                Sıfırla
              </button>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '6px',
              marginBottom: '14px',
              backgroundColor: '#bbf7d0',
              padding: '5px',
              borderRadius: '12px'
            }}
          >
            {[
              { id: 'dashboard', label: 'Depo Ana Sayfa', activeBg: '#15803d' },
              { id: 'ekle', label: '+ Yeni Giriş', activeBg: '#15803d' },
              { id: 'qr', label: 'QR / Kod Sorgu', activeBg: '#16a34a' },
              { id: 'liste', label: `Liste (${genelFiltreliKayitlar.length})`, activeBg: '#15803d' }
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'ekle') setReferansSeri('')
                  if (t.id === 'liste') {
                    setSeciliListeFiltre(null)
                    setArama('')
                  }
                  setSekme(t.id)
                }}
                style={{
                  padding: '10px 4px',
                  borderRadius: '9px',
                  border: 'none',
                  fontWeight: 'bold',
                  fontSize: '12px',
                  cursor: 'pointer',
                  backgroundColor: sekme === t.id ? t.activeBg : 'transparent',
                  color: sekme === t.id ? '#f0fdf4' : '#14532d',
                  boxShadow: sekme === t.id ? '0 4px 10px rgba(22, 163, 74, 0.25)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {sevkiyatModalAcik && (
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
                id="yazdirilacak-sevkiyat-listesi"
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '16px',
                  width: '100%',
                  maxWidth: '640px',
                  maxHeight: '92vh',
                  overflowY: 'auto',
                  padding: '20px',
                  border: '2px solid #15803d',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                  color: '#0f172a'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #15803d', paddingBottom: '12px', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#16a34a', letterSpacing: '0.6px' }}>CSR PLASTIC DEPO OPERASYON</div>
                    <h3 style={{ margin: '2px 0 0 0', fontSize: '19px', fontWeight: 800, color: '#14532d' }}>
                      SEVKİYAT HAZIRLAMA LİSTESİ
                    </h3>
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                      Oluşturma: {new Date().toLocaleString('tr-TR')} {aktifKullaniciAdi ? `• Hazırlayan: ${aktifKullaniciAdi}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="no-print"
                    onClick={() => setSevkiyatModalAcik(false)}
                    style={{ padding: '7px 12px', backgroundColor: '#dcfce7', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    X
                  </button>
                </div>

                <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px', padding: '10px', backgroundColor: '#f0fdf4', borderRadius: '10px', border: '1px solid #86efac' }}>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>SEVK EDİLECEK MÜŞTERİ</div>
                    <select
                      value={sevkiyatMusteriNotu}
                      onChange={e => setSevkiyatMusteriNotu(e.target.value)}
                      style={miniInputStil}
                    >
                      <option value="">-- İsteğe Bağlı Seçin --</option>
                      {MUSTERI_LISTESI.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>ARAÇ PLAKA / İRSALİYE</div>
                    <input
                      type="text"
                      value={sevkiyatAracPlaka}
                      onChange={e => setSevkiyatAracPlaka(e.target.value)}
                      placeholder="Örn: 54 ABC 123"
                      style={miniInputStil}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#14532d', marginBottom: '3px' }}>DEPOCUYA NOT</div>
                    <input
                      type="text"
                      value={sevkiyatNot}
                      onChange={e => setSevkiyatNot(e.target.value)}
                      placeholder="Örn: Ön rampadan yüklenecek, etiketleri kontrol edilsin..."
                      style={miniInputStil}
                    />
                  </div>
                </div>

                {(sevkiyatMusteriNotu || sevkiyatAracPlaka || sevkiyatNot) && (
                  <div style={{ marginTop: '10px', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}>
                    {sevkiyatMusteriNotu && <div><b>Müşteri / Firma:</b> {sevkiyatMusteriNotu}</div>}
                    {sevkiyatAracPlaka && <div><b>Araç Plaka:</b> {sevkiyatAracPlaka}</div>}
                    {sevkiyatNot && <div><b>Depo Notu:</b> {sevkiyatNot}</div>}
                  </div>
                )}

                <div style={{ marginTop: '12px', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14532d', color: '#ffffff', textAlign: 'left' }}>
                        <th style={{ padding: '8px 6px' }}>#</th>
                        <th style={{ padding: '8px 6px' }}>Kimlik (CSR)</th>
                        <th style={{ padding: '8px 6px' }}>Ürün Kodu</th>
                        <th style={{ padding: '8px 6px' }}>Bölge</th>
                        <th style={{ padding: '8px 6px' }}>MFI / Kül</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Net Kg</th>
                        <th style={{ padding: '8px 6px', textAlign: 'center' }}>Kontrol</th>
                        <th className="no-print" style={{ padding: '8px 6px', textAlign: 'center' }}>Çıkar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {seciliSevkiyatKayitlari.map((k, idx) => (
                        <tr key={k.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                          <td style={{ padding: '8px 6px', fontWeight: 'bold' }}>{idx + 1}</td>
                          <td style={{ padding: '8px 6px', fontWeight: 800, color: '#14532d' }}>
                            {k.seri_no} <span style={{ fontSize: '10px', color: '#64748b' }}>(#{k.bigbag_no})</span>
                          </td>
                          <td style={{ padding: '8px 6px', fontWeight: 700 }}>{rLdpeKodNormalizeEt(k.urun_kodu)}</td>
                          <td style={{ padding: '8px 6px', fontWeight: 700, color: '#0369a1' }}>{k.bigbag_bolgesi || '-'}</td>
                          <td style={{ padding: '8px 6px', fontSize: '11px' }}>
                            {k.melt_flow_index || '-'} / {k.kul_orani || '-'}
                          </td>
                          <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 800 }}>
                            {Number(k.miktar || 0).toLocaleString('tr-TR')} kg
                          </td>
                          <td style={{ padding: '8px 6px', textAlign: 'center' }}>
                            <span style={{ display: 'inline-block', width: '14px', height: '14px', border: '1.5px solid #0f172a', borderRadius: '3px' }} />
                          </td>
                          <td className="no-print" style={{ padding: '8px 6px', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => sevkiyatSecimDegistir(k.id)}
                              style={{ background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '5px', padding: '3px 7px', fontWeight: 'bold', cursor: 'pointer' }}
                            >
                              Sil
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: '14px', padding: '12px 14px', backgroundColor: '#dcfce7', border: '1.5px solid #16a34a', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, color: '#14532d', fontSize: '14px' }}>
                  <span>TOPLAM ADET: {seciliSevkiyatKayitlari.length} BigBag</span>
                  <span>TOPLAM NET AĞIRLIK: {seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '18px', paddingTop: '12px', borderTop: '1px dashed #94a3b8', fontSize: '12px', color: '#334155' }}>
                  <div>
                    <b>Listeyi Hazırlayan:</b>
                    <div style={{ marginTop: '22px', borderBottom: '1px solid #94a3b8', width: '80%' }} />
                  </div>
                  <div>
                    <b>Depo Teslim / Yükleyen:</b>
                    <div style={{ marginTop: '22px', borderBottom: '1px solid #94a3b8', width: '80%' }} />
                  </div>
                </div>

                <div className="no-print" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '16px' }}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ padding: '12px 8px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    🖨️ Listeyi Yazdır
                  </button>
                  <button
                    type="button"
                    onClick={sevkiyatMetniKopyala}
                    style={{ padding: '12px 8px', backgroundColor: '#0284c7', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    {kopyalandiBilgi ? '✓ Kopyalandı!' : '📋 WhatsApp / Kopyala'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSeciliSevkiyatIdler([])
                      setSevkiyatModalAcik(false)
                    }}
                    style={{ padding: '12px 8px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '9px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Seçimi Temizle
                  </button>
                </div>
              </div>
            </div>
          )}

          {buyukGorsel && (
            <div
              onClick={() => setBuyukGorsel(null)}
              style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', zIndex: 1300, padding: '16px' }}
            >
              <img src={buyukGorsel} alt="Numune Büyük" style={{ maxWidth: '100%', maxHeight: '82vh', borderRadius: '10px', border: '2px solid white' }} />
              <button
                type="button"
                onClick={() => setBuyukGorsel(null)}
                style={{ marginTop: '14px', padding: '10px 24px', backgroundColor: 'white', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                Kapat
              </button>
            </div>
          )}

          {detayKayit && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1150, padding: '12px', overflowY: 'auto' }}>
              <form onSubmit={detayGuncelle} style={{ backgroundColor: 'white', padding: '18px', borderRadius: '14px', width: '100%', maxWidth: '460px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #15803d', paddingBottom: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>KALICI KİMLİK NO (T.C.)</div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#14532d', letterSpacing: '1px' }}>
                      {detayKayit.seri_no}
                    </div>
                    <div style={{ fontSize: '12px', color: '#4b5563' }}>
                      Oluşturma: {detayKayit.created_at ? new Date(detayKayit.created_at).toLocaleString('tr-TR') : '-'}
                    </div>
                  </div>
                  <button type="button" onClick={() => setDetayKayit(null)} style={{ padding: '8px 14px', backgroundColor: '#dcfce7', color: '#14532d', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    X
                  </button>
                </div>

                <div style={{ padding: '11px 12px', borderRadius: '12px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#0f172a' }}>
                    🕒 SON İŞLEM & KAYIT GEÇMİŞİ
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.45 }}>
                    <div>
                      <b>Son İşlemi Yapan:</b> {detayKayit.son_islem_yapan || detayGecmisi[0]?.kullanici || 'Kayıtlı bilgi yok'}
                    </div>
                    <div>
                      <b>Son İşlem Zamanı:</b>{' '}
                      {detayKayit.son_islem_zamani
                        ? new Date(detayKayit.son_islem_zamani).toLocaleString('tr-TR')
                        : detayGecmisi[0]?.zaman
                        ? new Date(detayGecmisi[0].zaman).toLocaleString('tr-TR')
                        : '-'}
                    </div>
                  </div>

                  {detayGecmisi.length > 0 && (
                    <div style={{ maxHeight: '130px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                      {detayGecmisi.map((g, idx) => (
                        <div key={g.id || idx} style={{ fontSize: '11px', padding: '6px 8px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', fontWeight: 700, color: '#14532d' }}>
                            <span>{g.ozet}</span>
                            <span style={{ color: '#64748b', fontWeight: 500, fontSize: '10px' }}>
                              {g.zaman ? new Date(g.zaman).toLocaleString('tr-TR') : ''}
                            </span>
                          </div>
                          <div style={{ color: '#475569', marginTop: '2px' }}>Kullanıcı: {g.kullanici}</div>
                          {Array.isArray(g.detaylar) && g.detaylar.length > 0 && (
                            <div style={{ color: '#1e40af', marginTop: '2px', fontWeight: 600 }}>
                              {g.detaylar.join(' • ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔢" baslik="GÜNLÜK BİGBAG NO *" />
                    <input type="number" value={detayKayit.bigbag_no || ''} onChange={e => setDetayKayit({ ...detayKayit, bigbag_no: e.target.value })} required style={inputStil} />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="⚖️" baslik="NET MİKTAR (KG) *" />
                    <input type="number" value={detayKayit.miktar || ''} onChange={e => setDetayKayit({ ...detayKayit, miktar: e.target.value })} required style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏷️" baslik="ÜRÜN KODU" />
                    <select
                      value={rLdpeKodNormalizeEt(detayKayit.urun_kodu) || 'r-LDPE 1000'}
                      onChange={e => setDetayKayit({ ...detayKayit, urun_kodu: rLdpeKodNormalizeEt(e.target.value) })}
                      style={inputStil}
                    >
                      {!URUN_KODLARI.includes(rLdpeKodNormalizeEt(detayKayit.urun_kodu)) && detayKayit.urun_kodu && (
                        <option value={rLdpeKodNormalizeEt(detayKayit.urun_kodu)}>{rLdpeKodNormalizeEt(detayKayit.urun_kodu)}</option>
                      )}
                      {URUN_KODLARI.map(kod => (
                        <option key={kod} value={kod}>{kod}</option>
                      ))}
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📅" baslik="ÜRETİM TARİHİ" />
                    <input
                      type="date"
                      value={kayitTarihiniAl(detayKayit) || bugunTarih}
                      onChange={e => setDetayKayit({ ...detayKayit, uretim_tarihi: e.target.value })}
                      style={inputStil}
                    />
                  </label>
                </div>

                <label style={labelStil}>
                  <AlanEtiketi ikon="🧪" baslik="BACK-FLUSH FİLTRE" />
                  <input type="text" value={detayKayit.back_flush_filtre || ''} onChange={e => setDetayKayit({ ...detayKayit, back_flush_filtre: e.target.value })} placeholder="Filtre bilgisi / mesh" style={inputStil} />
                </label>

                <label style={labelStil}>
                  <AlanEtiketi ikon="⚙️" baslik="HAT SEÇİMİ" />
                  <select value={detayKayit.hat_secimi || '1.YIKAMA 1.EXTRUDER'} onChange={e => setDetayKayit({ ...detayKayit, hat_secimi: e.target.value })} style={inputStil}>
                    {!HAT_SECENEKLERI.includes(detayKayit.hat_secimi) && detayKayit.hat_secimi && (
                      <option value={detayKayit.hat_secimi}>{detayKayit.hat_secimi}</option>
                    )}
                    {HAT_SECENEKLERI.map(hat => (
                      <option key={hat} value={hat}>{hat}</option>
                    ))}
                  </select>
                </label>

                <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: labYetkisiVar ? '#eef2ff' : '#f8fafc', border: labYetkisiVar ? '1.5px solid #818cf8' : '1.5px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#1e1b4b' }}>🔬 LABORATUVAR ANALİZ BİLGİLERİ</span>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: labYetkisiVar ? '#4f46e5' : '#e2e8f0', color: labYetkisiVar ? '#ffffff' : '#475569' }}>
                      {labYetkisiVar ? 'Düzenlenebilir' : 'Sadece lab@csrplastic.com'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <label style={labelStil}>
                      MELT FLOW İNDEX(g/10min)
                      <input
                        type="text"
                        value={detayKayit.melt_flow_index || ''}
                        readOnly={!labYetkisiVar}
                        disabled={!labYetkisiVar}
                        onChange={e => setDetayKayit({ ...detayKayit, melt_flow_index: e.target.value })}
                        placeholder="Örn: 2.4"
                        style={labYetkisiVar ? inputStil : kilitliInputStil}
                      />
                    </label>

                    <label style={labelStil}>
                      KÜL ORANI (%)
                      <input
                        type="text"
                        value={detayKayit.kul_orani || ''}
                        readOnly={!labYetkisiVar}
                        disabled={!labYetkisiVar}
                        onChange={e => setDetayKayit({ ...detayKayit, kul_orani: e.target.value })}
                        placeholder="Örn: %1.2"
                        style={labYetkisiVar ? inputStil : kilitliInputStil}
                      />
                    </label>
                  </div>

                  <label style={labelStil}>
                    ACIKLAMA
                    <input
                      type="text"
                      value={detayKayit.aciklama || ''}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setDetayKayit({ ...detayKayit, aciklama: e.target.value })}
                      placeholder="Laboratuvar açıklaması..."
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>
                </div>

                <div>
                  <span style={labelStil}><AlanEtiketi ikon="📦" baslik="DURUM" /></span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                    <button type="button" onClick={() => setDetayKayit({ ...detayKayit, durum: 'DEPO SEVK' })} style={durumButonStil('DEPO SEVK', detayKayit.durum)}>
                      DEPO SEVK
                    </button>
                    <button type="button" onClick={() => setDetayKayit({ ...detayKayit, durum: 'SATILDI', satis_tarihi: detayKayit.satis_tarihi || bugunTarih })} style={durumButonStil('SATILDI', detayKayit.durum)}>
                      SATILDI
                    </button>
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button type="button" onClick={() => setDetayKayit({ ...detayKayit, durum: 'AGROMELDEN BESLEME' })} style={{ ...durumButonStil('AGROMELDEN BESLEME', detayKayit.durum), width: '100%' }}>
                      AGROMELDEN BESLEME
                    </button>
                  </div>
                </div>

                {detayKayit.durum === 'SATILDI' ? (
                  <div style={{ padding: '12px', backgroundColor: '#fef2f2', border: '2px solid #dc2626', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#991b1b' }}>SATIŞ DETAYLARI</div>
                    <label style={labelStil}>SATILAN MÜŞTERİ *
                      <select value={detayKayit.musteri || ''} onChange={e => setDetayKayit({ ...detayKayit, musteri: e.target.value })} required style={inputStil}>
                        <option value="">-- Müşteri Seçiniz --</option>
                        {MUSTERI_LISTESI.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </label>

                    <label style={labelStil}>SATIŞ TARİHİ *
                      <input type="date" value={detayKayit.satis_tarihi || bugunTarih} onChange={e => setDetayKayit({ ...detayKayit, satis_tarihi: e.target.value })} required style={inputStil} />
                    </label>
                  </div>
                ) : (
                  <label style={labelStil}>MÜŞTERİ
                    <select value={detayKayit.musteri || ''} onChange={e => setDetayKayit({ ...detayKayit, musteri: e.target.value })} style={inputStil}>
                      <option value="">-- Müşteri Seçiniz (İsteğe Bağlı) --</option>
                      {MUSTERI_LISTESI.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>SAYIM DURUMU
                    <select value={detayKayit.sayim_durumu || 'Sayılmadı'} onChange={e => setDetayKayit({ ...detayKayit, sayim_durumu: e.target.value })} style={inputStil}>
                      <option value="Sayılmadı">Sayılmadı</option>
                      <option value="Sayıldı">Sayıldı</option>
                    </select>
                  </label>

                  <label style={labelStil}>BİGBAG BÖLGESİ
                    <input type="text" value={detayKayit.bigbag_bolgesi || ''} onChange={e => setDetayKayit({ ...detayKayit, bigbag_bolgesi: e.target.value })} placeholder="Örn: A-1" style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>İŞ EMRİ NO
                    <input type="text" value={detayKayit.is_emri || ''} onChange={e => setDetayKayit({ ...detayKayit, is_emri: e.target.value })} placeholder="-" style={inputStil} />
                  </label>

                  <label style={labelStil}>HAMMADDE KAYNAĞI
                    <select value={detayKayit.kaynak || 'HOMOJENİZASYON SİLOSU'} onChange={e => setDetayKayit({ ...detayKayit, kaynak: e.target.value })} style={inputStil}>
                      {!HAMMADDE_KAYNAKLARI.includes(detayKayit.kaynak) && detayKayit.kaynak && (
                        <option value={detayKayit.kaynak}>{detayKayit.kaynak}</option>
                      )}
                      {HAMMADDE_KAYNAKLARI.map(k => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <span style={labelStil}>NUMUNE ÜRÜN GÖRSELİ</span>
                  <div style={{ marginTop: '6px', padding: '12px', border: '1px solid #86efac', borderRadius: '8px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                    {detayKayit.numune_gorsel ? (
                      <div>
                        <img
                          src={detayKayit.numune_gorsel}
                          alt="Numune"
                          onClick={() => setBuyukGorsel(detayKayit.numune_gorsel)}
                          style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: '1px solid #4ade80' }}
                        />
                        <div style={{ fontSize: '11px', color: '#15803d', marginTop: '4px' }}>Büyütmek için fotoğrafın üzerine dokunun</div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <label style={{ flex: 1, padding: '8px', backgroundColor: '#16a34a', color: 'white', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>
                            Fotoğrafı Değiştir
                            <input type="file" accept="image/*" capture="environment" onChange={detayGorselSecildi} style={{ display: 'none' }} />
                          </label>
                          <button
                            type="button"
                            onClick={() => setDetayKayit({ ...detayKayit, numune_gorsel: '' })}
                            style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                          >
                            Kaldır
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label style={{ display: 'block', padding: '14px', border: '2px dashed #4ade80', borderRadius: '8px', cursor: 'pointer', color: '#15803d', fontWeight: 'bold', fontSize: '13px' }}>
                        + Numune Fotoğrafı Çek / Ekle
                        <input type="file" accept="image/*" capture="environment" onChange={detayGorselSecildi} style={{ display: 'none' }} />
                      </label>
                    )}
                  </div>
                </div>

                <div>
                  <span style={labelStil}>QR & KİMLİK KODU</span>
                  <div style={{ marginTop: '6px', padding: '12px', border: '1px solid #86efac', borderRadius: '8px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                    <QRCodeSVG value={qrLinkiOlustur(detayKayit.seri_no)} size={110} />
                    <div style={{ marginTop: '6px', fontWeight: 'bold', fontSize: '15px', color: '#14532d', letterSpacing: '1px' }}>
                      {detayKayit.seri_no}
                    </div>
                    <div style={{ fontSize: '11px', color: '#15803d' }}>Günlük BigBag No: #{detayKayit.bigbag_no}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <button type="submit" style={{ flex: 2, padding: '14px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Değişiklikleri Kaydet
                  </button>
                  <button type="button" onClick={() => { const k = { ...detayKayit }; setDetayKayit(null); setSeciliEtiket(k) }} style={{ flex: 1, padding: '14px', backgroundColor: '#14532d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Etiket
                  </button>
                  <button type="button" onClick={() => kayitSil(detayKayit.id)} style={{ flex: 1, padding: '14px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Sil
                  </button>
                </div>
              </form>
            </div>
          )}

          {satisModaliKayit && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '16px' }}>
              <form onSubmit={satisBilgisiKaydet} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '14px', width: '100%', maxWidth: '380px', border: '2px solid #dc2626', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#dc2626' }}>SATIŞ BİLGİSİ GİRİŞİ</div>
                  <div style={{ fontSize: '13px', color: '#334155', marginTop: '4px' }}>
                    <b>{satisModaliKayit.seri_no}</b> (BigBag #{satisModaliKayit.bigbag_no} - {rLdpeKodNormalizeEt(satisModaliKayit.urun_kodu)})
                  </div>
                </div>

                <label style={labelStil}>SATILAN MÜŞTERİ *
                  <select value={modalMusteri} onChange={e => setModalMusteri(e.target.value)} required style={inputStil}>
                    <option value="">-- Müşteri Seçiniz --</option>
                    {MUSTERI_LISTESI.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>

                <label style={labelStil}>SATIŞ TARİHİ *
                  <input type="date" value={modalSatisTarihi} onChange={e => setModalSatisTarihi(e.target.value)} required style={inputStil} />
                </label>

                <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                  <button type="submit" style={{ flex: 1, padding: '12px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Satışı Kaydet
                  </button>
                  <button type="button" onClick={() => setSatisModaliKayit(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    İptal
                  </button>
                </div>
              </form>
            </div>
          )}

          {seciliEtiket && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '16px' }}>
              <div id="yazdirilacak-etiket" style={{ backgroundColor: 'white', padding: '24px', borderRadius: '14px', width: '320px', textAlign: 'center', border: '2px solid #15803d' }}>
                <QRCodeSVG value={qrLinkiOlustur(seciliEtiket.seri_no)} size={160} />

                <div style={{ fontSize: '26px', fontWeight: 'bold', marginTop: '12px', letterSpacing: '2px', color: '#14532d' }}>
                  {seciliEtiket.seri_no}
                </div>

                <div style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '8px', color: urunRengiGetir(seciliEtiket.urun_kodu) }}>
                  {rLdpeKodNormalizeEt(seciliEtiket.urun_kodu)}
                </div>

                <div style={{ fontSize: '22px', fontWeight: 'bold', marginTop: '10px', padding: '8px', backgroundColor: '#f0fdf4', borderRadius: '8px', color: '#14532d' }}>
                  NET: {seciliEtiket.miktar} KG
                </div>

                <div className="no-print" style={{ display: 'flex', gap: '8px', marginTop: '18px' }}>
                  <button onClick={() => window.print()} style={{ flex: 1, padding: '12px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Etiketi Yazdır
                  </button>
                  <button onClick={() => setSeciliEtiket(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Kapat
                  </button>
                </div>
              </div>
            </div>
          )}

          {sekme === 'dashboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    background: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 100%)',
                    padding: '18px',
                    borderRadius: '16px',
                    border: '1.5px solid #22c55e',
                    boxShadow: '0 6px 16px -4px rgba(22, 163, 74, 0.2)',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                      DEPO SEVK TOPLAM KG
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>Listeye Git →</span>
                  </div>
                  <div style={{ fontSize: '25px', fontWeight: 800, color: '#14532d', marginTop: '6px' }}>
                    {toplamDepoKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
                    padding: '18px',
                    borderRadius: '16px',
                    border: '1.5px solid #4ade80',
                    boxShadow: '0 6px 16px -4px rgba(34, 197, 94, 0.18)',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#15803d', fontSize: '11px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                      DEPODAKİ BİGBAG
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#16a34a' }}>Listeye Git →</span>
                  </div>
                  <div style={{ fontSize: '25px', fontWeight: 800, color: '#14532d', marginTop: '6px' }}>
                    {depoStok.length} Adet
                  </div>
                </button>
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '14px 16px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#14532d' }}>
                    r-LDPE Ürün Grupları (Tıklayıp Listeye Geçin)
                  </span>
                  <button
                    type="button"
                    onClick={() => kartGrubunaGit({ tip: 'durum', deger: 'TUMU' })}
                    style={{ background: 'none', border: 'none', color: '#16a34a', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}
                  >
                    Tümünü Gör →
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {tumUrunGruplari.map(g => (
                    <button
                      key={g.kod}
                      type="button"
                      onClick={() => kartGrubunaGit({ tip: 'urun', deger: g.kod })}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: `1.5px solid ${g.renk}`,
                        backgroundColor: `${g.renk}14`,
                        color: g.renk,
                        fontSize: '12px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: g.renk }} />
                      <span>{g.kod}</span>
                      <span
                        style={{
                          padding: '2px 6px',
                          borderRadius: '999px',
                          backgroundColor: g.adet > 0 ? g.renk : '#e2e8f0',
                          color: g.adet > 0 ? 'white' : '#334155',
                          fontSize: '10px'
                        }}
                      >
                        {g.adet}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '18px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)',
                  height: '295px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                  <h4 style={{ margin: 0, color: '#14532d', fontSize: '14px' }}>r-LDPE Ürün Bazlı Stok Dağılımı (Kg)</h4>
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
                    {aktifFiltreEtiketleri.length > 0 ? aktifFiltreEtiketleri[0] : 'Tüm r-LDPE Kayıtlar'}
                  </span>
                </div>
                {urunGrafikVerisi.length > 0 ? (
                  <ResponsiveContainer width="100%" height="86%">
                    <BarChart data={urunGrafikVerisi} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dcfce7" vertical={false} />
                      <XAxis dataKey="urun" tick={{ fill: '#14532d', fontSize: 11, fontWeight: 600 }} axisLine={{ stroke: '#86efac' }} tickLine={false} />
                      <YAxis tick={{ fill: '#15803d', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<OzelGrafikTooltip />} cursor={{ fill: 'rgba(22, 163, 74, 0.08)' }} />
                      <Bar dataKey="toplamKg" name="Toplam Kg" radius={[8, 8, 0, 0]} maxBarSize={54}>
                        {urunGrafikVerisi.map((entry, idx) => (
                          <Cell key={`bar-cell-${idx}`} fill={entry.renk} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p style={{ color: '#15803d', textAlign: 'center', marginTop: '80px', fontSize: '13px' }}>
                    Seçili tarih veya filtre aralığında r-LDPE kayıt bulunamadı.
                  </p>
                )}
              </div>

              <div
                style={{
                  backgroundColor: 'white',
                  padding: '18px',
                  borderRadius: '16px',
                  border: '1px solid #86efac',
                  boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)',
                  height: '280px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <h4 style={{ margin: 0, color: '#14532d', fontSize: '14px' }}>Durum Bazlı Ağırlık Dağılımı (Kg)</h4>
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
                    Toplam: {toplamTumKg.toLocaleString('tr-TR')} kg
                  </span>
                </div>
                {durumPastaVerisi.length > 0 ? (
                  <ResponsiveContainer width="100%" height="88%">
                    <PieChart>
                      <Pie
                        data={durumPastaVerisi}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="48%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={4}
                      >
                        {durumPastaVerisi.map((entry, idx) => (
                          <Cell key={`cell-${idx}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip content={<OzelGrafikTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p style={{ color: '#15803d', textAlign: 'center', marginTop: '80px', fontSize: '13px' }}>
                    Seçili filtreye göre grafik verisi bulunamadı.
                  </p>
                )}
              </div>
            </div>
          )}

          {sekme === 'ekle' && (
            <form
              onSubmit={yeniKayitEkle}
              style={{
                background: 'linear-gradient(180deg, #ffffff 0%, #f8fff9 100%)',
                padding: '18px',
                borderRadius: '18px',
                border: '1.5px solid #4ade80',
                boxShadow: '0 10px 24px -8px rgba(22, 163, 74, 0.16)',
                display: 'flex',
                flexDirection: 'column',
                gap: '15px'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  paddingBottom: '12px',
                  borderBottom: '1px solid #dcfce7'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, color: '#14532d', fontSize: '18px', fontWeight: 800 }}>Yeni BigBag Kaydı</h3>
                  <small style={{ color: '#15803d', fontSize: '12px' }}>Operatör üretim ve depo giriş formu</small>
                </div>
                <span
                  style={{
                    padding: '6px 12px',
                    backgroundColor: '#14532d',
                    color: '#dcfce7',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '12px',
                    letterSpacing: '0.5px'
                  }}
                >
                  {siradakiCsrKimlik}
                </span>
              </div>

              {referansSeri && (
                <div style={{ padding: '10px 12px', backgroundColor: '#dcfce7', border: '1px solid #16a34a', borderRadius: '10px', color: '#14532d', fontSize: '13px', fontWeight: 'bold' }}>
                  Referans Alındı ({referansSeri}) — Sıradaki BigBag No ve ürün bilgileri getirildi!
                </div>
              )}

              <div style={{ padding: '14px', borderRadius: '14px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔢" baslik="GÜNLÜK BİGBAG NO *" />
                    <input type="number" value={bigbagNo} onChange={e => setBigbagNo(e.target.value)} placeholder="1" required style={inputStil} />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="⚖️" baslik="NET MİKTAR (KG) *" />
                    <input type="number" value={miktar} onChange={e => setMiktar(e.target.value)} placeholder="Örn: 1150" required autoFocus={Boolean(referansSeri)} style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏷️" baslik="ÜRÜN KODU" />
                    <select value={urunKodu} onChange={e => setUrunKodu(rLdpeKodNormalizeEt(e.target.value))} style={inputStil}>
                      {URUN_KODLARI.map(kod => (
                        <option key={kod} value={kod}>{kod}</option>
                      ))}
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📅" baslik="ÜRETİM TARİHİ" />
                    <input
                      type="date"
                      value={uretimTarihi}
                      onChange={e => setUretimTarihi(e.target.value)}
                      style={inputStil}
                    />
                  </label>
                </div>

                <label style={labelStil}>
                  <AlanEtiketi ikon="🧪" baslik="BACK-FLUSH FİLTRE" />
                  <input type="text" value={backFlushFiltre} onChange={e => setBackFlushFiltre(e.target.value)} placeholder="Filtre bilgisi / mesh" style={inputStil} />
                </label>

                <label style={labelStil}>
                  <AlanEtiketi ikon="⚙️" baslik="HAT SEÇİMİ" />
                  <select value={hatSecimi} onChange={e => setHatSecimi(e.target.value)} style={inputStil}>
                    {HAT_SECENEKLERI.map(hat => (
                      <option key={hat} value={hat}>{hat}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div
                style={{
                  padding: '14px',
                  borderRadius: '14px',
                  background: labYetkisiVar
                    ? 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)'
                    : 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                  border: labYetkisiVar ? '1.5px solid #6366f1' : '1.5px solid #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span style={{ fontSize: '16px' }}>🔬</span>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#1e1b4b' }}>LABORATUVAR GİRİŞ ALANLARI</span>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      backgroundColor: labYetkisiVar ? '#4f46e5' : '#e2e8f0',
                      color: labYetkisiVar ? '#ffffff' : '#475569'
                    }}
                  >
                    {labYetkisiVar ? 'Lab Girişi Aktif' : 'Sadece lab@csrplastic.com'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="💧" baslik="MELT FLOW İNDEX(g/10min)" />
                    <input
                      type="text"
                      value={meltFlowIndex}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setMeltFlowIndex(e.target.value)}
                      placeholder={labYetkisiVar ? 'Örn: 2.35' : 'Sadece Lab'}
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="🔥" baslik="KÜL ORANI (%)" />
                    <input
                      type="text"
                      value={kulOrani}
                      readOnly={!labYetkisiVar}
                      disabled={!labYetkisiVar}
                      onChange={e => setKulOrani(e.target.value)}
                      placeholder={labYetkisiVar ? 'Örn: %1.15' : 'Sadece Lab'}
                      style={labYetkisiVar ? inputStil : kilitliInputStil}
                    />
                  </label>
                </div>

                <label style={labelStil}>
                  <AlanEtiketi ikon="📝" baslik="ACIKLAMA" />
                  <input
                    type="text"
                    value={aciklama}
                    readOnly={!labYetkisiVar}
                    disabled={!labYetkisiVar}
                    onChange={e => setAciklama(e.target.value)}
                    placeholder={labYetkisiVar ? 'Laboratuvar notu veya açıklama girin...' : 'Sadece lab@csrplastic.com girebilir'}
                    style={labYetkisiVar ? inputStil : kilitliInputStil}
                  />
                </label>
              </div>

              <div style={{ padding: '14px', borderRadius: '14px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <span style={labelStil}><AlanEtiketi ikon="📦" baslik="DURUM" /></span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '7px' }}>
                    <button type="button" onClick={() => setDurum('DEPO SEVK')} style={durumButonStil('DEPO SEVK', durum)}>
                      DEPO SEVK
                    </button>
                    <button type="button" onClick={() => setDurum('SATILDI')} style={durumButonStil('SATILDI', durum)}>
                      SATILDI
                    </button>
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <button type="button" onClick={() => setDurum('AGROMELDEN BESLEME')} style={{ ...durumButonStil('AGROMELDEN BESLEME', durum), width: '100%' }}>
                      AGROMELDEN BESLEME
                    </button>
                  </div>
                </div>

                {durum === 'SATILDI' ? (
                  <div style={{ padding: '14px', backgroundColor: '#fef2f2', border: '2px solid #dc2626', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#991b1b' }}>SATIŞ DETAYLARI</div>
                    <label style={labelStil}>SATILAN MÜŞTERİ *
                      <select value={musteri} onChange={e => setMusteri(e.target.value)} required style={inputStil}>
                        <option value="">-- Müşteri Seçiniz --</option>
                        {MUSTERI_LISTESI.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </label>

                    <label style={labelStil}>SATIŞ TARİHİ *
                      <input type="date" value={satisTarihi} onChange={e => setSatisTarihi(e.target.value)} required style={inputStil} />
                    </label>
                  </div>
                ) : (
                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏢" baslik="MÜŞTERİ" />
                    <select value={musteri} onChange={e => setMusteri(e.target.value)} style={inputStil}>
                      <option value="">-- Müşteri Seçiniz (İsteğe Bağlı) --</option>
                      {MUSTERI_LISTESI.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="✅" baslik="SAYIM DURUMU" />
                    <select value={sayimDurumu} onChange={e => setSayimDurumu(e.target.value)} style={inputStil}>
                      <option value="Sayılmadı">Sayılmadı</option>
                      <option value="Sayıldı">Sayıldı</option>
                    </select>
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="📍" baslik="BİGBAG BÖLGESİ" />
                    <input type="text" value={bigbagBolgesi} onChange={e => setBigbagBolgesi(e.target.value)} placeholder="Örn: A-1" style={inputStil} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <label style={labelStil}>
                    <AlanEtiketi ikon="📄" baslik="İŞ EMRİ NO" />
                    <input type="text" value={isEmri} onChange={e => setIsEmri(e.target.value)} placeholder="İsteğe bağlı" style={inputStil} />
                  </label>

                  <label style={labelStil}>
                    <AlanEtiketi ikon="🏭" baslik="HAMMADDE KAYNAĞI" />
                    <select value={kaynak} onChange={e => setKaynak(e.target.value)} style={inputStil}>
                      {HAMMADDE_KAYNAKLARI.map(k => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div>
                <span style={labelStil}><AlanEtiketi ikon="📷" baslik="NUMUNE ÜRÜN GÖRSELİ (FOTOĞRAF)" /></span>
                <div style={{ marginTop: '7px', padding: '14px', border: '2px dashed #4ade80', borderRadius: '12px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                  {numuneGorsel ? (
                    <div>
                      <img
                        src={numuneGorsel}
                        alt="Numune Önizleme"
                        onClick={() => setBuyukGorsel(numuneGorsel)}
                        style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: '1px solid #4ade80' }}
                      />
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <label style={{ flex: 1, padding: '10px', backgroundColor: '#16a34a', color: 'white', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer' }}>
                          Yeniden Çek / Seç
                          <input type="file" accept="image/*" capture="environment" onChange={yeniGorselSecildi} style={{ display: 'none' }} />
                        </label>
                        <button
                          type="button"
                          onClick={() => setNumuneGorsel('')}
                          style={{ padding: '10px 14px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label style={{ display: 'block', padding: '14px 8px', cursor: 'pointer' }}>
                      <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#14532d' }}>
                        Numune Fotoğrafı Çek veya Yükle
                      </div>
                      <div style={{ fontSize: '12px', color: '#15803d', marginTop: '4px' }}>
                        Telefondan dokunduğunuzda doğrudan arka kamera açılır
                      </div>
                      <input type="file" accept="image/*" capture="environment" onChange={yeniGorselSecildi} style={{ display: 'none' }} />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <span style={labelStil}><AlanEtiketi ikon="🔲" baslik="QR & KALICI KİMLİK KODU (T.C.) *" /></span>
                <div style={{ marginTop: '7px', padding: '16px', border: '1px solid #86efac', borderRadius: '12px', backgroundColor: '#f0fdf4', textAlign: 'center' }}>
                  <QRCodeSVG value={qrLinkiOlustur(siradakiCsrKimlik)} size={130} />
                  <div style={{ marginTop: '8px', fontWeight: 'bold', fontSize: '18px', color: '#14532d', letterSpacing: '1.5px' }}>
                    {siradakiCsrKimlik}
                  </div>
                  <div style={{ fontSize: '11px', color: '#15803d', marginTop: '2px' }}>
                    Günlük BigBag No her gün 1'den başlasa bile bu kimlik kodu her çuvala özel atanır
                  </div>
                </div>
              </div>

              <button
                type="submit"
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #15803d 0%, #16a34a 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  marginTop: '4px',
                  boxShadow: '0 8px 18px -6px rgba(22, 163, 74, 0.45)'
                }}
              >
                Kaydet & Etiket Oluştur
              </button>
            </form>
          )}

          {sekme === 'qr' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', border: '1px solid #86efac', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0, color: '#14532d' }}>BigBag QR Kod Okut</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setQrSayimModu(prev => !prev)
                      setSonSayimBildirimi('')
                    }}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border: qrSayimModu ? '2px solid #0284c7' : '1px solid #86efac',
                      backgroundColor: qrSayimModu ? '#0284c7' : '#f0fdf4',
                      color: qrSayimModu ? '#ffffff' : '#14532d',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    {qrSayimModu ? '✓ QR Sayım Modu AÇIK' : '☐ QR Okutunca "Sayıldı" Yap'}
                  </button>
                </div>

                <p style={{ fontSize: '13px', color: '#15803d', marginTop: '0' }}>
                  {qrSayimModu
                    ? 'QR Sayım Modu aktif: Okuttuğunuz BigBag otomatik Sayıldı yapılır ve kamera sıradaki BigBag için hazır kalır.'
                    : 'QR kodu okuttuğunuzda doğrudan Yeni BigBag Girişi ekranına aktarılırsınız.'}
                </p>

                {sonSayimBildirimi && (
                  <div style={{ padding: '10px 12px', marginBottom: '10px', borderRadius: '10px', backgroundColor: '#e0f2fe', border: '1px solid #0284c7', color: '#0c4a6e', fontSize: '12px', fontWeight: 800 }}>
                    {sonSayimBildirimi}
                  </div>
                )}

                <div id="qr-okuyucu" style={{ width: '100%' }}></div>
              </div>

              <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)', border: '1.5px solid #22c55e' }}>
                <h4 style={{ margin: 0, color: '#15803d' }}>QR Okunamıyor mu? Kimlik No ile Bul</h4>
                <p style={{ fontSize: '12px', color: '#15803d', marginTop: '4px' }}>
                  Etiketin altındaki <b>CSR0001</b> kodunu (veya sadece <b>1</b>) yazarak BigBag bilgilerine ulaşabilirsiniz.
                </p>
                <input
                  type="text"
                  value={manuelCsrArama}
                  onChange={e => setManuelCsrArama(e.target.value)}
                  placeholder="Örn: CSR0001 veya 1"
                  style={inputStil}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => manuelCsrSorgula('detay')}
                    style={{ padding: '11px 8px', backgroundColor: '#14532d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Detay / Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => manuelCsrSorgula('sayim')}
                    style={{ padding: '11px 8px', backgroundColor: '#0284c7', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Sayıldı Yap
                  </button>
                  <button
                    type="button"
                    onClick={() => manuelCsrSorgula('kopyala')}
                    style={{ padding: '11px 8px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                  >
                    Yeni Giriş
                  </button>
                </div>
              </div>
            </div>
          )}

          {sekme === 'liste' && !seciliListeFiltre && (
            <div style={{ backgroundColor: 'white', padding: '18px', borderRadius: '16px', border: '1px solid #86efac', boxShadow: '0 4px 14px -4px rgba(22, 163, 74, 0.1)' }}>
              <h3 style={{ margin: '0 0 6px 0', color: '#14532d', textAlign: 'center' }}>Hangi Listeyi Görmek İstiyorsunuz?</h3>
              <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: '#15803d', textAlign: 'center' }}>
                Önce durum grubunu veya doğrudan r-LDPE ürün kodunu seçin:
              </p>

              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '8px', letterSpacing: '0.5px', textAlign: 'center' }}>
                DURUM GRUPLARI
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '18px' }}>
                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'DEPO SEVK' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #16a34a',
                    background: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 100%)',
                    color: '#14532d',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>DEPODAKİ TÜM ÜRÜNLER</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{depoStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamDepoKg.toLocaleString('tr-TR')} kg</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'SATILDI' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #ef4444',
                    background: 'linear-gradient(135deg, #ffffff 0%, #fef2f2 100%)',
                    color: '#991b1b',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>SATILAN ÜRÜNLER</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{satilanStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamSatilanKg.toLocaleString('tr-TR')} kg</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'AGROMELDEN BESLEME' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #f59e0b',
                    background: 'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)',
                    color: '#92400e',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>AGROMELDEN BESLENEN</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{agromelStok.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamAgromelKg.toLocaleString('tr-TR')} kg</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSeciliListeFiltre({ tip: 'durum', deger: 'TUMU' })}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: '1.5px solid #15803d',
                    background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
                    color: '#14532d',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '13px' }}>TÜM r-LDPE KAYITLAR</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px' }}>{genelFiltreliKayitlar.length} BigBag</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>{toplamTumKg.toLocaleString('tr-TR')} kg</div>
                </button>
              </div>

              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '8px', letterSpacing: '0.5px', textAlign: 'center' }}>
                r-LDPE ÜRÜN GRUPLARI (AYRI RENKLER)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {tumUrunGruplari.map(g => (
                  <button
                    key={g.kod}
                    type="button"
                    onClick={() => setSeciliListeFiltre({ tip: 'urun', deger: g.kod })}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: `1.5px solid ${g.renk}`,
                      background: `linear-gradient(135deg, #ffffff 0%, ${g.renk}18 100%)`,
                      color: g.renk,
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', fontSize: '13px' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '999px', backgroundColor: g.renk }} />
                      <span>{g.kod}</span>
                    </div>
                    <div style={{ fontSize: '17px', fontWeight: 800, marginTop: '4px', color: '#0f172a' }}>{g.adet} BigBag</div>
                    <div style={{ fontSize: '12px', color: g.renk, fontWeight: 700, marginTop: '2px' }}>{g.toplamKg.toLocaleString('tr-TR')} kg</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sekme === 'liste' && seciliListeFiltre && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => { setSeciliListeFiltre(null); setArama('') }}
                  style={{ padding: '9px 12px', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}
                >
                  ← Grup Seçimi
                </button>
                <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#14532d' }}>
                  {aktifListeBasligi} ({filtrelenmisKayitlar.length})
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                <button
                  type="button"
                  onClick={() => setFiltreSayim(prev => (prev === 'Sayıldı' ? 'TUMU' : 'Sayıldı'))}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '11px',
                    border: filtreSayim === 'Sayıldı' ? '2px solid #0284c7' : '1px solid #7dd3fc',
                    backgroundColor: filtreSayim === 'Sayıldı' ? '#e0f2fe' : '#ffffff',
                    color: '#0369a1',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800 }}>SAYIM TAMAMLANAN (SAYILDI)</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '2px' }}>
                    {sayilmisGrupKayitlari.length} Adet • {sayilmisToplamKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltreSayim(prev => (prev === 'Sayılmadı' ? 'TUMU' : 'Sayılmadı'))}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '11px',
                    border: filtreSayim === 'Sayılmadı' ? '2px solid #d97706' : '1px solid #fcd34d',
                    backgroundColor: filtreSayim === 'Sayılmadı' ? '#fef3c7' : '#ffffff',
                    color: '#92400e',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 800 }}>SAYIM BEKLEYEN (SAYILMADI)</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '2px' }}>
                    {sayilmamisGrupKayitlari.length} Adet • {sayilmamisToplamKg.toLocaleString('tr-TR')} kg
                  </div>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '9px 12px',
                  marginBottom: '10px',
                  borderRadius: '11px',
                  backgroundColor: hizliSayimModu ? '#e0f2fe' : '#ffffff',
                  border: hizliSayimModu ? '1.5px solid #0284c7' : '1px solid #86efac'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setHizliSayimModu(prev => !prev)
                    setSonSayimBildirimi('')
                  }}
                  style={{
                    padding: '7px 11px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: hizliSayimModu ? '#0284c7' : '#15803d',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  {hizliSayimModu ? '✓ Hızlı Sayım Modu AÇIK (Tek Dokunuş)' : '📊 Hızlı Sayım Modunu Aç'}
                </button>

                <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1' }}>
                  {sonSayimBildirimi || (hizliSayimModu ? 'Satırdaki sayım rozetine dokunarak Sayıldı/Sayılmadı yapın' : 'Detay veya sayım için satıra tıklayın')}
                </span>
              </div>

              <input
                type="text"
                value={arama}
                onChange={e => setArama(e.target.value)}
                placeholder="Kimlik No (CSR0001), Ürün Kodu, MFI, Bölge veya Müşteri Ara..."
                style={{ ...inputStil, marginBottom: '10px', marginTop: 0 }}
              />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  marginBottom: '10px',
                  borderRadius: '12px',
                  backgroundColor: seciliSevkiyatIdler.length > 0 ? '#fef9c3' : '#ffffff',
                  border: seciliSevkiyatIdler.length > 0 ? '1.5px solid #eab308' : '1px solid #86efac'
                }}
              >
                <button
                  type="button"
                  onClick={gorunenlerinTumunuSecVeyaKaldir}
                  style={{
                    padding: '7px 11px',
                    borderRadius: '8px',
                    border: '1px solid #15803d',
                    backgroundColor: gorunenHepsiSecili ? '#15803d' : '#f0fdf4',
                    color: gorunenHepsiSecili ? '#ffffff' : '#14532d',
                    fontWeight: 'bold',
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  {gorunenHepsiSecili ? '✓ Görünenlerin Seçimini Kaldır' : '☐ Görünenlerin Tümünü Seç'}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {seciliSevkiyatIdler.length > 0 && (
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#854d0e' }}>
                      {seciliSevkiyatIdler.length} Seçili ({seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg)
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={seciliSevkiyatIdler.length === 0}
                    onClick={() => setSevkiyatModalAcik(true)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: seciliSevkiyatIdler.length > 0 ? '#ca8a04' : '#cbd5e1',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '12px',
                      cursor: seciliSevkiyatIdler.length > 0 ? 'pointer' : 'not-allowed'
                    }}
                  >
                    🚚 Sevkiyat Listesi Çıkart ({seciliSevkiyatIdler.length})
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {filtrelenmisKayitlar.length > 0 ? (
                  filtrelenmisKayitlar.map(k => {
                    const normKod = rLdpeKodNormalizeEt(k.urun_kodu)
                    const uRenk = urunRengiGetir(normKod)
                    const seciliMi = seciliSevkiyatIdler.includes(k.id)
                    const sayildiMi = (k.sayim_durumu || 'Sayılmadı') === 'Sayıldı'
                    const sonIslemKisa = k.son_islem_yapan ? k.son_islem_yapan.split(' ')[0] : ''

                    return (
                      <div
                        key={k.id}
                        onClick={() => {
                          if (hizliSayimModu) {
                            hizliSayimDegistir(k)
                          } else {
                            setDetayKayit({ ...k, urun_kodu: normKod })
                          }
                        }}
                        style={{
                          backgroundColor: seciliMi ? '#fefce8' : 'white',
                          padding: '12px 14px',
                          borderRadius: '12px',
                          boxShadow: '0 2px 6px rgba(22, 163, 74, 0.08)',
                          border: seciliMi ? '1.5px solid #eab308' : hizliSayimModu ? '1px solid #bae6fd' : '1px solid transparent',
                          borderLeft: `5px solid ${DURUM_RENKLERI[k.durum] || '#16a34a'}`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <input
                            type="checkbox"
                            checked={seciliMi}
                            onClick={e => e.stopPropagation()}
                            onChange={() => sevkiyatSecimDegistir(k.id)}
                            title="Sevkiyat listesine ekle"
                            style={{ width: '19px', height: '19px', accentColor: '#ca8a04', cursor: 'pointer', flexShrink: 0 }}
                          />

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#14532d' }}>{k.seri_no}</span>
                              <span
                                style={{
                                  padding: '3px 8px',
                                  backgroundColor: `${uRenk}18`,
                                  color: uRenk,
                                  border: `1px solid ${uRenk}66`,
                                  borderRadius: '6px',
                                  fontWeight: 'bold',
                                  fontSize: '12px'
                                }}
                              >
                                {normKod}
                              </span>
                              <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                                {k.miktar} kg
                              </span>

                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation()
                                  hizliSayimDegistir(k)
                                }}
                                title="Sayım durumunu değiştirmek için dokunun"
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  border: sayildiMi ? '1px solid #0284c7' : '1px solid #cbd5e1',
                                  backgroundColor: sayildiMi ? '#e0f2fe' : '#f1f5f9',
                                  color: sayildiMi ? '#0369a1' : '#475569',
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  cursor: 'pointer'
                                }}
                              >
                                {sayildiMi ? '✓ Sayıldı' : '○ Sayılmadı'}
                              </button>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: '#475569' }}>
                              {k.bigbag_bolgesi && (
                                <span style={{ fontWeight: 700, color: '#0369a1' }}>📍 {k.bigbag_bolgesi}</span>
                              )}
                              {k.melt_flow_index && (
                                <span style={{ padding: '1px 6px', borderRadius: '5px', backgroundColor: '#eef2ff', color: '#3730a3', fontWeight: 700 }}>
                                  MFI: {k.melt_flow_index}
                                </span>
                              )}
                              {k.kul_orani && (
                                <span style={{ padding: '1px 6px', borderRadius: '5px', backgroundColor: '#eef2ff', color: '#3730a3', fontWeight: 700 }}>
                                  Kül: {k.kul_orani}
                                </span>
                              )}
                              {sonIslemKisa && (
                                <span style={{ color: '#64748b' }}>
                                  Son: <b>{sonIslemKisa}</b>
                                  {k.son_islem_zamani ? ` (${new Date(k.son_islem_zamani).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })})` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                          <select
                            value={k.durum}
                            onChange={e => durumDegisikligiYonet(k, e.target.value)}
                            style={{
                              padding: '6px',
                              borderRadius: '7px',
                              fontWeight: 'bold',
                              fontSize: '11px',
                              border: '1px solid #86efac',
                              backgroundColor: k.durum === 'DEPO SEVK' ? '#dcfce7' : k.durum === 'SATILDI' ? '#fee2e2' : '#fef3c7',
                              color: k.durum === 'DEPO SEVK' ? '#14532d' : k.durum === 'SATILDI' ? '#991b1b' : '#92400e'
                            }}
                          >
                            <option value="DEPO SEVK">DEPO SEVK</option>
                            <option value="SATILDI">SATILDI</option>
                            <option value="AGROMELDEN BESLEME">AGROMELDEN BESLEME</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setSeciliEtiket(k)}
                            style={{ padding: '6px 10px', backgroundColor: '#15803d', color: 'white', border: 'none', borderRadius: '7px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}
                          >
                            QR
                          </button>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', textAlign: 'center', color: '#15803d', fontSize: '13px' }}>
                    Bu grupta ve seçili filtrede r-LDPE kayıt bulunamadı.
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}