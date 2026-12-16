
import { supabase } from '../../supabaseClient'

const BIGBAG_TABLOSU = 'bigbag_kayitlari'
const BIGBAG_LISTE_ALANLARI = 'id,created_at,seri_no,bigbag_no,uretim_tarihi,miktar,urun_kodu,is_emri,hat_secimi,kaynak,durum,back_flush_filtre,lazer_filtre_elek,musteri,sayim_durumu,bigbag_bolgesi,satis_tarihi,melt_flow_index,kul_orani,aciklama,son_islem_yapan,son_islem_zamani,islem_gecmisi'

const MUKERRER_KAYIT_MESAJI =
  'Bu tarihte, bu kaynaktan aynı BigBag numarası zaten kayıtlı!'

/** Depo BigBag kayıtlarını son eklenenden başlayarak getirir. */
export async function bigbagKayitlariniGetir() {
  const all = []
  let cursor = null
  for (;;) {
    let query = supabase.from(BIGBAG_TABLOSU).select(BIGBAG_LISTE_ALANLARI).order('id', { ascending: false }).limit(500)
    if (cursor !== null) query = query.lt('id', cursor)
    const {data,error} = await query
    if (error || !Array.isArray(data)) return {data:null,error:error || new Error('Stok sayfası okunamadı')}
    if (!data.length) return {data:all,error:null}
    const next = data[data.length - 1].id
    if (next == null || next === cursor) return {data:null,error:new Error('Stok sayfalama ilerlemedi')}
    all.push(...data)
    cursor = next
  }
}

/** V8L: laboratuvar analiz görseli + koku / gaz (kolon yoksa hata döner; ekran bölümü gizlenir). */
export async function bigbagAnalizGorseliniGetir(id) {
  return supabase.from(BIGBAG_TABLOSU).select('analiz_gorsel,koku,gaz').eq('id',id).single()
}

export async function bigbagNumunesiniGetir(id) {
  return supabase.from(BIGBAG_TABLOSU).select('numune_gorsel').eq('id',id).single()
}

/** Yeni BigBag kaydı ekler. CSR numarasını veritabanından alır. */
export async function bigbagKaydiEkle(kayit) {
  const { data: csrNo, error: csrError } =
    await supabase.rpc('sonraki_csr_no')

  if (csrError || !csrNo) {
    return {
      data: null,
      error: csrError || new Error('CSR numarası üretilemedi.')
    }
  }

  const csrliKayit = {
    ...kayit,
    seri_no: csrNo
  }

  const sonuc = await supabase
    .from(BIGBAG_TABLOSU)
    .insert([csrliKayit])
    .select(BIGBAG_LISTE_ALANLARI)

  // Güncel şemada tüm alanlar var. Hata halinde eksik veriyle tekrar INSERT yapılmaz.

  // Veritabanının benzersiz indeksinden gelen son kontrol.
  if (sonuc.error?.code === '23505') {
    const hataDetayi = [
      sonuc.error.message,
      sonuc.error.details,
      sonuc.error.hint
    ].filter(Boolean).join(' ')

    if (hataDetayi.includes('csr_v8d_numune_dosya_tek')) {
      return {data:null,error:{...sonuc.error,message:'Bu numune dosyası bir BigBag kaydına bağlı. Önce depo listesini yenileyin; aynı kaydı tekrar oluşturmayın.'}}
    }

    if (
      hataDetayi.includes('uq_bigbag_tarih_kaynak_no') ||
      hataDetayi.toLowerCase().includes('duplicate key')
    ) {
      return {
        data: null,
        error: {
          ...sonuc.error,
          message: MUKERRER_KAYIT_MESAJI
        }
      }
    }
  }

  return sonuc
}

/** Bir BigBag kaydının alanlarını günceller. */
export async function bigbagKaydiGuncelle(id, alanlar) {
  return supabase
    .from(BIGBAG_TABLOSU)
    .update(alanlar)
    .eq('id', id)
}

/** Current schema: never retry an update with a reduced payload. */
export async function bigbagDetayiniGuncelle(id, alanlar) {
  return bigbagKaydiGuncelle(id, alanlar)
}

/** BigBag kaydını siler. */
export async function bigbagKaydiSil(id) {
  return supabase
    .from(BIGBAG_TABLOSU)
    .delete()
    .eq('id', id)
}

const GUNLUK_IS_EMRI_TABLOSU = 'depo_gunluk_is_emirleri'

/** Günlük ortak iş emirlerini getirir. */
export async function gunlukIsEmirleriniGetir(tarih) {
  return supabase
    .from(GUNLUK_IS_EMRI_TABLOSU)
    .select('id, tarih, is_emri_no, created_at')
    .eq('tarih', tarih)
    .order('created_at', { ascending: true })
}

/** Günlük ortak iş emri ekler. */
export async function gunlukIsEmriEkle(tarih, isEmriNo, email) {
  return supabase
    .from(GUNLUK_IS_EMRI_TABLOSU)
    .insert([{ tarih, is_emri_no: isEmriNo, created_by: email || null }])
}

/** Günlük iş emrini siler. */
export async function gunlukIsEmriSil(id, tarih) {
  return supabase
    .from(GUNLUK_IS_EMRI_TABLOSU)
    .delete()
    .eq('id', id)
    .eq('tarih', tarih)
    .select('id')
}

/** Günlük ortak iş emirlerini temizler. */
export async function gunlukIsEmirleriniTemizle(tarih) {
  return supabase.rpc('csr_14b5_gunluk_liste_temizle', { p_tarih: tarih })
}

const SEVKIYAT_LISTE_TABLOSU = 'sevkiyat_listeleri'

/** Kaydedilmiş sevkiyat listelerini getirir. */
export async function sevkiyatListeleriniGetir() {
  return supabase
    .from(SEVKIYAT_LISTE_TABLOSU)
    .select('*')
    .order('id', { ascending: false })
    .limit(50)
}

/** Sevkiyat listesini kaydeder. */
export async function sevkiyatListesiEkle(kayit) {
  return supabase
    .from(SEVKIYAT_LISTE_TABLOSU)
    .insert([kayit])
}

/** Sevkiyat formunu veritabanına kaydeder. */
export async function sevkiyatFormuKaydet(kayit) {
  return supabase
    .from('sevkiyat_formlari')
    .insert([kayit])
}
