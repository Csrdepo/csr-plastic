import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'

const tabs = { uretim_kayit: 'uretim_kayit', makina_kullanim: 'uretim_makina', hat_kontrol: 'uretim_hat_kontrol' }
const names = { uretim_kayit: 'Üretim FR.001', uretim_makina: 'Makine FR.003', uretim_hat_kontrol: 'Hat kontrol FR.002' }
const button = { padding: '8px 12px', border: '1px solid #94a3b8', borderRadius: 8, background: '#fff', cursor: 'pointer' }
const label = { ONAY_BEKLIYOR: 'Onay bekliyor', ONAYLANDI: 'Onaylandı', DUZELTME_BEKLIYOR: 'Düzeltme bekliyor', IPTAL: 'İptal' }
const formTab = code => Object.keys(tabs).find(tab => tabs[tab] === code)

async function api(islem, parametre = {}) {
  const { data, error } = await supabase.rpc('csr_uretim_api', { p_islem: islem, p_parametre: parametre })
  if (error) throw new Error(error.message)
  if (data == null) throw new Error('Sunucudan yanıt alınamadı.')
  return data
}

function keyFromPeriod(period) {
  if (!period) return null
  if (['M','1','2'].includes(String(period.kod))) {
    return { gun: period.gun, vardiya: String(period.kod) === '2' ? 2 : 1, kod: String(period.kod) }
  }
  // Fazla mesai: başlangıcın üretim günü ve vardiyası; son karar sunucuda.
  if (!period.baslangic) return null
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(period.baslangic)).map(p => [p.type, p.value]))
  const hour = Number(parts.hour)
  const d = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - (hour < 8 ? 1 : 0)))
  return { gun: d.toISOString().slice(0,10), vardiya: hour >= 8 && hour < 20 ? 1 : 2, kod: 'FM' }
}

