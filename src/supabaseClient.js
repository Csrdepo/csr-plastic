import { createClient } from '@supabase/supabase-js'

// No fallback project: a missing env must never silently connect to production.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlı olmalı (.env.local).')
}

// The pilot is available only in Vite development mode. Production builds stay on the existing flow.
export const CSR_URETIM_PILOT = import.meta.env.DEV && import.meta.env.VITE_CSR_URETIM_PILOT === '1'
// Live approval is an independent, opt-in switch. The isolated pilot remains unchanged.
export const CSR_URETIM_ONAY = CSR_URETIM_PILOT || import.meta.env.VITE_CSR_URETIM_ONAY === '1'
const testUrl = import.meta.env.VITE_CSR_TEST_SUPABASE_URL
const testKey = import.meta.env.VITE_CSR_TEST_SUPABASE_KEY
if (CSR_URETIM_PILOT) {
  let parsed
  try { parsed = new URL(testUrl) } catch { throw new Error('Geçerli ayrı test Supabase adresi gerekli.') }
  if (parsed.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname) || parsed.hostname === new URL(supabaseUrl).hostname || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/' || parsed.port || !testKey || !testKey.startsWith('sb_publishable_')) {
    throw new Error('Pilot için canlı projeden farklı Supabase projesi ve publishable key gerekli.')
  }
}
export const supabase = createClient(CSR_URETIM_PILOT ? testUrl : supabaseUrl, CSR_URETIM_PILOT ? testKey : supabaseAnonKey)

// Separate, in-memory authentication for voluntary password changes.
export function createPasswordChangeClient() {
  return createClient(CSR_URETIM_PILOT ? testUrl : supabaseUrl, CSR_URETIM_PILOT ? testKey : supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'csr-password-change-session' }
  })
}
