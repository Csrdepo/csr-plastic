import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { gunlukIsEmriOku } from './gunlukEmirService.js'
import { gorunurYenileme } from './gorunurYenileme.js'
import { istekNesli, kapsamaAit } from './istekNesli.js'
import { hataMesaji } from './hataMesaji.js'
const bos = { gun: '', vardiya: null, emirler: [], personeller: [], atamalar: [], rol: '' }
export function useGunlukIsEmri(bolum, enabled, uid) {
  const acik = Boolean(enabled && uid)
  const kapsam = useMemo(() => ({ bolum, acik, uid }), [bolum, acik, uid])
  const [sonuc, setSonuc] = useState(null)
  const kontrol = useRef(null)
  const yenile = useCallback(async () => {
    const c = kontrol.current
    if (c?.kapsam === kapsam) await c.yenile()
  }, [kapsam])
  useEffect(() => {
    if (!kapsam.acik) return
    const nesil = istekNesli()
    async function oku() {
      if (!nesil.aktif()) return
      const guncel = nesil.baslat()
      try {
        const d = await gunlukIsEmriOku(kapsam.bolum)
        if (guncel()) setSonuc({ kapsam, veri: { ...d, hata: '', yuk: false } })
      } catch (e) {
        if (guncel()) setSonuc({ kapsam, veri: { ...bos, hata: hataMesaji(e), yuk: false } })
      }
    }
    const c = { kapsam, yenile: oku }
    kontrol.current = c
    const stop = gorunurYenileme(oku, 30000)
    return () => { nesil.kapat(); stop() }
  }, [kapsam])
  const veri = acik ? kapsamaAit(sonuc, kapsam, { ...bos, hata: '', yuk: true }) : { ...bos, hata: '', yuk: false }
  return { ...veri, yenile }
}
