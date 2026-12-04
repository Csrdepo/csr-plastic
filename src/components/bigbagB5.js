import { supabase, CSR_URETIM_PILOT, CSR_URETIM_ONAY } from '../supabaseClient'
export const B5_AKTIF = CSR_URETIM_ONAY && !CSR_URETIM_PILOT && import.meta.env.VITE_CSR_BIGBAG_LIVE === '1'
export async function b5Rpc(name, args = {}) {
  const {data,error}=await supabase.rpc(name,args)
  if(error) throw new Error(error.message)
  return data
}
