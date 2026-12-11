import { useBildirimState } from '../../../components/csrBildirim.js'
import { useEffect, useState } from 'react'
import {
  bildirimleriGetirService,
  bildirimGonderService,
  durumGuncelleService,
  cevapKaydetService,
} from '../services/istekService'

export default function useIstek({ kullanici, oturum, yetkiler, arsivModu = false }) {
  const [tur, setTur] = useState('Genel İstek')
  const [konu, setKonu] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [filtre, setFiltre] = useState('Tümü')
  const [durumFiltre, setDurumFiltre] = useState('Tümü')
  const [bildirimler, setBildirimler] = useState([])
  const [cevapTaslaklari, setCevapTaslaklari] = useState({})
  const [mesaj, setMesaj] = useBildirimState('')
  const [yukleniyor, setYukleniyor] = useState(true)
  const [yenileme, setYenileme] = useState(0)
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [islemdekiId, setIslemdekiId] = useState(null)
  const [acikBildirimler, setAcikBildirimler] = useState({})
  const [adminSekme, setAdminSekme] = useState(arsivModu ? 'arsiv' : 'gelen')

  const kullaniciAdi = kullanici || oturum?.user?.email || 'Kullanıcı'
  const okuyabilir = yetkiler.includes('istek_oku')
  const adminMi = yetkiler.includes('istek_yonet')

  const durumlar = ['Alındı', 'İnceleniyor', 'Sonuçlandı']

  const renkler = {
    'İstek': '#2563eb',
    'Genel İstek': '#7c3aed',
    'İzin Talebi': '#2563eb',
    'Öneri': '#059669',
    'Şikâyet': '#dc2626',
    'Şikâyet / Sorun': '#dc2626',
    'Malzeme / Ekipman': '#d97706',
    'İş Güvenliği': '#ea580c',
    'Diğer / İnsan Kaynakları': '#0891b2',
  }

  useEffect(() => {
    let aktif = true

    async function bildirimleriGetir() {
      if (!oturum?.user?.id || !okuyabilir) {
        setBildirimler([])
        setYukleniyor(false)
        return
      }

      setYukleniyor(true)

      const { data, error } = await bildirimleriGetirService(arsivModu)

      if (!aktif) return

      if (error) {
        setMesaj('Bildirimler yüklenemedi: ' + error.message)
      } else {
        setBildirimler(data || [])
        setCevapTaslaklari(
          Object.fromEntries((data || []).map((b) => [b.id, '']))
        )
      }

      setYukleniyor(false)
    }

    bildirimleriGetir()

    return () => {
      aktif = false
    }
  }, [oturum?.user?.id, okuyabilir, yenileme, arsivModu])

  async function bildirimGonder(e) {
    e.preventDefault()
    setMesaj('')

    if (!oturum?.user?.id) {
      setMesaj('Bildirim göndermek için giriş yapmalısınız.')
      return
    }

    if (!konu.trim() || !aciklama.trim()) {
      setMesaj('Lütfen konu ve açıklama alanlarını doldurun.')
      return
    }

    setGonderiliyor(true)

    const yeniKayit = {
      tur,
      konu: konu.trim(),
      aciklama: aciklama.trim(),
    }

    const { error } = await bildirimGonderService(yeniKayit)

    setGonderiliyor(false)

    if (error) {
      setMesaj('Bildirim kaydedilemedi: ' + error.message)
      return
    }

    if (okuyabilir) setYenileme(onceki => onceki + 1)
    setKonu('')
    setAciklama('')
    setTur('Genel İstek')
    setMesaj('Bildiriniz başarıyla kaydedildi.')
  }

  async function durumGuncelle(bildirim, yeniDurum) {
    if (!adminMi) return

    setIslemdekiId(bildirim.id)
    setMesaj('')

    const { data, error } = await durumGuncelleService(
      bildirim.id,
      yeniDurum
    )

    setIslemdekiId(null)

    if (error) {
      setMesaj('Durum güncellenemedi: ' + error.message)
      return
    }

    setBildirimler((onceki) =>
      onceki.map((b) => b.id === bildirim.id ? data : b)
    )
    setMesaj('Bildirim durumu güncellendi.')
  }

  async function cevapKaydet(bildirim) {
    if (!adminMi) return

    const cevap = (cevapTaslaklari[bildirim.id] || '').trim()

    setIslemdekiId(bildirim.id)
    setMesaj('')

    const { data, error } = await cevapKaydetService(bildirim, cevap)

    setIslemdekiId(null)

    if (error) {
      setMesaj('Cevap kaydedilemedi: ' + error.message)
      return
    }

    setBildirimler((onceki) =>
      onceki.map((b) => b.id === bildirim.id ? data : b)
    )
    setCevapTaslaklari((onceki) => ({
      ...onceki,
      [bildirim.id]: '',
    }))
    setMesaj('Yönetici cevabı kaydedildi. Durum: ' + data.durum)
  }

  const gelenSayisi = bildirimler.filter(
    (b) => b.durum !== 'Sonuçlandı'
  ).length

  const arsivSayisi = bildirimler.filter(
    (b) => b.durum === 'Sonuçlandı'
  ).length

  const gorunenBildirimler = bildirimler.filter((b) => {
    const turUygun = filtre === 'Tümü' || b.tur === filtre
    const durumUygun = durumFiltre === 'Tümü' || b.durum === durumFiltre
    const sekmeUygun = !okuyabilir ||
      (adminSekme === 'arsiv'
        ? b.durum === 'Sonuçlandı'
        : b.durum !== 'Sonuçlandı')

    return turUygun && durumUygun && sekmeUygun
  })

  return {
    tur, setTur,
    konu, setKonu,
    aciklama, setAciklama,
    filtre, setFiltre,
    durumFiltre, setDurumFiltre,
    bildirimler,
    cevapTaslaklari, setCevapTaslaklari,
    mesaj,
    yukleniyor,
    gonderiliyor,
    islemdekiId,
    acikBildirimler, setAcikBildirimler,
    adminSekme, setAdminSekme,
    kullaniciAdi,
    okuyabilir,
    adminMi,
    durumlar,
    renkler,
    bildirimGonder,
    durumGuncelle,
    cevapKaydet,
    gelenSayisi,
    arsivSayisi,
    gorunenBildirimler,
  }
}
