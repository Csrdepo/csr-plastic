import {useBildirimState} from './csrBildirim.js'
import { useEffect, useRef, useState } from 'react'
import { kameraDosyasi } from '../modules/Depo/gorselUtils.js'
const button={padding:'8px 12px',border:'1px solid #86efac',borderRadius:8,background:'#f0fdf4',color:'#14532d',fontWeight:700,cursor:'pointer'}
export default function KameraCekim({onCapture,disabled=false,label='Fotoğraf çek',format='image/webp'}) {
  const video=useRef(null),media=useRef(null),seq=useRef(0),lock=useRef(false)
  const [mode,setMode]=useState('idle'),[stream,setStream]=useState(null),[file,setFile]=useState(null),[preview,setPreview]=useState(''),[error,setError]=useBildirimState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false)
  function stop(){media.current?.getTracks().forEach(t=>t.stop());media.current=null}
  useEffect(()=>()=>{seq.current++;stop()},[])
  useEffect(()=>{if(stream&&video.current){video.current.srcObject=stream;video.current.play().catch(()=>{})}},[stream,mode])
  useEffect(()=>{if(!file){setPreview('');return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file])
  function cancel(){seq.current++;stop();setStream(null);setMode('idle');setFile(null);setError('');setBusy(false);setReady(false);lock.current=false}
  async function start(){
    if(disabled||lock.current)return
    const token=++seq.current;stop();setStream(null);setFile(null);setError('');setReady(false);setMode('starting')
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera erişimi için HTTPS veya localhost ve desteklenen tarayıcı gerekli.')
      const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}})
      if(token!==seq.current){s.getTracks().forEach(t=>t.stop());return}
      media.current=s;setStream(s);setMode('live')
    } catch(e){if(token===seq.current){setMode('idle');setError(e.name==='NotAllowedError'?'Kamera izni verilmedi. Tarayıcıdan kamera iznini açın.':(e.message||'Kamera açılamadı.'))}}
  }
  async function snap(){
    if(disabled||lock.current||!ready||!video.current?.videoWidth)return
    const token=seq.current;lock.current=true;setBusy(true);setError('')
    try{const f=await kameraDosyasi(video.current,video.current.videoWidth,video.current.videoHeight,format);if(token!==seq.current)return;stop();setStream(null);setFile(f);setMode('review')}
    catch(e){if(token===seq.current)setError(e.message)}finally{if(token===seq.current){lock.current=false;setBusy(false)}}
  }
  async function confirm(){
    if(disabled||lock.current||!file)return
    const token=seq.current;lock.current=true;setBusy(true);setError('')
    try{const ok=await onCapture(file);if(token===seq.current){if(ok===false){setError('Fotoğraf kaydedilemedi. Yeniden deneyin.')}else{setFile(null);setMode('idle')}}}
    catch(e){if(token===seq.current)setError(e.message||'Fotoğraf kaydedilemedi.')}
    finally{if(token===seq.current){lock.current=false;setBusy(false)}}
  }
  return <div style={{display:'grid',gap:7,marginTop:5}}>
    {mode==='idle'&&<button type="button" style={button} disabled={disabled} onClick={start}>{label}</button>}
    {mode==='starting'&&<><span role="status">Kamera açılıyor…</span><button type="button" style={button} onClick={cancel}>Vazgeç</button></>}
    {mode==='live'&&<><video ref={video} autoPlay playsInline muted onCanPlay={()=>setReady(true)} style={{width:'100%',maxHeight:350,background:'#111',objectFit:'contain',borderRadius:8}}/><button type="button" style={button} disabled={disabled||busy||!ready} onClick={snap}>Fotoğraf çek</button><button type="button" style={button} disabled={busy} onClick={cancel}>Vazgeç</button></>}
    {mode==='review'&&<><img src={preview} alt="Çekilen fotoğraf önizleme" style={{width:'100%',maxHeight:350,objectFit:'contain'}}/><small>{Math.round((file?.size||0)/1024)} KB · Görüntüyü kontrol edin.</small><button type="button" style={button} disabled={disabled||busy} onClick={confirm}>{busy?'Kaydediliyor…':'Fotoğrafı onayla'}</button><button type="button" style={button} disabled={busy} onClick={start}>Yeniden çek</button><button type="button" style={button} disabled={busy} onClick={cancel}>Vazgeç</button></>}
    {error&&<small role="alert" style={{color:'#991b1b'}}>{error}</small>}
  </div>
}
