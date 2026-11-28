import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts'

const BAKIM_YETKILI_EMAILLER = ['halef@csrplastic.com', 'fatih@csrplastic.com', 'mustafa@csrplastic.com']
const BAKIM_RUTIN_YAZAN_EMAILLER = ['halef@csrplastic.com', 'fatih@csrplastic.com']
const BAKIM_ARIZA_BUCKET = 'bakim-ariza-gorselleri'

function sureFormatla(ms) {
  if (!ms || ms < 0) return '-'
  const dakika = Math.floor(ms / 60000)
  const saat = Math.floor(dakika / 60)
  const gun = Math.floor(saat / 24)
  if (gun) return `${gun} gün ${saat % 24} saat ${dakika % 60} dk`
  if (saat) return `${saat} saat ${dakika % 60} dk`
  return `${dakika} dk`
}

function tarihSaat(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('tr-TR')
}

function tarihEtiketi(value) {
  if (!value) return 'Tarihsiz'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Tarihsiz'
  return date.toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' })
}

function oncelikRenk(oncelik) {
  switch (oncelik) {
    case 'Acil': return '#dc2626'
    case 'Yüksek': return '#f97316'
    case 'Düşük': return '#0ea5e9'
    default: return '#16a34a'
  }
}

function durumRenk(durum) {
  switch (durum) {
    case 'Kapandı': return { bg: '#dcfce7', text: '#166534', border: '#86efac' }
    case 'Müdahale Ediliyor': return { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' }
    default: return { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' }
  }
}

const sayfaStil = {
  maxWidth: 1180,
  margin: '18px auto',
  padding: 16,
  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  color: '#1f2937'
}

const kartStil = {
  background: '#ffffff',
  border: '1px solid #d7f0df',
  borderRadius: 18,
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)'
}

const inputStil = {
  width: '100%',
  boxSizing: 'border-box',
  border: '1px solid #cbd5e1',
  borderRadius: 12,
  padding: '12px 14px',
  fontSize: 15,
  outline: 'none',
  color: '#1f2937',
  caretColor: '#14532d',
  colorScheme: 'light',
  background: '#fff'
}

const sectionTitleStil = { margin: 0, fontSize: 22, fontWeight: 800, color: '#14532d' }

export default function BakimPage({ kullanici, geri, oturum }) {
  const email = (oturum?.user?.email || '').toLowerCase().trim()
  const bakimYetkili = BAKIM_YETKILI_EMAILLER.includes(email)
  const admin = email === 'mustafa@csrplastic.com'
  const rutinYazabilir = BAKIM_RUTIN_YAZAN_EMAILLER.includes(email)

  const [arizalar, setArizalar] = useState([])
  const [kendiTakip, setKendiTakip] = useState({ uid: null, liste: [], hata: '', yukleniyor: true })
  const uid = oturum?.user?.id
  const kendi = kendiTakip.uid === uid ? kendiTakip.liste : []
  async function kendiBildirimlerimiGetir() {
    if (!uid) return
    setKendiTakip({ uid, liste: [], hata: '', yukleniyor: true })
    const { data, error } = await supabase.rpc('csr_bakim_kendi_bildirimlerim')
    setKendiTakip({ uid, liste: error ? [] : (data || []), hata: error?.message || '', yukleniyor: false })
  }
  useEffect(() => { kendiBildirimlerimiGetir() }, [uid])
  const [rutinler, setRutinler] = useState([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [mesaj, setMesaj] = useState('')
  const [dosya, setDosya] = useState(null)
  const [panel, setPanel] = useState('acik')
  const [form, setForm] = useState({ ekipman: '', konum: '', aciklama: '', oncelik: 'Normal' })
  const [rutinForm, setRutinForm] = useState({ baslik: '', aciklama: '' })
  const [arsivAcikTarih, setArsivAcikTarih] = useState(null)

  async function listeyiGetir() {
    if (!bakimYetkili) return
    setYukleniyor(true)
    const { data, error } = await supabase
      .from('bakim_ariza_kayitlari')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) setMesaj('Arıza listesi yüklenemedi: ' + error.message)
    else setArizalar(data || [])

    const rutinSonuc = await supabase
      .from('bakim_gunluk_isler')
      .select('*')
      .order('created_at', { ascending: false })

    if (rutinSonuc.error) setMesaj('Günlük işler yüklenemedi: ' + rutinSonuc.error.message)
    else setRutinler(rutinSonuc.data || [])

    setYukleniyor(false)
  }

  useEffect(() => { listeyiGetir() }, [email, bakimYetkili])

  async function arizaEkle(e) {
    e.preventDefault()
    setMesaj('Arıza bildirimi gönderiliyor...')
    let gorselUrl = null

    if (dosya) {
      const dosyaYolu = `${Date.now()}-${Math.random().toString(36).slice(2)}-${dosya.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const yukleme = await supabase.storage.from(BAKIM_ARIZA_BUCKET).upload(dosyaYolu, dosya, { upsert: false })
      if (yukleme.error) {
        setMesaj('Görsel yüklenemedi: ' + yukleme.error.message)
        return
      }
      gorselUrl = dosyaYolu
    }

    const { error } = await supabase.from('bakim_ariza_kayitlari').insert({
      ekipman: form.ekipman.trim(),
      konum: form.konum.trim(),
      aciklama: form.aciklama.trim(),
      oncelik: form.oncelik,
      bildiren_email: email,
      bildiren: kullanici,
      gorsel_yolu: gorselUrl,
      durum: 'Açık'
    })

    if (error) setMesaj('Kayıt oluşturulamadı: ' + error.message)
    else {
      setForm({ ekipman: '', konum: '', aciklama: '', oncelik: 'Normal' })
      setDosya(null)
      setMesaj('Arıza bildirimi başarıyla açıldı.')
      kendiBildirimlerimiGetir()
      if (bakimYetkili) listeyiGetir()
    }
  }

  async function rutinEkle(e) {
    e.preventDefault()
    if (!rutinYazabilir) {
      setMesaj('Günlük iş ekleme yetkiniz yok.')
      return
    }
    const { error } = await supabase.from('bakim_gunluk_isler').insert({
      baslik: rutinForm.baslik.trim(),
      aciklama: rutinForm.aciklama.trim(),
      ekleyen_email: email,
      ekleyen: kullanici
    })
    if (error) setMesaj('Günlük iş kaydedilemedi: ' + error.message)
    else {
      setRutinForm({ baslik: '', aciklama: '' })
      setMesaj('Günlük bakım işi kaydedildi.')
      listeyiGetir()
    }
  }

  async function rutinSil(id) {
    if (!admin || !window.confirm('Bu günlük iş kaydını silmek istiyor musunuz?')) return
    const { error } = await supabase.from('bakim_gunluk_isler').delete().eq('id', id)
    if (error) setMesaj('Kayıt silinemedi: ' + error.message)
    else listeyiGetir()
  }

  async function durumDegistir(ariza, yeniDurum) {
    const now = new Date().toISOString()
    const update = yeniDurum === 'Müdahale Ediliyor'
      ? {
          durum: yeniDurum,
          mudahale_baslangic: ariza.mudahale_baslangic || now,
          mudahale_eden_email: email,
          mudahale_eden: kullanici
        }
      : {
          durum: 'Kapandı',
          mudahale_baslangic: ariza.mudahale_baslangic || now,
          mudahale_eden_email: ariza.mudahale_eden_email || email,
          mudahale_eden: ariza.mudahale_eden || kullanici,
          kapandi_at: now,
          kapatan_email: email,
          kapatan: kullanici
        }

    const { error } = await supabase.from('bakim_ariza_kayitlari').update(update).eq('id', ariza.id)
    if (error) setMesaj('Durum güncellenemedi: ' + error.message)
    else {
      setMesaj('Arıza durumu güncellendi.')
      listeyiGetir()
      kendiBildirimlerimiGetir()
    }
  }

  async function gorselGoster(path) {
    if (!path) return
    const { data, error } = await supabase.storage.from(BAKIM_ARIZA_BUCKET).createSignedUrl(path, 3600)
    if (error) setMesaj('Görsel açılamadı: ' + error.message)
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  const aciklar = useMemo(() => arizalar.filter(a => a.durum !== 'Kapandı'), [arizalar])
  const kapananlar = useMemo(() => arizalar.filter(a => a.durum === 'Kapandı'), [arizalar])
  const mudahaleEdilenler = useMemo(() => arizalar.filter(a => a.durum === 'Müdahale Ediliyor'), [arizalar])

  const haftaBaslangic = new Date()
  haftaBaslangic.setHours(0, 0, 0, 0)
  haftaBaslangic.setDate(haftaBaslangic.getDate() - ((haftaBaslangic.getDay() + 6) % 7))
  const haftaSonu = new Date(haftaBaslangic)
  haftaSonu.setDate(haftaSonu.getDate() + 7)

  const buHaftaIsler = rutinler.filter(r => new Date(r.created_at) >= haftaBaslangic && new Date(r.created_at) < haftaSonu)
  const buHaftaKapanan = kapananlar.filter(a => a.kapandi_at && new Date(a.kapandi_at) >= haftaBaslangic && new Date(a.kapandi_at) < haftaSonu)
  const buHaftaMudahale = buHaftaKapanan
    .filter(a => a.mudahale_baslangic)
    .map(a => new Date(a.mudahale_baslangic) - new Date(a.created_at))
  const ortHaftaMudahale = buHaftaMudahale.length
    ? buHaftaMudahale.reduce((x, y) => x + y, 0) / buHaftaMudahale.length
    : 0

  const ayBaslangic = new Date()
  ayBaslangic.setDate(1)
  ayBaslangic.setHours(0, 0, 0, 0)
  const buAyArizalar = arizalar.filter(a => new Date(a.created_at) >= ayBaslangic)
  const makineSayilari = Object.entries(
    buAyArizalar.reduce((acc, a) => {
      const key = a.ekipman || 'Belirtilmeyen ekipman'
      acc[key] = (acc[key] || 0) + 1
      return acc
    }, {})
  ).map(([name, ariza]) => ({ name, ariza })).sort((a, b) => b.ariza - a.ariza).slice(0, 8)

  const buAyKapanan = kapananlar.filter(a => a.kapandi_at && new Date(a.kapandi_at) >= ayBaslangic)
  const personelPerformans = Object.entries(
    buAyKapanan.reduce((acc, a) => {
      const key = a.mudahale_eden || a.kapatan || 'Personel belirtilmedi'
      acc[key] = (acc[key] || 0) + 1
      return acc
    }, {})
  ).map(([name, tamamlanan]) => ({ name, tamamlanan })).sort((a, b) => b.tamamlanan - a.tamamlanan)

  const buAySureler = buAyKapanan
    .filter(a => a.mudahale_baslangic)
    .map(a => new Date(a.mudahale_baslangic) - new Date(a.created_at))
  const ortAyMudahale = buAySureler.length ? buAySureler.reduce((x, y) => x + y, 0) / buAySureler.length : 0

  const arsivGruplari = useMemo(() => {
    return kapananlar.reduce((acc, ariza) => {
      const key = tarihEtiketi(ariza.kapandi_at || ariza.created_at)
      if (!acc[key]) acc[key] = []
      acc[key].push(ariza)
      return acc
    }, {})
  }, [kapananlar])

  const acikKartlar = [
    { id: 'acik', emoji: '🧰', title: 'Açık Arızalar', value: aciklar.length, sub: 'Anlık takip' },
    { id: 'gunluk', emoji: '🗓️', title: 'Günlük Bakım', value: rutinler.length, sub: 'Görev klasörü' },
    { id: 'haftalik', emoji: '📅', title: 'Haftalık Rapor', value: buHaftaIsler.length + buHaftaKapanan.length, sub: 'Özet görünüm' },
    { id: 'aylik', emoji: '📊', title: 'Aylık Analiz', value: buAyArizalar.length, sub: 'Makine ve performans' },
    { id: 'arsiv', emoji: '🗂️', title: 'Kapanan Arşiv', value: kapananlar.length, sub: 'Tamamlanan kayıtlar' }
  ]

  const oncelikler = ['Düşük', 'Normal', 'Yüksek', 'Acil']

  return (
    <div className="csr-bakim-page" style={sayfaStil}>
      <style>{`
        .csr-bakim-page {
  container-type: inline-size;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.csr-bakim-page * {
  box-sizing: border-box;
  min-width: 0;
}

.csr-bakim-page input,
.csr-bakim-page textarea,
.csr-bakim-page select,
.csr-bakim-page img,
.csr-bakim-page button {
  max-width: 100%;
}

.csr-bakim-page {
  overflow-wrap: anywhere;
}

@container (max-width: 780px) {
  .csr-bakim-layout,
  .csr-bakim-photo,
  .csr-bakim-fields {
    grid-template-columns: minmax(0, 1fr) !important;
  }
}

@container (max-width: 520px) {
  .csr-bakim-page > div:first-of-type > div {
    flex-direction: column;
    align-items: stretch !important;
  }

  .csr-bakim-page > div:first-of-type > div > div {
    width: 100%;
    max-width: 100%;
  }

  .csr-bakim-page h2 {
    font-size: 24px !important;
  }

  .csr-bakim-page input,
  .csr-bakim-page textarea,
  .csr-bakim-page select {
    font-size: 16px !important;
  }
}
        @container (max-width: 780px) { .csr-bakim-layout, .csr-bakim-photo { grid-template-columns: minmax(0, 1fr) !important; } }
        .csr-bakim-page input:not([type="file"]), .csr-bakim-page textarea, .csr-bakim-page select { color: #1f2937 !important; background-color: #fff !important; -webkit-text-fill-color: #1f2937; color-scheme: light; }
        .csr-bakim-page input::placeholder, .csr-bakim-page textarea::placeholder { color: #64748b !important; -webkit-text-fill-color: #64748b; opacity: 1; }
        .csr-bakim-page input[type="file"] { color: #334155; color-scheme: light; max-width: 100%; }
        .csr-bakim-page input::file-selector-button { background: #e2e8f0; color: #1f2937; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 9px; }
        .csr-bakim-page input:focus-visible, .csr-bakim-page textarea:focus-visible { outline: 2px solid #16a34a; outline-offset: 2px; }
        @media (max-width: 900px) { .csr-bakim-layout, .csr-bakim-photo, .csr-bakim-fields { grid-template-columns: minmax(0, 1fr) !important; } }
      `}</style>
      <div style={{ ...kartStil, padding: 18, marginBottom: 18, background: 'linear-gradient(135deg, #166534 0%, #22c55e 100%)', color: '#fff' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <button onClick={geri} style={{ padding: '10px 14px', border: '1px solid rgba(255,255,255,.35)', background: 'rgba(255,255,255,.15)', color: '#fff', borderRadius: 12, cursor: 'pointer', fontWeight: 700, marginBottom: 10 }}>← Bölüm seçimine dön</button>
            <h2 style={{ margin: 0, fontSize: 30, fontWeight: 900 }}>🛠️ Mekanik / Elektrik Bakım</h2>
            <p style={{ margin: '8px 0 0', maxWidth: 760, lineHeight: 1.55 }}>
              Arıza bildirimleri oluşturun, açık arızaları takip edin, günlük bakım çalışmalarını kaydedin ve kapanan işleri arşiv görünümünde yönetin.
            </p>
          </div>
          {bakimYetkili && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, width: '100%', maxWidth: 340 }}>
            <div style={{ background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 12 }}><div style={{ opacity: .9, fontSize: 13 }}>Açık arıza</div><div style={{ fontSize: 30, fontWeight: 900 }}>{aciklar.length}</div></div>
            <div style={{ background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 12 }}><div style={{ opacity: .9, fontSize: 13 }}>Müdahale ediliyor</div><div style={{ fontSize: 30, fontWeight: 900 }}>{mudahaleEdilenler.length}</div></div>
            <div style={{ background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 12 }}><div style={{ opacity: .9, fontSize: 13 }}>Bugünkü bildirimler</div><div style={{ fontSize: 30, fontWeight: 900 }}>{arizalar.filter(a => tarihEtiketi(a.created_at) === tarihEtiketi(new Date())).length}</div></div>
            <div style={{ background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 12 }}><div style={{ opacity: .9, fontSize: 13 }}>Kapanan kayıt</div><div style={{ fontSize: 30, fontWeight: 900 }}>{kapananlar.length}</div></div>
          </div>}
        </div>
      </div>

      {mesaj && (
        <div style={{ ...kartStil, marginBottom: 16, padding: 14, background: '#f0fdf4', borderColor: '#86efac', color: '#166534', fontWeight: 700 }}>
          {mesaj}
        </div>
      )}

      <div className="csr-bakim-layout" style={{ display: 'grid', gridTemplateColumns: bakimYetkili ? 'minmax(0, 1.1fr) minmax(0, 0.9fr)' : 'minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <form onSubmit={arizaEkle} style={{ ...kartStil, padding: 20, background: '#fffbeb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <h3 style={sectionTitleStil}>Yeni Arıza Bildir</h3>
              <p style={{ margin: '6px 0 0', color: '#4b5563' }}>Arıza bilgilerini düzenli biçimde girin. Bakım ekibi bu kayda göre müdahaleyi başlatır.</p>
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 999, background: '#fff', border: '1px solid #fde68a', fontWeight: 800, color: '#92400e' }}>Bildiren: {kullanici || email || '-'}</div>
          </div>

          <div className="csr-bakim-fields" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
            <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
              Makine / Ekipman *
              <input required value={form.ekipman} onChange={e => setForm({ ...form, ekipman: e.target.value })} placeholder="Örn: Granül makinesi 2" style={inputStil} />
            </label>
            <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
              Konum / Hat
              <input value={form.konum} onChange={e => setForm({ ...form, konum: e.target.value })} placeholder="Örn: 2. hat, motor tarafı" style={inputStil} />
            </label>
          </div>

          <div style={{ marginTop: 16 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Öncelik</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {oncelikler.map(oncelik => {
                const aktif = form.oncelik === oncelik
                const renk = oncelikRenk(oncelik)
                return (
                  <button
                    key={oncelik}
                    type="button"
                    onClick={() => setForm({ ...form, oncelik })}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 999,
                      border: `1px solid ${aktif ? renk : '#d1d5db'}`,
                      background: aktif ? `${renk}15` : '#fff',
                      color: aktif ? renk : '#374151',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {oncelik}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
              Arıza Açıklaması *
              <textarea required rows={5} value={form.aciklama} onChange={e => setForm({ ...form, aciklama: e.target.value })} placeholder="Arızayı ve gözlenen durumu ayrıntılı yazın..." style={{ ...inputStil, resize: 'vertical' }} />
            </label>
          </div>

          <div className="csr-bakim-photo" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr auto', gap: 14, alignItems: 'stretch' }}>
            <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
              Arıza Fotoğrafı (isteğe bağlı)
              <div style={{ border: '2px dashed #cbd5e1', borderRadius: 14, background: '#fff', padding: 16 }}>
                <div style={{ fontSize: 28, marginBottom: 6 }}>📷</div>
                <div style={{ color: '#4b5563', marginBottom: 8 }}>Fotoğraf seçerek arızayı daha net gösterebilirsiniz.</div>
                <input type="file" accept="image/*" onChange={e => setDosya(e.target.files?.[0] || null)} />
                {dosya && <div style={{ marginTop: 8, color: '#166534', fontWeight: 700 }}>Seçilen görsel: {dosya.name}</div>}
              </div>
            </label>
            <div style={{ ...kartStil, padding: 16, minWidth: 0, background: '#fff' }}>
              <div style={{ fontWeight: 800, color: '#166534', marginBottom: 8 }}>Bildirim Özeti</div>
              <div style={{ fontSize: 14, lineHeight: 1.6, color: '#475569' }}>
                <div><b>Öncelik:</b> {form.oncelik}</div>
                <div><b>Kullanıcı:</b> {kullanici || '-'}</div>
                <div><b>Fotoğraf:</b> {dosya ? 'Var' : 'Yok'}</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <button type="submit" style={{ padding: '13px 18px', borderRadius: 12, border: 0, background: '#b45309', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>Arıza Bildirimini Aç</button>
            <button type="button" onClick={() => { setForm({ ekipman: '', konum: '', aciklama: '', oncelik: 'Normal' }); setDosya(null) }} style={{ padding: '13px 18px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', color: '#334155', fontWeight: 800, cursor: 'pointer' }}>Formu Temizle</button>
          </div>
        </form>

        <div style={{ display: 'grid', gap: 16 }}>
          {bakimYetkili && <div style={{ ...kartStil, padding: 18, background: '#f8fafc' }}>
            <h3 style={sectionTitleStil}>Bakım Durum Özeti</h3>
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fff', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}><span>Açık arıza</span><b>{aciklar.length}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fff', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}><span>Müdahale bekleyen</span><b>{aciklar.filter(a => a.durum === 'Açık').length}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fff', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}><span>Müdahale süren</span><b>{mudahaleEdilenler.length}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fff', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}><span>Günlük bakım kaydı</span><b>{rutinler.length}</b></div>
            </div>
          </div>}

          {!bakimYetkili && (
            <div style={{ ...kartStil, padding: 18, background: '#f8fafc' }}>
              <h3 style={sectionTitleStil}>Bildirim Gönderme Ekranı</h3>
              <p style={{ margin: '10px 0 0', color: '#475569', lineHeight: 1.6 }}>
                Arıza bildiriminiz bakım ekibine iletilir. Açık arızalar, müdahale ekranları ve raporlar yalnızca yetkili bakım kullanıcılarına görünür.
              </p>
            </div>
          )}
        </div>
      </div>

      <section style={{ ...kartStil, padding: 16, marginTop: 18, textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={sectionTitleStil}>Arıza Bildirimlerim</h3>
          <button type="button" onClick={kendiBildirimlerimiGetir} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534' }}>Yenile</button>
        </div>
        {kendiTakip.uid !== uid || kendiTakip.yukleniyor ? <p>Bildirimler yükleniyor...</p> : kendiTakip.hata ? <p role="alert" style={{color:'#b91c1c'}}>Bildirimler yüklenemedi. Yenile ile tekrar deneyin.</p> : !kendi.length ? <p>Henüz kendi adınıza arıza bildirimi yok.</p> : kendi.map(a => {
          const renk = durumRenk(a.durum)
          return <article key={a.id} style={{border:'1px solid #d7f0df',borderRadius:12,padding:12,marginTop:12,background:'#fff',overflowWrap:'anywhere'}}>
            <div style={{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'space-between',alignItems:'center'}}><strong>{a.ekipman}</strong><span style={{background:renk.bg,color:renk.text,borderRadius:8,padding:'5px 8px',fontWeight:700}}>{a.durum}</span></div>
            <div style={{color:'#475569',fontSize:13,marginTop:6}}>{tarihSaat(a.created_at)} · {a.oncelik || 'Normal'} · {a.konum || 'Konum belirtilmedi'}</div>
            <p style={{whiteSpace:'pre-wrap',margin:'8px 0',color:'#1f2937'}}>{a.aciklama}</p>
            {a.kapandi_at && <small>Kapanış: {tarihSaat(a.kapandi_at)}</small>}
          </article>
        })}
      </section>

      {bakimYetkili && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0 16px' }}>
            {acikKartlar.map(k => {
              const aktif = panel === k.id
              return (
                <button
                  key={k.id}
                  onClick={() => setPanel(k.id)}
                  style={{
                    ...kartStil,
                    cursor: 'pointer',
                    borderColor: aktif ? '#86efac' : '#d7f0df',
                    background: aktif ? '#f0fdf4' : '#fff',
                    padding: 16,
                    textAlign: 'left',
                    minWidth: 0,
                    flex: '1 1 180px'
                  }}
                >
                  <div style={{ fontSize: 24 }}>{k.emoji}</div>
                  <div style={{ marginTop: 8, fontWeight: 800 }}>{k.title}</div>
                  <div style={{ fontSize: 26, fontWeight: 900, color: '#166534', marginTop: 6 }}>{k.value}</div>
                  <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>{k.sub}</div>
                </button>
              )
            })}
          </div>

          {panel === 'acik' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                <div>
                  <h3 style={sectionTitleStil}>Açık Arızalar</h3>
                  <p style={{ margin: '6px 0 0', color: '#64748b' }}>Bakım ekibi bu ekrandan arızaları üstlenebilir ve kapatabilir.</p>
                </div>
                <button onClick={listeyiGetir} style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 800 }}>Yenile</button>
              </div>

              {yukleniyor ? <p>Yükleniyor...</p> : aciklar.length === 0 ? <p>Şu anda açık arıza yok.</p> : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {aciklar.map(a => {
                    const dRenk = durumRenk(a.durum)
                    return (
                      <article key={a.id} style={{ border: `1px solid ${dRenk.border}`, borderLeft: `6px solid ${oncelikRenk(a.oncelik)}`, borderRadius: 16, padding: 16, background: '#fff' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: 20 }}>{a.ekipman}</h4>
                            <div style={{ marginTop: 6, color: '#475569' }}><b>Konum:</b> {a.konum || 'Belirtilmedi'} · <b>Bildiren:</b> {a.bildiren || a.bildiren_email}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ padding: '7px 12px', borderRadius: 999, background: `${oncelikRenk(a.oncelik)}15`, color: oncelikRenk(a.oncelik), fontWeight: 800 }}>{a.oncelik}</span>
                            <span style={{ padding: '7px 12px', borderRadius: 999, background: dRenk.bg, color: dRenk.text, border: `1px solid ${dRenk.border}`, fontWeight: 800 }}>{a.durum}</span>
                          </div>
                        </div>
                        <p style={{ whiteSpace: 'pre-wrap', margin: '12px 0', lineHeight: 1.65 }}>{a.aciklama}</p>
                        <div style={{ color: '#64748b', fontSize: 14 }}>
                          Bildirim: {tarihSaat(a.created_at)} · Müdahale süresi: {a.mudahale_baslangic ? sureFormatla(new Date(a.mudahale_baslangic) - new Date(a.created_at)) : 'Henüz müdahale edilmedi'}
                        </div>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                          {a.gorsel_yolu && <button onClick={() => gorselGoster(a.gorsel_yolu)} style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 800 }}>📷 Fotoğrafı Aç</button>}
                          {a.durum === 'Açık' && <button onClick={() => durumDegistir(a, 'Müdahale Ediliyor')} style={{ padding: '10px 14px', borderRadius: 12, border: 0, background: '#2563eb', color: '#fff', cursor: 'pointer', fontWeight: 800 }}>🧰 Üstlen / Müdahaleyi Başlat</button>}
                          <button onClick={() => durumDegistir(a, 'Kapandı')} style={{ padding: '10px 14px', borderRadius: 12, border: 0, background: '#15803d', color: '#fff', cursor: 'pointer', fontWeight: 800 }}>✓ Arızayı Kapat</button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {panel === 'gunluk' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18, background: '#eff6ff' }}>
              <div style={{ marginBottom: 16 }}>
                <h3 style={sectionTitleStil}>Günlük Bakım İşleri</h3>
                <p style={{ margin: '6px 0 0', color: '#64748b' }}>Rutin kontroller ve bakım notlarını düzenli şekilde kaydedin.</p>
              </div>
              {rutinYazabilir ? (
                <form onSubmit={rutinEkle} style={{ ...kartStil, padding: 16, background: '#fff', marginBottom: 16 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                    <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
                      İş başlığı *
                      <input required value={rutinForm.baslik} onChange={e => setRutinForm({ ...rutinForm, baslik: e.target.value })} placeholder="Örn. Konveyör rulman kontrolü" style={inputStil} />
                    </label>
                    <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
                      Yapan kişi
                      <input value={kullanici || ''} readOnly style={{ ...inputStil, background: '#f8fafc' }} />
                    </label>
                  </div>
                  <label style={{ display: 'grid', gap: 8, fontWeight: 700, marginTop: 14 }}>
                    Yapılan çalışma / açıklama
                    <textarea rows={4} value={rutinForm.aciklama} onChange={e => setRutinForm({ ...rutinForm, aciklama: e.target.value })} placeholder="Yapılan işi veya notları yazın" style={{ ...inputStil, resize: 'vertical' }} />
                  </label>
                  <button type="submit" style={{ marginTop: 14, padding: '12px 16px', border: 0, borderRadius: 12, background: '#15803d', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>+ Günlük İşi Kaydet</button>
                </form>
              ) : (
                <div style={{ ...kartStil, padding: 14, background: '#fff', marginBottom: 16 }}>Günlük iş ekleme yetkisi yalnız ilgili bakım hesaplarındadır.</div>
              )}

              {rutinler.length === 0 ? <p>Henüz günlük bakım kaydı yok.</p> : rutinler.map(r => (
                <article key={r.id} style={{ ...kartStil, padding: 14, background: '#fff', marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <b>{r.baslik}</b>
                    <small>{tarihSaat(r.created_at)}</small>
                  </div>
                  <p style={{ whiteSpace: 'pre-wrap', margin: '10px 0' }}>{r.aciklama || 'Açıklama yok'}</p>
                  <div style={{ color: '#64748b' }}>{r.ekleyen || r.ekleyen_email}</div>
                  {admin && <button onClick={() => rutinSil(r.id)} style={{ marginTop: 10, padding: '8px 12px', borderRadius: 10, border: '1px solid #fecaca', background: '#fff1f2', color: '#b91c1c', cursor: 'pointer', fontWeight: 800 }}>🗑️ Sil</button>}
                </article>
              ))}
            </section>
          )}

          {panel === 'haftalik' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18 }}>
              <h3 style={sectionTitleStil}>Haftalık Bakım Raporu</h3>
              <p style={{ margin: '6px 0 14px', color: '#64748b' }}>Rapor aralığı: {haftaBaslangic.toLocaleDateString('tr-TR')} – {new Date(haftaSonu.getTime() - 1).toLocaleDateString('tr-TR')}</p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Rutin iş sayısı</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buHaftaIsler.length}</div></div>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Kapatılan arıza</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buHaftaKapanan.length}</div></div>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Ortalama müdahale</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buHaftaMudahale.length ? sureFormatla(ortHaftaMudahale) : 'Veri yok'}</div></div>
              </div>
              <h4>Bu hafta eklenen rutin çalışmalar</h4>
              {buHaftaIsler.length ? buHaftaIsler.map(r => <div key={r.id} style={{ padding: '10px 0', borderBottom: '1px solid #e5e7eb' }}><b>{r.baslik}</b> · {r.ekleyen || r.ekleyen_email} <small>{new Date(r.created_at).toLocaleDateString('tr-TR')}</small><p style={{ margin: '6px 0 0' }}>{r.aciklama}</p></div>) : <p>Bu hafta rutin çalışma kaydı yok.</p>}
              <h4 style={{ marginTop: 18 }}>Bu hafta kapatılan arızalar</h4>
              {buHaftaKapanan.length ? buHaftaKapanan.map(a => <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid #e5e7eb' }}><b>{a.ekipman}</b> · {a.mudahale_eden || '-'} · Müdahale: {a.mudahale_baslangic ? sureFormatla(new Date(a.mudahale_baslangic) - new Date(a.created_at)) : '-'}</div>) : <p>Bu hafta kapatılmış arıza yok.</p>}
            </section>
          )}

          {panel === 'aylik' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18 }}>
              <h3 style={sectionTitleStil}>Aylık Bakım Analizi</h3>
              <p style={{ margin: '6px 0 14px', color: '#64748b' }}>{ayBaslangic.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })} dönemi</p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Bu ay bildirilen arıza</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buAyArizalar.length}</div></div>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Bu ay kapatılan</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buAyKapanan.length}</div></div>
                <div style={{ ...kartStil, padding: 14, background: '#f8fafc', minWidth: 0 }}><b>Ortalama müdahale</b><div style={{ fontSize: 28, fontWeight: 900, color: '#166534' }}>{buAySureler.length ? sureFormatla(ortAyMudahale) : 'Veri yok'}</div></div>
              </div>
              <h4>En çok arıza bildirilen makineler</h4>
              {makineSayilari.length ? (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={makineSayilari}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="ariza" name="Arıza sayısı" fill="#f97316" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <p>Bu ay arıza verisi yok.</p>}
              <h4>Bakım personeli performansı</h4>
              {personelPerformans.length ? (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={personelPerformans}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="tamamlanan" name="Kapatılan arıza" fill="#16a34a" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <p>Bu ay personel tarafından kapatılmış arıza yok.</p>}
            </section>
          )}

          {panel === 'arsiv' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18 }}>
              <h3 style={sectionTitleStil}>Kapanan Arıza Arşivi</h3>
              <p style={{ margin: '6px 0 14px', color: '#64748b' }}>Kapanan kayıtlar tarih bazlı dosyalanır. Bir tarihi açarak ilgili arızaları görüntüleyin.</p>
              {Object.keys(arsivGruplari).length === 0 ? <p>Henüz kapanmış arıza yok.</p> : Object.entries(arsivGruplari).map(([tarih, liste]) => {
                const acik = arsivAcikTarih === tarih
                return (
                  <div key={tarih} style={{ border: '1px solid #d7f0df', borderRadius: 14, marginBottom: 12, overflow: 'hidden' }}>
                    <button onClick={() => setArsivAcikTarih(acik ? null : tarih)} style={{ width: '100%', textAlign: 'left', padding: '14px 16px', border: 0, background: acik ? '#f0fdf4' : '#fff', cursor: 'pointer', fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>📁 {tarih}</span>
                      <span>{liste.length} kayıt {acik ? '▲' : '▼'}</span>
                    </button>
                    {acik && (
                      <div style={{ padding: 14, background: '#f8fafc' }}>
                        {liste.map(a => (
                          <article key={a.id} style={{ ...kartStil, padding: 14, marginBottom: 10, background: '#fff' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                              <b>{a.ekipman}</b>
                              <small>Kapanış: {tarihSaat(a.kapandi_at)}</small>
                            </div>
                            <div style={{ color: '#475569', marginTop: 6 }}><b>Konum:</b> {a.konum || 'Belirtilmedi'} · <b>Müdahale eden:</b> {a.mudahale_eden || '-'}</div>
                            <p style={{ whiteSpace: 'pre-wrap', margin: '10px 0' }}>{a.aciklama}</p>
                            <small style={{ color: '#64748b' }}>
                              Bildirim: {tarihSaat(a.created_at)} · Müdahale: {a.mudahale_baslangic ? tarihSaat(a.mudahale_baslangic) : '-'} · Süre: {a.mudahale_baslangic ? sureFormatla(new Date(a.mudahale_baslangic) - new Date(a.created_at)) : '-'}
                            </small>
                            {a.gorsel_yolu && <div><button onClick={() => gorselGoster(a.gorsel_yolu)} style={{ marginTop: 10, padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 800 }}>📷 Fotoğrafı Aç</button></div>}
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          )}
        </>
      )}
    </div>
  )
}
