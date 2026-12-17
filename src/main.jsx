import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './components/csrBildirim.css'
import CsrBildirimMerkezi from './components/CsrBildirimMerkezi.jsx'
import {csrBildirim} from './components/csrBildirim.js'
import {veriGiriliyor} from './components/csrBildirimKurallari.js'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import DuyuruPenceresi from './modules/Duyuru/DuyuruPenceresi.jsx'

// Eski sürüme ait dosyalar yüklenemediğinde kontrollü yenileme.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()

  if (veriGiriliyor(document.activeElement)) {
    csrBildirim('Uygulama güncellemesi mevcut. Formu kaydettikten sonra sayfayı yenileyin.')
    return
  }
  const anahtar = 'csr-vite-preload-reload'
  const simdi = Date.now()

  try {
    const sonDeneme = Number(sessionStorage.getItem(anahtar) || 0)

    if (simdi - sonDeneme > 30000) {
      sessionStorage.setItem(anahtar, String(simdi))
      window.location.reload()
      return
    }
  } catch (err) {
    console.error('Sayfa yenileme kontrolü yapılamadı:', err)
  }

  console.error('Uygulama dosyası yüklenemedi. Sayfayı elle yenilemeyi deneyin.', event.payload)
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
    <CsrBildirimMerkezi />
    <DuyuruPenceresi />
  </StrictMode>,
)

// PWA: uygulama güncellemelerini kontrol etmek için service worker.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('CSR Plastic service worker kayıt hatası:', err)
    })
  })
}
