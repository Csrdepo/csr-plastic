import { useBildirimState } from '../../components/csrBildirim.js'
import { yeniBeslemeAlanlari, beslemeKgHatasi } from './beslemeKurallari.js'
import { normalizeAraMamul, araMamulHata } from '../../components/araUrunKurallari.js'
import { makinaSureleri, granulSaat, saatNormal } from './uretimSure.mjs'
import { BIG, dolumTipi, bigVar, siloVar, siloDegeri, dolumToplam, kgDolu } from './dolum.js'
import { useEffect, useRef, useState } from 'react'
import { supabase, CSR_URETIM_PILOT, CSR_URETIM_ONAY } from '../../supabaseClient'

export const BIGBAG_LIVE = CSR_URETIM_ONAY && !CSR_URETIM_PILOT && import.meta.env.VITE_CSR_BIGBAG_LIVE === '1'
import { gunlukIsEmriOku } from '../../components/gunlukEmirService.js'
import { emirHatti, emirLot, hatNo } from '../../components/gunlukEmirKurallari.js'
import { ayniEmir, emirAdaylari, emirParametresi, emirBigBaglari } from './isEmriSecimi.js'

const tabs = { uretim_kayit: 'uretim_kayit', makina_kullanim: 'uretim_makina', hat_kontrol: 'uretim_hat_kontrol' }
const names = { uretim_kayit: 'Üretim FR.001', uretim_makina: 'Makine FR.003', uretim_hat_kontrol: 'Hat kontrol FR.002' }
const button = { padding: '8px 12px', border: '1px solid #94a3b8', borderRadius: 8, background: '#fff', cursor: 'pointer' }
const label = { ONAY_BEKLIYOR: 'Onay bekliyor', ONAYLANDI: 'Onaylandı', DUZELTME_BEKLIYOR: 'Düzeltme bekliyor', IPTAL: 'İptal' }
const newId = () => crypto.randomUUID()
const rowIdentity = row => ({ ...row, form_satir_uid: row.form_satir_uid || newId() })
async function bigbagApi(name, params) {
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw new Error(error.message)
  if (!data || data.basarili !== true) throw new Error('BigBag işlemi doğrulanamadı.')
  return data
}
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