export function useUretimOnay({ enabled, activeTab, setTab, forms, setters, initialForms, username, account, onApproved }) {
  const [profile, setProfile] = useState(null)
  const [rows, setRows] = useState([])
  const [detail, setDetail] = useState(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const lock = useRef(false)
  const alive = useRef(false)
  const accountRef = useRef(account)
  const edit = useRef(null)
  const latest = useRef(forms)
  latest.current = forms
  accountRef.current = account

  async function run(fn) {
    if (!enabled || lock.current) return false
    const currentAccount = accountRef.current
    lock.current = true
    setBusy(true)
    setMessage('')
    try { await fn(() => alive.current && accountRef.current === currentAccount); return true }
    catch (e) { if (alive.current && accountRef.current === currentAccount) setMessage('İşlem tamamlanmadı: ' + e.message); return false }
    finally { lock.current = false; if (alive.current) setBusy(false) }
  }
  async function refresh(valid = () => alive.current) {
    const p = await api('durum')
    const list = await api('liste')
    if (valid()) { setProfile(p); setRows(list) }
    return p
  }
  useEffect(() => {
    alive.current = true
    let current = true
    if (enabled) {
      setProfile(null); setRows([]); setDetail(null); setSession(null); edit.current = null; setBlocked(false); setMessage('')
      void refresh(() => current && alive.current).catch(e => { if (current && alive.current) setMessage('API okunamadı: ' + e.message) })
    }
    return () => { current = false; alive.current = false }
  // Mount/account only; refresh button obtains latest server time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, enabled])

  function normalized(f, s) {
    const result = { ...f, tarih: s.gun, formu_dolduran: username || '', kontrol_eden: '' }
    if (s.form === 'uretim_hat_kontrol') result.vardiya_tipi = s.vardiya === 2 ? 'GECE' : 'GÜNDÜZ'
    else result.vardiya = s.vardiya === 2 ? 'GECE' : 'SABAH'
    if (s.form === 'uretim_kayit') {
      const isEmri = String(f.is_emri_no || '').trim()
      result.is_emri_no = isEmri
      result.is_emri_listesi = isEmri ? [isEmri] : []
      result.hat_tipi = f.hat_kombinasyonu
      result.besleme_tipi = [f.besleme_hat_secili && 'Ayrıştırma Hattı', f.besleme_stok_secili && 'Ayrıştırılmış Stok Balya'].filter(Boolean).join(' + ')
      result.besleme_ayristirma_kg = f.besleme_hat_secili ? f.besleme_hat_kg || '' : 0
      result.besleme_stok_balya_kg = f.besleme_stok_secili ? f.stok_balya_kg || '' : 0
      result.bigbag_listesi = f.dolum_tipi === 'Big Bag' && Array.isArray(f.bigbag_listesi)
        ? f.bigbag_listesi.map(b => ({ ...b, is_emri_listesi: isEmri ? [isEmri] : [] })) : []
    }
    return result
  }
  async function open(tab, correction) {
    if (edit.current) { setMessage('Önce açık taslağı kapatın.'); return }
    if (!tabs[tab]) return
    await run(async valid => {
      const p = await api('durum')
      if (p.rol !== 'uretim_operatoru') throw new Error('Bu pilotta yalnızca üretim operatörü form gönderebilir.')
      const plan = p.vardiya
      const period = plan.aktif ? plan.aktif_donem : plan.taslak_ek_sure
      const k = correction ? { gun: correction.uretim_gunu, vardiya: correction.vardiya, kod: 'DÜZELTME' } : keyFromPeriod(period)
      if (!k?.gun) throw new Error('Aktif vardiya veya mevcut taslak için ek süre bulunamadı.')
      const s = { ...k, tab, form: tabs[tab], id: correction?.id || null }
      const list = await api('liste')
      const existing = list.some(row => row.form_kodu === s.form && row.uretim_gunu === s.gun && Number(row.vardiya) === Number(s.vardiya) && ['ONAY_BEKLIYOR','ONAYLANDI','DUZELTME_BEKLIYOR'].includes(row.durum))
      if (!correction && existing) throw new Error('Bu vardiyada form gönderilmiş. Durumunu listeden kontrol edin.')
      const r = await api(correction ? 'duzeltme_oku' : 'taslak_oku', correction ? { id: s.id } : s)
      if (!valid()) return
      const base = structuredClone(initialForms[tab])
      if ('is_emri_no' in base) base.is_emri_no = ''
      if (tab === 'uretim_kayit') { base.bigbag_listesi = [{ no:1, kg:'', is_emri_listesi:[] }]; base.hammadde_lot_no = ''; base.kesintisiz_sure_saat = '' }
      if (tab === 'hat_kontrol') {
        const hours = s.vardiya === 2 ? ['20','21','22','23','24','01','02','03','04','05','06','07'] : Array.from({length:s.kod === 'M' ? 10 : 12}, (_,i)=>String(i+8).padStart(2,'0'))
        base.satirlar = hours.map(h => ({ ...base.satirlar[0], saat: h + ':00' }))
      }
      const source = r.veri?.f
      if (!source && !correction && !plan.aktif) throw new Error('Ek sürede yeni taslak açılamaz.')
      const merged = source ? { ...base, ...source } : base
      if (tab === 'uretim_kayit' && source) {
        if (typeof source.besleme_hat_secili !== 'boolean' && source.besleme_tipi) merged.besleme_hat_secili = source.besleme_tipi.includes('Ayrıştırma Hattı')
        if (typeof source.besleme_stok_secili !== 'boolean' && source.besleme_tipi) merged.besleme_stok_secili = source.besleme_tipi.includes('Ayrıştırılmış Stok Balya')
        merged.besleme_hat_kg = source.besleme_hat_kg ?? source.besleme_ayristirma_kg ?? ''
        merged.stok_balya_kg = source.stok_balya_kg ?? source.besleme_stok_balya_kg ?? ''
      }
      const f = normalized(merged, s)
      if (tab === 'hat_kontrol' && (!Array.isArray(f.satirlar) || !f.satirlar.length)) throw new Error('Hat kontrol satırları okunamadı.')
      s.version = Number(r.surum || 0)
      s.hasDraft = !!source
      s.needsCanonicalSave = !!source && JSON.stringify(source) !== JSON.stringify(f)
      s.saved = JSON.stringify({ f })
      edit.current = s
      setters[tab](f)
      setTab(tab)
      setSession({ ...s })
      setProfile(p); setRows(list); setBlocked(false)
      setMessage(correction ? 'Düzeltme formu açıldı.' : source ? 'Sunucu taslağı açıldı.' : 'Yeni form açıldı.')
    })
  }
  function payload(s) { return { f: normalized(latest.current[s.tab],s) } }
  const currentPayload = session ? JSON.stringify({ f: normalized(forms[session.tab],session) }) : ''
  const dirty = !!session && currentPayload !== edit.current?.saved

  async function saveInternal(s, force = false) {
    if (!s || edit.current !== s) throw new Error('Açık form bulunamadı.')
    const veri = payload(s)
    const serialized = JSON.stringify(veri)
    if (s.saved === serialized && (!force || (s.hasDraft && !s.needsCanonicalSave))) return
    const param = s.id ? { id:s.id, surum:s.version, veri } : { form:s.form, gun:s.gun, vardiya:s.vardiya, surum:s.version, veri }
    const r = await api(s.id ? 'duzeltme_yaz' : 'taslak_yaz',param)
    if (r.cakisma) { setBlocked(true); throw new Error('Taslak başka oturumda değişmiş. Yerel düzenlemeler korunuyor; yeniden açmadan önce kopyalayın.') }
    if (!Number.isSafeInteger(Number(r.surum)) || Number(r.surum) <= 0) throw new Error('Taslak sürümü doğrulanamadı.')
    s.version = Number(r.surum); s.saved = serialized; s.hasDraft = true; s.needsCanonicalSave = false
    if (edit.current === s && alive.current) { setSession({ ...s }); setMessage('Taslak sunucuda kaydedildi.') }
  }
  async function save(force = false) {
    const s = edit.current
    const ok = await run(async () => { await saveInternal(s,force); setBlocked(false) })
    if (!ok && !lock.current) setBlocked(true)
    return ok
  }
  useEffect(() => {
    if (!enabled || !dirty || blocked || busy || !session) return
    const timer = setTimeout(() => { void save() }, 1200)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, currentPayload, dirty, blocked, busy, session?.tab])
  useEffect(() => {
    if (!dirty && !busy) return
    const handler = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload',handler)
    return () => window.removeEventListener('beforeunload',handler)
  }, [dirty,busy])

  async function submit(tab) {
    const s = edit.current
    if (!s || s.tab !== tab) { setMessage('Önce bu formun sunucu taslağını açın.'); return }
    if (blocked) { setMessage('Taslak hatasını çözmeden gönderilemez.'); return }
    if (!window.confirm('Form onaya gönderilsin mi?')) return
    await run(async valid => {
      await saveInternal(s,true)
      if (!valid()) return
      const r = await api(s.id ? 'yeniden_gonder' : 'onaya_gonder', s.id ? {id:s.id,surum:s.version} : {form:s.form,gun:s.gun,vardiya:s.vardiya,surum:s.version})
      if (!r.basarili || !r.onay_id) throw new Error('Onaya gönderim doğrulanamadı.')
      if (!valid()) return
      edit.current = null; setSession(null); setBlocked(false)
      setMessage('Form onaya gönderildi. Henüz nihai kayıt oluşmadı.')
      try { await refresh(valid) } catch (e) { setMessage('Form gönderildi. Liste yenileme hatası: '+e.message) }
    })
  }
  async function close(discard = false) {
    const s = edit.current
    if (!s) return
    if (discard && !window.confirm('Kaydedilmemiş düzenlemeler kaybolabilir. Taslak kapatılsın mı?')) return
    await run(async valid => {
      if (!discard) await saveInternal(s)
      if (valid()) { edit.current = null; setSession(null); setBlocked(false); setMessage('Taslak kapatıldı.') }
    })
  }
  async function show(id) {
    await run(async valid => { const d = await api('detay',{id}); if (valid()) { setDetail(d); setReason('') } })
  }
  async function decide(karar) {
    const id = detail?.id
    if (!id || !profile?.amir) return
    if (karar === 'DUZELTME_ISTE' && !reason.trim()) { setMessage('Düzeltme açıklaması zorunlu.'); return }
    if (!window.confirm(karar === 'ONAYLA' ? 'Onay gerçek nihai kayıt oluşturur. Devam edilsin mi?' : 'Düzeltme isteği gönderilsin mi?')) return
    await run(async valid => {
      const r = await api('karar',{id,karar,aciklama:reason})
      if (!r.basarili || (karar === 'ONAYLA' && !r.nihai_aktarim)) throw new Error('Karar doğrulanamadı.')
      if (!valid()) return
      setDetail(null); setReason(''); setMessage(karar === 'ONAYLA' ? 'Onay ve nihai aktarım tamamlandı.' : 'Düzeltme isteği gönderildi.')
      try { await refresh(valid); if (karar === 'ONAYLA') await onApproved?.() } catch(e) { setMessage('Karar kaydedildi. Yenileme hatası: '+e.message) }
    })
  }
  return { profile, rows, detail, reason, setReason, message, busy, session, blocked, dirty, open, save, submit, close, show, decide, refresh:()=>run(refresh), dismiss:()=>setDetail(null), activeTab, isForm:!!tabs[activeTab] }
}

export default function UretimOnayPanel({ flow }) {
  const p = flow.profile
  const openRow = row => row.durum === 'DUZELTME_BEKLIYOR' && !flow.rows.some(other => other.onceki_onay_id === row.id)
  return <section className="no-print" style={{border:'1px solid #94a3b8',padding:12,borderRadius:12,display:'grid',gap:10}}>
    <strong>Üretim onay sistemi — TEST ORTAMI</strong>
    <div>{p ? `${p.rol} • ${p.vardiya?.muaf ? 'Vardiya muafiyeti' : p.vardiya?.aktif ? 'Aktif çalışma' : p.vardiya?.taslak_ek_sure ? 'Taslak ek süresi' : 'Aktif çalışma yok'}` : 'Yetki ve vardiya bilgisi bekleniyor.'}</div>
    <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
      <button type="button" style={button} disabled={flow.busy} onClick={flow.refresh}>Yenile</button>
      {p?.rol === 'uretim_operatoru' && flow.isForm && !flow.session && <button type="button" style={button} disabled={flow.busy} onClick={()=>flow.open(flow.activeTab)}>Vardiya formunu aç</button>}
      {flow.session && <><button type="button" style={button} disabled={flow.busy || flow.blocked} onClick={()=>flow.save(true)}>Taslağı kaydet</button><button type="button" style={button} disabled={flow.busy || flow.blocked} onClick={()=>flow.close()}>Kaydet ve kapat</button><button type="button" style={button} disabled={flow.busy} onClick={()=>flow.close(true)}>Kaydetmeden kapat</button></>}
    </div>
    {flow.session && <div>{names[flow.session.form]} • {flow.session.gun} • {flow.session.kod === 'M' ? 'Normal' : flow.session.vardiya === 2 ? 'Gece' : 'Gündüz'} • {flow.busy?'İşleniyor…':flow.blocked?'Taslak hatası':flow.dirty?'Kaydedilmemiş değişiklik':'Taslak hazır'}</div>}
    {flow.message && <div role="status" style={{overflowWrap:'anywhere'}}>{flow.message}</div>}
    {p && <details open><summary>{p.amir?'Personel onayları':'Gönderdiğim formlar'} ({flow.rows.length})</summary>
      <div style={{display:'grid',gap:6,maxHeight:360,overflowY:'auto',marginTop:8}}>
        {flow.rows.map(r=><div key={r.id} style={{border:'1px solid #e2e8f0',padding:8,borderRadius:8}}>
          <strong>{names[r.form_kodu] || r.form_kodu} · {label[r.durum] || r.durum}</strong><div>{r.personel} · {r.uretim_gunu} · Vardiya {r.vardiya} · Sürüm {r.taslak_surumu}</div>
          {r.amir_aciklamasi && <div>{r.amir_aciklamasi}</div>}
          <button type="button" style={button} disabled={flow.busy} onClick={()=>flow.show(r.id)}>Detay</button>{!p.amir && openRow(r) && <button type="button" style={button} disabled={flow.busy || !!flow.session} onClick={()=>flow.open(formTab(r.form_kodu),r)}>Düzelt</button>}
        </div>)}
        {!flow.rows.length && <span>Kayıt bulunamadı.</span>}
      </div>
    </details>}
    {flow.detail && <div style={{border:'1px solid #94a3b8',padding:10,borderRadius:8}}>
      <strong>{names[flow.detail.form_kodu]} · {label[flow.detail.durum]}</strong>
      <div>Form verisi (pilot teknik görünüm)</div>
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:300,overflow:'auto'}}>{JSON.stringify(flow.detail.veri?.f,null,2)}</pre>
      {p?.amir && flow.detail.durum === 'ONAY_BEKLIYOR' && <><textarea aria-label="Amir açıklaması" placeholder="Amir açıklaması" maxLength={2000} value={flow.reason} onChange={e=>flow.setReason(e.target.value)} style={{width:'100%',boxSizing:'border-box'}}/><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" style={button} disabled={flow.busy || !(p.vardiya?.muaf || p.vardiya?.aktif)} onClick={()=>flow.decide('ONAYLA')}>Onayla</button><button type="button" style={button} disabled={flow.busy || !(p.vardiya?.muaf || p.vardiya?.aktif)} onClick={()=>flow.decide('DUZELTME_ISTE')}>Düzeltme iste</button></div></>}
      <button type="button" style={button} disabled={flow.busy} onClick={flow.dismiss}>Kapat</button>
    </div>}
  </section>
}
