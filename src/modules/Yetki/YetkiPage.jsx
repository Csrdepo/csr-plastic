import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'

export default function YetkiPage({ geri }) {
  const [veri, setVeri] = useState(null)
  const [uid, setUid] = useState('')
  const [isim, setIsim] = useState('')
  const [rol, setRol] = useState('')
  const [mesaj, setMesaj] = useState('')
  const [kaydediliyor, setKaydediliyor] = useState(false)

  useEffect(() => {
    let aktif = true
    const getir = async () => {
      try {
        const { data, error } = await supabase.rpc('csr_rol_paneli')
        if (error) throw error
        if (aktif) setVeri(data)
      } catch (error) {
        if (aktif) setMesaj(error.message || 'Kullanıcı listesi yüklenemedi.')
      }
    }
    getir()
    return () => { aktif = false }
  }, [])

  function kullaniciSec(secilenUid) {
    const kullanici = veri.kullanicilar.find(item => item.uid === secilenUid)
    setUid(secilenUid)
    setIsim(kullanici?.isim || '')
    setRol(kullanici?.rol || '')
    setMesaj('')
  }

  async function kaydet(e) {
    e.preventDefault()
    if (!uid || kaydediliyor) return

    setKaydediliyor(true)
    setMesaj('')
    try {
      const temizIsim = isim.trim()
      const { error } = await supabase.rpc('csr_rol_ata', {
        p_uid: uid,
        p_rol: rol || null,
        p_isim: temizIsim,
      })
      if (error) throw error
      setVeri(onceki => ({
        ...onceki,
        kullanicilar: onceki.kullanicilar.map(item =>
          item.uid === uid ? { ...item, rol: rol || null, isim: rol ? temizIsim : '' } : item
        ),
      }))
      setMesaj(rol ? 'Rol kaydedildi.' : 'Rol kaldırıldı.')
    } catch (error) {
      setMesaj(error.message || 'Rol kaydedilemedi.')
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <main style={{ maxWidth: 650, margin: '24px auto', padding: 20 }}>
      <button type="button" onClick={geri}>← Ana ekrana dön</button>
      <h1>Kullanıcı ve rol yönetimi</h1>
      {veri ? (
        <form onSubmit={kaydet} style={{ display: 'grid', gap: 14 }}>
          <label>
            Kullanıcı
            <select style={{ display: 'block', width: '100%' }} required value={uid}
              disabled={kaydediliyor} onChange={e => kullaniciSec(e.target.value)}>
              <option value="">Kullanıcı seçin</option>
              {veri.kullanicilar.filter(item => item.rol !== 'sistem_sahibi').map(item => (
                <option key={item.uid} value={item.uid}>
                  {item.isim ? `${item.isim} · ` : ''}{item.email || item.uid}
                </option>
              ))}
            </select>
          </label>
          <label>
            Görünen isim
            <input style={{ display: 'block', width: '100%' }} value={isim} maxLength={120}
              disabled={!uid || kaydediliyor} required={Boolean(rol)} onChange={e => setIsim(e.target.value)} />
          </label>
          <label>
            Rol
            <select style={{ display: 'block', width: '100%' }} value={rol}
              disabled={!uid || kaydediliyor} onChange={e => setRol(e.target.value)}>
              <option value="">Rol yok</option>
              {veri.roller.map(item => <option key={item.kod} value={item.kod}>{item.ad}</option>)}
            </select>
          </label>
          <button disabled={!uid || kaydediliyor} type="submit">
            {kaydediliyor ? 'Kaydediliyor…' : 'Rolü kaydet'}
          </button>
        </form>
      ) : !mesaj && <p>Kullanıcılar yükleniyor…</p>}
      {mesaj && <p role="status">{mesaj}</p>}
    </main>
  )
}
