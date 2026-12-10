import { supabase } from '../../supabaseClient'

const IS_EMIRLERI_TABLOSU = 'is_emirleri'

export async function uretimIsEmirleriniGetir() {
  return supabase
    .from(IS_EMIRLERI_TABLOSU)
    .select('is_emri_no, uretim_lot_no, ayristirma_lot_no, tarih, lazer_filtre_elek_tipi, mesh_filtre_elek_tipi')
    .order('id', { ascending: false })
    .limit(200)
}

export async function uretimIsEmriAra(isEmriNo) {
  return supabase
    .from(IS_EMIRLERI_TABLOSU)
    .select('is_emri_no, uretim_lot_no, ayristirma_lot_no, tarih, lazer_filtre_elek_tipi, mesh_filtre_elek_tipi')
    .ilike('is_emri_no', isEmriNo)
    .limit(1)
}
export async function uretimGecmisleriniGetir() {
  return Promise.all([
    supabase.from('uretim_kayit_formlari').select('*').order('id', { ascending: false }).limit(200),
    supabase.from('makina_kullanim_formlari').select('*').order('id', { ascending: false }).limit(200),
    supabase.from('is_emirleri').select('*').order('id', { ascending: false }).limit(200),
    supabase.from('uretim_hatti_kontrol_formlari').select('*').order('id', { ascending: false }).limit(200),
    supabase.from('ayristirma_cizelgeleri').select('*').order('id', { ascending: false }).limit(200)
  ])
}
export async function otomatikRaporMailLoguEkle(logKaydi) {
  return supabase.from('otomatik_rapor_mailleri').insert([logKaydi])
}
export async function uretimVeBigBagKaydet(istekId, form, bigbagler, depoUrunKodu) {
  return supabase.rpc('uretim_ve_bigbag_kaydet', {
    p_istek_id: istekId,
    p_form: form,
    p_bigbagler: bigbagler,
    p_depo_urun_kodu: depoUrunKodu
  })
}
