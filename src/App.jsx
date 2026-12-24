import { useBildirimState, csrBildirim } from './components/csrBildirim.js'
import { URUN_KODLARI, HAT_SECENEKLERI, HAMMADDE_KAYNAKLARI, ESKI_STOK_KAYNAGI, QR_ADRES, MUSTERI_LISTESI, DURUM_RENKLERI } from './components/depoSabitleri.js'
import { bakimEkipUyesi } from './modules/Bakim/bakimYetki.js'
import './csr-responsive.css'
import './csr-kartlar.css'
import './csr-tema.css'
import { MenuKart } from './components/MenuKart.jsx'
import { KYS_ARSIV, kysArsivGorur } from './modules/KysForm/kysFormKurallari.js'
import { MENU_KARTLARI } from './components/menuKartlari.js'
import { telefonBildiriminiKapat } from './components/TelefonBildirimleri.jsx'
import ArizaBildirimleri, { BildirimZili } from './components/ArizaBildirimleri.jsx'
import { useArizaBildirimleri } from './components/useArizaBildirimleri.js'
import { bosSevkiyatFormuOlustur, sevkiyatSatirSorunlari } from './modules/Depo/sevkiyatUtils.js'
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react'
import { supabase, createPasswordChangeClient } from './supabaseClient'
import { cikisiDogrula } from './components/cikisDogrulama.js'
import { B5_AKTIF, b5Rpc } from './components/bigbagB5.js'
import useYetkiler from './modules/Yetki/useYetkiler.js'
import { useHammaddeYetki } from './modules/Hammadde/hammaddeService.js'
import { useForkliftYetki } from './modules/Forklift/forkliftService.js'
const ForkliftPage = lazy(() => import('./modules/Forklift/ForkliftPage.jsx'))
const HammaddePage = lazy(() => import('./modules/Hammadde/HammaddePage.jsx'))
import { uretimIsEmirleriniGetir, uretimIsEmriAra } from './modules/Uretim/uretimService.js'
const BakimPage = lazy(() => import('./modules/Bakim/BakimPage.jsx'))
const AritmaPage = lazy(() => import('./modules/Aritma/AritmaPage.jsx'))
const ForkliftArsiv = lazy(() => import('./modules/Forklift/ForkliftArsiv.jsx'))
const FormlarPage = lazy(() => import('./formlar/FormlarPage.jsx'))
const OnayMerkezi = lazy(() => import('./modules/Onay/OnayMerkezi.jsx'))
const IkPage = lazy(() => import('./modules/IK/IkPage.jsx'))
const KysFormPage = lazy(() => import('./modules/KysForm/KysFormPage.jsx'))
const KabulEtiketiPanel = lazy(() => import('./modules/Hammadde/KabulEtiketiPanel.jsx'))
const IadePanel = lazy(() => import('./modules/Depo/IadePanel.jsx'))
const DuyuruArsivPage = lazy(() => import('./modules/Duyuru/DuyuruPage.jsx'))
const BigBagDolumFormlari = lazy(() => import('./modules/BigBagForm/BigBagDolumFormlari.jsx'))
const AritmaArsiv = lazy(() => import('./modules/Aritma/AritmaPage.jsx').then(m => ({ default: m.AritmaArsiv })))
const AyristirmaPage = lazy(() => import('./modules/Ayristirma/AyristirmaPage.jsx'))
const UretimPage = lazy(() => import('./modules/Uretim/UretimPage.jsx'))
const MerkeziArsivKayitlari = lazy(() => import('./components/MerkeziArsivKayitlari.jsx'))
const DepoPage = lazy(() => import('./modules/Depo/DepoPage.jsx'))
const IstekPage = lazy(() => import('./modules/Istek/IstekPage.jsx'))
const UygunsuzlukPage = lazy(() => import('./modules/Uygunsuzluk/UygunsuzlukPage.jsx'))
const IadeSayfasi = lazy(() => import('./modules/Depo/IadeSayfasi.jsx'))
const KalitePage = lazy(() => import('./modules/Kalite/KalitePage.jsx'))
const IsgPage = lazy(() => import('./modules/Isg/IsgPage.jsx'))
const SevkiyatOnaySayfasi = lazy(() => import('./modules/Depo/SevkiyatOnaySayfasi.jsx'))
const CanliAkis = lazy(() => import('./modules/CanliAkis/CanliAkis.jsx'))
const VardiyaBelgeArsivi = lazy(() => import('./modules/VardiyaBelge/VardiyaBelgeArsivi.jsx'))
const VardiyaPage = lazy(() => import('./modules/Vardiya/VardiyaPage.jsx'))
const YetkiPage = lazy(() => import('./modules/Yetki/YetkiPage.jsx'))
import { bigbagKaydiEkle, bigbagKaydiGuncelle, bigbagKaydiSil, bigbagKayitlariniGetir, bigbagNumunesiniGetir, bigbagAnalizGorseliniGetir, bigbagDetayiniGuncelle, sevkiyatListeleriniGetir as sevkiyatListeleriniGetirServis, sevkiyatListesiEkle as sevkiyatListesiEkleServis, sevkiyatFormuKaydet as sevkiyatFormuKaydetServis, gunlukIsEmirleriniGetir as gunlukIsEmirleriniGetirServis, gunlukIsEmriEkle as gunlukIsEmriEkleServis, gunlukIsEmriSil as gunlukIsEmriSilServis, gunlukIsEmirleriniTemizle as gunlukIsEmirleriniTemizleServis } from './modules/Depo/depoService.js'
import { gorselDataUrl } from './modules/Depo/gorselUtils.js'
import { uretimKoduAyarla, sonrakiBolge } from './modules/Depo/depoHaritasi.js'
import { emirFiltreleri } from './components/filtreKurallari.js'
import { numuneYukle, numuneGoster } from './components/numuneStorage.js'
import { rLdpeKodNormalizeEt, rLdpeKayitMi, sayisalDegerCikar, gecmisDizisiAl, yeniGecmisKaydiOlustur, yerelTarihStr, urunRengiGetir } from './modules/Depo/depoUtils.js'
import { formUstBilgi } from './formlar/formUstBilgi.js'



// Ayrı görseli olmayan arşiv türleri (dosya yoksa kart görseli kırık görünüyordu).
const ARSIV_IKON={'KYS.FR.012':'kabul_etiketi',uyg_arsiv:'uyg_arsiv','KYS.FR.006':'uygun_olmayan','KYS.FR.014':'numune','KYS.FR.020':'kontrol_onay','KYS.FR.035':'satin_alma','KYS.FR.036':'durum_bildirim','İK.FR.048':'sikayet','İSG.FR.005':'is_kazasi','İSG.FR.007':'ramak_kala',iade_arsiv:'iade',izin_arsiv:'izin',duyuru_arsiv:'duyuru',ayristirma_makina:'ayristirma'}
const ARSIV_TUMU_ROLLER=['vardiya_amiri','kalite','vardiya_izleme','vardiya_sevkiyat','bakim_sefi','aritma_sefi','depo_lojistik','sistem_sahibi']
const ARSIV_TON=['koyu','turuncu','nane','seftali','acik','krem','turkuaz','amber','koyu','somon','acik','mavi']

