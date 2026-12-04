import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// Eski sürüme ait dosyalar yüklenemediğinde kontrollü yenileme.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()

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
