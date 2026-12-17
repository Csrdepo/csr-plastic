import { timingSafeEqual } from 'node:crypto'
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'
const allowed = ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com','push.services.mozilla.com','push.microsoft.com']
function validEndpoint(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.port && allowed.some(h => u.hostname === h || u.hostname.endsWith('.'+h)) } catch { return false }
}
export default async function handler(req,res) {
  if(req.method !== 'POST') return res.status(405).json({error:'method'})
  const secret=process.env.CSR_PUSH_WEBHOOK_SECRET
  const got=req.headers['x-csr-push-secret']
  if(!secret || typeof got!=='string' || Buffer.byteLength(got)!==Buffer.byteLength(secret) || !timingSafeEqual(Buffer.from(got),Buffer.from(secret))) return res.status(401).json({error:'unauthorized'})
  try {
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body
    if(body?.type!=='INSERT'||body?.schema!=='public'||body?.table!=='csr_bildirimler'||!/^\d+$/.test(String(body?.record?.id))) return res.status(400).json({error:'event'})
    const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
    const {data:n,error}=await db.from('csr_bildirimler').select('id,alici,created_at,olay,baslik').eq('id',body.record.id).single()
    if(error||!n) return res.status(404).json({error:'notification'})
    if(Date.now()-Date.parse(n.created_at)>600000) return res.status(200).json({skipped:'old'})
    const result=await db.from('csr_push_cihazlar').select('endpoint,p256dh,auth_key').eq('alici',n.alici)
    if(result.error) throw result.error
    // V8K: is emri / duyuru bildiriminde basligi goster; ariza bildirimleri eski metinle devam eder.
    const metin=(n.olay==='is_emri'||n.olay==='duyuru'||n.olay==='uygunsuzluk')&&n.baslik?String(n.baslik).slice(0,200):'Yeni arıza bildiriminiz var. Ayrıntılar için uygulamayı açın.'
    webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VITE_VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY)
    let sent=0,failed=0,expired=0
    await Promise.all((result.data||[]).map(async s=>{
      if(!validEndpoint(s.endpoint)){failed++;return}
      try {
        await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_key}},JSON.stringify({title:'CSR Plastic',body:metin,tag:'csr-'+n.id}),{TTL:300,urgency:'high',timeout:8000});sent++
      }catch(e){if([404,410].includes(e.statusCode)){expired++;await db.from('csr_push_cihazlar').delete().eq('endpoint',s.endpoint).eq('alici',n.alici)}else failed++}
    }))
    return res.status(failed?502:200).json({sent,failed,expired})
  } catch { return res.status(500).json({error:'push dispatch failed'}) }
}
