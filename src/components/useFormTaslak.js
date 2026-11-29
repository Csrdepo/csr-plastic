import {useState} from 'react'
import useVardiyaTaslak,{vardiyaAnahtari} from './useVardiyaTaslak'
export default function useFormTaslak({uid,form,enabled,initial}) {
 const [scope]=useState(vardiyaAnahtari)
 const [fallback,setFallback]=useState(initial)
 const d=useVardiyaTaslak({uid,form,...scope,enabled:!!(uid&&enabled),initial:()=>({f:initial(),istek:crypto.randomUUID()})})
 const active=!!(uid&&enabled)
 const set=fn=>{if(!active){setFallback(fn);return}d.change(o=>{const f=typeof fn==='function'?fn(o.f):fn;if(JSON.stringify(f)===JSON.stringify(o.f))return o;return {...o,f,istek:crypto.randomUUID()}})}
 return {...d, data:active?d.value.f:fallback, set, blocked:active&&(!d.ready||d.expired||d.conflict), requestId:d.value.istek, active}
}
