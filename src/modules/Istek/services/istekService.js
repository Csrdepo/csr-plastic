import { supabase } from '../../../supabaseClient'
import { sayfaliArsivGetir } from '../../../components/arsivVerileri.js'

export function bildirimleriGetirService(arsivModu = false) {
  if (arsivModu) return sayfaliArsivGetir(() => supabase.rpc('csr_istek_listele'), q => q.eq('durum', 'Sonuçlandı'))
  return supabase.rpc('csr_istek_listele')
}

export function bildirimGonderService({ tur, konu, aciklama }) {
  return supabase.rpc('csr_istek_gonder', {
    p_tur: tur,
    p_konu: konu,
    p_aciklama: aciklama,
  })
}

export function durumGuncelleService(bildirimId, yeniDurum) {
  return supabase.rpc('csr_istek_durum', { p_id: bildirimId, p_durum: yeniDurum })
}

export function cevapKaydetService(bildirim, cevap) {
  return supabase.rpc('csr_istek_cevap', { p_id: bildirim.id, p_cevap: cevap })
}
