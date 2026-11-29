import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
const allowed = new Set(['https://csr-plastic-nine.vercel.app','http://localhost:5175','http://localhost:5173'])
Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || ''
  const headers = { 'Access-Control-Allow-Origin': allowed.has(origin) ? origin : 'null', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Content-Type': 'application/json', 'Vary': 'Origin' }
  const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), {status, headers})
  if (origin && !allowed.has(origin)) return reply(403,{error:'Erişim reddedildi.'})
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if (req.method !== 'POST') return reply(405,{error:'Geçersiz istek.'})
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) return reply(401,{error:'Oturum gerekli.'})
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return reply(503,{error:'Sunucu ayarı eksik.'})
    const admin = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
    const {data:{user},error:authError} = await admin.auth.getUser(token)
    if (authError || !user) return reply(401,{error:'Geçersiz oturum.'})
    const bodyText = await req.text()
    if (bodyText.length > 1024) return reply(400,{error:'Geçersiz istek.'})
    const body = JSON.parse(bodyText)
    if (!body || typeof body !== 'object') return reply(400,{error:'Geçersiz istek.'})
    const rpc = (action:string, extra:Record<string,unknown>={}) => admin.rpc('csr_sifre_yonetim_sunucu',{p_actor:user.id,p_action:action,...extra})
    if (body.action === 'history') {
      const {data,error} = await rpc('history')
      return error ? reply(403,{error:'Yetki veya sunucu hatası.'}) : reply(200,{history:data})
    }
    if (body.action !== 'reset' || typeof body.uid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.uid)) return reply(400,{error:'Geçersiz hedef.'})
    const {data:attempt,error:permission} = await rpc('begin',{p_target:body.uid})
    if (permission || !attempt?.id) return reply(permission?.code==='22023'?429:403,{error:'Yetki yok, hedef geçersiz veya kısa süre önce sıfırlama yapıldı.'})
    const bytes = crypto.getRandomValues(new Uint8Array(18))
    const password = 'Cs!9-' + Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
    const {error:updateError} = await admin.auth.admin.updateUserById(body.uid,{password})
    const {error:auditError} = await rpc('finish',{p_id:attempt.id,p_status:updateError?'HATA':'BASARILI'})
    if (updateError) return reply(502,{error:'Şifre sıfırlanamadı.'})
    return reply(200,{password, auditWarning:!!auditError})
  } catch { return reply(500,{error:'İşlem doğrulanamadı. Yönetici geçmişini kontrol edin.'}) }
})
