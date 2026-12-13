import { useBildirimState } from '../../components/csrBildirim.js'
import { bakimGorsel } from './bakimGorsel.js'
import KameraCekim from '../../components/KameraCekim.jsx'
import useFormTaslak from '../../components/useFormTaslak'
import FormTaslakDurum from '../../components/FormTaslakDurum'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import BakimRaporu from './BakimRaporu.jsx'

import { bakimEkipUyesi, BAKIM_FURKAN_UID, BAKIM_ADMIN_UID, BAKIM_PERSONELLER, bakimAtamaYetkisi, bakimBugun, bakimGunlukYazabilir, bakimGunlukYonetebilir } from './bakimYetki.js'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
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

export default function BakimPage({ kullanici, geri, oturum, arsiveGit, yetkiOzeti, rol }) {
  const email = (oturum?.user?.email || '').toLowerCase().trim()
  const bakimYetkili = bakimEkipUyesi(oturum?.user, yetkiOzeti, rol)
  const raporYetkili = [BAKIM_ADMIN_UID, BAKIM_FURKAN_UID].includes(oturum?.user?.id)
  const rutinYazabilir = bakimGunlukYazabilir(oturum?.user)
  const rutinYonetebilir = bakimGunlukYonetebilir(oturum?.user)

  const [arizalar, setArizalar] = useState([])
  const [kendiTakip, setKendiTakip] = useState({ uid: null, liste: [], hata: '', yukleniyor: true })
  const uid = oturum?.user?.id
  const kendi = kendiTakip.uid === uid ? kendiTakip.liste : []
  const kendiAktif = kendi.filter(a=>a.durum!=='Kapandı')
  async function kendiBildirimlerimiGetir() {
    if (!uid) return
    setKendiTakip({ uid, liste: [], hata: '', yukleniyor: true })
    const { data, error } = await supabase.rpc('csr_bakim_kendi_bildirimlerim')
    setKendiTakip({ uid, liste: error ? [] : (data || []), hata: error?.message || '', yukleniyor: false })
  }
  useEffect(() => { kendiBildirimlerimiGetir() }, [uid])
  const [rutinler, setRutinler] = useState([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [mesaj, setMesaj] = useBildirimState('')
  const [dosya, setDosya] = useState(null)
  const [atama, setAtama] = useState(null)
  const [notForm, setNotForm] = useState(null)
  const atamaYetkili = bakimAtamaYetkisi(oturum?.user)
  const [kapanis, setKapanis] = useState(null)
  const [islemSuruyor, setIslemSuruyor] = useState(false)
  const [panel, setPanel] = useState('acik')
  const [form, setForm] = useState({ ekipman: '', konum: '', aciklama: '', oncelik: 'Normal' })
  const rutinTaslak=useFormTaslak({uid,form:'bakim_gunluk',enabled:rutinYazabilir,initial:()=>({baslik:'',aciklama:'',tarih:'',yapanId:''})})
  const rutinForm=rutinTaslak.data, setRutinForm=rutinTaslak.set
  const [rutinKaydediliyor, setRutinKaydediliyor] = useState(false)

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
      if (! ["image/jpeg","image/png","image/webp"].includes(dosya.type) || dosya.size > 10*1024*1024 || dosya.size === 0) { setMesaj("JPEG, PNG veya WebP (en fazla 10 MB) seçin."); return }
      let hazir; try { hazir = await bakimGorsel(dosya) } catch (e) { setMesaj(e.message || "Fotoğraf hazırlanamadı."); return }
      const dosyaYolu = `${Date.now()}-${Math.random().toString(36).slice(2)}-${hazir.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const yukleme = await supabase.storage.from(BAKIM_ARIZA_BUCKET).upload(dosyaYolu, hazir, { upsert: false })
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
    if (!rutinYazabilir || rutinKaydediliyor || rutinTaslak.blocked) return
    const bugun = bakimBugun()
    const tarih = rutinYonetebilir ? rutinForm.tarih || bugun : bugun
    const yapanId = rutinYonetebilir ? rutinForm.yapanId || uid : uid
    if (!rutinForm.baslik.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(tarih) || tarih > bugun || !BAKIM_PERSONELLER.some(p => p.id === yapanId)) {
      setMesaj('İş başlığını, personeli ve geçerli bakım tarihini kontrol edin.'); return
    }
    setRutinKaydediliyor(true)
    try {
      if (!await rutinTaslak.flush()) { setMesaj('Taslak sunucuyla eşitlenmedi.'); return }
      const { error } = await supabase.from('bakim_gunluk_isler').insert({
        baslik: rutinForm.baslik.trim(), aciklama: rutinForm.aciklama.trim(),
        ekleyen_email: email, ekleyen: kullanici, bakim_tarihi: tarih, yapan_personel_id: yapanId
      })
      if (error) throw error
      try { await rutinTaslak.finish() } catch { setMesaj('Kayıt tamamlandı ancak taslak temizlenemedi. Arşivi kontrol edin.'); listeyiGetir(); return }
      setMesaj('Günlük bakım işi kaydedildi.')
      listeyiGetir()
    } catch (error) { setMesaj('Günlük iş kaydedilemedi: ' + error.message) }
    finally { setRutinKaydediliyor(false) }
  }


  async function durumDegistir(ariza, yeniDurum, cozum = null, fotoYolu = null) {
    if (!bakimYetkili) return false
    if (yeniDurum === 'Kapandı' && !cozum?.trim()) { setMesaj('Çözüm açıklaması zorunludur.'); return false }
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
          kapatan: kullanici,
          cozum_aciklamasi: cozum.trim(),
          kapanis_gorsel_yolu: fotoYolu
        }

    const { data, error } = await supabase.from('bakim_ariza_kayitlari').update(update).eq('id', ariza.id).eq('durum', ariza.durum).select('id').maybeSingle()
    if (error || !data) { setMesaj('Durum güncellenemedi: ' + (error?.message || 'Kayıt değişmiş veya yetkiniz yok.')); return false }
    else {
      setMesaj('Arıza durumu güncellendi.')
      listeyiGetir()
      kendiBildirimlerimiGetir()
      return true
    }
  }

  async function ekBilgiKaydet(e, ariza, tur) {
    e.preventDefault()
    if (islemSuruyor || !bakimYetkili || (tur === 'atama' && !atamaYetkili)) return
    setIslemSuruyor(true)
    try {
      const alan = tur === 'atama' ? 'atanan_personel_id' : 'mudahale_notu'
      const deger = tur === 'atama' ? atama?.personel || null : notForm?.metin.trim()
      if (tur === 'not' && !deger) throw new Error('Müdahale notu boş olamaz.')
      let q = supabase.from('bakim_ariza_kayitlari').update({[alan]:deger}).eq('id',ariza.id).eq('durum',ariza.durum)
      q = ariza[alan] == null ? q.is(alan,null) : q.eq(alan,ariza[alan])
      const {data,error} = await q.select('id').maybeSingle()
      if(error || !data) throw new Error(error?.message || 'Kayıt değişmiş veya yetkiniz yok.')
      setAtama(null); setNotForm(null); setMesaj('Kayıt güncellendi.'); await listeyiGetir()
    } catch(error) { setMesaj('İşlem başarısız: '+error.message) } finally { setIslemSuruyor(false) }
  }

  async function kapanisiKaydet(e, ariza) {
    e.preventDefault()
    if (islemSuruyor || !kapanis?.cozum.trim()) return
    setIslemSuruyor(true)
    try {
      let yol = null
      if (kapanis.foto) {
        const f = await bakimGorsel(kapanis.foto)
        if (!['image/jpeg','image/png','image/webp'].includes(f.type) || f.size > 10*1024*1024) throw new Error('JPEG, PNG veya WebP (en fazla 10 MB) seçin.')
        yol = `kapanis-${ariza.id}-${crypto.randomUUID()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
        const {error} = await supabase.storage.from(BAKIM_ARIZA_BUCKET).upload(yol, f, {upsert:false})
        if (error) throw error
      }
      if (await durumDegistir(ariza, 'Kapandı', kapanis.cozum, yol)) setKapanis(null)
    } catch (error) { setMesaj('Kapanış kaydedilemedi: ' + error.message) } finally { setIslemSuruyor(false) }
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

  const acikKartlar = [
    { id: 'acik', emoji: '🧰', title: 'Açık Arızalar', value: aciklar.length, sub: 'Anlık takip' },
    { id: 'gunluk', emoji: '🗓️', title: 'Günlük Bakım', value: rutinler.length, sub: 'Görev klasörü' },
    { id: 'haftalik', emoji: '📅', title: 'Haftalık Rapor', value: '›', sub: 'Özet görünüm' },
    { id: 'aylik', emoji: '📊', title: 'Aylık Analiz', value: '›', sub: 'Makine ve performans' },
    { id: 'arsiv', emoji: '🗂️', title: 'Dijital Arşiv', value: kapananlar.length, sub: 'Kapanan arızalar' }
  ]

  const gorunenKartlar = acikKartlar.filter(k => raporYetkili || !['haftalik','aylik'].includes(k.id))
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
          <FormBaslik no="BKM.FR.001" />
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
            <div style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
              Arıza Fotoğrafı (isteğe bağlı)
              <div style={{ border: '2px dashed #cbd5e1', borderRadius: 14, background: '#fff', padding: 16 }}>
                <div style={{ fontSize: 28, marginBottom: 6 }}>📷</div>
                <div style={{ color: '#4b5563', marginBottom: 8 }}>Kameradan fotoğraf çekerek arızayı daha net gösterebilirsiniz.</div>
                <KameraCekim format="image/jpeg" onCapture={setDosya}/>
                {dosya && <div style={{ marginTop: 8, color: '#166534', fontWeight: 700 }}>Çekilen görsel: {dosya.name}</div>}
              </div>
            </div>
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
        {kendiTakip.uid !== uid || kendiTakip.yukleniyor ? <p>Bildirimler yükleniyor...</p> : kendiTakip.hata ? <p role="alert" style={{color:'#b91c1c'}}>Bildirimler yüklenemedi. Yenile ile tekrar deneyin.</p> : !kendiAktif.length ? <p>Açık arıza bildiriminiz yok.</p> : kendiAktif.map(a => {
          const renk = durumRenk(a.durum)
          return <article key={a.id} style={{border:'1px solid #d7f0df',borderRadius:12,padding:12,marginTop:12,background:'#fff',overflowWrap:'anywhere'}}>
            <div style={{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'space-between',alignItems:'center'}}><strong>{a.ekipman}</strong><span style={{background:renk.bg,color:renk.text,borderRadius:8,padding:'5px 8px',fontWeight:700}}>{a.durum}</span></div>
            <div style={{color:'#475569',fontSize:13,marginTop:6}}>{tarihSaat(a.created_at)} · {a.oncelik || 'Normal'} · {a.konum || 'Konum belirtilmedi'}</div>
            <p style={{whiteSpace:'pre-wrap',margin:'8px 0',color:'#1f2937'}}>{a.aciklama}</p>
            {a.kapandi_at && <small>Kapanış: {tarihSaat(a.kapandi_at)}</small>}
          </article>
        })}
      <div className="csr-archive-shortcut"><span>Kapanan kendi bildirimleriniz Dijital Arşiv'de.</span><button type="button" onClick={()=>arsiveGit?.('bakim','kendi_arsiv')}>Geçmiş bildirimlerim ›</button></div>
      </section>

      {bakimYetkili && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0 16px' }}>
            {gorunenKartlar.map(k => {
              const aktif = panel === k.id
              return (
                <button
                  key={k.id}
                  onClick={() => k.id==='arsiv' ? arsiveGit?.('bakim','arsiv') : setPanel(k.id)}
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
                          <button onClick={() => setKapanis({id:a.id, cozum:'', foto:null})} disabled={islemSuruyor} style={{ padding: '10px 14px', borderRadius: 12, border: 0, background: '#15803d', color: '#fff', cursor: 'pointer', fontWeight: 800 }}>✓ Arızayı Kapat</button>
                        </div>
                        <div style={{marginTop:12,padding:10,background:'#f0fdf4',borderRadius:10}}>
                          <b>Görevlendirilen:</b> {BAKIM_PERSONELLER.find(p=>p.id===a.atanan_personel_id)?.ad || (a.atanan_personel_id ? 'Personel' : 'Henüz atanmadı')}
                          {a.atama_zamani && <div>{tarihSaat(a.atama_zamani)}</div>}
                          {a.mudahale_notu && <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}><b>Müdahale notu:</b> {a.mudahale_notu}</p>}
                          <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
                            {atamaYetkili && <button type="button" disabled={islemSuruyor} onClick={()=>{setAtama({id:a.id,personel:a.atanan_personel_id||''});setNotForm(null)}}>Personel görevlendir</button>}
                            <button type="button" disabled={islemSuruyor} onClick={()=>{setNotForm({id:a.id,metin:a.mudahale_notu||''});setAtama(null)}}>Müdahale notu</button>
                          </div>
                        </div>
                        {atama?.id===a.id && <form onSubmit={e=>ekBilgiKaydet(e,a,'atama')} style={{display:'grid',gap:8,marginTop:10}}>
                          <label>Personel<select style={inputStil} value={atama.personel} onChange={e=>setAtama(v=>({...v,personel:e.target.value}))} disabled={islemSuruyor}><option value="">Atamayı kaldır</option>{BAKIM_PERSONELLER.map(p=><option key={p.id} value={p.id}>{p.ad}</option>)}</select></label>
                          <button disabled={islemSuruyor} type="submit">Atamayı kaydet</button><button type="button" onClick={()=>setAtama(null)} disabled={islemSuruyor}>Vazgeç</button>
                        </form>}
                        {notForm?.id===a.id && <form onSubmit={e=>ekBilgiKaydet(e,a,'not')} style={{display:'grid',gap:8,marginTop:10}}>
                          <label>Müdahale notu<textarea required maxLength={5000} rows={4} style={inputStil} value={notForm.metin} onChange={e=>setNotForm(v=>({...v,metin:e.target.value}))} disabled={islemSuruyor}/></label>
                          <button type="submit" disabled={islemSuruyor||!notForm.metin.trim()}>Notu kaydet</button><button type="button" disabled={islemSuruyor} onClick={()=>setNotForm(null)}>Vazgeç</button>
                        </form>}
                        {kapanis?.id === a.id && <form onSubmit={e=>kapanisiKaydet(e,a)} style={{display:'grid',gap:10,marginTop:14,padding:12,background:'#f0fdf4',borderRadius:12}}>
                          <label>Çözüm açıklaması *<textarea required rows={3} style={inputStil} value={kapanis.cozum} disabled={islemSuruyor} onChange={e=>setKapanis(k=>({...k,cozum:e.target.value}))}/></label>
                          <div>Kapanış fotoğrafı (isteğe bağlı)<KameraCekim format="image/jpeg" disabled={islemSuruyor} onCapture={f=>setKapanis(k=>({...k,foto:f}))}/>{kapanis.foto && <small>Fotoğraf hazır</small>}</div>
                          <button type="submit" disabled={islemSuruyor||!kapanis.cozum.trim()}>{islemSuruyor?'Kaydediliyor…':'Kapanışı onayla'}</button>
                          <button type="button" disabled={islemSuruyor} onClick={()=>setKapanis(null)}>Vazgeç</button>
                        </form>}
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {panel === 'gunluk' && (
            <section style={{ ...kartStil, padding: 18, marginBottom: 18, background: '#eff6ff' }}>
              <FormBaslik no="BKM.FR.002" />
              <div style={{ marginBottom: 16 }}>
                <h3 style={sectionTitleStil}>Günlük Bakım İşleri</h3>
                <p style={{ margin: '6px 0 0', color: '#64748b' }}>Rutin kontroller ve bakım notlarını düzenli şekilde kaydedin.</p>
              </div>
              {rutinYazabilir ? (
                <form onSubmit={rutinEkle} style={{ ...kartStil, padding: 16, background: '#fff', marginBottom: 16 }}>
<FormTaslakDurum taslak={rutinTaslak}/><fieldset disabled={rutinTaslak.blocked || rutinKaydediliyor} style={{border:0,padding:0,margin:0,minWidth:0}}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                    <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
                      İş başlığı *
                      <input required value={rutinForm.baslik} onChange={e => setRutinForm({ ...rutinForm, baslik: e.target.value })} placeholder="Örn. Konveyör rulman kontrolü" style={inputStil} />
                    </label>
                    <label style={{ display: 'grid', gap: 8, fontWeight: 700 }}>
                      Yapan kişi
                      {rutinYonetebilir ? <select value={rutinForm.yapanId || uid} onChange={e => setRutinForm(f => ({ ...f, yapanId: e.target.value }))} style={inputStil}>{BAKIM_PERSONELLER.map(p => <option key={p.id} value={p.id}>{p.ad}</option>)}</select> : <input value={kullanici || ''} readOnly style={{ ...inputStil, background: '#f8fafc' }} />}
                    </label>
                  </div>
                  <label style={{ display: 'grid', gap: 8, fontWeight: 700, marginTop: 14 }}>
                    Bakım tarihi
                    <input type="date" required max={bakimBugun()} value={rutinYonetebilir ? rutinForm.tarih || bakimBugun() : bakimBugun()} readOnly={!rutinYonetebilir} onChange={e => setRutinForm(f => ({ ...f, tarih: e.target.value }))} style={inputStil} />
                  </label>
                  <label style={{ display: 'grid', gap: 8, fontWeight: 700, marginTop: 14 }}>
                    Yapılan çalışma / açıklama
                    <textarea rows={4} value={rutinForm.aciklama} onChange={e => setRutinForm({ ...rutinForm, aciklama: e.target.value })} placeholder="Yapılan işi veya notları yazın" style={{ ...inputStil, resize: 'vertical' }} />
                  </label>
                  <button type="submit" disabled={rutinKaydediliyor} style={{ marginTop: 14, padding: '12px 16px', border: 0, borderRadius: 12, background: '#15803d', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>{rutinKaydediliyor ? 'Kaydediliyor…' : '+ Günlük İşi Kaydet'}</button>
                </fieldset></form>
              ) : (
                <div style={{ ...kartStil, padding: 14, background: '#fff', marginBottom: 16 }}>Günlük iş ekleme yetkisi yalnız ilgili bakım hesaplarındadır.</div>
              )}

              <div className="csr-archive-shortcut"><span>Kaydedilen günlük bakım işleri Dijital Arşiv'de.</span><button type="button" onClick={()=>arsiveGit?.('bakim','gunluk_arsiv')}>Günlük bakım arşivi ›</button></div>
            </section>
          )}

          {raporYetkili && ['haftalik','aylik'].includes(panel) && <BakimRaporu key={`${uid}:${panel}`} tur={panel} user={oturum?.user} />}


        </>
      )}
    </div>
  )
}
