import {useCallback,useState,useSyncExternalStore} from 'react'
import {bildirimBilgisi} from './csrBildirimKurallari.js'
let queue=[]
const recent=new Map()
const listeners=new Set()
const emit=()=>listeners.forEach(fn=>fn())
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
const snapshot=()=>queue[0]??null
export function csrBildirim(value) {
  const b=bildirimBilgisi(value)
  if(!b || queue.some(x=>x.message===b.message))return
  const now=Date.now()
  for(const [key,at] of recent)if(now-at>15000)recent.delete(key)
  if((b.type==='error'||b.type==='warning')&&recent.has(b.message))return
  if(queue.length>=8)return
  if(b.type==='error'||b.type==='warning')recent.set(b.message,now)
  queue=[...queue,b];emit()
}
export function bildirimiKapat(){queue=queue.slice(1);emit()}
export function useAktifBildirim(){return useSyncExternalStore(subscribe,snapshot,snapshot)}
export function useBildirimState(initial=''){
  const [value,setValue]=useState(initial)
  const set=useCallback((next,silent=false)=>{setValue(next);if(!silent&&typeof next==='string')csrBildirim(next)},[])
  return [value,set]
}
