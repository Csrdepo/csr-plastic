import { supabase } from '../supabaseClient'

// Stable ID cursor: do not stop at a server-imposed page size. RLS applies to every query.
export function tumArsivKayitlariniGetir(tablo, filtre = q => q) {
  return sayfaliArsivGetir(() => supabase.from(tablo).select('*'), filtre)
}

export async function sayfaliArsivGetir(sorguOlustur, filtre = q => q) {
  const kayitlar = []
  let sonId = null
  for (;;) {
    let sorgu = filtre(sorguOlustur()).order('id', { ascending: false }).limit(200)
    if (sonId !== null) sorgu = sorgu.lt('id', sonId)
    const { data, error } = await sorgu
    if (error) return { data: null, error }
    if (!Array.isArray(data)) return { data: null, error: new Error('Arşiv verisi okunamadı.') }
    if (!data.length) return { data: kayitlar, error: null }
    const yeniId = data[data.length - 1].id
    if (yeniId == null || String(yeniId) === String(sonId)) return { data: null, error: new Error('Arşiv sayfalaması ilerleyemedi.') }
    kayitlar.push(...data)
    sonId = yeniId
  }
}
