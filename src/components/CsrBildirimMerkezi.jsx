import {createPortal} from 'react-dom'
import {useAktifBildirim,bildirimiKapat} from './csrBildirim.js'
export default function CsrBildirimMerkezi(){
 const b=useAktifBildirim()
 if(!b)return null
 return createPortal(<div className="csr-notice-layer no-print"><section className={'csr-notice csr-notice-'+b.type} aria-label={b.title}>
   <div role={b.type==='error'||b.type==='warning'?'alert':'status'}><span className="csr-notice-symbol" aria-hidden="true">{b.type==='success'?'✓':b.type==='error'?'!':b.type==='warning'?'⚠':'i'}</span><h2>{b.title}</h2><p>{b.message}</p></div>
   <button type="button" onClick={bildirimiKapat}>Tamam</button>
 </section></div>,document.body)
}