export default function App() {
  const [bigbagSaat, setBigbagSaat] = useState(() => Date.now())
  const bugunTarih = yerelTarihStr(new Date(bigbagSaat))
  useEffect(() => {
    const timer = setInterval(() => setBigbagSaat(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const bigbagUretimGunu = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(bigbagSaat - 8 * 60 * 60 * 1000))

  const [anaBolum, setAnaBolum] = useState(null)
  const [arsivMenu, setArsivMenu] = useState(false)
  const [formlarAcik, setFormlarAcik] = useState(false)
  const [onayAcik, setOnayAcik] = useState(false)
  const [ikAcik, setIkAcik] = useState(false)
  const [ikSayi, setIkSayi] = useState(0)
  const [uygAcik, setUygAcik] = useState(false)
  const [kaliteAcik, setKaliteAcik] = useState(false)
  const [uygSayi, setUygSayi] = useState(0)
  const [mkkSayi, setMkkSayi] = useState(0)
  const [onaySayi, setOnaySayi] = useState(null)
  const [arsivHedef, setArsivHedef] = useState(null)

  const [oturum, setOturum] = useState(null)
  const cikisKilidi = useRef(false)
  const [cikisBekliyor, setCikisBekliyor] = useState(false)
  const [bildirimSayfasi, setBildirimSayfasi] = useState(null)
  const bildirimler = useArizaBildirimleri(oturum?.user?.id)
  function bildirimMerkeziAc() {
    if (!oturum?.user?.id) return
    setBildirimSayfasi(oturum.user.id)
    bildirimler.yenile()
    window.scrollTo(0,0)
  }
  function bildirimMerkeziKapat() {
    setBildirimSayfasi(null)
    window.scrollTo(0,0)
  }
  const { izinler: yetkiler, rol, hazir: yetkilerHazir, bolumler, hata: yetkiHatasi, ozet: yetkiOzeti } = useYetkiler(oturum?.user?.id)
  const operasyonAcik = Boolean(oturum && yetkilerHazir && bolumler.some(b => !['istek', 'yetki'].includes(b)))
  const hammaddeYetki = useHammaddeYetki(oturum?.user?.id)
  const forkliftYetki = useForkliftYetki(oturum?.user?.id)
  const [vardiyaMenu, setVardiyaMenu] = useState(null)
  useEffect(() => {
    const uid = oturum?.user?.id
    let aktif = true
    if (uid) supabase.rpc('csr_15_vardiya_plan_menu').then(({data,error})=>{if(aktif)setVardiyaMenu({uid,acik:!error && data===true})}).catch(()=>{if(aktif)setVardiyaMenu({uid,acik:false})})
    return ()=>{aktif=false}
  },[oturum?.user?.id])
  const vardiyaAcik = Boolean(oturum?.user?.id && vardiyaMenu?.uid===oturum.user.id && vardiyaMenu.acik)
  // Onay Bekleyenler kartı: vardiya amiri ve depo şefi görür; BigBag formu yetkisi sunucuda (csr_bbf_liste) ayrıca denetlenir.
  const onayKartGorunur = Boolean(oturum?.user?.id && yetkilerHazir && ['vardiya_amiri','depo_sefi'].includes(rol))
  useEffect(() => {
    let aktif = true
    if (onayKartGorunur && !anaBolum && !onayAcik) import('./modules/Onay/onaySayaci.js').then(m => m.onaySayaci(rol)).then(n => { if (aktif) setOnaySayi(n) }).catch(() => {})
    return () => { aktif = false }
  }, [onayKartGorunur, rol, anaBolum, onayAcik])
  // İnsan Kaynakları kartı: giriş yapan herkes (kendi izin talebi). Onaycı rollere bekleyen izin sayısı.
  const ikKartGorunur = Boolean(oturum?.user?.id && yetkilerHazir && rol)
  const izinOnaycisi = ['bakim_sefi','aritma_sefi','vardiya_amiri','vardiya_izleme','vardiya_sevkiyat','insan_kaynaklari'].includes(rol)
  useEffect(() => {
    let aktif = true
    if (izinOnaycisi && !anaBolum && !ikAcik) supabase.rpc('csr_izin_listesi', { p_mod: 'ONAY' }).then(({ data, error }) => { if (aktif) setIkSayi(!error && Array.isArray(data) ? data.length : 0) }).catch(() => {})
    return () => { aktif = false }
  }, [izinOnaycisi, anaBolum, ikAcik])
  // Uygunsuzluk (KYS.FR.010): amire onay, kaliteye değerlendirme bekleyen sayısı (İstek kartında gösterilir).
  const uygOnaycisi = Boolean(oturum?.user?.id && yetkilerHazir && ['vardiya_amiri','kalite','vardiya_sevkiyat','vardiya_izleme','bakim_sefi','aritma_sefi'].includes(rol))
  useEffect(() => {
    let aktif = true
    if (uygOnaycisi && !anaBolum && !uygAcik && !kaliteAcik) supabase.rpc('csr_uyg_listesi', { p_mod: 'BEKLEYEN' }).then(({ data, error }) => { if (aktif) setUygSayi(!error && Array.isArray(data) ? data.length : 0) }).catch(() => {})
    return () => { aktif = false }
  }, [uygOnaycisi, anaBolum, uygAcik, kaliteAcik])
  // BigBag iadeleri (V8I): depo şefi / vardiya amiri iade alır, kalite karar verir. API yoksa kart gizli kalır.
  const iadeRol = Boolean(oturum?.user?.id && yetkilerHazir && ['depo_sefi','vardiya_amiri','kalite'].includes(rol))
  const [iadeAcik, setIadeAcik] = useState(false)
  const [iadeDurum, setIadeDurum] = useState(null)
  useEffect(() => {
    let aktif = true
    if (!iadeRol) { setIadeDurum(null); return }
    if ((!anaBolum || anaBolum === 'depo') && !iadeAcik && !kaliteAcik) supabase.rpc('csr_iade_api', { p_islem: 'yetki', p_veri: {} }).then(({ data, error }) => { if (aktif) setIadeDurum(!error && data && (data.kabul || data.karar) ? data : null) }).catch(() => { if (aktif) setIadeDurum(null) })
    return () => { aktif = false }
  }, [iadeRol, anaBolum, iadeAcik, kaliteAcik])
  // İSG kartı (İSG.FR.005 iş kazası): dolduran/onaylayan rollerine görünür. SQL 21 yoksa kart gizli.
  const [isgAcik, setIsgAcik] = useState(false)
  const [isgYetki, setIsgYetki] = useState(null)
  useEffect(() => {
    let aktif = true
    if (!oturum?.user?.id || !yetkilerHazir) { setIsgYetki(null); return }
    if (!anaBolum && !isgAcik) supabase.rpc('csr_kys_form_profil').then(({ data, error }) => { if (aktif) setIsgYetki(!error && data && (data.rk_olustur || data.isg_olustur || data.isg_onay) ? data : null) }).catch(() => { if (aktif) setIsgYetki(null) })
    return () => { aktif = false }
  }, [oturum?.user?.id, yetkilerHazir, anaBolum, isgAcik])
  // Kalite kartı: Uygunsuzluk Formu (İstek'i görebilen herkes + amir/kalite) ve iade kalite kararı.
  const kaliteKartGorunur = Boolean(oturum?.user?.id && yetkilerHazir && (bolumler.includes('istek') || uygOnaycisi || iadeDurum?.karar))
  const iadeSayi = iadeDurum ? Number((iadeDurum.karar ? iadeDurum.bekleyen : iadeDurum.aksiyon) || 0) : 0
  // Sevkiyat formu Kalite onayı (V8J): kalite + üst yönetim onaylar, onaydan sonra stok düşer. API yoksa kart gizli.
  const sevkOnayRol = Boolean(oturum?.user?.id && yetkilerHazir && ['kalite','vardiya_izleme','vardiya_sevkiyat'].includes(rol))
  const [sevkOnayAcik, setSevkOnayAcik] = useState(false)
  const [sevkOnayDurum, setSevkOnayDurum] = useState(null)
  useEffect(() => {
    let aktif = true
    if (!sevkOnayRol) { setSevkOnayDurum(null); return }
    if (!anaBolum && !sevkOnayAcik) supabase.rpc('csr_sevkiyat_onay_api', { p_islem: 'yetki', p_veri: {} }).then(({ data, error }) => { if (aktif) setSevkOnayDurum(!error && data?.onay ? data : null) }).catch(() => { if (aktif) setSevkOnayDurum(null) })
    return () => { aktif = false }
  }, [sevkOnayRol, anaBolum, sevkOnayAcik])
  // Vardiya belgeleri (V8N): onay "Onay Bekleyenler" sayfasında; arşivi okuyabilen roller.
  const vbOkurRol = Boolean(oturum?.user?.id && yetkilerHazir && ['vardiya_amiri','depo_sefi','kalite','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'].includes(rol))
  // Canlı akış (V8O): yönetim + amirler; aynı roller vardiya belgeleri arşivini okur.
  const [canliAcik, setCanliAcik] = useState(false)
  // Mal kabul kalite onayı (V8G8): kalite rolüne Hammadde kartında bekleyen sayısı.
  const mkkKalite = Boolean(oturum?.user?.id && yetkilerHazir && rol === 'kalite')
  useEffect(() => {
    let aktif = true
    if (mkkKalite && !anaBolum) supabase.rpc('csr_mkk_liste', { p_mod: 'BEKLEYEN' }).then(({ data, error }) => { if (aktif) setMkkSayi(!error && Array.isArray(data) ? data.length : 0) }).catch(() => {})
    return () => { aktif = false }
  }, [mkkKalite, anaBolum])
  const bolumAcik = (b) => Boolean(yetkilerHazir && (b === 'aritma' ? Boolean(oturum?.user?.id && (rol === 'sistem_sahibi' && yetkiler.includes('rol_yonet') || bolumler.includes('aritma') && ['aritma_operatoru','aritma_sefi'].includes(rol))) : b === 'vardiya' ? vardiyaAcik : b === 'hammadde' ? hammaddeYetki?.menu : b === 'forklift' ? forkliftYetki?.menu : bolumler.includes(b)))
  const kartGorunur = (b) => b === 'aritma' ? bolumAcik(b) : (!oturum || bolumAcik(b))
  const [oturumKontrolEdildi, setOturumKontrolEdildi] = useState(false)
  const [girisModalAcik, setGirisModalAcik] = useState(false)
  const [girisEmail, setGirisEmail] = useState('')
  const [girisSifre, setGirisSifre] = useState('')
  const [girisYukleniyor, setGirisYukleniyor] = useState(false)
  const [girisHatasi, setGirisHatasi] = useBildirimState('')
  const [sifreDegistirModu, setSifreDegistirModu] = useState(false)
  const [yeniSifre, setYeniSifre] = useState('')
  const [yeniSifreTekrar, setYeniSifreTekrar] = useState('')
  const [girisBilgisi, setGirisBilgisi] = useState('')

  const [kayitlar, setKayitlar] = useState([])
  const [sekme, setSekme] = useState('dashboard')
  const [seciliListeFiltre, setSeciliListeFiltre] = useState(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [arama, setArama] = useState('')
  const [seciliEtiket, setSeciliEtiket] = useState(null)
  const [detayKayit, setDetayKayit] = useState(null)
  const [numuneTekrar, setNumuneTekrar] = useState(0)
  const [buyukGorsel, setBuyukGorsel] = useState(null)
  const [manuelCsrArama, setManuelCsrArama] = useState('')

  const [hizliSayimModu, setHizliSayimModu] = useState(false)
  const [qrSayimModu, setQrSayimModu] = useState(false)
  const [sonSayimBildirimi, setSonSayimBildirimi] = useBildirimState('')

  const [seciliSevkiyatIdler, setSeciliSevkiyatIdler] = useState([])
  const [sevkiyatModalAcik, setSevkiyatModalAcik] = useState(false)
  const [sevkiyatMusteriNotu, setSevkiyatMusteriNotu] = useState('')
  const [sevkiyatAracPlaka, setSevkiyatAracPlaka] = useState('')
  const [sevkiyatNot, setSevkiyatNot] = useState('')
  const [kopyalandiBilgi, setKopyalandiBilgi] = useState(false)
  const [listeKayitDurumu, setListeKayitDurumu] = useState(null)
  const listeKayitKilidi = useRef(false)
  const [kayitliSevkiyatListeleri, setKayitliSevkiyatListeleri] = useState([])

  const [sevkiyatFormu, setSevkiyatFormu] = useState(() => bosSevkiyatFormuOlustur(bugunTarih))
  const [sevkiyatKaydediliyor, setSevkiyatKaydediliyor] = useState(false)
  const [sevkiyatMesaji, setSevkiyatMesaji] = useBildirimState('')
  const [seciliHazirListeId, setSeciliHazirListeId] = useState('')
  const [formTekliCsrEkle, setFormTekliCsrEkle] = useState('')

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
  const [geriAlmaKayit, setGeriAlmaKayit] = useState(null)
  const [geriAlmaGerekce, setGeriAlmaGerekce] = useState('')
  const [geriAlmaBekliyor, setGeriAlmaBekliyor] = useState(false)
  const geriAlmaKilit = useRef(false)
  const [modalMusteri, setModalMusteri] = useState('')
  const [modalSatisTarihi, setModalSatisTarihi] = useState(bugunTarih)

  const [uretimTarihi, setUretimTarihi] = useState(bigbagUretimGunu)
  useEffect(() => {
    setUretimTarihi(bigbagUretimGunu)
  }, [bigbagUretimGunu])
  const [bigbagNo, setBigbagNo] = useState('')
  const [miktar, setMiktar] = useState('')
  const [urunKodu, setUrunKodu] = useState('r-LDPE 1000')
  const [backFlushFiltre, setBackFlushFiltre] = useState('')
  const [lazerFiltre, setLazerFiltre] = useState('')
  const [filtreMesaj, setFiltreMesaj] = useState('')
  const [hatSecimi, setHatSecimi] = useState('1.YIKAMA 1.EXTRUDER')
  const [durum, setDurum] = useState('DEPO SEVK')
  const [musteri, setMusteri] = useState('')
  const [satisTarihi, setSatisTarihi] = useState(bugunTarih)
  const [sayimDurumu, setSayimDurumu] = useState('Sayılmadı')
  const [bigbagBolgesi, setBigbagBolgesi] = useState('')
  const [isEmri, setIsEmri] = useState('')
  // Depodaki hazir BigBag (eski stok) girisi: gunluk is emri listesi kullanilmaz, is emri elle yazilir.
  const [eskiStokModu, setEskiStokModu] = useState(false)
  const [eskiIsEmri, setEskiIsEmri] = useState('')
  const [manuelIsEmriMesaj, setManuelIsEmriMesaj] = useBildirimState('')
  const [gunlukIsEmirleri, setGunlukIsEmirleri] = useState([])
  const [gunlukIsEmriYukleniyor, setGunlukIsEmriYukleniyor] = useState(false)
  const gunlukIsEmriIstekNo = useRef(0)
  const [kaynak, setKaynak] = useState('HOMOJENİZASYON SİLOSU')
  const [numuneGorsel, setNumuneGorsel] = useState('')
  const [numuneDosya, setNumuneDosya] = useState(null)
  const yeniBigBagKilit = useRef(false), detayBigBagKilit = useRef(false)
  const [yeniBigBagKaydediliyor,setYeniBigBagKaydediliyor]=useState(false)
  const [detayBigBagKaydediliyor,setDetayBigBagKaydediliyor]=useState(false)
  function numuneTemizle(){setNumuneGorsel('');setNumuneDosya(null)}
  const [referansSeri, setReferansSeri] = useState('')

  const aktifEmail = (oturum?.user?.email || '').trim().toLowerCase()
  const o = yetkiOzeti || {}
  const tam = k => o[k] === 'Tüm yetkiler'
  const evet = k => tam(k) || o[k] === 'Evet'
  const gunlukIsEmriUid = oturum?.user?.id
  const numuneUidRef=useRef(gunlukIsEmriUid);numuneUidRef.current=gunlukIsEmriUid
  useEffect(()=>{numuneTemizle();setBuyukGorsel(null)},[gunlukIsEmriUid])
  const depoIzin = {
    gunlukOku: ["f64098e8-ab1a-4500-9b50-e867b80567ea", "3d563e47-49f5-4738-871f-e27dcf6f3716", "4386e538-4117-4e88-bed9-cf9e39f63ed7", "03233228-e589-4c92-a369-ec340ae7ff4d", "ec343d03-cdb8-4bbd-b669-9bcc83ddbc02", "46b96ea8-e258-46eb-afcf-3e9a69bf3a49", "43ab5cb0-fb33-46ca-b707-549d7d338c31", "141838d1-505d-4a42-ba13-2636696e25e1", "4f46059c-ad0d-4436-a427-ca6909820d64", "744f2732-48ce-48ff-9580-c280507fcc10", "6b295e4d-585c-441f-acfb-d9f6b4484375", "6b3e8cf4-f871-400d-b394-55dbbc792cc9", "1d17a3a7-f4b6-4ae1-8aed-8741c2cb2675", "56def887-4840-400a-9815-cefc09e6687d"].includes(gunlukIsEmriUid),
    gunlukEkle: ["f64098e8-ab1a-4500-9b50-e867b80567ea", "3d563e47-49f5-4738-871f-e27dcf6f3716", "4386e538-4117-4e88-bed9-cf9e39f63ed7", "03233228-e589-4c92-a369-ec340ae7ff4d", "ec343d03-cdb8-4bbd-b669-9bcc83ddbc02", "46b96ea8-e258-46eb-afcf-3e9a69bf3a49", "43ab5cb0-fb33-46ca-b707-549d7d338c31", "141838d1-505d-4a42-ba13-2636696e25e1", "4f46059c-ad0d-4436-a427-ca6909820d64"].includes(gunlukIsEmriUid),
    gunlukSil: ["f64098e8-ab1a-4500-9b50-e867b80567ea", "3d563e47-49f5-4738-871f-e27dcf6f3716", "4386e538-4117-4e88-bed9-cf9e39f63ed7", "03233228-e589-4c92-a369-ec340ae7ff4d"].includes(gunlukIsEmriUid),
    gunlukTemizle: ["f64098e8-ab1a-4500-9b50-e867b80567ea", "3d563e47-49f5-4738-871f-e27dcf6f3716", "4386e538-4117-4e88-bed9-cf9e39f63ed7", "03233228-e589-4c92-a369-ec340ae7ff4d", "ec343d03-cdb8-4bbd-b669-9bcc83ddbc02"].includes(gunlukIsEmriUid),
    liste: tam('Depo liste / özet') || o['Depo liste / özet'] === 'Tümü',
    ekle: evet('BigBag ekleme'),
    genel: evet('BigBag düzenleme') || o['BigBag düzenleme'] === 'Tüm sayılan alanlar',
    sinirli: o['BigBag düzenleme'] === 'Kilo, ürün, bölge; fotoğraf',
    foto: o['BigBag düzenleme'] === 'Yalnız numune fotoğrafı / analiz',
    sayim: tam('Sayım') || o['Sayım'] === 'Manuel + QR',
    qrSayim: tam('Sayım') || ['Manuel + QR','Yalnız QR'].includes(o['Sayım']),
    etiket: ['Tüm yetkiler','İlk + tekrar','Yazdır','Yalnız gör'].includes(o['Etiket']),
    yazdir: ['Tüm yetkiler','İlk + tekrar','Yazdır'].includes(o['Etiket']),
    sat: tam('Stok çıkışı') || ['Satıldı','Satıldı + Agromelden Besleme'].includes(o['Stok çıkışı']),
    agro: tam('Stok çıkışı') || ['Agromelden Besleme','Satıldı + Agromelden Besleme'].includes(o['Stok çıkışı']),
    sevkOku: typeof o['Sevkiyat listesi'] === 'string' && o['Sevkiyat listesi'] !== 'Kapalı',
    sevkEkle: tam('Sevkiyat listesi') || (o['Sevkiyat listesi'] || '').startsWith('Oluştur'),
    sevkForm: tam('Sevkiyat listesi') || (o['Sevkiyat listesi'] || '').startsWith('Oluştur') || (o['Sevkiyat listesi'] || '').startsWith('Hazır liste'),
    sil: evet('Kalıcı silme'),
    lab: tam('MFI/kül düzenleme') || o['MFI/kül düzenleme'] === 'Tüm erişilen analizler'
  }
  depoIzin.qr = depoIzin.liste || depoIzin.ekle || depoIzin.qrSayim || o['Depo liste / özet'] === 'Liste kapalı; tekil QR/CSR'
  depoIzin.detay = depoIzin.genel || depoIzin.sinirli || depoIzin.foto || depoIzin.lab || depoIzin.sayim || depoIzin.sat || depoIzin.agro
  const [ayrPilotArsiv, setAyrPilotArsiv] = useState(null)
  const ayrPilotAcik = import.meta.env.VITE_CSR_AYR_PILOT === '1'
  const ayrPilotUid = oturum?.user?.id
  useEffect(()=>{let active=true;setAyrPilotArsiv(null);if(!ayrPilotAcik||!ayrPilotUid)return;supabase.rpc('csr_ayr_pilot_durum').then(({data,error})=>{if(active&&!error)setAyrPilotArsiv({uid:ayrPilotUid,...data})});return()=>{active=false}},[ayrPilotAcik,ayrPilotUid])
  const ayrArsivProfil = ayrPilotArsiv?.uid===ayrPilotUid ? ayrPilotArsiv : null
  const arsivSecenekleri = []
  // SQL 26: bu roller Dijital Arşiv'deki her klasörü salt okunur görür (sunucu: public.csr_arsiv_tumu()).
  const arsivTumu = ARSIV_TUMU_ROLLER.includes(rol)
  const uretimFormGor = ['Tüm yetkiler','Yeni kayıt; düzenleme yok','Yeni + tüm kayıtları düzenle','Görüntüleme'].includes(o['Üretim formları'])
  const uretimGecmisGor = ['Tüm yetkiler','Tüm vardiyalar','Tüm kayıtlar'].includes(o['Üretim geçmişi'])
  if (arsivTumu || (bolumAcik('uretim') && uretimFormGor && uretimGecmisGor)) {
    arsivSecenekleri.push(['uretim','uretim_kayit','Üretim kayıtları'],['uretim','makina_kullanim','Makine kullanım kayıtları'],['uretim','hat_kontrol','Hat kontrol kayıtları'])
  }
  if (arsivTumu) arsivSecenekleri.push(['ayristirma','ayristirma','Ayrıştırma kayıtları'])
  else if (bolumAcik('ayristirma') && ['Tüm yetkiler','Tüm kayıtları gör/düzelt','Görüntüleme'].includes(o['Ayrıştırma'])) {
    if (!ayrPilotAcik) arsivSecenekleri.push(['ayristirma','ayristirma','Ayrıştırma kayıtları'])
    else if (ayrArsivProfil && ayrArsivProfil.rol!=='ayristirma_operatoru') {
      // Çizelge + makina formları tek kart; içeride sekmeli (AyristirmaPilot > AyrArsiv).
      arsivSecenekleri.push(['ayristirma','ayristirma','Ayrıştırma kayıtları'])
    }
  }
  if (arsivTumu || (bolumAcik('uretim') && ['Tüm yetkiler','Oluştur + düzenle','Görüntüleme'].includes(o['İş emri']))) arsivSecenekleri.push(['uretim','is_emri','İş emri kayıtları'])
  if (arsivTumu || (bolumAcik('depo') && depoIzin.sevkOku)) arsivSecenekleri.push(['depo','sevkiyat','Sevkiyat listeleri'],['depo','sevkiyat_form','Sevkiyat formları'])
  if (arsivTumu || (bolumAcik('bakim') && bakimEkipUyesi(oturum?.user, yetkiOzeti, rol))) arsivSecenekleri.push(['bakim','arsiv','Kapanan arızalar'],['bakim','gunluk_arsiv','Günlük bakım kayıtları'])
  if (bolumAcik('bakim')) arsivSecenekleri.push(['bakim','kendi_arsiv','Kapanan arıza bildirimlerim'])
  if (arsivTumu || (bolumAcik('istek') && yetkiler.includes('istek_oku'))) arsivSecenekleri.push(['istek','istek_arsiv','Sonuçlanan başvurular'])
  // Arıtma: şef ve sistem sahibi (yönetici) onaylı kayıtları salt okunur görür; operatör görmez (bugünkü erişimle aynı).
  if (arsivTumu || (bolumAcik('aritma') && rol !== 'aritma_operatoru')) arsivSecenekleri.push(['aritma','aritma_arsiv','Arıtma kayıtları'])
  // Forklift: amirin onayladığı vardiya kontrol formları (yetki sunucuda csr_15_forklift_kontrol_listesi ARSIV ile aynı).
  if (arsivTumu || ['vardiya_amiri','bakim_sefi','vardiya_izleme','vardiya_sevkiyat','sistem_sahibi'].includes(rol)) arsivSecenekleri.push(['forklift','forklift_kontrol','Forklift kontrol formları'])
  // BigBag dolum formları (ÜRT.FR.014/015): onaylayabilenler arşivde de görür (yetki sunucuda csr_bbf_liste).
  if (arsivTumu || ['vardiya_amiri','depo_sefi'].includes(rol)) arsivSecenekleri.push(['bigbag_form','bigbag_dolum','BigBag dolum formları'])
  // Vardiya belgeleri (V8N): amir/depo şefi onaylı vardiya formları (yetki sunucuda csr_vardiya_belge_api).
  if (arsivTumu || vbOkurRol) arsivSecenekleri.push(['vardiya_belge','vardiya_belgeleri','Vardiya belgeleri'])
  // Kalite / İK / İSG formları: her form için ayrı klasör; içerik sunucu yetkisine göre (TUMU ya da yalnız kendi formları), yalnız sonuçlanmış kayıtlar.
  if (oturum?.user?.id) {
    const kp = isgYetki
    if (arsivTumu || (bolumAcik('hammadde') && hammaddeYetki)) arsivSecenekleri.push(['hammadde','mal_kabul','Mal kabul kayıtları'])
    if (arsivTumu || (kp && (kp.fr012_olustur || kp.fr012_onay))) arsivSecenekleri.push(['kys','KYS.FR.012','Hammadde kabul etiketleri (KYS.FR.012)'])
    arsivSecenekleri.push(['uygunsuzluk','uyg_arsiv','Uygunsuzluk formları (KYS.FR.010)'])
    for (const [no, ad] of KYS_ARSIV) if (arsivTumu || kysArsivGorur(no, kp)) arsivSecenekleri.push(['kys', no, `${ad} (${no})`])
    if (arsivTumu || iadeDurum) arsivSecenekleri.push(['iade','iade_arsiv','BigBag iadeleri'])
    if (arsivTumu || ikKartGorunur) arsivSecenekleri.push(['ik','izin_arsiv','İzin talepleri (İK.FR.004)'])
    arsivSecenekleri.push(['duyuru','duyuru_arsiv','Duyurular (İDA.FR.001)'])
  }
  function arsiveGit(bolum, hedef) {
    if (!oturum || !arsivSecenekleri.some(([b,h])=>b===bolum && h===hedef)) return
    if (anaBolum && !arsivHedef && ['uretim','bakim','istek','ayristirma'].includes(anaBolum) && !window.confirm('Kaydedilmemiş form girişleri kapanabilir. Arşive geçilsin mi?')) return
    setArsivMenu(false)
    setArsivHedef(hedef)
    setFiltreMenuAcik(false)
    setAnaBolum(bolum)
    window.scrollTo(0,0)
  }
  function arsivMenuyeDon() {
    setArsivHedef(null)
    setAnaBolum(null)
    setArsivMenu(true)
    window.scrollTo(0,0)
  }
  function arsivdenSevkiyatDoldur(liste) {
    if (!bolumAcik('depo') || !depoIzin.sevkForm || !depoIzin.sevkOku) return
    setKayitliSevkiyatListeleri(prev => prev.some(l=>l.id===liste.id) ? prev : [liste,...prev])
    kayitliListedenSevkiyatFormunuDoldur(liste.id, liste)
    setArsivHedef(null)
    setArsivMenu(false)
    setSekme('sevkiyat')
    setAnaBolum('depo')
    window.scrollTo(0,0)
  }
  const labYetkisiVar = depoIzin.lab
  const sevkiyatYetkisiVar = depoIzin.sevkForm
  const depoGeriAlmaIzni = kayit => {
    const durum = kayit?.durum
    return ['SATILDI', 'AGROMELDEN BESLEME'].includes(durum) && (
      ['f64098e8-ab1a-4500-9b50-e867b80567ea','3d563e47-49f5-4738-871f-e27dcf6f3716','4386e538-4117-4e88-bed9-cf9e39f63ed7','03233228-e589-4c92-a369-ec340ae7ff4d','46b96ea8-e258-46eb-afcf-3e9a69bf3a49'].includes(gunlukIsEmriUid) ||
      (durum === 'SATILDI' && gunlukIsEmriUid === 'ec343d03-cdb8-4bbd-b669-9bcc83ddbc02')
    )
  }
  const depoDurumIzni = v => v === 'SATILDI' ? depoIzin.sat : v === 'AGROMELDEN BESLEME' ? depoIzin.agro : depoIzin.genel


  const [meltFlowIndex, setMeltFlowIndex] = useState('')
  const [kulOrani, setKulOrani] = useState('')
  const [aciklama, setAciklama] = useState('')

  const sadeceRLdpeKayitlar = useMemo(()=>kayitlar.filter(rLdpeKayitMi),[kayitlar])

  useEffect(() => {
    if (!yetkilerHazir) return
    const izinli = {dashboard: depoIzin.liste, harita: depoIzin.liste, iade: Boolean(iadeDurum), liste: depoIzin.liste, ekle: depoIzin.ekle, qr: depoIzin.qr, sevkiyat: depoIzin.sevkOku, silo: B5_AKTIF && depoIzin.liste, ara: B5_AKTIF && depoIzin.liste, teslim: B5_AKTIF, rapor: B5_AKTIF}
    if (!izinli[sekme]) setSekme(depoIzin.liste ? 'dashboard' : depoIzin.ekle ? 'ekle' : depoIzin.qr ? 'qr' : 'sevkiyat')
    if (!depoIzin.sayim) setHizliSayimModu(false)
    if (!depoIzin.qrSayim) setQrSayimModu(false)
  }, [yetkilerHazir, yetkiOzeti, sekme, iadeDurum])

  async function kayitliSevkiyatListeleriniGetir() {
    if (!depoIzin.sevkOku) { setKayitliSevkiyatListeleri([]); return false }
    const { data, error } = await sevkiyatListeleriniGetirServis()

    if (!error && Array.isArray(data)) {
      const dbFormatli = data.map(row => ({
        id: `db-${row.id}`,
        dbId: row.id,
        baslik: row.baslik || `${row.musteri || 'Müşteri Belirtilmedi'} (${(row.seri_nolar || []).length} BigBag)`,
        musteri: row.musteri || '',
        aracPlaka: row.arac_plaka || '',
        depoNotu: row.depo_notu || '',
        hazirlayan: row.hazirlayan || '',
        olusturmaZamani: row.created_at || new Date().toISOString(),
        seriNolar: Array.isArray(row.seri_nolar) ? row.seri_nolar : [],
        kalemler: Array.isArray(row.kalemler) ? row.kalemler : [],
        toplamKg: Number(row.toplam_kg || 0)
      }))

      setKayitliSevkiyatListeleri(dbFormatli)
    } else {
      setKayitliSevkiyatListeleri([])
      return false
    }
    return true
  }

  async function sevkiyatListesiniKaydet() {
    if (!depoIzin.sevkEkle) return
    if (!oturum || seciliSevkiyatKayitlari.length === 0 || listeKayitKilidi.current) return

    const seriNolar = seciliSevkiyatKayitlari.map(k => k.seri_no).filter(Boolean)
    const kalemler = seciliSevkiyatKayitlari.map(k => ({
      seri_no: k.seri_no,
      bigbag_no: k.bigbag_no,
      urun_kodu: rLdpeKodNormalizeEt(k.urun_kodu),
      is_emri: k.is_emri || '',
      uretim_tarihi: kayitTarihiniAl(k) || '',
      miktar: k.miktar || '',
      bigbag_bolgesi: k.bigbag_bolgesi || ''
    }))

    const baslik = `${sevkiyatMusteriNotu || 'Genel Sevkiyat'}${sevkiyatAracPlaka ? ` • ${sevkiyatAracPlaka}` : ''} (${seriNolar.length} BigBag - ${seciliSevkiyatToplamKg.toLocaleString('tr-TR')} kg)`

    listeKayitKilidi.current = true
    setListeKayitDurumu({ tur: 'bekliyor', mesaj: 'Sevkiyat listesi kaydediliyor…' })

    try {
      const { error } = await sevkiyatListesiEkleServis({
        baslik,
        musteri: sevkiyatMusteriNotu || null,
        arac_plaka: sevkiyatAracPlaka || null,
        depo_notu: sevkiyatNot || null,
        hazirlayan: aktifKullaniciAdi || aktifEmail || null,
        seri_nolar: seriNolar,
        kalemler,
        toplam_kg: seciliSevkiyatToplamKg
      })

      if (error) throw error

      const listeYenilendi = await kayitliSevkiyatListeleriniGetir().catch(() => false)
      if (listeYenilendi) {
        setListeKayitDurumu({ tur: 'basarili', mesaj: 'Sevkiyat listesi sunucuya kaydedildi.' })
      } else {
        setListeKayitDurumu({ tur: 'uyari', mesaj: 'Sevkiyat listesi sunucuya kaydedildi, ancak kayıtlı listeler yenilenemedi.' })
      }
    } catch (error) {
      setListeKayitDurumu({ tur: 'hata', mesaj: `Sevkiyat listesi kaydedilemedi: ${error.message || 'Bilinmeyen hata'}` })
    } finally {
      listeKayitKilidi.current = false
    }
  }
const [uretimIsEmirleri, setUretimIsEmirleri] = useState([])

  useEffect(() => {
    setUretimIsEmirleri([])
    if (!operasyonAcik) return
    let cancelled = false
    async function isEmirleriniGetir() {
      try {
        const { data, error } = await uretimIsEmirleriniGetir()
        if (cancelled) return
        if (!error && Array.isArray(data)) setUretimIsEmirleri(data)
        else if (import.meta.env.DEV) console.warn('İş emirleri okunamadı', error?.code)
      } catch (error) {
        if (!cancelled && import.meta.env.DEV) console.warn('İş emri bağlantı hatası', error?.name)
      }
    }
    isEmirleriniGetir()
    return () => { cancelled = true }
  }, [operasyonAcik, oturum?.user?.id])

  async function gunlukIsEmirleriniGetir() {
    const istekNo = ++gunlukIsEmriIstekNo.current
    if (!operasyonAcik || !depoIzin.gunlukOku) {
      setGunlukIsEmirleri([])
      setGunlukIsEmriYukleniyor(false)
      return
    }
    setGunlukIsEmriYukleniyor(true)
    const { data, error } = await gunlukIsEmirleriniGetirServis(bigbagUretimGunu)
    if (istekNo !== gunlukIsEmriIstekNo.current) return
    if (!error && Array.isArray(data)) setGunlukIsEmirleri(data)
    else if (error) { setGunlukIsEmirleri([]); console.warn('Günlük iş emirleri yüklenemedi:', error.message) }
    setGunlukIsEmriYukleniyor(false)
  }

  useEffect(() => {
    setGunlukIsEmirleri([])
    gunlukIsEmirleriniGetir()
    return () => { gunlukIsEmriIstekNo.current++ }
  }, [bigbagUretimGunu, operasyonAcik, gunlukIsEmriUid, depoIzin.gunlukOku])

  const gunlukEkleKilidi = useRef(false)
  async function gunlukIsEmriEkle() {
    if (gunlukEkleKilidi.current) return
    gunlukEkleKilidi.current = true
    try {
    if (!operasyonAcik || !depoIzin.gunlukEkle) { setManuelIsEmriMesaj('İş emri ekleme yetkiniz yok.'); return }
    const girilen = String(isEmri || '').trim().toUpperCase().replace(/[–—]/g, '-').replace(/\s+/g, '')
    const normalize = v => String(v || '').trim().toUpperCase().replace(/[–—]/g, '-').replace(/\s+/g, '')
    if (!girilen) { setManuelIsEmriMesaj('İş emri numarası yazın.'); return }
    let eslesen = (uretimIsEmirleri || []).find(ie => normalize(ie.is_emri_no) === girilen)
    if (!eslesen) {
      const { data, error } = await uretimIsEmriAra(girilen)
      if (error) {
        setManuelIsEmriMesaj(`Kaydedilemedi: ${error.code || ''} - ${error.message}`)
        return
      }
      if (!error && Array.isArray(data) && data.length) eslesen = data[0]
    }
    if (!eslesen) { setManuelIsEmriMesaj('Bu iş emri üretim kayıtlarında bulunamadı. Doğrulanmadığı için günlük listeye eklenmedi.'); return }
    const dogruNo = String(eslesen.is_emri_no || '').trim()
    if (gunlukIsEmirleri.some(x => normalize(x.is_emri_no) === normalize(dogruNo))) { setManuelIsEmriMesaj(`${dogruNo} zaten günlük listede.`); setIsEmri(''); return }
    const { error } = await gunlukIsEmriEkleServis(bigbagUretimGunu, dogruNo, aktifEmail)
    if (error) { setManuelIsEmriMesaj(`Kaydedilemedi: ${error.code || ''} ${error.message}`); return }
    setIsEmri('')
    setManuelIsEmriMesaj(`${dogruNo} doğrulandı ve günlük listeye eklendi.`)
    await gunlukIsEmirleriniGetir()
    } catch (e) { setManuelIsEmriMesaj(`Kaydedilemedi: ${e?.message || e}`) }
    finally { gunlukEkleKilidi.current = false }
  }

  async function gunlukIsEmriSil(id) {
    if (!operasyonAcik || !depoIzin.gunlukSil) { csrBildirim('Satır çıkarma yetkiniz yok.'); return }
    const { data, error } = await gunlukIsEmriSilServis(id, bigbagUretimGunu)
    if (error) { csrBildirim('İş emri silinemedi: ' + error.message); return }
    if (!data?.length) { csrBildirim('İş emri bulunamadı veya silme yetkiniz yok.'); await gunlukIsEmirleriniGetir(); return }
    await gunlukIsEmirleriniGetir()
  }

  async function gunlukIsEmirleriniTemizle() {
    if (!operasyonAcik || !depoIzin.gunlukTemizle) { csrBildirim('Liste temizleme yetkiniz yok.'); return }
    if (!window.confirm(`${bugunTarih} tarihli ortak iş emri listesi temizlensin mi? Bu işlem bugünün listesinde bulunan iş emirlerini kaldırır.`)) return
    const { error } = await gunlukIsEmirleriniTemizleServis(bigbagUretimGunu)
    if (error) { csrBildirim('Günlük liste temizlenemedi: ' + error.message); return }

    await gunlukIsEmirleriniGetir()
    setManuelIsEmriMesaj('Günlük iş emri listesi temizlendi. Yeni iş emirleri ekleyebilirsiniz.')
  }

  function isEmriLotuBul(isEmriNo) {
    // BigBag üzerinde birden fazla iş emri saklanabilir (virgül, noktalı virgül veya satır ayrımlı).
    const emirler = [...new Set(String(isEmriNo || '').split(/[;,\n]/).map(x => x.trim()).filter(Boolean))]
    if (!emirler.length) return ''
    const lotlar = emirler.flatMap(aranan => uretimIsEmirleri
      .filter(item => String(item.is_emri_no || '').trim().toLowerCase() === aranan.toLowerCase())
      .map(item => String(item.uretim_lot_no || '').trim())
      .filter(Boolean))
    return [...new Set(lotlar)].join(' / ')
  }
  function kayitliListedenSevkiyatFormunuDoldur(listeId, arsivListe) {
    setSeciliHazirListeId(listeId)
    if (!listeId) return

    const secilenListe = arsivListe || kayitliSevkiyatListeleri.find(l => l.id === listeId)
    if (!secilenListe) return

    const hedefSeriler = secilenListe.seriNolar?.length
      ? secilenListe.seriNolar
      : (secilenListe.kalemler || []).map(k => k.seri_no)

    const bulunanUrunKodlari = []

    const doldurulmusSatirlar = Array.from({ length: 22 }, (_, i) => {
      const seri = hedefSeriler[i]
      if (!seri) {
        return {
          siraNo: i + 1,
          urun: '',
          isEmri: '',
          lotNo: '',
          uretimDolumTarihi: '',
          bigBagNo: '',
          miktar: '',
          seriNo: ''
        }
      }

      const normSeri = csrKoduNormalizeEt(seri)
      const guncelKayit = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === normSeri)
      const yedekKalem = (secilenListe.kalemler || []).find(k => csrKoduNormalizeEt(k.seri_no) === normSeri)

      const kaynakObj = guncelKayit || yedekKalem || {}
      const urunAdi = rLdpeKodNormalizeEt(kaynakObj.urun_kodu) || ''
      if (urunAdi && !bulunanUrunKodlari.includes(urunAdi)) {
        bulunanUrunKodlari.push(urunAdi)
      }

      const tarihDegeri = guncelKayit
        ? kayitTarihiniAl(guncelKayit)
        : (yedekKalem?.uretim_tarihi || '')

      return {
        siraNo: i + 1,
        urun: urunAdi,
        isEmri: kaynakObj.is_emri || '',
        lotNo: isEmriLotuBul(kaynakObj.is_emri),
        uretimDolumTarihi: tarihDegeri,
        bigBagNo: kaynakObj.bigbag_no !== undefined && kaynakObj.bigbag_no !== null && kaynakObj.bigbag_no !== ''
          ? String(kaynakObj.bigbag_no)
          : '',
        miktar: kaynakObj.miktar !== undefined && kaynakObj.miktar !== null && kaynakObj.miktar !== ''
          ? String(kaynakObj.miktar)
          : '',
        // V8J: Kalite onayında stoktan düşecek BigBag'in CSR numarası
        seriNo: guncelKayit?.seri_no || normSeri
      }
    })

    setSevkiyatFormu(prev => ({
      ...prev,
      firma: secilenListe.musteri || prev.firma,
      aracPlaka: secilenListe.aracPlaka || prev.aracPlaka,
      urunKodu: bulunanUrunKodlari.join(' / ') || prev.urunKodu,
      aciklamalar: secilenListe.depoNotu || prev.aciklamalar,
      sevkiYapanPersonel: secilenListe.hazirlayan || prev.sevkiYapanPersonel,
      listeId: Number.isSafeInteger(Number(secilenListe.dbId)) ? Number(secilenListe.dbId) : null,
      satirlar: doldurulmusSatirlar
    }))

    const aktarilanAdet = Math.min(hedefSeriler.length, 22)
    setSevkiyatMesaji(
      `✓ "${secilenListe.baslik}" listesinden ${aktarilanAdet} adet BigBag bilgisi (CSR kimlik numaraları üzerinden) forma aktarıldı.`
    )
  }

  function tekliCsrIleFormaSatirEkle() {
    if (!formTekliCsrEkle.trim()) return
    const normSeri = csrKoduNormalizeEt(formTekliCsrEkle)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === normSeri)
    if (!bulunan) {
      csrBildirim(`${normSeri} kimlik numaralı BigBag kaydı bulunamadı!`)
      return
    }

    const bosIndex = sevkiyatFormu.satirlar.findIndex(
      s => !s.lotNo && !s.urun && !s.bigBagNo && !s.miktar
    )
    if (bosIndex === -1) {
      csrBildirim('Formdaki 22 satırın tamamı dolu!')
      return
    }

    const urunAdi = rLdpeKodNormalizeEt(bulunan.urun_kodu)
    setSevkiyatFormu(prev => {
      const yeniSatirlar = [...prev.satirlar]
      yeniSatirlar[bosIndex] = {
        ...yeniSatirlar[bosIndex],
        urun: urunAdi,
        isEmri: bulunan.is_emri || '',
        lotNo: bulunan.seri_no,
        uretimDolumTarihi: kayitTarihiniAl(bulunan) || '',
        bigBagNo: bulunan.bigbag_no ? String(bulunan.bigbag_no) : '',
        miktar: bulunan.miktar ? String(bulunan.miktar) : '',
        seriNo: bulunan.seri_no
      }
      return {
        ...prev,
        urunKodu: prev.urunKodu || urunAdi,
        satirlar: yeniSatirlar
      }
    })

    setFormTekliCsrEkle('')
    setSevkiyatMesaji(`✓ ${bulunan.seri_no} bilgileri ${bosIndex + 1}. satıra eklendi.`)
  }

  function sevkiyatSatirGuncelle(index, alan, deger) {
    if (!sevkiyatYetkisiVar) return
    setSevkiyatFormu(prev => {
      const yeniSatirlar = [...prev.satirlar]
      yeniSatirlar[index] = { ...yeniSatirlar[index], [alan]: deger }
      return { ...prev, satirlar: yeniSatirlar }
    })
  }

  function sevkiyatKontrolGuncelle(index, alan, deger) {
    if (!sevkiyatYetkisiVar) return
    setSevkiyatFormu(prev => {
      const yeniKontrol = [...prev.aracKontrol]
      yeniKontrol[index] = { ...yeniKontrol[index], [alan]: deger }
      return { ...prev, aracKontrol: yeniKontrol }
    })
  }

  async function sevkiyatFormunuKaydet(e) {
    e.preventDefault()
    if (!sevkiyatYetkisiVar || sevkiyatKaydediliyor) return
    // V8J: form Kalite onayına gider; onayda yalnız CSR numaralı satırlar stoktan düşer.
    const sorunlu = sevkiyatSatirSorunlari(sevkiyatFormu)
    if (sorunlu) { setSevkiyatMesaji(sorunlu); return }
    if (!window.confirm('Sevkiyat formu Kalite onayına gönderilecek. Stok, onaydan sonra düşer. Devam edilsin mi?')) return
    setSevkiyatKaydediliyor(true)
    setSevkiyatMesaji('')

    const { error } = await sevkiyatFormuKaydetServis({
      olusturan_email: aktifEmail,
      ...formUstBilgi('DPL.FR.004'),
      firma: sevkiyatFormu.firma.trim() || null,
      sevk_adresi: sevkiyatFormu.sevkAdresi.trim() || null,
      arac_plaka: sevkiyatFormu.aracPlaka.trim() || null,
      urun_kodu: sevkiyatFormu.urunKodu.trim() || null,
      tarih: sevkiyatFormu.tarih || bugunTarih,
      satirlar: sevkiyatFormu.satirlar,
      arac_kontrol: sevkiyatFormu.aracKontrol,
      aciklamalar: sevkiyatFormu.aciklamalar.trim() || null,
      sevki_yapan_personel: sevkiyatFormu.sevkiYapanPersonel.trim() || null,
      teslim_alan: sevkiyatFormu.teslimAlan.trim() || null,
      liste_id: sevkiyatFormu.listeId || null
    })

    setSevkiyatKaydediliyor(false)
    if (error) {
      setSevkiyatMesaji(`Form gönderilemedi: ${error.message}`)
    } else {
      setSevkiyatFormu(bosSevkiyatFormuOlustur(bugunTarih))
      setSeciliHazirListeId('')
      setSevkiyatMesaji('✓ Sevkiyat formu Kalite onayına gönderildi. Stok, Yıldız Hanım (veya üst yönetim) onayladıktan sonra düşer. Durumu Dijital Arşiv → Sevkiyat formları\'nda görebilirsiniz.')
    }
  }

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
        setBildirimSayfasi(null)
        setAnaBolum(null)
        setArsivMenu(false)
        setArsivHedef(null)
        setKayitlar([])
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (bolumAcik('depo')) {
      verileriGetir()
      kayitliSevkiyatListeleriniGetir()
    } else {
      setKayitlar([])
    }
  }, [yetkilerHazir, bolumler, oturum])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const okunanSeri = params.get('seri')
    if (okunanSeri && bolumAcik('depo') && sadeceRLdpeKayitlar.length > 0) {
      setAnaBolum('depo')
      // Telefon kamerasıyla okutulan etiket: BigBag bilgi kartı açılır (yeni giriş formu değil).
      if (depoIzin.qr) {
        const arananKod = csrKoduNormalizeEt(okunanSeri)
        const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)
        if (bulunan) setDetayKayit({ ...bulunan, urun_kodu: rLdpeKodNormalizeEt(bulunan.urun_kodu) })
        else csrBildirim(`${arananKod} sistemde bulunamadı.`)
      }
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [kayitlar, operasyonAcik])

  function bolumSec(hedefBolum) {
    if (!oturum) {
      setGirisHatasi('Depo ve Üretim ekranlarına erişmek için önce giriş yapmalısınız.')
      setGirisModalAcik(true)
      return
    }
    if (!bolumAcik(hedefBolum)) return
    setArsivHedef(null)
    setArsivMenu(false)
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
    }
    setGirisYukleniyor(false)
  }

  function sifreModunuDegistir(acik) {
    setSifreDegistirModu(acik)
    setGirisSifre('')
    setYeniSifre('')
    setYeniSifreTekrar('')
    setGirisHatasi('')
    setGirisBilgisi('')
  }

  async function sifreDegistir(e) {
    e.preventDefault()
    if (girisYukleniyor || oturum) return
    setGirisHatasi('')
    setGirisBilgisi('')
    if (yeniSifre.length < 8 || new TextEncoder().encode(yeniSifre).length > 72 || yeniSifre === girisSifre || yeniSifre !== yeniSifreTekrar) {
      setGirisHatasi('Yeni şifre en az 8 karakter olmalı, 72 baytı aşmamalı, mevcut şifreden farklı olmalı ve iki giriş eşleşmelidir.')
      return
    }
    setGirisYukleniyor(true)
    let client, authenticated = false, changed = false, revoked = false
    try {
      client = createPasswordChangeClient()
      const { data, error } = await client.auth.signInWithPassword({ email: girisEmail.trim(), password: girisSifre })
      if (error || !data.session) {
        setGirisHatasi('Mevcut e-posta veya şifre doğrulanamadı. Bilgilerinizi kontrol edip tekrar deneyin.')
        return
      }
      authenticated = true
      const { error: updateError } = await client.auth.updateUser({ password: yeniSifre, current_password: girisSifre })
      if (updateError) {
        setGirisHatasi('Şifre değiştirilemedi. Şifre güvenlik kurallarını veya yönetici ayarlarını kontrol edin.')
        return
      }
      changed = true
    } catch {
      setGirisHatasi('İşlem doğrulanamadı. Bağlantınızı kontrol edin; tekrar denemeden önce yeni şifreyle giriş yapmayı deneyin.')
    } finally {
      if (authenticated) {
        try {
          const { error } = await client.auth.signOut({ scope: changed ? 'global' : 'local' })
          revoked = !error
        } catch { /* No credentials are logged or persisted. */ }
      }
      setGirisSifre('')
      setYeniSifre('')
      setYeniSifreTekrar('')
      if (changed) {
        setSifreDegistirModu(false)
        setGirisBilgisi(revoked ? 'Şifreniz değiştirildi. Yeni şifrenizle giriş yapabilirsiniz.' : 'Şifreniz değiştirildi. Diğer oturumların kapatılması doğrulanamadı; yöneticinize bildirin.')
      }
      setGirisYukleniyor(false)
    }
  }

  async function cikisYap() {
    if (cikisKilidi.current || !window.confirm('Oturumdan çıkış yapmak istiyor musunuz?')) return
    cikisKilidi.current = true
    setCikisBekliyor(true)
    try {
      const sonuc = await cikisiDogrula(telefonBildiriminiKapat, () => supabase.auth.signOut())
      if (!sonuc.basarili) {
        csrBildirim('Çıkış doğrulanamadı. Bağlantınızı kontrol edip tekrar deneyin. Ortak cihazı bu durumda açık bırakmayın.')
        return
      }
      setOturum(null)
      setKayitlar([])
      setKayitliSevkiyatListeleri([])
      setDetayKayit(null)
      setSeciliEtiket(null)
      setSatisModaliKayit(null)
      setSeciliSevkiyatIdler([])
      setSevkiyatModalAcik(false)
      setHizliSayimModu(false)
      setQrSayimModu(false)
      setDurum('DEPO SEVK')
      setSayimDurumu('Sayılmadı')
      setSevkiyatFormu(bosSevkiyatFormuOlustur(bugunTarih))
      setAnaBolum(null)
      setArsivMenu(false)
      setArsivHedef(null)
      setGirisModalAcik(false)
      if (sonuc.bildirimHatasi) csrBildirim('Çıkış yapıldı. Telefon bildirimini kapatmak için cihaz ayarlarını kontrol edin.')
    } finally {
      cikisKilidi.current = false
      setCikisBekliyor(false)
    }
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
    let temiz = String(giris || '').trim().toUpperCase()
    if (temiz.includes('SERI=')) {
      try {
        const urlObj = new URL(String(giris).trim())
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
    if (!depoIzin.qrSayim) return
    if (!oturum) {
      setGirisModalAcik(true)
      csrBildirim('QR ile sayım yapmak için önce operatör girişi yapmalısınız!')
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

    const { error } = await bigbagKaydiGuncelle(bulunan.id, {
      sayim_durumu: 'Sayıldı',
      son_islem_yapan: yeniGecmisSatiri.kullanici,
      son_islem_zamani: yeniGecmisSatiri.zaman,
      islem_gecmisi: guncelGecmis
    })

    if (error) {
      setSonSayimBildirimi(`Hata (${arananKod}): ${error.message}`)
    } else {
      setSonSayimBildirimi(`✓ ${bulunan.seri_no} (${rLdpeKodNormalizeEt(bulunan.urun_kodu)} - ${bulunan.miktar} kg) SAYILDI olarak işaretlendi.`)
      await verileriGetir()
    }

    if (onResetScanner) onResetScanner()
  }

  function formuOtomatikDoldur(okunanMetin) {
    if (!depoIzin.qr) return
    const arananKod = csrKoduNormalizeEt(okunanMetin)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)
    if (!depoIzin.ekle) {
      if (bulunan) setDetayKayit({ ...bulunan, urun_kodu: rLdpeKodNormalizeEt(bulunan.urun_kodu) })
      else csrBildirim('BigBag bulunamadı.')
      return
    }
    setReferansSeri(arananKod)

    if (bulunan) {
      const normUrun = rLdpeKodNormalizeEt(bulunan.urun_kodu)
      setBigbagNo(String(Number(bulunan.bigbag_no || 0) + 1))
      setUrunKodu(URUN_KODLARI.includes(normUrun) ? normUrun : 'r-LDPE 1000')
      setHatSecimi(HAT_SECENEKLERI.includes(bulunan.hat_secimi) ? bulunan.hat_secimi : '1.YIKAMA 1.EXTRUDER')
      setBackFlushFiltre(bulunan.back_flush_filtre || '')
      setLazerFiltre(bulunan.lazer_filtre_elek || '')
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
    if (!depoIzin.qr || (mod === 'sayim' && !depoIzin.sayim) || (mod === 'kopyala' && !depoIzin.ekle)) return
    if (!manuelCsrArama.trim()) return csrBildirim('Lütfen CSR Kimlik Numarası giriniz (Örn: CSR0001 veya 1)')
    const arananKod = csrKoduNormalizeEt(manuelCsrArama)
    const bulunan = sadeceRLdpeKayitlar.find(k => k.seri_no?.toUpperCase() === arananKod)

    if (!bulunan) {
      return csrBildirim(`${arananKod} numaralı r-LDPE BigBag kaydı bulunamadı!`)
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

    async function qrOkuyucuyuBaslat() {
      try {
        const { Html5QrcodeScanner } = await import('html5-qrcode')
        if (!isMounted) return

        scanner = new Html5QrcodeScanner('qr-okuyucu', { fps: 10, qrbox: { width: 250, height: 250 } }, false)
        scanner.render(
          async (okunanMetin) => {
            if (!isMounted) return
            if (qrSayimModu) {
              try {
                await scanner.pause(true)
              } catch (e) { console.warn("CSR yerel işlem tamamlanamadı", e?.name || "Error") }
              await qrSayimIleIsaretle(okunanMetin, () => {
                setTimeout(() => {
                  if (isMounted && scanner) {
                    try {
                      scanner.resume()
                    } catch (e) { console.warn("CSR yerel işlem tamamlanamadı", e?.name || "Error") }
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
      } catch (hata) {
        console.error('QR okuyucu başlatılamadı:', hata)
      }
    }

    if (oturum && anaBolum === 'depo' && sekme === 'qr') {
      qrOkuyucuyuBaslat()
    }

    return () => {
      isMounted = false
      if (scanner) {
        scanner.clear().catch(() => {})
      }
    }
  }, [oturum, anaBolum, sekme, kayitlar, qrSayimModu, yetkiOzeti])

  async function verileriGetir() {
    setYukleniyor(true)
    try {
      const { data, error } = await bigbagKayitlariniGetir()
      if (error || !Array.isArray(data)) return false

      if (B5_AKTIF && (depoIzin.liste || depoIzin.sevkEkle) && data.length) {
        try {
          const states = new Map()
          for(let i=0;i<data.length;i+=500) {
            const part=await b5Rpc('csr_b5_stok_durumlari',{p_bigbag_ids:data.slice(i,i+500).map(k=>k.id)})
            if(!Array.isArray(part))throw new Error('BigBag teslim durumu okunamadi')
            for(const item of part)states.set(String(item.bigbag_id),item)
          }
          const merged=data.map(k=>({...k,b5_teslim_durumu:states.get(String(k.id))?.teslim_durumu,b5_sevkiyata_hazir:states.get(String(k.id))?.sevkiyata_hazir===true}))
          const ready=new Set(merged.filter(k=>k.b5_sevkiyata_hazir).map(k=>k.id))
          setKayitlar(merged)
          setSeciliSevkiyatIdler(old=>old.filter(id=>ready.has(id)))
          return true
        } catch {
          setKayitlar(data);setSeciliSevkiyatIdler([]);return false
        }
      }
      setKayitlar(data)
      return true
    } catch {
      return false
    } finally {
      setYukleniyor(false)
    }
  }

  function qrLinkiOlustur(seriNo) {
    return `${QR_ADRES}/?seri=${encodeURIComponent(seriNo)}`
  }

  async function yeniGorselSecildi(dosya) {
    if (!dosya) return false
    const uid=gunlukIsEmriUid
    const src=await gorselDataUrl(dosya)
    if(!uid||numuneUidRef.current!==uid)return false
    setNumuneDosya(dosya);setNumuneGorsel(src)
    return true
  }

  async function detayGorselSecildi(dosya) {
    if (!dosya) return false
    const id=detayKayit?.id,uid=gunlukIsEmriUid
    const gorsel=await gorselDataUrl(dosya)
    if(!uid||numuneUidRef.current!==uid)return false
    setDetayKayit(prev => prev && prev.id === id ? {...prev,_numune_src:gorsel,_numune_dosya:dosya,_numune_degisti:true,_numune_durum:'hazir'} : prev)
    return true
  }

  useEffect(() => {
    const id = detayKayit?.id
    if (!id || !operasyonAcik) return
    let iptal = false
    setDetayKayit(prev => prev?.id===id && !prev._numune_degisti ? {...prev,_numune_durum:'yukleniyor'} : prev)
    bigbagNumunesiniGetir(id).then(async ({data,error})=>{
      if(iptal)return
      if(error||!data)throw Error('Numune bilgisi alınamadı.')
      const src=await numuneGoster(data.numune_gorsel)
      if(!iptal)setDetayKayit(prev=>prev?.id===id&&!prev._numune_degisti?{...prev,numune_gorsel:data.numune_gorsel,_numune_src:src,_numune_durum:'hazir'}:prev)
    }).catch(()=>{if(!iptal)setDetayKayit(prev=>prev?.id===id&&!prev._numune_degisti?{...prev,_numune_durum:'hata'}:prev)})
    return ()=>{iptal=true}
  }, [detayKayit?.id, numuneTekrar, operasyonAcik, gunlukIsEmriUid])

  // V8L: laboratuvar analiz görseli (numune fotoğrafından ayrı). Kolon yoksa bölüm gizli kalır.
  const [analizTekrar, setAnalizTekrar] = useState(0)
  useEffect(() => {
    const id = detayKayit?.id
    if (!id || !operasyonAcik) return
    let iptal = false
    setDetayKayit(prev => prev?.id===id && !prev._analiz_degisti ? {...prev,_analiz_durum:'yukleniyor'} : prev)
    bigbagAnalizGorseliniGetir(id).then(async ({data,error})=>{
      if(iptal)return
      if(error||!data){setDetayKayit(prev=>prev?.id===id&&!prev._analiz_degisti?{...prev,_analiz_durum:'yok'}:prev);return}
      const src=await numuneGoster(data.analiz_gorsel)
      if(!iptal)setDetayKayit(prev=>prev?.id===id&&!prev._analiz_degisti?{...prev,analiz_gorsel:data.analiz_gorsel,_analiz_src:src,_analiz_durum:'hazir',
        ...(prev._koku_gaz_yuklendi?{}:{koku:data.koku||'',gaz:data.gaz||'',_koku_orj:data.koku||'',_gaz_orj:data.gaz||'',_koku_gaz_yuklendi:true})}:prev)
    }).catch(()=>{if(!iptal)setDetayKayit(prev=>prev?.id===id&&!prev._analiz_degisti?{...prev,_analiz_durum:'hata'}:prev)})
    return ()=>{iptal=true}
  }, [detayKayit?.id, analizTekrar, operasyonAcik, gunlukIsEmriUid])

  async function detayAnalizGorseliSecildi(dosya) {
    if (!dosya) return false
    const id=detayKayit?.id,uid=gunlukIsEmriUid
    const gorsel=await gorselDataUrl(dosya)
    if(!uid||numuneUidRef.current!==uid)return false
    setDetayKayit(prev => prev && prev.id === id ? {...prev,_analiz_src:gorsel,_analiz_dosya:dosya,_analiz_degisti:true,_analiz_durum:'hazir'} : prev)
    return true
  }

  async function filtreleriIsEmrindenAl(emirler) {
    const numaralar = [...new Set(emirler.map(x=>String(x.is_emri_no||'').trim()).filter(Boolean))]
    if (!numaralar.length) return {mesh:'',lazer:''}
    const sonGun = uretimTarihi || bigbagUretimGunu
    const baslangic = new Date(sonGun + 'T00:00:00Z')
    baslangic.setUTCDate(baslangic.getUTCDate() - 4)
    const ilkGun = baslangic.toISOString().slice(0,10)
    const {data,error} = await supabase.from('is_emirleri')
      .select('is_emri_no,lazer_filtre_elek_tipi,mesh_filtre_elek_tipi,tarih,extruder_hatti,yikama_hatti')
      .in('is_emri_no',numaralar).gte('tarih',ilkGun).lte('tarih',sonGun)
    if (error) throw Error(error.message)
    return emirFiltreleri(emirler,data||[])
  }

  useEffect(() => {
    if (!operasyonAcik || !depoIzin.gunlukOku) return
    let iptal = false
    setFiltreMesaj('')
    if (gunlukIsEmriYukleniyor || gunlukIsEmirleri.length) {
      setBackFlushFiltre('');setLazerFiltre('')
    }
    if (!gunlukIsEmriYukleniyor && gunlukIsEmirleri.length) {
      filtreleriIsEmrindenAl(gunlukIsEmirleri).then(v=>{
        if(!iptal){setBackFlushFiltre(v.mesh);setLazerFiltre(v.lazer)}
      }).catch(e=>{if(!iptal)setFiltreMesaj(e.message)})
    } else if (kaynak === 'HOMOJENİZASYON SİLOSU') {
      setBackFlushFiltre('');setLazerFiltre('')
    }
    return ()=>{iptal=true}
  }, [gunlukIsEmirleri,gunlukIsEmriYukleniyor,uretimTarihi,bigbagUretimGunu,kaynak,operasyonAcik,depoIzin.gunlukOku,gunlukIsEmriUid])

  async function yeniKayitEkle(e) {
    e.preventDefault()
    if(yeniBigBagKilit.current)return
    yeniBigBagKilit.current=true;setYeniBigBagKaydediliyor(true)
    try {
    if (!depoIzin.ekle || (durum !== 'DEPO SEVK' && !depoDurumIzni(durum)) || (sayimDurumu === 'Sayıldı' && !depoIzin.sayim)) return csrBildirim('Bu BigBag işlemi için gerekli yetkiniz yok.')
    if (!oturum) {
      setGirisModalAcik(true)
      return csrBildirim('Kayıt eklemek için önce operatör girişi yapmalısınız!')
    }
    if (!miktar) return csrBildirim('Net Miktar zorunludur!')
    if (!eskiStokModu && gunlukIsEmriYukleniyor) return csrBildirim('Günlük iş emri listesi henüz yükleniyor. Biraz bekleyip tekrar kaydedin.')
    if (!eskiStokModu && kaynak === 'HOMOJENİZASYON SİLOSU' && gunlukIsEmirleri.length === 0) return csrBildirim('Homojenizasyon silosu BigBag kaydı için önce günlük ortak iş emri listesini oluşturun.')
    if (durum === 'SATILDI' && !musteri) return csrBildirim('Satıldı durumunda Müşteri seçimi zorunludur!')
    const eskiBigbagNoMetin = eskiStokModu ? String(bigbagNo ?? '').trim() : ''
    if (eskiBigbagNoMetin && !/^[1-9][0-9]{0,6}$/.test(eskiBigbagNoMetin)) return csrBildirim('BigBag no 1 veya daha büyük tam sayı olmalı (boş bırakılırsa otomatik verilir).')

    const secilenUretimTarihi = uretimTarihi || bigbagUretimGunu
    const kaydedilecekUrunKodu = rLdpeKodNormalizeEt(urunKodu) || 'r-LDPE 1000'
    const eskiIsEmriTemiz = String(eskiIsEmri || '').trim().toUpperCase().replace(/[–—]/g, '-')

    const ilkGecmis = yeniGecmisKaydiOlustur(
      oturum,
      eskiStokModu ? 'Depodaki Hazır BigBag Girildi (Eski Stok)' : 'Yeni BigBag Kaydı Oluşturuldu',
      [
        `Ürün: ${kaydedilecekUrunKodu} • ${miktar} kg`,
        ...(eskiStokModu ? [`Eski iş emri: ${eskiIsEmriTemiz || '-'}`, `BigBag no: ${eskiBigbagNoMetin || 'otomatik'}`] : []),
        `Durum: ${durum} • Sayım: ${sayimDurumu}`,
        ...(labYetkisiVar && (meltFlowIndex.trim() || kulOrani.trim() || aciklama.trim())
          ? [`Lab: MFI=${meltFlowIndex.trim() || '-'}, Kül=${kulOrani.trim() || '-'}`]
          : [])
      ]
    )

    let kaydedilecekMesh = backFlushFiltre
    let kaydedilecekLazer = lazerFiltre
    if (!eskiStokModu && gunlukIsEmirleri.length) {
      try {
        const v = await filtreleriIsEmrindenAl(gunlukIsEmirleri)
        kaydedilecekMesh=v.mesh;kaydedilecekLazer=v.lazer
        setBackFlushFiltre(v.mesh);setLazerFiltre(v.lazer)
      } catch (error) { return csrBildirim('İş emri filtreleri: ' + error.message) }
    }

    let numuneTokeni=null
    try {if(numuneDosya)numuneTokeni=await numuneYukle(numuneDosya,gunlukIsEmriUid)} catch(error){return csrBildirim(error.message)}
    if(numuneUidRef.current!==gunlukIsEmriUid)return
    const kaydedilecekBolge = uretimKoduAyarla(bigbagBolgesi, kayitlar)
    const yeniVeri = {
      seri_no: siradakiCsrKimlik,
      bigbag_no: eskiBigbagNoMetin ? parseInt(eskiBigbagNoMetin, 10) : null,
      miktar: parseFloat(miktar),
      urun_kodu: kaydedilecekUrunKodu,
      uretim_tarihi: secilenUretimTarihi,
      back_flush_filtre: eskiStokModu ? (String(kaydedilecekMesh || '').trim() || null) : kaydedilecekMesh,
      lazer_filtre_elek: kaydedilecekLazer || null,
      hat_secimi: hatSecimi,
      durum: durum,
      musteri: musteri,
      satis_tarihi: durum === 'SATILDI' ? satisTarihi : null,
      sayim_durumu: sayimDurumu,
      bigbag_bolgesi: kaydedilecekBolge,
      is_emri: eskiStokModu ? eskiIsEmriTemiz : (gunlukIsEmirleri.length ? gunlukIsEmirleri.map(x => x.is_emri_no).join('; ') : '').trim(),
      kaynak: eskiStokModu ? ESKI_STOK_KAYNAGI : kaynak,
      numune_gorsel: numuneTokeni,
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

    const { data, error } = await bigbagKaydiEkle(yeniVeri)

    if (error) {
      csrBildirim(/uq_bigbag_tarih_kaynak_no/.test(error.message || '')
        ? 'Bu üretim tarihinde bu BigBag no zaten kayıtlı. Numarayı veya üretim tarihini kontrol edin.'
        : 'Hata: ' + error.message)
    } else {
      setBigbagNo('')
      setMiktar('')
      setIsEmri('')
      // Uretim binasi: bir sonraki BigBag kendiliginden yeni kareye (UB-1, UB-2, ...) gider.
      setBigbagBolgesi(sonrakiBolge(kaydedilecekBolge, kayitlar, data?.[0] || yeniVeri))

      numuneTemizle()
      setReferansSeri('')
      if (labYetkisiVar) {
        setMeltFlowIndex('')
        setKulOrani('')
        setAciklama('')
      }
      verileriGetir()
      setSeciliEtiket(data ? { ...data[0], uretim_tarihi: data[0]?.uretim_tarihi || secilenUretimTarihi } : yeniVeri)
      csrBildirim('BigBag kaydedildi.')
    }
    } catch(e) { csrBildirim('Kayıt sonucu doğrulanamadı. Tekrar göndermeden önce depo listesini kontrol edin. '+(e?.message || '')) } finally {yeniBigBagKilit.current=false;setYeniBigBagKaydediliyor(false)}
  }

  async function hizliSayimDegistir(kayit) {
    if (!depoIzin.sayim) return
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

    const { error } = await bigbagKaydiGuncelle(kayit.id, {
      sayim_durumu: yeniSayim,
      son_islem_yapan: gecmisSatiri.kullanici,
      son_islem_zamani: gecmisSatiri.zaman,
      islem_gecmisi: guncelGecmis
    })

    if (!error) {
      setSonSayimBildirimi(`${kayit.seri_no} → ${yeniSayim} (${gecmisSatiri.kullanici.split(' ')[0]})`)
      verileriGetir()
    }
  }

  function geriAlmaAc(kayit) {
    const orijinal = kayitlar.find(k => k.id === kayit.id)
    if (!orijinal || !depoGeriAlmaIzni(orijinal)) return csrBildirim('Stok geri alma yetkiniz yok.')
    setGeriAlmaGerekce('')
    setGeriAlmaKayit(orijinal)
  }

  async function geriAlmaKaydet(e) {
    e.preventDefault()
    if (geriAlmaKilit.current || !geriAlmaKayit || !depoGeriAlmaIzni(geriAlmaKayit)) return
    const gerekce = geriAlmaGerekce.trim()
    if (!gerekce || gerekce.length > 1000) return csrBildirim('1–1000 karakter arasında gerekçe giriniz.')
    geriAlmaKilit.current = true
    setGeriAlmaBekliyor(true)
    try {
      const { error } = await supabase.rpc('csr_14b6d_stok_geri_al', {
        p_id: geriAlmaKayit.id, p_onceki_durum: geriAlmaKayit.durum, p_gerekce: gerekce
      })
      if (error) throw error
      setGeriAlmaKayit(null)
      setGeriAlmaGerekce('')
      setDetayKayit(null)
      await verileriGetir()
    } catch (error) {
      csrBildirim('Geri alma hatası: ' + error.message)
    } finally {
      geriAlmaKilit.current = false
      setGeriAlmaBekliyor(false)
    }
  }

  async function durumDegisikligiYonet(kayit, yeniDurum) {
    if (yeniDurum === kayit.durum) return
    if (kayit.durum === 'KARANTINA' || yeniDurum === 'KARANTINA') return csrBildirim('Karantinadaki BigBag yalnız İadeler ekranından Kalite kararıyla değişir.')
    if (yeniDurum === 'DEPO SEVK') return geriAlmaAc(kayit)
    if (!depoDurumIzni(yeniDurum)) return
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

    const { error } = await bigbagKaydiGuncelle(kayit.id, {
      durum: yeniDurum,
      satis_tarihi: null,
      son_islem_yapan: gecmisSatiri.kullanici,
      son_islem_zamani: gecmisSatiri.zaman,
      islem_gecmisi: guncelGecmis
    })

    if (!error) verileriGetir()
  }

  async function satisBilgisiKaydet(e) {
    e.preventDefault()
    if (!depoIzin.sat) return
    if (!modalMusteri) return csrBildirim('Lütfen müşteri seçiniz!')

    const gecmisSatiri = yeniGecmisKaydiOlustur(
      oturum,
      'Satış Kaydı Yapıldı',
      [
        `Durum: ${satisModaliKayit.durum || '-'} → SATILDI`,
        `Müşteri: ${modalMusteri} • Tarih: ${modalSatisTarihi}`
      ]
    )
    const guncelGecmis = [gecmisSatiri, ...gecmisDizisiAl(satisModaliKayit)].slice(0, 30)

    const { error } = await bigbagKaydiGuncelle(satisModaliKayit.id, {
      durum: 'SATILDI',
      musteri: modalMusteri,
      satis_tarihi: modalSatisTarihi,
      son_islem_yapan: gecmisSatiri.kullanici,
      son_islem_zamani: gecmisSatiri.zaman,
      islem_gecmisi: guncelGecmis
    })

    if (error) {
      csrBildirim('Hata: ' + error.message)
    } else {
      setSatisModaliKayit(null)
      verileriGetir()
    }
  }

  async function detayGuncelle(e) {
    e.preventDefault()
    if(detayBigBagKilit.current)return
    detayBigBagKilit.current=true;setDetayBigBagKaydediliyor(true)
    try {
    if (!depoIzin.detay) return
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    if (detayKayit.durum === 'SATILDI' && !detayKayit.musteri) {
      return csrBildirim('Satıldı durumunda Müşteri seçimi zorunludur!')
    }

    const orijinalKayit = kayitlar.find(item => item.id === detayKayit.id) || detayKayit
    if (detayKayit.durum === 'DEPO SEVK' && orijinalKayit.durum !== 'DEPO SEVK') {
      return geriAlmaAc(orijinalKayit)
    }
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
      if (detayKayit._analiz_degisti) degisiklikler.push(detayKayit._analiz_dosya ? 'Analiz görseli eklendi' : 'Analiz görseli kaldırıldı')
      if (detayKayit._koku_gaz_yuklendi && (detayKayit.koku || '') !== (detayKayit._koku_orj || '')) degisiklikler.push(`Koku: ${detayKayit._koku_orj || '-'} → ${detayKayit.koku || '-'}`)
      if (detayKayit._koku_gaz_yuklendi && (detayKayit.gaz || '') !== (detayKayit._gaz_orj || '')) degisiklikler.push(`Gaz: ${detayKayit._gaz_orj || '-'} → ${detayKayit.gaz || '-'}`)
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
      lazer_filtre_elek: detayKayit.lazer_filtre_elek || null,
      hat_secimi: detayKayit.hat_secimi,
      durum: detayKayit.durum,
      musteri: detayKayit.musteri,
      satis_tarihi: yeniSatisTarihi,
      sayim_durumu: detayKayit.sayim_durumu,
      bigbag_bolgesi: detayKayit.bigbag_bolgesi,
      is_emri: detayKayit.is_emri,
      kaynak: detayKayit.kaynak,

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

    const izinliAlanlar = new Set(['son_islem_yapan','son_islem_zamani','islem_gecmisi'])
    if (depoIzin.genel) ['bigbag_no','miktar','urun_kodu','uretim_tarihi','back_flush_filtre','lazer_filtre_elek','hat_secimi','bigbag_bolgesi','is_emri','kaynak','numune_gorsel','musteri'].forEach(k => izinliAlanlar.add(k))
    if (depoIzin.sinirli) ['miktar','urun_kodu','bigbag_bolgesi','numune_gorsel'].forEach(k => izinliAlanlar.add(k))
    if (depoIzin.foto) izinliAlanlar.add('numune_gorsel')
    if (depoIzin.sayim) izinliAlanlar.add('sayim_durumu')
    if (depoIzin.lab) ['melt_flow_index','kul_orani','aciklama'].forEach(k => izinliAlanlar.add(k))
    if (labYetkisiVar && depoIzin.lab) izinliAlanlar.add('analiz_gorsel')
    if (labYetkisiVar && depoIzin.lab && detayKayit._koku_gaz_yuklendi) {
      ['koku','gaz'].forEach(k => izinliAlanlar.add(k))
      guncelAlanlar.koku = ['YOK','HAFIF','VAR'].includes(detayKayit.koku) ? detayKayit.koku : null
      guncelAlanlar.gaz = ['YOK','HAFIF','VAR'].includes(detayKayit.gaz) ? detayKayit.gaz : null
    }
    if (detayKayit.durum !== orijinalKayit.durum && depoDurumIzni(detayKayit.durum)) {
      ['durum','satis_tarihi','musteri'].forEach(k => izinliAlanlar.add(k))
    } else if (detayKayit.durum === 'SATILDI' && depoIzin.sat) {
      ['satis_tarihi','musteri'].forEach(k => izinliAlanlar.add(k))
    }
    for (const k of Object.keys(guncelAlanlar)) if (!izinliAlanlar.has(k)) delete guncelAlanlar[k]
    if(detayKayit._numune_degisti && izinliAlanlar.has('numune_gorsel')){
      try{guncelAlanlar.numune_gorsel=detayKayit._numune_dosya?await numuneYukle(detayKayit._numune_dosya,gunlukIsEmriUid):null}catch(error){return csrBildirim(error.message)}
    }
    if(detayKayit._analiz_degisti && izinliAlanlar.has('analiz_gorsel')){
      try{guncelAlanlar.analiz_gorsel=detayKayit._analiz_dosya?await numuneYukle(detayKayit._analiz_dosya,gunlukIsEmriUid):null}catch(error){return csrBildirim(error.message)}
    }
    if(numuneUidRef.current!==gunlukIsEmriUid)return
    const { error } = await bigbagDetayiniGuncelle(detayKayit.id, guncelAlanlar)

    if (error) {
      csrBildirim('Hata: ' + error.message)
    } else {
      setDetayKayit(null)
      verileriGetir()
    }
    } finally {detayBigBagKilit.current=false;setDetayBigBagKaydediliyor(false)}
  }

  async function kayitSil(id) {
    if (!depoIzin.sil) return
    if (!oturum) {
      setGirisModalAcik(true)
      return
    }
    if (!window.confirm('Bu BigBag kaydını kalıcı olarak silmek istiyor musunuz?')) return
    const { error } = await bigbagKaydiSil(id)
    if (!error) {
      if (detayKayit?.id === id) setDetayKayit(null)
      setSeciliSevkiyatIdler(prev => prev.filter(item => item !== id))
      verileriGetir()
    }
  }

  function sevkiyatSecimDegistir(id) {
    if(B5_AKTIF && !seciliSevkiyatIdler.includes(id) && !kayitlar.some(k=>k.id===id&&k.b5_sevkiyata_hazir===true)) return
    setSeciliSevkiyatIdler(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    )
  }

  function kayitTarihiniAl(k) {
    const ham = k.uretim_tarihi || k.created_at
    return yerelTarihStr(ham)
  }

  // KYS.FR.014 numune formu: CSR no ile BigBag bilgisi (ürün, iş emri, üretim tarihi, kg)
  function kaliteBigbagBul(seri) {
    const g = String(seri || '').trim().toUpperCase()
    const no = /^(CSR)?0*(\d+)$/.exec(g)
    const k = kayitlar.find(x => String(x.seri_no || '').toUpperCase() === g) ||
      (no ? kayitlar.find(x => { const m = /^CSR0*(\d+)$/.exec(String(x.seri_no || '').toUpperCase()); return m && m[1] === no[2] }) : null)
    return k ? { seri_no: k.seri_no, urun_kodu: rLdpeKodNormalizeEt(k.urun_kodu), is_emri: k.is_emri || '', uretim_tarihi: kayitTarihiniAl(k) || '', miktar: k.miktar ?? '' } : null
  }

  const dunTarih = (() => {
    const d = new Date(bigbagSaat)
    d.setDate(d.getDate() - 1)
    return yerelTarihStr(d)
  })()

  const yediGunOnceTarih = (() => {
    const d = new Date(bigbagSaat)
    d.setDate(d.getDate() - 6)
    return yerelTarihStr(d)
  })()

  const mfiMinSayi = sayisalDegerCikar(filtreMfiMin)
  const mfiMaxSayi = sayisalDegerCikar(filtreMfiMax)
  const kulMinSayi = sayisalDegerCikar(filtreKulMin)
  const kulMaxSayi = sayisalDegerCikar(filtreKulMax)

  const genelFiltreliKayitlar = useMemo(()=>sadeceRLdpeKayitlar.filter(k => {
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
  }),[sadeceRLdpeKayitlar,filtreTarihModu,bugunTarih,dunTarih,yediGunOnceTarih,filtreOzelTarih,filtreBaslangicTarih,filtreBitisTarih,filtreKaynak,filtreHat,filtreSayim,filtreMusteri,filtreBolge,filtreIsEmri,filtreFiltreMesh,mfiMinSayi,mfiMaxSayi,kulMinSayi,kulMaxSayi])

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
  const karantinaStok = genelFiltreliKayitlar.filter(k => k.durum === 'KARANTINA')

  const toplamDepoKg = depoStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamSatilanKg = satilanStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamAgromelKg = agromelStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0)
  const toplamTumKg = genelFiltreliKayitlar.reduce((acc, item) => acc + Number(item.miktar || 0), 0)

  const tumUrunGruplari = useMemo(() => {
    const counts = new Map();
    for(const k of genelFiltreliKayitlar){ const code=rLdpeKodNormalizeEt(k.urun_kodu); const old=counts.get(code)||{adet:0,toplamKg:0}; old.adet++; old.toplamKg+=Number(k.miktar||0); counts.set(code,old) }
    return Array.from(
    new Set([
      ...URUN_KODLARI,
      ...sadeceRLdpeKayitlar.map(k => rLdpeKodNormalizeEt(k.urun_kodu)).filter(Boolean)
    ])
  ).map(kod => {
    const {adet,toplamKg}=counts.get(kod)||{adet:0,toplamKg:0};
    return { kod, adet, toplamKg, renk: urunRengiGetir(kod) }
  })
  },[genelFiltreliKayitlar,sadeceRLdpeKayitlar])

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
    { name: 'AGROMELDEN BESLEME', value: toplamAgromelKg, adet: agromelStok.length, color: DURUM_RENKLERI['AGROMELDEN BESLEME'] },
    { name: 'KARANTINA', value: karantinaStok.reduce((acc, item) => acc + Number(item.miktar || 0), 0), adet: karantinaStok.length, color: DURUM_RENKLERI.KARANTINA }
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

  const seciliSevkiyatSet = useMemo(()=>new Set(seciliSevkiyatIdler),[seciliSevkiyatIdler])
  const seciliSevkiyatKayitlari = sadeceRLdpeKayitlar.filter(k => seciliSevkiyatSet.has(k.id) && (!B5_AKTIF || k.b5_sevkiyata_hazir===true))
  const seciliSevkiyatToplamKg = seciliSevkiyatKayitlari.reduce((acc, item) => acc + Number(item.miktar || 0), 0)

  const sevkeUygunGorunen = B5_AKTIF ? filtrelenmisKayitlar.filter(k=>k.b5_sevkiyata_hazir===true) : filtrelenmisKayitlar
  const gorunenHepsiSecili =
    sevkeUygunGorunen.length > 0 &&
    sevkeUygunGorunen.every(k => seciliSevkiyatSet.has(k.id))

  function gorunenlerinTumunuSecVeyaKaldir() {
    const gorunenIdler = sevkeUygunGorunen.map(k => k.id)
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
        'AGROMELDEN BESLEME': 'Agromelden Beslenen Ürünler',
        KARANTINA: 'Karantinadaki Ürünler (İade / Kalite kararı)'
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

  // CSR mobile edge navigation: do not intercept scrolling or form controls.
  useEffect(() => {
    if (!oturumKontrolEdildi || !oturum || (!anaBolum && !arsivMenu && !bildirimSayfasi)) return
    let start = null
    const reset = () => { start = null }
    const onStart = (e) => {
      reset()
      if (!window.matchMedia('(max-width: 760px) and (pointer: coarse)').matches || e.touches.length !== 1) return
      const t = e.touches[0]
      if (t.clientX < 0 || t.clientX > 24) return
      const el = e.target instanceof Element ? e.target : null
      if (!el || el.closest('input,textarea,select,button,a,[contenteditable], [role="dialog"],dialog,table,[role="grid"]')) return
      if (document.querySelector('[role="dialog"],dialog[open]')) return
      for (let p = el; p && p !== document.body; p = p.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 2) return
        if (getComputedStyle(p).position === 'fixed') return
      }
      start = { x: t.clientX, y: t.clientY, id: t.identifier, time: Date.now() }
    }
    const onMove = (e) => {
      if (!start) return
      if (e.touches.length !== 1 || Math.abs(e.touches[0].clientY - start.y) > 55) reset()
    }
    const onEnd = (e) => {
      const a = start
      reset()
      if (!a) return
      const t = Array.from(e.changedTouches).find(t => t.identifier === a.id)
      if (!t) return
      const dx = t.clientX - a.x, dy = Math.abs(t.clientY - a.y)
      if (dx < 95 || dx < dy * 2 || dy > 55 || Date.now() - a.time > 1000) return
      if (bildirimSayfasi) { bildirimMerkeziKapat(); return }
      if (arsivHedef) { arsivMenuyeDon(); return }
      if (!anaBolum && arsivMenu) { setArsivMenu(false); window.scrollTo(0,0); return }
      document.querySelector('.csr-module-back')?.click()
    }
    const options = { passive: true }
    window.addEventListener('touchstart', onStart, options)
    window.addEventListener('touchmove', onMove, options)
    window.addEventListener('touchend', onEnd, options)
    window.addEventListener('touchcancel', reset, options)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', reset)
    }
  }, [oturumKontrolEdildi, oturum, anaBolum, arsivMenu, arsivHedef, bildirimSayfasi])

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

  const seciliArsiv = arsivHedef && arsivSecenekleri.find(([b,h])=>b===anaBolum && h===arsivHedef)
  if (oturum?.user?.id && bildirimSayfasi === oturum.user.id) {
    return <ArizaBildirimleri key={oturum.user.id} uid={oturum.user.id} bildirimler={bildirimler} geri={bildirimMerkeziKapat} bakimAc={bolumAcik('bakim') ? () => { bildirimMerkeziKapat(); bolumSec('bakim') } : null}/>
  }
  if (oturum && !anaBolum && ikAcik && ikKartGorunur) {
    return <Suspense fallback={<p role="status">İnsan Kaynakları açılıyor…</p>}><IkPage key={oturum.user.id} baslangicSekme={ikSayi>0?'onay':'yeni'} geri={()=>{setIkAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && uygAcik) {
    return <Suspense fallback={<p role="status">Uygunsuzluk formu açılıyor…</p>}><UygunsuzlukPage key={oturum.user.id} baslangicSekme={uygSayi>0?'bekleyen':'yeni'} geri={()=>{setUygAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && isgAcik && isgYetki) {
    return <Suspense fallback={<p role="status">İSG açılıyor…</p>}><IsgPage key={oturum.user.id} geri={()=>{setIsgAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && kaliteAcik && kaliteKartGorunur) {
    return <Suspense fallback={<p role="status">Kalite açılıyor…</p>}><KalitePage key={oturum.user.id} uygSayi={uygSayi} iadeKarar={Boolean(iadeDurum?.karar)} iadeSayi={iadeDurum?.karar ? iadeSayi : 0} onStockRefresh={verileriGetir} bigbagBul={kaliteBigbagBul} geri={()=>{setKaliteAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && iadeAcik && iadeRol) {
    return <Suspense fallback={<p role="status">İadeler açılıyor…</p>}><IadeSayfasi key={oturum.user.id} geri={()=>{setIadeAcik(false);window.scrollTo(0,0)}} onStockRefresh={verileriGetir}/></Suspense>
  }
  if (oturum && !anaBolum && canliAcik && vbOkurRol) {
    return <Suspense fallback={<p role="status">Canlı akış açılıyor…</p>}><CanliAkis key={oturum.user.id} geri={()=>{setCanliAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && sevkOnayAcik && sevkOnayRol) {
    return <Suspense fallback={<p role="status">Sevkiyat onayı açılıyor…</p>}><SevkiyatOnaySayfasi key={oturum.user.id} geri={()=>{setSevkOnayAcik(false);window.scrollTo(0,0)}} onStockRefresh={verileriGetir}/></Suspense>
  }
  if (oturum && !anaBolum && onayAcik && onayKartGorunur) {
    return <Suspense fallback={<p role="status">Onaylar açılıyor…</p>}><OnayMerkezi rol={rol} geri={()=>{setOnayAcik(false);window.scrollTo(0,0)}} bolumAc={b=>{setOnayAcik(false);if(b==='ik')setIkAcik(true);else if(b==='uygunsuzluk')setUygAcik(true);else bolumSec(b);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && formlarAcik) {
    return <Suspense fallback={<p role="status">Formlar açılıyor…</p>}><FormlarPage geri={()=>{setFormlarAcik(false);window.scrollTo(0,0)}}/></Suspense>
  }
  if (oturum && !anaBolum && arsivMenu && arsivSecenekleri.length>0) {
    return <main className="csr-home csr-central-archive">
      <header className="csr-home-hero"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt=""/><div><h1>Dijital Arşiv</h1><span>Geçmiş kayıtlar tek merkezde</span></div></div><button type="button" className="csr-archive-back" onClick={()=>setArsivMenu(false)}>← Ana sayfa</button></header>
      <div id="csr-archive-panel" className="csr-archive-panel"><h2>Kayıt türü seçin</h2><p>Yalnızca erişim yetkiniz bulunan arşivler gösterilir.</p><div className="csr-archive-category-grid">{arsivSecenekleri.map(([b,h,label],i)=><button key={b+h} type="button" onClick={()=>arsiveGit(b,h)} className={'csr-arsiv-kart csr-ak-'+ARSIV_TON[i%ARSIV_TON.length]}><img src={'/csr-archive/ikon/'+(ARSIV_IKON[h]||h)+'.svg'} alt="" onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src='/csr-archive/ikon/arsiv.svg'}}/><span className="csr-ak-metin"><strong>{label}</strong><small>Arşivi görüntüle</small></span><span className="csr-ak-ok" aria-hidden="true">›</span></button>)}</div></div>
    </main>
  }
  if (oturum && seciliArsiv) {
    return <main className="csr-module-shell csr-central-archive csr-archive-shell">
      <header className="csr-home-hero no-print"><div className="csr-brand"><img src="/csr-menu/csr-original-logo.png" alt=""/><div><h1>Dijital Arşiv</h1><span>{seciliArsiv[2]}</span></div></div><button type="button" className="csr-archive-back" onClick={arsivMenuyeDon}>← Arşiv kategorileri</button><button type="button" className="csr-archive-back" onClick={()=>{setArsivHedef(null);setArsivMenu(false);setAnaBolum(null);window.scrollTo(0,0)}}>Ana sayfa</button></header>
      <Suspense fallback={<p role="status">Arşiv açılıyor…</p>}>
        {anaBolum==='kys' ? (arsivHedef==='KYS.FR.012' ? <main className="csr-formlar ik-sayfa"><KabulEtiketiPanel key={arsivHedef} profil={isgYetki}/></main> : <KysFormPage key={oturum.user.id+arsivHedef} form={arsivHedef} arsiv geriAd="← Arşiv kategorileri" geri={arsivMenuyeDon}/>)
          : anaBolum==='uygunsuzluk' ? <UygunsuzlukPage key={oturum.user.id+arsivHedef} arsiv geri={arsivMenuyeDon}/>
          : anaBolum==='hammadde' ? <HammaddePage key={oturum.user.id+arsivHedef} yetki={hammaddeYetki||{}} baslangic="arsiv"/>
          : anaBolum==='iade' ? <main className="csr-formlar ik-sayfa"><IadePanel key={oturum.user.id+arsivHedef} arsiv/></main>
          : anaBolum==='ik' ? <IkPage key={oturum.user.id+arsivHedef} baslangicSekme="arsiv" geri={arsivMenuyeDon}/>
          : anaBolum==='duyuru' ? <DuyuruArsivPage key={oturum.user.id+arsivHedef} geri={arsivMenuyeDon}/>
          : anaBolum==='vardiya_belge' ? <VardiyaBelgeArsivi key={oturum.user.id+arsivHedef}/> : anaBolum==='bigbag_form' ? <BigBagDolumFormlari mod="arsiv" key={oturum.user.id+arsivHedef}/> : anaBolum==='aritma' ? <AritmaArsiv key={oturum.user.id+arsivHedef} tumu={arsivTumu}/> : anaBolum==='forklift' ? <ForkliftArsiv key={oturum.user.id+arsivHedef}/> : anaBolum==='ayristirma' ? <AyristirmaPage uid={oturum.user.id} key={oturum.user.id+arsivHedef} arsivHedef={arsivHedef} arsivTumu={arsivTumu} yetkiOzeti={yetkiOzeti} aktifKullaniciAdi={aktifKullaniciAdi} aktifEmail={aktifEmail} bugunTarih={bugunTarih} arsiveGit={arsiveGit}/> : anaBolum==='uretim' ? <UretimPage uid={oturum.user.id} key={oturum.user.id+arsivHedef} arsivHedef={arsivHedef} arsivTumu={arsivTumu} yetkiOzeti={yetkiOzeti} aktifKullaniciAdi={aktifKullaniciAdi} aktifEmail={aktifEmail} bugunTarih={bugunTarih} onDepoVerileriYenile={verileriGetir}/> : anaBolum==='istek' ? <IstekPage key={oturum.user.id+arsivHedef} arsivModu kullanici={aktifKullaniciAdi} oturum={oturum} yetkiler={yetkiler} geri={arsivMenuyeDon}/> : <MerkeziArsivKayitlari user={oturum.user} key={oturum.user.id+arsivHedef} hedef={arsivHedef} sevkForm={depoIzin.sevkForm} admin={aktifEmail==='mustafa@csrplastic.com'} formaAktar={arsivdenSevkiyatDoldur} onSevkiyatTamamlandi={async()=>{const stok=await verileriGetir(); const listeler=await kayitliSevkiyatListeleriniGetir(); return stok&&listeler}}/>}
      </Suspense>
    </main>
  }
  if (!oturum || !anaBolum || !bolumAcik(anaBolum) || (arsivHedef && !seciliArsiv)) {
    return (
      <div className="csr-home">
        <header className="csr-home-hero">
          <div className="csr-brand csr-home-brand"><img src="/csr-menu/csr-original-logo.png" alt="CSR Plastic – Clean Society by Recycling"/><div><span>Fabrika Yönetim Sistemi</span></div></div>
          <div className="csr-welcome"><div><strong>{oturum ? 'Hoş geldiniz' : 'Operatör Girişi Gerekli'}</strong><span>{oturum ? aktifKullaniciAdi : 'Devam etmek için giriş yapın'}</span></div>{oturum && yetkilerHazir && <span className="csr-session">● Oturum açık</span>}</div>
        </header>
        <div className="csr-home-toolbar csr-notify-toolbar"><h2>Ana Sayfa</h2>{oturum?.user?.id && <BildirimZili say={bildirimler.say} onClick={bildirimMerkeziAc}/>}</div>
        {oturum && !yetkilerHazir && <div role="status">{yetkiHatasi || 'Yetki profili yükleniyor…'}</div>}
        <div className="csr-menu-grid">
          {MENU_KARTLARI.filter(k=>kartGorunur(k.id)).map(k=><MenuKart key={k.id} kart={k} kilitli={!oturum} sayac={k.id==='hammadde'?mkkSayi:k.id==='depo'&&iadeDurum&&!iadeDurum.karar?iadeSayi:0} onClick={()=>bolumSec(k.id)}/>)}
          {kaliteKartGorunur && <MenuKart kart={{id:'kalite',baslik:'Kalite',aciklama:iadeDurum?.karar?'Uygunsuzluk formu ve iade kararları':'Uygunsuzluk formu (KYS.FR.010)',renk:'mint'}} sayac={uygSayi+(iadeDurum?.karar?iadeSayi:0)} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setOnayAcik(false);setIkAcik(false);setUygAcik(false);setIadeAcik(false);setKaliteAcik(true);window.scrollTo(0,0)}}/>}
          {isgYetki && <MenuKart kart={{id:'isg',baslik:'İSG',aciklama:'Ramak kala ve iş kazası bildirimleri',renk:'peach'}} sayac={Number(isgYetki.isg_bekleyen||0)+Number(isgYetki.rk_bekleyen||0)} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setOnayAcik(false);setIkAcik(false);setUygAcik(false);setIadeAcik(false);setKaliteAcik(false);setIsgAcik(true);window.scrollTo(0,0)}}/>}
          {sevkOnayRol && sevkOnayDurum && <MenuKart kart={{id:'sevk-onay',baslik:'Sevkiyat Onayı',aciklama:'Kalite onaylar, stoktan otomatik düşer',renk:'peach',gorsel:'/csr-menu/sevk-onay.svg'}} sayac={Number(sevkOnayDurum.bekleyen||0)} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setOnayAcik(false);setIkAcik(false);setUygAcik(false);setIadeAcik(false);setSevkOnayAcik(true);window.scrollTo(0,0)}}/>}
          {vbOkurRol && <MenuKart kart={{id:'canli-akis',baslik:'Canlı Akış',aciklama:'Fabrikada şu an olanlar, adım adım',renk:'mint',gorsel:'/csr-menu/canli-akis.svg'}} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setOnayAcik(false);setIkAcik(false);setUygAcik(false);setIadeAcik(false);setSevkOnayAcik(false);setCanliAcik(true);window.scrollTo(0,0)}}/>}
          {oturum && <MenuKart kart={{id:'bildirim',baslik:'Bildirim Merkezi',aciklama:'İş emri duyuruları, uyarılar, ayarlar',renk:'cream',gorsel:'/csr-menu/bildirim.svg'}} sayac={bildirimler.say} onClick={bildirimMerkeziAc}/>}
          {oturum && arsivSecenekleri.length>0 && <MenuKart kart={{id:'arsiv',baslik:'Dijital Arşiv',aciklama:'Onaylı formlar ve geçmiş, yazdırılabilir',renk:'mint',gorsel:'/csr-menu/arsiv-kart.svg'}} onClick={()=>{setArsivHedef(null);setAnaBolum(null);setArsivMenu(true);window.scrollTo(0,0)}} expanded={arsivMenu}/>}
          {onayKartGorunur && <MenuKart kart={{id:'onay',baslik:'Onay Bekleyenler',aciklama:'Vardiya formları ve sizi bekleyen onaylar',renk:'peach',gorsel:'/csr-menu/onay.svg'}} sayac={onaySayi||0} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setIkAcik(false);setOnayAcik(true);window.scrollTo(0,0)}}/>}
          {ikKartGorunur && <MenuKart kart={{id:'ik',baslik:'İnsan Kaynakları',aciklama:'İzin talebi ve onay süreci',renk:'lime',gorsel:'/csr-menu/ik.svg'}} sayac={ikSayi} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(false);setOnayAcik(false);setIkAcik(true);window.scrollTo(0,0)}}/>}
          {oturum && <MenuKart kart={{id:'formlar',baslik:'Formlar',aciklama:'Tüm formların boş, yazdırılabilir hali',renk:'cream',gorsel:'/csr-menu/formlar.svg'}} onClick={()=>{setArsivMenu(false);setAnaBolum(null);setFormlarAcik(true);window.scrollTo(0,0)}}/>}
          {vardiyaAcik && <MenuKart kart={{id:'vardiya',baslik:'Vardiya Planı',aciklama:'Haftalık vardiya ve çalışma planı',renk:'mint',gorsel:'/csr-menu/vardiya.svg'}} onClick={()=>bolumSec('vardiya')}/>}
          {yetkiler.includes('rol_yonet') && <MenuKart kart={{id:'yetki',baslik:'Yetki Yönetimi',aciklama:'Personel rol ve yetki tanımları',renk:'peach'}} onClick={()=>bolumSec('yetki')}/>}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          {oturum ? (
            <button
              type="button"
              onClick={cikisYap}
              disabled={cikisBekliyor}
              className="csr-logout"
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
              Güvenli Çıkış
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

        <footer className="csr-home-footer">CSR PLASTIC · Fabrika Yönetim Sistemi</footer>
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
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>{sifreDegistirModu ? 'Şifre Değiştir' : 'Operatör Girişi'}</h3>
                  <small style={{ color: '#bbf7d0', fontSize: '12px' }}>Csr Plastic Stok & Üretim Sistemi</small>
                </div>
                <button
                  type="button"
                  onClick={() => { sifreModunuDegistir(false); setGirisModalAcik(false) }}
                  disabled={girisYukleniyor}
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

              <form onSubmit={sifreDegistirModu ? sifreDegistir : girisYap} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '70vh', overflowY: 'auto' }}>
                {girisBilgisi && <div role="status" style={{ padding: '10px 12px', background: '#dcfce7', color: '#14532d', borderRadius: '10px', fontSize: '13px' }}>{girisBilgisi}</div>}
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
                    disabled={girisYukleniyor}
                    onChange={e => setGirisEmail(e.target.value)}
                    placeholder="operator@csrplastic.com"
                    required
                    autoComplete="username"
                    style={inputStil}
                  />
                </label>

                <label style={labelStil}>
                  {sifreDegistirModu ? 'MEVCUT ŞİFRE *' : 'ŞİFRE *'}
                  <input
                    type="password"
                    value={girisSifre}
                    disabled={girisYukleniyor}
                    onChange={e => setGirisSifre(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    style={inputStil}
                  />
                </label>

                {sifreDegistirModu && <>
                  <label style={labelStil}>YENİ ŞİFRE *
                    <input type="password" value={yeniSifre} onChange={e => setYeniSifre(e.target.value)} required minLength={8} autoComplete="new-password" disabled={girisYukleniyor} style={inputStil} />
                  </label>
                  <label style={labelStil}>YENİ ŞİFRE TEKRAR *
                    <input type="password" value={yeniSifreTekrar} onChange={e => setYeniSifreTekrar(e.target.value)} required minLength={8} autoComplete="new-password" disabled={girisYukleniyor} style={inputStil} />
                  </label>
                  <small style={{ color: '#475569' }}>En az 8 karakter. Başka hesaplarda kullanmadığınız bir şifre seçin. İşlemden sonra yeni şifrenizle giriş yapın.</small>
                </>}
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
                  {girisYukleniyor ? 'İşlem yapılıyor...' : sifreDegistirModu ? 'Yeni Şifreyi Kaydet' : 'Sisteme Giriş Yap'}
                </button>
                <button type="button" disabled={girisYukleniyor} onClick={() => sifreModunuDegistir(!sifreDegistirModu)} style={{ padding: '11px', background: '#fff', color: '#166534', border: '1px solid #16a34a', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                  {sifreDegistirModu ? 'Giriş Ekranına Dön' : 'Şifre Değiştir'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    )
  }

  const depoPageContext = { iadeDurum, arsiveGit, depoIzin, depoDurumIzni, depoGeriAlmaIzni, geriAlmaAc, geriAlmaKayit, setGeriAlmaKayit, geriAlmaGerekce, setGeriAlmaGerekce, geriAlmaBekliyor, geriAlmaKaydet, DURUM_RENKLERI, HAMMADDE_KAYNAKLARI, HAT_SECENEKLERI, MUSTERI_LISTESI,  URUN_KODLARI, aciklama, agromelStok, karantinaStok, aktifFiltreEtiketleri, aktifKullaniciAdi, aktifListeBasligi, arama, backFlushFiltre, lazerFiltre, setLazerFiltre, filtreMesaj, numuneTekrarYukle:()=>setNumuneTekrar(v=>v+1), analizTekrarYukle:()=>setAnalizTekrar(v=>v+1), detayAnalizGorseliSecildi, yeniBigBagKaydediliyor, detayBigBagKaydediliyor, bigbagBolgesi, bigbagNo, bosSevkiyatFormuOlustur, bugunTarih, buyukGorsel, depoStok, detayGecmisi, detayGorselSecildi, detayGuncelle, detayKayit, durum, durumButonStil, durumDegisikligiYonet, durumPastaVerisi, filtreSayim, filtrelenmisKayitlar, formTekliCsrEkle, genelFiltreliKayitlar, gorunenHepsiSecili, gorunenlerinTumunuSecVeyaKaldir, gunlukIsEmirleri, gunlukIsEmirleriniTemizle, gunlukIsEmriEkle, gunlukIsEmriSil, gunlukIsEmriYukleniyor, hatSecimi, hizliSayimDegistir, hizliSayimModu, inputStil, isEmri, kartGrubunaGit, kayitSil, kayitTarihiniAl, kayitliListedenSevkiyatFormunuDoldur, kayitliSevkiyatListeleri, kayitliSevkiyatListeleriniGetir, kaynak, kilitliInputStil, kopyalandiBilgi, kulOrani, labYetkisiVar, labelStil, listeKayitDurumu, manuelCsrArama, manuelCsrSorgula, manuelIsEmriMesaji: manuelIsEmriMesaj, meltFlowIndex, miktar, miniInputStil, modalMusteri, modalSatisTarihi, musteri, numuneGorsel, qrLinkiOlustur, qrSayimModu, rLdpeKodNormalizeEt, referansSeri, satilanStok, satisBilgisiKaydet, satisModaliKayit, satisTarihi, sayilmamisGrupKayitlari, sayilmamisToplamKg, sayilmisGrupKayitlari, sayilmisToplamKg, sayimDurumu, seciliEtiket, seciliHazirListeId, seciliListeFiltre, seciliSevkiyatIdler, seciliSevkiyatKayitlari, seciliSevkiyatToplamKg, sekme, setAciklama, setArama, setBackFlushFiltre, setBigbagBolgesi, setBigbagNo, setBuyukGorsel, setDetayKayit, setDurum, setFiltreSayim, setFormTekliCsrEkle, setHatSecimi, setHizliSayimModu, setIsEmri, setKaynak, setKulOrani, setManuelCsrArama, setManuelIsEmriMesaj, setMeltFlowIndex, setMiktar, setModalMusteri, setModalSatisTarihi, setMusteri, setNumuneGorsel:numuneTemizle, setQrSayimModu, setReferansSeri, setSatisModaliKayit, setSatisTarihi, setSayimDurumu, setSeciliEtiket, setSeciliHazirListeId, setSeciliListeFiltre, setSeciliSevkiyatIdler, setSekme, setSevkiyatAracPlaka, setSevkiyatFormu, setSevkiyatMesaji, setSevkiyatModalAcik, setSevkiyatMusteriNotu, setSevkiyatNot, setSonSayimBildirimi, setUretimTarihi, setUrunKodu, sevkiyatAracPlaka, sevkiyatFormu, sevkiyatFormunuKaydet, sevkiyatKaydediliyor, sevkiyatKontrolGuncelle, sevkiyatListesiniKaydet, sevkiyatMesaji, sevkiyatMetniKopyala, sevkiyatModalAcik, sevkiyatMusteriNotu, sevkiyatNot, sevkiyatSatirGuncelle, sevkiyatSecimDegistir, sevkiyatYetkisiVar, siradakiCsrKimlik, sonSayimBildirimi, tekliCsrIleFormaSatirEkle, toplamAgromelKg, toplamDepoKg, toplamSatilanKg, toplamTumKg, tumFiltreleriSifirla, tumUrunGruplari, uretimTarihi, urunGrafikVerisi, urunKodu, urunRengiGetir, yeniGorselSecildi, yeniKayitEkle, kayitlar, eskiStokModu, setEskiStokModu, eskiIsEmri, setEskiIsEmri, ESKI_STOK_KAYNAGI }

  return (
    <div
      className="csr-module-shell"
      style={{
        maxWidth: '1200px',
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
          #yazdirilacak-sevkiyat-listesi, #yazdirilacak-sevkiyat-listesi *,
          #yazdirilacak-sevkiyat-formu, #yazdirilacak-sevkiyat-formu * { visibility: visible; }
          #yazdirilacak-etiket { position: fixed; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; }
          #yazdirilacak-sevkiyat-listesi { position: fixed; left: 0; top: 0; width: 100%; max-width: 100% !important; max-height: none !important; overflow: visible !important; border: none !important; box-shadow: none !important; padding: 12px !important; }
          #yazdirilacak-sevkiyat-formu { position: fixed; left: 0; top: 0; width: 100%; max-width: 100% !important; border: none !important; box-shadow: none !important; padding: 8px !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <header
        className="csr-module-header"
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

        <div className="csr-module-heading" style={{ position: 'relative', zIndex: 2, minWidth: 0 }}>
          <div className="csr-module-title-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, letterSpacing: '-0.2px', lineHeight: 1.2 }}>
              Csr Plastic
            </h2>
            <button
              type="button"
              className="csr-module-back"
              onClick={async (e) => {
                const button = e.currentTarget
                if (button.disabled) return
                button.disabled = true
                try {
                  const checks = []
                  window.dispatchEvent(new CustomEvent('csr:before-module-exit', { detail: checks }))
                  const results = await Promise.all(checks.map(check => Promise.race([
                    Promise.resolve().then(check).catch(() => false),
                    new Promise(resolve => setTimeout(() => resolve(false), 8000))
                  ])))
                  if (results.some(ok => ok !== true)) {
                    csrBildirim('Kaydedilmemiş veri veya devam eden işlem var. Kaydı kontrol edip tekrar deneyin.')
                    return
                  }
                  const visibleDraft = checks.length > 0 && ['uretim','bakim','ayristirma'].includes(anaBolum) && Array.from(document.querySelectorAll('[role="status"]')).some(el => el.getClientRects().length > 0 && /^(OTOMATİK TASLAK|TASLAK)\b/.test(el.textContent.trim()))
                  // Keep the warning on screens without verified draft protection.
                  if (!visibleDraft && !['hammadde','aritma'].includes(anaBolum) && !window.confirm('Taslaklar kontrol edildi. Taslak dışındaki kaydedilmemiş işlemler kapanabilir. Ana sayfaya dönülsün mü?')) return
                setFiltreMenuAcik(false)
                setArsivHedef(null)
                setAnaBolum(null)
                window.scrollTo(0,0)
                } finally { button.disabled = false }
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
              <span aria-hidden="true">⌂</span> Ana Sayfa
            </button>
          </div>
          <small style={{ color: '#dcfce7', fontSize: '12px', display: 'block', marginTop: '3px', fontWeight: 500 }}>
            {{ uretim: 'Üretim', depo: 'Depo', istek: 'İstek / Şikâyet', yetki: 'Kullanıcı ve rol yönetimi', bakim: 'Bakım', aritma: 'Arıtma', ayristirma: 'Ayrıştırma', hammadde: 'Hammadde Stok', forklift: 'Forklift', vardiya: 'Vardiya Planı' }[anaBolum]}
            {oturum ? ` • ${aktifKullaniciAdi}` : ''}
          </small>
        </div>

        <div className="csr-module-actions" style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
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
              disabled={cikisBekliyor}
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
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#15803d', marginBottom: '4px' }}>MESH / ESKİ FİLTRE</div>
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

      <Suspense fallback={<div style={{ padding: 24 }}>Bölüm yükleniyor...</div>}>
        {anaBolum === 'uretim' ? (
          <UretimPage uid={oturum?.user?.id} arsiveGit={arsiveGit} key={oturum?.user?.id} yetkiOzeti={yetkiOzeti} aktifKullaniciAdi={aktifKullaniciAdi} aktifEmail={aktifEmail} bugunTarih={bugunTarih} onDepoVerileriYenile={verileriGetir} />
        ) : anaBolum === 'istek' ? (
          <IstekPage arsiveGit={arsiveGit} kullanici={aktifKullaniciAdi} oturum={oturum} yetkiler={yetkiler} geri={() => setAnaBolum(null)} />
        ) : anaBolum === 'vardiya' ? (
          <VardiyaPage key={oturum.user.id} uid={oturum.user.id} />
        ) : anaBolum === 'yetki' ? (
          <YetkiPage geri={() => setAnaBolum(null)} />
        ) : anaBolum === 'bakim' ? (
          <BakimPage rol={rol} yetkiOzeti={yetkiOzeti} arsiveGit={arsiveGit} kullanici={aktifKullaniciAdi} oturum={oturum} geri={() => setAnaBolum(null)} />
        ) : anaBolum === 'aritma' ? (
          <AritmaPage key={oturum.user.id} operator={aktifKullaniciAdi} geri={() => setAnaBolum(null)} />
        ) : anaBolum === 'forklift' ? (
          <ForkliftPage key={oturum.user.id} yetki={forkliftYetki} rol={rol} />
        ) : anaBolum === 'hammadde' ? (
          <HammaddePage key={oturum.user.id} yetki={hammaddeYetki} />
        ) : anaBolum === 'ayristirma' ? (
          <AyristirmaPage uid={oturum.user.id} key={oturum.user.id} yetkiOzeti={yetkiOzeti} aktifKullaniciAdi={aktifKullaniciAdi} aktifEmail={aktifEmail} bugunTarih={bugunTarih} arsiveGit={arsiveGit} />
        ) : (
          <DepoPage key={oturum?.user?.id} context={depoPageContext} onStockRefresh={verileriGetir} />
        )}
      </Suspense>
    </div>
  )
}