export function useUretimOnay({ enabled, activeTab, setTab, forms, setters, initialForms, username, account, onApproved, qrAraKg = 0 }) {
  const [profile, setProfile] = useState(null)
  const [orders, setOrders] = useState([])
  const [orderId, setOrderId] = useState('')
  const [rows, setRows] = useState([])
  const [detail, setDetail] = useState(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useBildirimState('')
  const [busy, setBusy] = useState(false)
  const [autoSaving, setAutoSaving] = useState(false)
  const [session, setSession] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const [bags, setBags] = useState(null)
  function updateBags(list) { setBags(list) }
  async function readBags(s, valid = () => alive.current) {
    const r = await bigbagApi('csr_bigbag_operator_satirlari', {p_gun:s.gun,p_vardiya:s.vardiya,p_onay_id:s.id || null})
    if (!Array.isArray(r.bigbagler)) throw new Error('BigBag listesi okunamadı.')
    const liste = emirBigBaglari(r.bigbagler, s.emirNo) // V8H: yalnız bu iş emrinin BigBag'leri
    if (valid()) updateBags(liste)
    return liste
  }
  const lock = useRef(false)
  const alive = useRef(false)
  const accountRef = useRef(account)
  const edit = useRef(null)
  const latest = useRef(forms)
  latest.current = forms
  accountRef.current = account

  async function run(fn, background = false) {
    if (!enabled || lock.current) return false
    const currentAccount = accountRef.current
    lock.current = true
    setAutoSaving(background)
    setBusy(true)
    setMessage('')
    try { await fn(() => alive.current && accountRef.current === currentAccount); return true }
    catch (e) { if (alive.current && accountRef.current === currentAccount) setMessage('İşlem tamamlanmadı: ' + e.message); return false }
    finally { lock.current = false; if (alive.current) { setBusy(false); setAutoSaving(false) } }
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
      setOrders([]); setOrderId(''); setProfile(null); setRows([]); setDetail(null); setSession(null); updateBags(null); edit.current = null; setBlocked(false); setMessage('')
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
      if (BIGBAG_LIVE) result.ara_mamul = normalizeAraMamul(f.ara_mamul)
      result.is_emri_listesi = isEmri ? [isEmri] : []
      result.hat_tipi = f.hat_kombinasyonu
      result.besleme_tipi = [f.besleme_hat_secili && 'Ayrıştırma Hattı', f.besleme_stok_secili && 'Ayrıştırılmış Stok Balya'].filter(Boolean).join(' + ')
      result.besleme_ayristirma_kg = f.besleme_hat_secili ? f.besleme_hat_kg || '' : 0
      result.besleme_stok_balya_kg = f.besleme_stok_secili ? f.stok_balya_kg || '' : 0
      result.dolum_tipi = dolumTipi(f.dolum_tipi) || f.dolum_tipi
      result.silo_kg = siloDegeri(f)
      result.uretilen_kg = dolumToplam(f)
      const kg = v => {const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0}
      const ara = ['gaz','renk','koku','yanik','kirlilik'].reduce((sum,k)=>sum+kg(result.ara_mamul?.[k]),0)
      const toplam = kg(result.uretilen_kg)+ara+(Number(qrAraKg)||0) // V8E4: forma bagli QR ara urun kg'i
      const saat = kg(result.kesintisiz_sure_saat)
      result.saatlik_kapasite = saat>0 && toplam>0 ? (toplam/saat).toFixed(1) : ''

      result.bigbag_listesi = bigVar(f.dolum_tipi) && Array.isArray(f.bigbag_listesi)
        ? f.bigbag_listesi.map(b => ({ ...b, is_emri_listesi: isEmri ? [isEmri] : [] })) : []
    }
    if (s.form === 'uretim_makina') { for (const key of ['yikama_satirlari','granul_satirlari']) result[key] = makinaSureleri(result[key] || [], result.vardiya) }
    return result
  }
  async function machineHours(s, f, list) {
    const emir={id:f.is_emri_id,no:f.is_emri_no}
    const candidates=list.filter(row=>row.form_kodu==='uretim_makina' && row.uretim_gunu===s.gun && Number(row.vardiya)===Number(s.vardiya) && ['ONAYLANDI','ONAY_BEKLIYOR'].includes(row.durum) && ayniEmir(row,emir))
    let machine=null
    if(candidates.length===1) machine=(await api('detay',{id:candidates[0].id}))?.veri?.f
    else if(candidates.length===0) machine=(await api('taslak_oku',{form:'uretim_makina',gun:s.gun,vardiya:s.vardiya,...(s.emir==null?{}:emirParametresi({emir:Number(f.is_emri_id)||0}))}))?.veri?.f
    if(!machine || !f.is_emri_no || String(machine.is_emri_no)!==String(f.is_emri_no) || String(machine.tarih)!==s.gun || String(machine.vardiya)!==(s.vardiya===2?'GECE':'SABAH')) return null
    if(`${machine.secili_extruder} / ${machine.secili_yikama}`!==f.hat_kombinasyonu) return null
    return granulSaat(machine.granul_satirlari,machine.vardiya)
  }
  async function refreshMachineTime() {
    const s=edit.current
    if(!s || s.tab!=='uretim_kayit' || blocked) return
    await run(async valid=>{
      const f=latest.current[s.tab]
      const hours=await machineHours(s,f,await api('liste'))
      if(!valid() || edit.current!==s) return
      if(hours===null) throw new Error('Aynı iş emri, gün, vardiya ve hatta tamamlanmış makine süresi bulunamadı.')
      setters[s.tab](prev=>({...prev,kesintisiz_sure_saat:String(hours),sure_kaynagi:'MAKINE',saatlik_kapasite:''}))
      setMessage('Makine çalışma süresi üretim formuna aktarıldı.')
    })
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
      // V8H: aynı vardiyada birden fazla iş emri olabilir; form iş emri başına açılır.
      let taslaklar = null, secilen = null
      if (!correction) {
        try { taslaklar = await api('taslaklar', { form: s.form, gun: s.gun, vardiya: s.vardiya }) }
        catch (e) { if (!/Desteklenmeyen/i.test(e.message)) throw e } // eski sunucu: vardiyada tek form
      }
      if (!correction && taslaklar === null) {
        const existing = list.some(row => row.form_kodu === s.form && row.uretim_gunu === s.gun && Number(row.vardiya) === Number(s.vardiya) && ['ONAY_BEKLIYOR','ONAYLANDI','DUZELTME_BEKLIYOR'].includes(row.durum))
        if (existing) throw new Error('Bu vardiyada form gönderilmiş. Durumunu listeden kontrol edin.')
      }
      if (!correction && taslaklar !== null) {
        const daily = await gunlukIsEmriOku('uretim')
        if (!valid()) return
        const adaylar = emirAdaylari({ satirlar: list, s, gunlukGun: daily.gun, emirler: daily.emirler, taslaklar, etiket: e => emirHatti(e, 'uretim') })
        setOrders(adaylar)
        if (!adaylar.length) throw new Error(daily.emirler.length || taslaklar.length ? 'Bu vardiyadaki iş emirlerinin bu formu gönderilmiş. Durumunu listeden kontrol edin.' : 'Aktif iş emri bulunamadı.')
        secilen = adaylar.length === 1 ? adaylar[0] : adaylar.find(a => String(a.id) === orderId)
        if (!secilen) throw new Error('Bu vardiyada birden fazla iş emri var. Formu açacağınız iş emrini seçip tekrar açın.')
        s.emir = secilen.id
      }
      const r = await api(correction ? 'duzeltme_oku' : 'taslak_oku', correction ? { id: s.id } : { ...s, ...emirParametresi(s) })
      if (!valid()) return
      const base = structuredClone(initialForms[tab])
      if ('is_emri_no' in base) base.is_emri_no = ''
      if (tab === 'uretim_kayit') { base.bigbag_listesi = [{ no:1, kg:'', is_emri_listesi:[] }]; base.hammadde_lot_no = ''; base.kesintisiz_sure_saat = '' }
      if (tab === 'hat_kontrol') {
        const hours = s.vardiya === 2 ? ['20','21','22','23','24','01','02','03','04','05','06','07'] : Array.from({length:s.kod === 'M' ? 10 : 12}, (_,i)=>String(i+8).padStart(2,'0'))
        base.satirlar = hours.map(h => ({ ...base.satirlar[0], saat: h + ':00' }))
      }
      const source = r.veri?.f
      if (correction && (!source || typeof source !== 'object')) {
        throw new Error('Düzeltme taslağı bulunamadı. Eski form korunuyor; amire bildirin.')
      }
      if (tab === 'uretim_kayit' && source && !dolumTipi(source.dolum_tipi)) {
        throw new Error('Kayıtlı dolum tipi geçersiz veya eksik. Taslak değiştirilmedi; amire bildirin.')
      }
      if (!source && !correction && !plan.aktif) throw new Error('Ek sürede yeni taslak açılamaz.')
      let merged = source ? { ...base, ...source } : base
      if (!source && !correction) {
        let order = secilen?.emir || null
        if (taslaklar === null) {
          const daily = await gunlukIsEmriOku('uretim')
          if (!valid()) return
          if (daily.gun !== s.gun) throw new Error('İş emri günü vardiya ile eşleşmiyor.')
          setOrders(daily.emirler.map(e => ({ id: e.id, no: e.is_emri_no, etiket: emirHatti(e, 'uretim'), emir: e })))
          order = daily.emirler.length === 1 ? daily.emirler[0] : daily.emirler.find(e => String(e.id) === orderId)
          if (!order) throw new Error(daily.emirler.length ? 'Çalışılan iş emrini seçip formu tekrar açın.' : 'Aktif iş emri bulunamadı.')
        }
        if (!order) throw new Error('Bu iş emrinin taslağı bulunamadı ve iş emri artık aktif değil. Amire bildirin.')
        const x = hatNo(order.extruder_hatti), y = hatNo(order.yikama_hatti)
        const lot = emirLot(order, 'uretim'), hat = emirHatti(order, 'uretim')
        if (!lot || !hat) throw new Error('İş emrinde LOT veya hat bilgisi eksik.')
        merged = { ...merged, is_emri_id:order.id, is_emri_no:order.is_emri_no, hammadde_lot_no:lot }
        if (tab === 'uretim_kayit') {
          if (!order.urun_kodu) throw new Error('İş emrinde ürün kodu eksik.')
          if (!String(order.lazer_filtre_elek_tipi||'').trim() || !String(order.mesh_filtre_elek_tipi||'').trim()) throw new Error('İş emrinde lazer veya mesh elek bilgisi eksik. Amire bildirin.')
          if (!dolumTipi(order.dolum_tipi)) throw new Error('İş emrinde dolum tipi eksik veya geçersiz. Amire bildirin.')
          merged = { ...merged, ...yeniBeslemeAlanlari(order), hat_kombinasyonu:hat, uretilen_urun:order.urun_kodu,
            ...(order.dolum_tipi ? {dolum_tipi:dolumTipi(order.dolum_tipi)} : {}),
            ...(order.lazer_filtre_elek_tipi ? {lazer_filtre_elek:order.lazer_filtre_elek_tipi} : {}),
            ...(order.mesh_filtre_elek_tipi ? {mesh_filtre_elek_tip:order.mesh_filtre_elek_tipi} : {}) }
        } else if (tab === 'makina_kullanim') {
          merged = { ...merged, secili_extruder:`${x}.EXTRUDER`, secili_yikama:`${y}.YIKAMA` }
        } else {
          merged = { ...merged, aktif_hatlar:{extruder1:x==='1',extruder2:x==='2',yikama1:y==='1',yikama2:y==='2'} }
        }
      }
      // Existing drafts keep their original identity, including during the grace period.
      if (!String(merged.is_emri_no || '').trim() || !String(merged.hammadde_lot_no || '').trim()) {
        throw new Error('Mevcut taslakta iş emri veya LOT eksik. Taslak değiştirilmedi; amire bildirin.')
      }
      if (tab === 'uretim_kayit' && source) {
        if (typeof source.besleme_hat_secili !== 'boolean' && source.besleme_tipi) merged.besleme_hat_secili = source.besleme_tipi.includes('Ayrıştırma Hattı')
        if (typeof source.besleme_stok_secili !== 'boolean' && source.besleme_tipi) merged.besleme_stok_secili = source.besleme_tipi.includes('Ayrıştırılmış Stok Balya')
        merged.besleme_hat_kg = source.besleme_hat_kg ?? source.besleme_ayristirma_kg ?? ''
        merged.stok_balya_kg = source.stok_balya_kg ?? source.besleme_stok_balya_kg ?? ''
      }
      if (tab === 'uretim_kayit') {
        merged.dolum_tipi = dolumTipi(merged.dolum_tipi)
        if (source && dolumTipi(source.dolum_tipi) === BIG && kgDolu(source.uretilen_kg) && Number(source.uretilen_kg) !== Number(dolumToplam(source))) merged.onceki_beyan_kg = source.uretilen_kg
        if (source && !bigVar(source.dolum_tipi) && (source.bigbag_listesi||[]).some(b=>kgDolu(b.kg))) throw new Error('Eski silo taslağında BigBag KG var. Taslak korunuyor; amire bildirin.')
        merged.silo_kg = siloDegeri(merged)
      }
      if (tab === 'uretim_kayit' && bigVar(merged.dolum_tipi) && (!Array.isArray(merged.bigbag_listesi) || !merged.bigbag_listesi.length)) {
        merged = { ...merged, bigbag_listesi: [{ no:1, kg:'', is_emri_listesi:[] }] }
      }
      if (tab === 'uretim_kayit' && !correction && merged.sure_kaynagi !== 'MANUEL') {
        try {
          const hours=await machineHours(s,merged,list)
          if (!valid()) return
          if (hours!==null) merged={...merged,kesintisiz_sure_saat:String(hours),sure_kaynagi:'MAKINE',saatlik_kapasite:''}
        } catch { /* preserve entered value if source unavailable */ }
      }
      if (tab === 'uretim_kayit' && source && !correction) {
        // Eski taslağın seçimleri ve KG değerleri değişmez; yalnızca güncel plan gösterilir.
        try {
          const daily = await gunlukIsEmriOku('uretim')
          if (!valid()) return
          const matches = daily.emirler.filter(e => String(e.id) === String(merged.is_emri_id) && String(e.is_emri_no) === String(merged.is_emri_no))
          if (daily.gun === s.gun && matches.length === 1) {
            s.planliBesleme = matches[0].besleme_sekli || ''
            if (plan.aktif && String(matches[0].lazer_filtre_elek_tipi||'').trim() && String(matches[0].mesh_filtre_elek_tipi||'').trim()) merged={...merged,lazer_filtre_elek:matches[0].lazer_filtre_elek_tipi,mesh_filtre_elek_tip:matches[0].mesh_filtre_elek_tipi}
          }
        } catch { if (!valid()) return }
      }
      s.emirNo = String(merged.is_emri_no || '').trim()
      const f = normalized(merged, s)
      if (BIGBAG_LIVE && tab === 'uretim_kayit') {
        const stock = await readBags(s,valid)
        if (!valid()) return
        if (stock.some(b=>!b.iptal && !f.bigbag_listesi.some(r=>r.form_satir_uid===b.form_satir_uid))) {
          throw new Error('Stokta forma bağlanamayan BigBag var. Taslak korunuyor; amire bildirin.')
        }
        f.bigbag_listesi = f.bigbag_listesi.map(rowIdentity)
      } else updateBags(null)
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
    const param = s.id ? { id:s.id, surum:s.version, veri } : { form:s.form, gun:s.gun, vardiya:s.vardiya, surum:s.version, veri, ...emirParametresi(s) }
    const r = await api(s.id ? 'duzeltme_yaz' : 'taslak_yaz',param)
    if (r.cakisma) { setBlocked(true); throw new Error('Taslak başka oturumda değişmiş. Yerel düzenlemeler korunuyor; yeniden açmadan önce kopyalayın.') }
    if (!Number.isSafeInteger(Number(r.surum)) || Number(r.surum) <= 0) throw new Error('Taslak sürümü doğrulanamadı.')
    s.version = Number(r.surum); s.saved = serialized; s.hasDraft = true; s.needsCanonicalSave = false
    if (edit.current === s && alive.current) { setSession({ ...s }); setMessage('Taslak sunucuda kaydedildi.', true) }
  }
  async function save(force = false, background = false) {
    const s = edit.current
    const ok = await run(async () => { await saveInternal(s,force); setBlocked(false) }, background)
    if (!ok && !lock.current) setBlocked(true)
    if (ok && !background && edit.current === s && alive.current) setMessage('Taslak sunucuda kaydedildi.')
    return ok
  }
  useEffect(() => {
    if (!enabled || !dirty || blocked || busy || !session) return
    const timer = setInterval(() => { if (!document.activeElement?.matches('[data-csr-time="true"]')) void save(false,true) }, 1200)
    return () => clearInterval(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, currentPayload, dirty, blocked, busy, session?.tab])
  useEffect(() => {
    if (!dirty && !busy) return
    const handler = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload',handler)
    return () => window.removeEventListener('beforeunload',handler)
  }, [dirty,busy])

  async function stockRow(uid, action) {
    const s = edit.current
    if (!BIGBAG_LIVE || s?.tab !== 'uretim_kayit' || blocked || s.id) return
    let reason = ''
    if (action === 'correct') {
      reason = window.prompt('KG düzeltme gerekçesi:')?.trim() || ''
      if (!reason) return
    }
    await run(async valid => {
      const row = latest.current[s.tab].bigbag_listesi.find(b=>b.form_satir_uid===uid)
      if (!row || !Number.isFinite(Number(row.kg)) || Number(row.kg)<=0) throw new Error('Geçerli bir KG girin.')
      const f = latest.current[s.tab]
      if (!f.is_emri_no?.trim() || !f.hammadde_lot_no?.trim()) throw new Error('Önce geçerli iş emri ve LOT seçin.')
      if (!bigVar(f.dolum_tipi)) throw new Error('BigBag dolum tipi seçilmelidir.')
      const daily = await gunlukIsEmriOku('uretim')
      const candidates = daily.emirler.filter(e=>f.is_emri_id != null ? String(e.id)===String(f.is_emri_id) : String(e.is_emri_no)===f.is_emri_no)
      const order = candidates.length===1 ? candidates[0] : null
      if (daily.gun!==s.gun || !order || String(order.is_emri_no)!==f.is_emri_no || emirLot(order,'uretim')!==f.hammadde_lot_no || order.urun_kodu!==f.uretilen_urun || emirHatti(order,'uretim')!==f.hat_kombinasyonu) throw new Error('İş emri, tarih, LOT, ürün ve hat eşleşmelidir.')
      if (!valid()) return
      // Persist the UUID and kg before the stock RPC. A retry uses the same UUID.
      await saveInternal(s,true)
      if (!valid()) return
      const fresh = await readBags(s,valid)
      if (!valid()) return
      const current = fresh.find(b=>b.form_satir_uid===uid)
      if (current?.iptal) throw new Error('Bu satır iptal edilmiş. Satırı çıkarıp yeni BigBag ekleyin.')
      if (action === 'correct') {
        if (!current) throw new Error('Önce stok kaydı oluşturun.')
        if (Number(current.kg)===Number(row.kg)) { setMessage('KG zaten stokla eşleşiyor.'); return }
        updateBags(null)
        await bigbagApi('csr_bigbag_uretim_kg_duzelt',{p_bigbag_id:current.bigbag_id,p_surum:current.surum,p_taslak_surumu:s.version,p_gerekce:reason})
      } else {
        if (current) { setMessage('BigBag zaten stokta.'); return }
        updateBags(null)
        await bigbagApi('csr_bigbag_uretim_kaydet',{p_istek_id:uid,p_satir_uid:uid,p_gun:s.gun,p_vardiya:s.vardiya,p_taslak_surumu:s.version})
      }
      if (!valid()) return
      await readBags(s,valid)
      if (valid()) setMessage(action==='correct'?'BigBag KG düzeltildi.':'BigBag anında stoğa kaydedildi.')
      try { await onApproved?.() } catch { /* stock RPC already committed */ }
    })
  }
  async function refreshBags() {
    const s=edit.current
    if (BIGBAG_LIVE && s?.tab==='uretim_kayit') await run(valid=>readBags(s,valid))
  }
  async function submit(tab) {
    const s = edit.current
    if (!s || s.tab !== tab) { setMessage('Önce bu formun sunucu taslağını açın.'); return }
    if (blocked) { setMessage('Taslak hatasını çözmeden gönderilemez.'); return }
    const f = normalized(latest.current[s.tab], s)
    const fail = msg => setMessage('İşlem tamamlanmadı: ' + msg)
    const filled = v => v != null && String(v).trim() !== ''
    const num = v => Number(String(v ?? '').trim().replace(',', '.'))
    if (s.form === 'uretim_kayit') {
      const beslemeHata = beslemeKgHatasi(f)
      if (beslemeHata) return fail(beslemeHata)
      if (BIGBAG_LIVE) { const hata=araMamulHata(f.ara_mamul); if(hata) return fail(hata) }
      if (!dolumTipi(f.dolum_tipi)) return fail('Geçerli bir dolum tipi seçin.')
      const net = num(f.uretilen_kg)
      if (!filled(f.uretilen_kg) || !Number.isFinite(net) || net <= 0) return fail('Üretim KG sıfırdan büyük olmalıdır.')
      if (bigVar(f.dolum_tipi)) {
        const bags = (f.bigbag_listesi || []).filter(b => filled(b.kg))
        if (BIGBAG_LIVE && bags.length !== f.bigbag_listesi.length) return fail('Boş BigBag satırlarını çıkarın.')
        if (!bags.length || bags.some(b => !Number.isFinite(num(b.kg)) || num(b.kg) <= 0)) return fail('Big Bag seçildi. Geçerli BigBag KG bilgilerini girin.')
      }
      if (siloVar(f.dolum_tipi) && (!filled(f.silo_kg) || !Number.isFinite(num(f.silo_kg)) || num(f.silo_kg) <= 0)) return fail('Silo üretim miktarını girin.')
    }
    if (s.form === 'uretim_makina') {
      for (const key of ['yikama_satirlari','granul_satirlari']) {
        const rows = (f[key] || []).filter(r => Object.entries(r).some(([k,v]) => k !== 'id' && filled(v)))
        if (!rows.length || rows.some(r => !saatNormal(r.baslangic_saati) || !saatNormal(r.durus_saati) || !filled(r.calisma_suresi))) return fail('Yıkama ve granül hattının başlangıç ve duruş saatlerini girin.')
      }
    }
    if (s.form === 'uretim_hat_kontrol' && !(f.satirlar || []).some(r => Object.entries(r).some(([k,v]) => !['saat','id'].includes(k) && filled(v)))) return fail('Hat kontrol formu tamamen boş olamaz.')
    if (!window.confirm('Form onaya gönderilsin mi?')) return
    await run(async valid => {
      await saveInternal(s,true)
      if (!valid()) return
      if (BIGBAG_LIVE && tab==='uretim_kayit') {
        const fresh=await readBags(s,valid)
        if (!valid()) return
        const f=normalized(latest.current[tab],s)
        const filled=(f.bigbag_listesi || []).filter(b=>String(b.kg??'').trim()!=='')
        const active=fresh.filter(b=>!b.iptal)
        if (f.bigbag_listesi.some(b=>fresh.some(a=>a.iptal && a.form_satir_uid===b.form_satir_uid)) || filled.some(b=>!active.some(a=>a.form_satir_uid===b.form_satir_uid && Number(a.kg)===Number(b.kg))) || active.some(a=>!filled.some(b=>b.form_satir_uid===a.form_satir_uid))) throw new Error('BigBag stok ve form KG bilgileri eşleşmiyor. İptal satırlarını çıkarın, eksik kayıtları tamamlayın.')
      }
      const r = await api(s.id ? 'yeniden_gonder' : 'onaya_gonder', s.id ? {id:s.id,surum:s.version} : {form:s.form,gun:s.gun,vardiya:s.vardiya,surum:s.version,...emirParametresi(s)})
      if (!r.basarili || !r.onay_id) throw new Error('Onaya gönderim doğrulanamadı.')
      if (!valid()) return
      edit.current = null; setSession(null); updateBags(null); setBlocked(false); setOrderId(''); setOrders([])
      setMessage('Form onaya gönderildi. Henüz nihai kayıt oluşmadı.')
      try { await refresh(valid) } catch (e) { setMessage('Form gönderildi. Liste yenileme hatası: '+e.message) }
    })
  }
  async function close(discard = false) {
    const s = edit.current
    if (!s) return
    if (discard && !window.confirm('Kaydedilmemiş düzenlemeler kaybolabilir. Taslak kapatılsın mı?')) return
    await run(async valid => {
      if (!discard) await saveInternal(s,true)
      if (valid()) { edit.current = null; setSession(null); updateBags(null); setBlocked(false); setMessage('Taslak kapatıldı.') }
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
  return { bags, stockRow, refreshBags, refreshMachineTime, profile, orders, orderId, setOrderId, identity:session ? forms[session.tab] : null, rows, detail, reason, setReason, message, busy, autoSaving, session, blocked, dirty, open, save, submit, close, show, decide, refresh:()=>run(refresh), dismiss:()=>setDetail(null), activeTab, isForm:!!tabs[activeTab] }
}

function OnayFormDetay({ detail }) {
  const original = detail?.veri?.f
  const approved = detail?.durum === 'ONAYLANDI'
  const finalForm = approved ? detail.nihai_form : null

  const f = original ? {
    ...original,
    formu_dolduran:
      finalForm?.formu_dolduran ||
      detail.personel ||
      original.formu_dolduran,
    kontrol_eden: approved
      ? finalForm?.kontrol_eden ||
        detail.onaylayan_personel || '—'
      : 'Henüz onaylanmadı',
    ...(approved && detail.form_kodu === 'uretim_kayit'
      ? {
          uretilen_kg:
            finalForm?.uretilen_kg ??
            detail.aktarim_sonucu?.uretim_kg ??
            original.uretilen_kg
        }
      : {})
  } : null

  if (!f || typeof f !== 'object') {
    return <div style={{color:'#b91c1c'}}>
      Form verileri okunamadı.
    </div>
  }

  const labels = {
    is_emri_no: 'İş Emri',
    hammadde_lot_no: 'Hammadde LOT',
    tarih: 'Üretim Tarihi',
    vardiya: 'Vardiya',
    vardiya_tipi: 'Vardiya',
    uretilen_urun: 'Üretilen Ürün',
    uretilen_kg: 'Üretim Miktarı (kg)',
    dolum_tipi: 'Dolum Tipi',
    silo_kg: 'Homojenizasyon Silosu (kg)',
    onceki_beyan_kg: 'Eski Taslak KG Beyanı',
    hat_kombinasyonu: 'Üretim Hattı',
    hat_tipi: 'Hat Tipi',
    besleme_tipi: 'Besleme Tipi',
    besleme_ayristirma_kg: 'Ayrıştırma Besleme (kg)',
    besleme_stok_balya_kg: 'Stok Balya Besleme (kg)',
    besleme_hat_kg: 'Hat Besleme (kg)',
    stok_balya_kg: 'Stok Balya (kg)',
    kesintisiz_sure_saat: 'Kesintisiz Süre (saat)',
    saatlik_kapasite: 'Saatlik Kapasite',
    saatlik_kapasite_kg_h: 'Saatlik Kapasite (kg/h)',
    operator_aciklamasi: 'Operatör Açıklaması',
    formu_dolduran: 'Formu Dolduran',
    kontrol_eden: 'Kontrol Eden',
    secili_extruder: 'Extruder',
    secili_yikama: 'Yıkama Hattı',
    aktif_hatlar: 'Aktif Hatlar',
    baslangic_saati: 'Başlangıç',
    durus_saati: 'Duruş',
    calisma_suresi: 'Çalışma Süresi',
    durma_suresi: 'Durma Süresi (dk)',
    durma_sebebi: 'Durma Sebebi',
    saat: 'Saat',
    kapasite_kg_h: 'Kapasite (kg/h)',
    agromel_sicaklik: 'Agromel Sıcaklık',
    temiz_su_debi_m3h: 'Temiz Su Debisi (m³/h)',
    yikama_havuz_cokme: 'Yıkama Havuz Çökme',
    chiller_pompa_kontrol: 'Chiller Pompa Kontrol',
    makine_etrafi_temizlik: 'Makine Etrafı Temizlik',
    chiller_aktif_sogutma_c: 'Chiller Soğutma (°C)',
    chiller_su_seviyesi_bar: 'Chiller Su Seviyesi (bar)',
    lazer_filtre_basinc_bar: 'Lazer Filtre Basıncı (bar)',
    kompresor_hava_basinci_bar: 'Kompresör Basıncı (bar)',
    dengeleme_silo_doluluk_yuzde: 'Dengeleme Silo Doluluk (%)',
    no: 'Form Sira No',
    kg: 'Kilogram',
    is_emri_listesi: 'İş Emirleri',
    seri_no: 'CSR Seri No',
    bigbag_no: 'Depo BigBag No',
    urun_kodu: 'Ürün Kodu',
    kaynak: 'Kaynak',
    durum: 'Stok Durumu',
    is_emri: 'İş Emri',
    uretim_tarihi: 'Üretim Tarihi',
    extruder1: '1. Extruder',
    extruder2: '2. Extruder',
    yikama1: '1. Yıkama',
    yikama2: '2. Yıkama'
  }

  const name = k => labels[k] ||
    String(k).replace(/_/g,' ')
      .replace(/^./,x=>x.toLocaleUpperCase('tr-TR'))

  const value = v => {
    if (v === null || v === undefined || v === '') return '—'
    if (typeof v === 'boolean') return v ? 'Evet' : 'Hayır'
    if (Array.isArray(v)) return v.map(value).join(', ') || '—'
    if (typeof v === 'object') return Object.entries(v)
      .map(([k,x]) => name(k)+': '+value(x)).join(' · ')
    if (typeof v === 'number') {
      return v.toLocaleString('tr-TR')
    }
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      return v.split('-').reverse().join('.')
    }
    return String(v)
  }

  const excluded = new Set([
    'id','is_emri_id','bigbag_listesi',
    'yikama_satirlari','granul_satirlari','satirlar'
  ])

  const fields = Object.entries(f)
    .filter(([k]) => !excluded.has(k))

  const th = {
    padding:'9px',border:'1px solid #cbd5e1',
    background:'#dcfce7',textAlign:'left',
    fontSize:12,color:'#14532d'
  }

  const td = {
    padding:'9px',border:'1px solid #cbd5e1',
    fontSize:12,verticalAlign:'top',
    whiteSpace:'pre-wrap',color:'#1f2937'
  }

  function renderTable(title, rows, preferred) {
    if (!Array.isArray(rows)) return null
    const keys = [...new Set([
      ...preferred,
      ...rows.flatMap(r=>Object.keys(r || {}))
    ])].filter(k=>k !== 'id')

    return <section style={{marginTop:16}}>
      <h4 style={{color:'#14532d',margin:'8px 0'}}>
        {title} ({rows.length})
      </h4>
      {!rows.length
        ? <div style={{padding:10}}>Kayıt bulunmuyor.</div>
        : <div style={{overflowX:'auto'}}>
          <table style={{
            borderCollapse:'collapse',
            width:'100%',background:'#fff'
          }}>
            <thead><tr>
              {keys.map(k=><th key={k} style={th}>{name(k)}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((r,i)=><tr key={i}>
                {keys.map(k=><td key={k} style={{
  ...td,
  ...(title === 'Saatlik Hat Kontrolü' && k !== 'saat' &&
    (r?.[k] == null || String(r[k]).trim() === '')
    ? {background:'#fef2f2',color:'#b91c1c'} : {})
}}>
                  {value(r?.[k])}
                </td>)}
              </tr>)}
            </tbody>
          </table>
        </div>}
    </section>
  }

  return <div style={{
    background:'#fff',color:'#1f2937',
    border:'1px solid #bbf7d0',
    borderRadius:10,padding:12,margin:'10px 0'
  }}>
    <h3 style={{margin:'0 0 12px',color:'#14532d'}}>
      {names[detail.form_kodu] || detail.form_kodu}
    </h3>

    <div style={{
      display:'grid',
      gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',
      gap:8
    }}>
      {fields.map(([k,v])=><div key={k} style={{
        background:'#f0fdf4',
        border:'1px solid #d1fae5',
        borderRadius:6,padding:9,
        overflowWrap:'anywhere'
      }}>
        <div style={{fontSize:11,color:'#166534',fontWeight:700}}>
          {name(k)}
        </div>
        <div style={{fontWeight:600,marginTop:4,whiteSpace:'pre-wrap'}}>
          {value(v)}
        </div>
      </div>)}
    </div>

    {renderTable('Operatörün Girdiği BigBag Bilgileri',
      f.bigbag_listesi,['no','kg','is_emri_listesi'])}

    {approved && detail.form_kodu === 'uretim_kayit' && (
      <div style={{marginTop:12,padding:12,
        background:'#f0fdf4',border:'1px solid #86efac',
        borderRadius:8,color:'#14532d'}}>
        <strong>Nihai Depo Aktarımı</strong>
        <div style={{marginTop:6}}>
          Aktarım sırasında oluşturulan BigBag:
          {' '}{detail.aktarim_sonucu?.bigbag_sayisi ?? '—'}
        </div>
        <div>
          Aktarılan toplam:
          {' '}{detail.aktarim_sonucu?.bigbag_toplam_kg ?? '—'} kg
        </div>
        {renderTable('Güncel Depo Kayıtları',
          detail.nihai_bigbagler,
          ['seri_no','bigbag_no','kg','urun_kodu',
           'is_emri','kaynak','durum'])}
      </div>
    )}

    {renderTable('Yıkama Hattı',f.yikama_satirlari,
      ['baslangic_saati','durus_saati','calisma_suresi',
       'durma_suresi','durma_sebebi'])}

    {renderTable('Granül Hattı',f.granul_satirlari,
      ['baslangic_saati','durus_saati','calisma_suresi',
       'durma_suresi','durma_sebebi'])}

    {renderTable('Saatlik Hat Kontrolü',f.satirlar,
      ['saat','kapasite_kg_h','lazer_filtre_basinc_bar',
       'agromel_sicaklik'])}

    {detail.onceki_onay_id && <div style={{
      marginTop:12,padding:10,
      background:'#fff7ed',color:'#9a3412',
      borderRadius:6
    }}>
      Önceki onay kayıt numarası: {detail.onceki_onay_id}
    </div>}

    {detail.amir_aciklamasi && <div style={{
      marginTop:12,padding:10,
      background:'#fff7ed',color:'#9a3412',
      borderRadius:6
    }}>
      <strong>Amir Açıklaması</strong>
      <div>{detail.amir_aciklamasi}</div>
    </div>}
  </div>
}

export default function UretimOnayPanel({ flow, testMode = true, view = 'all' }) {
  const [filter,setFilter] = useState('pending')
  const history = view !== 'form'
  const controls = view !== 'history'
  const p = flow.profile
  const superseded = row => row.durum === 'DUZELTME_BEKLIYOR' && flow.rows.some(other => String(other.onceki_onay_id) === String(row.id))
  const rowLabel = row => superseded(row) ? 'Yeniden gönderildi — Geçmiş kayıt' : (label[row.durum] || row.durum)
  const openRow = row => row.durum === 'DUZELTME_BEKLIYOR' && !superseded(row)
  const visibleRows = flow.rows.filter(r => filter==='all' || (filter==='pending' && r.durum==='ONAY_BEKLIYOR') || (filter==='approved' && r.durum==='ONAYLANDI') || (filter==='returned' && r.durum==='DUZELTME_BEKLIYOR'))
  return <section className="no-print" style={{border:'1px solid #94a3b8',padding:12,borderRadius:12,display:'grid',gap:10}}>
    <strong>{view==='form'?'Vardiya formu':p?.amir?'Personel onayları':'Üretim onay sistemi'}{testMode ? ' — TEST ORTAMI' : ''}</strong>
    <div>{p ? `${p.rol} • ${p.vardiya?.muaf ? 'Vardiya muafiyeti' : p.vardiya?.aktif ? 'Aktif çalışma' : p.vardiya?.taslak_ek_sure ? 'Taslak ek süresi' : 'Aktif çalışma yok'}` : 'Yetki ve vardiya bilgisi bekleniyor.'}</div>
    <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
      <button type="button" style={button} disabled={flow.busy} onClick={flow.refresh}>Yenile</button>
      {controls && p?.rol === 'uretim_operatoru' && !flow.session && flow.orders.length > 1 && <label>İş emri <select value={flow.orderId} onChange={e=>flow.setOrderId(e.target.value)} disabled={flow.busy}><option value="">Seçiniz</option>{flow.orders.map(e=><option key={e.id} value={String(e.id)}>{e.no}{e.etiket ? ' · '+e.etiket : ''}</option>)}</select></label>}
      {controls && p?.rol === 'uretim_operatoru' && flow.isForm && !flow.session && <button type="button" style={button} disabled={flow.busy} onClick={()=>flow.open(flow.activeTab)}>Vardiya formunu aç</button>}
      {flow.session && <><button type="button" style={button} disabled={flow.busy || flow.blocked} onClick={()=>flow.save(true)}>Taslağı kaydet</button><button type="button" style={button} disabled={flow.busy || flow.blocked} onClick={()=>flow.close()}>Kaydet ve kapat</button><button type="button" style={button} disabled={flow.busy} onClick={()=>flow.close(true)}>Kaydetmeden kapat</button></>}
    </div>
    {flow.session && <div>{names[flow.session.form]} • {flow.session.gun} • {flow.session.kod === 'M' ? 'Normal' : flow.session.vardiya === 2 ? 'Gece' : 'Gündüz'} • {flow.busy?'İşleniyor…':flow.blocked?'Taslak hatası':flow.dirty?'Kaydedilmemiş değişiklik':'Taslak hazır'}</div>}
    {flow.session && <div>İş emri ve LOT bilgisi: {flow.identity?.is_emri_no || '—'} · {flow.identity?.hammadde_lot_no || '—'}</div>}
    {flow.message && (() => {
      const m = flow.message
      const error = /^(İşlem tamamlanmadı|API okunamadı|Taslak hatasını|Geçerli bir dolum|Big Bag seçildi|Düzeltme açıklaması zorunlu|Önce)/i.test(m)
      const warning = !error && /yenileme hatası|Düzeltme isteği gönderildi|Düzeltme formu açıldı/i.test(m)
      const success = !error && !warning && /kaydedildi|onaya gönderildi|aktarım tamamlandı/i.test(m)

      const c = error
        ? { bg:'#fef2f2', fg:'#991b1b', border:'#ef4444', label:'HATA' }
        : warning
        ? { bg:'#fff7ed', fg:'#9a3412', border:'#fb923c', label:'UYARI' }
        : success
        ? { bg:'#f0fdf4', fg:'#166534', border:'#22c55e', label:'BAŞARILI' }
        : { bg:'#eff6ff', fg:'#1e40af', border:'#60a5fa', label:'BİLGİ' }

      return (
        <div role={error ? 'alert' : 'status'}
          style={{
            overflowWrap:'anywhere',
            background:c.bg,
            color:c.fg,
            border:'1px solid '+c.border,
            borderLeft:'5px solid '+c.border,
            padding:'12px 14px',
            borderRadius:8,
            fontWeight:600
          }}>
          <strong style={{display:'block',marginBottom:4}}>
            {c.label}
          </strong>
          {m}
        </div>
      )
    })()}
    {history && p && <div>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>{[['pending','Bekleyenler'],['approved','Onaylananlar'],['returned','Düzeltmeler'],['all','Tümü']].map(([k,t])=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>setFilter(k)} style={{...button,background:filter===k?'#166534':'#fff',color:filter===k?'white':'#14532d'}}>{t}</button>)}</div>
      <strong>{visibleRows.length} kayıt</strong>
      <div style={{display:'grid',gap:6,maxHeight:360,overflowY:'auto',marginTop:8}}>
        {visibleRows.map(r=><div key={r.id} style={{border:'1px solid #e2e8f0',padding:8,borderRadius:8}}>
          <strong>{names[r.form_kodu] || r.form_kodu} · {rowLabel(r)}</strong><div>{r.personel} · {r.uretim_gunu} · Vardiya {r.vardiya} · Sürüm {r.taslak_surumu}</div>
          {r.amir_aciklamasi && <div>{r.amir_aciklamasi}</div>}
          <button type="button" style={button} disabled={flow.busy} onClick={()=>flow.show(r.id)}>Detay</button>{!p.amir && openRow(r) && <button type="button" style={button} disabled={flow.busy || !!flow.session} onClick={()=>flow.open(formTab(r.form_kodu),r)}>Düzelt</button>}
        </div>)}
        {!visibleRows.length && <span>Bu filtrede kayıt bulunamadı.</span>}
      </div>
    </div>}
    {history && flow.detail && <div style={{border:'1px solid #94a3b8',padding:10,borderRadius:8}}>
      <strong>{names[flow.detail.form_kodu]} · {rowLabel(flow.detail)}</strong>
      <OnayFormDetay detail={flow.detail}/>
      {p?.amir && flow.detail.durum === 'ONAY_BEKLIYOR' && <><textarea aria-label="Amir açıklaması" placeholder="Amir açıklaması" maxLength={2000} value={flow.reason} onChange={e=>flow.setReason(e.target.value)} style={{width:'100%',boxSizing:'border-box'}}/><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" style={button} disabled={flow.busy || !(p.vardiya?.muaf || p.vardiya?.aktif)} onClick={()=>flow.decide('ONAYLA')}>Onayla</button><button type="button" style={button} disabled={flow.busy || !(p.vardiya?.muaf || p.vardiya?.aktif)} onClick={()=>flow.decide('DUZELTME_ISTE')}>Düzeltme iste</button></div></>}
      <button type="button" style={button} disabled={flow.busy} onClick={flow.dismiss}>Kapat</button>
    </div>}
  </section>
}
