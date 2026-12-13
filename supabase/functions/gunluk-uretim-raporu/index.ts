import { createClient } from 'npm:@supabase/supabase-js@2.119.2'

const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
const equal=(a:string,b:string)=>{const x=new TextEncoder().encode(a),y=new TextEncoder().encode(b);if(x.length!==y.length)return false;let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0}
const esc=(value:unknown)=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const num=(v:unknown)=>{const n=Number(String(v??'0').replace(',','.'));return Number.isFinite(n)?n:0}
const fmt=(n:number)=>n.toLocaleString('tr-TR',{maximumFractionDigits:3})
const day=(now:Date)=>{const p=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);const d=new Date(p+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
const ara=(r:any)=>['gaz','renk','koku','yanik','kirlilik'].reduce((s,k)=>s+num(r.ara_mamul?.[k]),0)
// V8E6: QR ara urun (yalniz amir onayli). Vardiya 1=SABAH 08-20, 2=GECE 20-08.
const qrVardiya=(v:unknown)=>String(v)==='1'?'SABAH':String(v)==='2'?'GECE':String(v??'—')
const td=(v:unknown)=>`<td style="border:1px solid #ccc;padding:6px">${esc(v)}</td>`
const table=(heads:string[],rows:unknown[][])=>`<table style="border-collapse:collapse;width:100%"><thead><tr>${heads.map(h=>`<th style="text-align:left;background:#166534;color:white;padding:6px">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>'<tr>'+r.map(td).join('')+'</tr>').join(''):`<tr><td colspan="${heads.length}">Kayıt yok</td></tr>`}</tbody></table>`
Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405,{error:'method'})
 const secret=Deno.env.get('CSR_REPORT_WEBHOOK_SECRET')||''
 if(secret.length<32||!equal(req.headers.get('x-csr-report-secret')||'',secret))return reply(401,{error:'unauthorized'})
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),resend=Deno.env.get('RESEND_API_KEY')
 const from=Deno.env.get('CSR_REPORT_FROM')||'CSR Plastic Rapor <onboarding@resend.dev>',to=Deno.env.get('CSR_REPORT_TO')||'csrdepo@gmail.com'
 if(!url||!key||!resend)return reply(503,{error:'server_configuration'})
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),today=day(new Date()),log='csr_uretim_mail_gonderimleri'
 try{
   const read=async()=>{const r=await db.from(log).select('rapor_tarihi,payload,durum,ilk_zaman').eq('rapor_tarihi',today).maybeSingle();if(r.error)throw new Error('log_read');return r.data}
   let record=await read()
   if(record?.durum==='GONDERILDI')return reply(200,{ok:true,skipped:'already_sent',rapor_tarihi:today})
   if(record?.durum==='BELIRSIZ')return reply(409,{error:'manual_reconciliation_required',rapor_tarihi:today})
   if(!record){
     // Final records are keyed by production day rather than browser clock or creation time.
     async function all(name:string,columns:string){const rows:any[]=[];let cursor:number|string|null=null;for(;;){let q=db.from(name).select(columns).eq('tarih',today).order('id',{ascending:false}).limit(500);if(cursor!==null)q=q.lt('id',cursor);const {data,error}=await q;if(error||!Array.isArray(data))throw new Error('report_query');if(!data.length)return rows;const id=(data[data.length-1] as any).id;if(id==null||id===cursor)throw new Error('report_pagination');rows.push(...data);cursor=id;}}
     const [production,machines,sorting]=await Promise.all([
       all('uretim_kayit_formlari','id,tarih,vardiya,hat_tipi,uretilen_urun,uretilen_kg,ara_mamul,mesh_filtre_takoz_kg,lazer_filtre_takoz_kg,havuz_alti_kg,formu_dolduran'),
       all('makina_kullanim_formlari','id,tarih,vardiya,hat_secimi,yikama_satirlari,granul_satirlari'),
       all('ayristirma_cizelgeleri','id,tarih,vardiya,verilen_toplam_kg,toplam_kg')]);
     // V8E6: QR ara urun okunamazsa rapor yine gider; mailde acik uyari yazar.
     let qr:any[]=[],qrHata=false
     try{const r=await db.rpc('csr_rapor_qr_ara_gun',{p_gun:today});if(r.error||!Array.isArray(r.data))throw new Error('qr');qr=r.data}catch{qrHata=true}
     const qrToplam=qr.reduce((a,r)=>a+num(r.toplam),0)
     const net=production.reduce((a,r)=>a+num(r.uretilen_kg),0),formAra=production.reduce((a,r)=>a+ara(r),0),inter=formAra+qrToplam,takoz=production.reduce((a,r)=>a+num(r.mesh_filtre_takoz_kg)+num(r.lazer_filtre_takoz_kg),0),havuz=production.reduce((a,r)=>a+num(r.havuz_alti_kg),0)
     const stop=machines.flatMap(r=>[...(Array.isArray(r.yikama_satirlari)?r.yikama_satirlari:[]),...(Array.isArray(r.granul_satirlari)?r.granul_satirlari:[])].filter((x:any)=>[x.durma_sebebi,x.durma_suresi].some(v=>String(v??'').trim()!==''&&String(v).trim()!=='-')).map((x:any)=>[r.vardiya,r.hat_secimi,x.durma_suresi,x.durma_sebebi]))
     const html=`<div style="font-family:Arial,sans-serif;max-width:900px;margin:auto"><h2 style="color:#166534">CSR Plastic — Günlük üretim raporu</h2><p>Üretim günü: ${esc(today)} (08:00–ertesi gün 08:00, Türkiye saati). Rapor hazırlanırken kesinleşmiş kayıtlar.</p><p><b>Net BigBag / silo: ${fmt(net)} kg · Ara mamul: ${fmt(inter)} kg · Toplam üretim: ${fmt(net+inter)} kg</b></p><p>Ara mamul ayrımı: form ${fmt(formAra)} kg · QR çuval (amir onaylı) ${fmt(qrToplam)} kg${qrHata?' · <b style="color:#b91c1c">⚠ QR ara ürün verisi okunamadı; ara mamul toplamı eksik olabilir.</b>':''}</p><p>Takoz: ${fmt(takoz)} kg · Havuz altı: ${fmt(havuz)} kg</p><h3>Üretim</h3>${table(['Vardiya','Hat','Ürün','Net kg','Ara mamul kg','Personel'],production.map(r=>[r.vardiya,r.hat_tipi,r.uretilen_urun,fmt(num(r.uretilen_kg)),fmt(ara(r)),r.formu_dolduran]))}<h3>QR ara ürün çuvalları (amir onaylı)</h3>${table(['Vardiya','İş emri','Gaz','Renk','Koku','Yanık','Kirlilik','Toplam kg'],qr.map(r=>[qrVardiya(r.vardiya),r.is_emri_no,fmt(num(r.gaz)),fmt(num(r.renk)),fmt(num(r.koku)),fmt(num(r.yanik)),fmt(num(r.kirlilik)),fmt(num(r.toplam))]))}<h3>Ayrıştırma</h3>${table(['Vardiya','Verilen kg','Çıkan kg'],sorting.map(r=>[r.vardiya,fmt(num(r.verilen_toplam_kg)),fmt(num(r.toplam_kg))]))}<h3>Makine duruşları</h3>${table(['Vardiya','Hat','Süre','Sebep'],stop)}<p>Stok toplamı ile ara mamul ayrı gösterilir; bu rapor stok hareketi oluşturmaz.</p></div>`
     const payload={from,to:[to],subject:`CSR Plastic — ${today} üretim raporu`,html}
     const inserted=await db.from(log).insert({rapor_tarihi:today,payload,durum:'HAZIR'});if(inserted.error&&inserted.error.code!=='23505')throw new Error('log_insert')
     record=await read();if(!record)throw new Error('log_missing')
   }
   if(record.durum==='GONDERILDI')return reply(200,{ok:true,skipped:'already_sent',rapor_tarihi:today})
   if(record.durum==='BELIRSIZ')return reply(409,{error:'manual_reconciliation_required'})
   // Resend retains idempotency keys for 24h. Never retry an uncertain old request after that period.
   if(Date.now()-Date.parse(record.ilk_zaman)>20*3600000){const u=await db.from(log).update({durum:'BELIRSIZ',son_zaman:new Date().toISOString(),hata_kodu:'retry_window'}).eq('rapor_tarihi',today).neq('durum','GONDERILDI');if(u.error)throw new Error('log_update');return reply(409,{error:'manual_reconciliation_required'})}
   const update=async(values:Record<string,unknown>)=>{const r=await db.from(log).update({...values,son_zaman:new Date().toISOString()}).eq('rapor_tarihi',today).neq('durum','GONDERILDI');if(r.error)throw new Error('log_update')}
   let response:Response
   try{response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resend}`,'Content-Type':'application/json','Idempotency-Key':`csr-daily-production-${today}`},body:JSON.stringify(record.payload),signal:AbortSignal.timeout(20000)})}catch{await update({durum:'HATA',hata_kodu:'provider_connection'});return reply(502,{error:'provider_connection'})}
   if(!response.ok){await update({durum:'HATA',hata_kodu:`provider_${response.status}`});return reply(502,{error:'provider_response'})}
   const provider=await response.json();if(typeof provider?.id!=='string'){await update({durum:'HATA',hata_kodu:'provider_id_missing'});return reply(502,{error:'provider_id_missing'})}
   await update({durum:'GONDERILDI',resend_id:provider.id,hata_kodu:null});return reply(200,{ok:true,rapor_tarihi:today})
 }catch(e){console.error('CSR report error',e instanceof Error?e.message:'unknown');return reply(500,{error:'report_failed'})}
})
