import { supabase } from '../supabaseClient'
import { emirLot, emirHatti, kanonik } from './gunlukEmirKurallari.js'
export async function gunlukIsEmriOku(bolum) {
  const { data, error } = await supabase.rpc('csr_gunluk_is_emri', { p_bolum: bolum })
  if (error) throw Error(error.message)
  if (!data || !Array.isArray(data.emirler)) throw Error('İş emri yanıtı geçersiz.')
  return data
}
export async function emirGuncelDogrula(bolum, e, gun) {
  const d = await gunlukIsEmriOku(bolum)
  const yeni = d.emirler.find(x => String(x.id) === String(e?.id))
  if (d.gun !== gun || !yeni || JSON.stringify(kanonik(yeni)) !== JSON.stringify(kanonik(e))) throw Error('İş emri veya üretim günü değişti. Ekranı yenileyip bilgileri kontrol edin.')
  if (!emirLot(yeni, bolum) || !emirHatti(yeni, bolum)) throw Error('İş emri bilgileri eksik.')
}
