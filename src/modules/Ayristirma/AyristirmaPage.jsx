import {useState} from 'react'
import Legacy from './AyristirmaLegacy.jsx'
import Pilot from './AyristirmaPilot.jsx'
import FM from './AyristirmaFm.jsx'
export default function AyristirmaPage(props){
 const [fm,S]=useState(false)
 const Normal=import.meta.env.VITE_CSR_AYR_PILOT==='1'?Pilot:Legacy
 if(import.meta.env.VITE_CSR_AYR_FM_PREVIEW!=='1'||props.arsivHedef)return <Normal {...props}/>
 return <><button onClick={()=>S(!fm)}>{fm?'Normal vardiyaya dön':'FM önizleme'}</button>{fm?<FM key={props.uid}/>:<Normal {...props}/>}</>
}
