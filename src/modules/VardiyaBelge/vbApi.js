// V8N: vardiya belgeleri sunucu çağrısı
import { supabase } from '../../supabaseClient'

export async function vbApi(islem, veri = {}) {
  const { data, error } = await supabase.rpc('csr_vardiya_belge_api', { p_islem: islem, p_veri: veri })
  if (error) throw new Error(error.message)
  return data
}
