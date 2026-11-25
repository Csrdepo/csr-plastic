import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://wymaxpdjzmdohjyqsqkj.supabase.co'
const supabaseAnonKey = 'sb_publishable_tXKQKEaJ6YgGQKeLzLihtg_qtg6C6vr'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
