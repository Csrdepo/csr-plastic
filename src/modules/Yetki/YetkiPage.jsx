import { useBildirimState } from '../../components/csrBildirim.js'
import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormEtiketi } from '../../formlar/FormBaslik.jsx'

export default function YetkiPage({ geri }) {
  const [resetBusy, setResetBusy] = useState(false)
  const [tempPassword, setTempPassword] = useState('')
  const [history, setHistory] = useState(null)
  const [veri, setVeri] = useState(null)
  const [uid, setUid] = useState('')
  const [isim, setIsim] = useState('')
  const [rol, setRol] = useState('')
  const [mesaj, setMesaj] = useBildirimState('')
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
    setTempPassword('')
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

  async function resetPassword() {
    if (!uid || resetBusy || !window.confirm('Seçili personelin şifresi sıfırlansın mı?')) return
    setResetBusy(true); setTempPassword(''); setMesaj('')
    try {
      const { data, error } = await supabase.functions.invoke('csr-sifre-sifirla', { body: { action: 'reset', uid } })
      if (error || !data?.password) throw new Error('Sıfırlama doğrulanamadı. Geçmişi kontrol edin.')
      setTempPassword(data.password)
      setMesaj(data.auditWarning ? 'Şifre değişti, geçmiş sonucu doğrulanamadı.' : 'Geçici şifre oluşturuldu. Güvenli şekilde personele iletin.')
    } catch (e) { setMesaj(e.message) } finally { setResetBusy(false) }
  }
  async function loadHistory() {
    if (resetBusy) return
    setResetBusy(true); setMesaj('')
    try {
      const { data, error } = await supabase.functions.invoke('csr-sifre-sifirla', { body: { action: 'history' } })
      if (error || !Array.isArray(data?.history)) throw new Error('Geçmiş yüklenemedi.')
      setHistory(data.history)
    } catch (e) { setMesaj(e.message) } finally { setResetBusy(false) }
  }
  return (
    <main style={{ maxWidth: 650, margin: '24px auto', padding: 20 }}>
      <button type="button" onClick={geri}>← Ana ekrana dön</button>
      <h1>Kullanıcı ve rol yönetimi</h1>
      <FormEtiketi no="YNT.FR.003" />
      {veri ? (
        <form onSubmit={kaydet} style={{ display: 'grid', gap: 14 }}>
          <label>
            Kullanıcı
            <select style={{ display: 'block', width: '100%' }} required value={uid}
              disabled={kaydediliyor || resetBusy} onChange={e => kullaniciSec(e.target.value)}>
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
          <button disabled={!uid || kaydediliyor || resetBusy} type="submit">
            {kaydediliyor ? 'Kaydediliyor…' : 'Rolü kaydet'}
          </button>
        </form>
      ) : !mesaj && <p>Kullanıcılar yükleniyor…</p>}
      {veri && <section style={{ display:'grid', gap:12, marginTop:24 }}>
        <h2>Şifre yönetimi</h2>
        <button type="button" disabled={!uid || resetBusy || kaydediliyor} onClick={resetPassword}>Şifre sıfırla</button>
        {tempPassword && <div><strong>Geçici şifre (yalnızca bu ekranda):</strong><p style={{overflowWrap:'anywhere', userSelect:'all'}}>{tempPassword}</p><button type="button" onClick={() => setTempPassword('')}>Şifreyi gizle</button></div>}
        <button type="button" disabled={resetBusy} onClick={loadHistory}>Şifre sıfırlama geçmişi</button>
        {history && <div>{history.length === 0 ? 'Henüz kayıt yok.' : history.map(x => <p key={x.id}>{new Date(x.zaman).toLocaleString('tr-TR')} · {x.personel || 'Personel'} · {x.durum}</p>)}</div>}
      </section>}
      {mesaj && <p role="status">{mesaj}</p>}
    </main>
  )
}
