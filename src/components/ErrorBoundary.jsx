import { Component } from 'react'
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error, info) { if (import.meta.env.DEV) { console.error('CSR DEBUG:', error, info.componentStack) } else { console.error('CSR ekran hatası', error?.name || 'Error') } }
  render() { return this.state.failed ? <main role="alert" style={{padding:24,maxWidth:600,margin:'auto'}}><h2>Ekran yüklenemedi</h2><p>Kaydedilmemiş veriler olabilir. Yenilemeden önce bu durumu amirinize bildirin.</p><button onClick={()=>{if(window.confirm('Sayfa yenilensin mi? Kaydedilmemiş bilgiler kaybolabilir.'))window.location.reload()}}>Sayfayı yeniden yükle</button></main> : this.props.children }
}
