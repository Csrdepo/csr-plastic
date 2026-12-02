import Legacy from './AyristirmaLegacy.jsx'
import Pilot from './AyristirmaPilot.jsx'
export default function AyristirmaPage(props){
 return import.meta.env.VITE_CSR_AYR_PILOT==='1' ? <Pilot {...props}/> : <Legacy {...props}/>
}
