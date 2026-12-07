import { gorunurYenileme } from '../../components/gorunurYenileme.js'

// The caller owns form state. Never apply a response after leaving the screen
// or while a draft is dirty / being saved.
export function aritmaYenileme({kilitli, oku, uygula, hata}, ortam = globalThis) {
 let aktif = true
 const durdur = gorunurYenileme(async () => {
  if (!aktif || kilitli()) return
  try {
   const sonuc = await oku()
   if (aktif && !kilitli()) uygula(sonuc)
  } catch (e) {
   if (aktif && !kilitli()) hata(e)
  }
 }, 15000, ortam)
 return () => { aktif = false; durdur() }
}
