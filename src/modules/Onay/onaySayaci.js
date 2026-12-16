import { supabase } from '../../supabaseClient'
import { bekleyenSayisi } from '../BigBagForm/bigbagFormKurallari.js'

const gunStr = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// Ana sayfa kartının sayacı: BigBag dolum formları + vardiya sonu formları + (amir ise) forklift kontrol, izin ve uygunsuzluk formları. Hata olursa 0 sayılır.
export async function onaySayaci(rol) {
  const istekler = [supabase.rpc('csr_bbf_liste', { p_baslangic: gunStr(new Date(Date.now() - 6 * 864e5)), p_bitis: gunStr(new Date()) }).then(({ data, error }) => error ? 0 : bekleyenSayisi(data))]
  if (rol === 'vardiya_amiri') istekler.push(supabase.rpc('csr_izin_listesi', { p_mod: 'ONAY' }).then(({ data, error }) => error || !Array.isArray(data) ? 0 : data.length))
  if (rol === 'vardiya_amiri') istekler.push(supabase.rpc('csr_uyg_listesi', { p_mod: 'BEKLEYEN' }).then(({ data, error }) => error || !Array.isArray(data) ? 0 : data.length))
  if (rol === 'vardiya_amiri') istekler.push(supabase.rpc('csr_15_forklift_kontrol_listesi', { p_mod: 'ONAY' }).then(({ data, error }) => error || !Array.isArray(data) ? 0 : data.length))
  // V8N: vardiya sonu formları (amir: forklift taşıma + BigBag teslim; depo şefi: depo stok)
  istekler.push(supabase.rpc('csr_vardiya_belge_api', { p_islem: 'yetki', p_veri: {} }).then(({ data, error }) => error ? 0 : Number(data?.bekleyen) || 0))
  const s = await Promise.all(istekler.map(p => p.catch(() => 0)))
  return s.reduce((a, b) => a + b, 0)
}

