
import { supabase } from '../../supabaseClient'

const BIGBAG_TABLOSU = 'bigbag_kayitlari'

const MUKERRER_KAYIT_MESAJI =
  'Bu tarihte, bu kaynaktan aynı BigBag numarası zaten kayıtlı!'

/** Depo BigBag kayıtlarını son eklenenden başlayarak getirir. */
export async function bigbagKayitlariniGetir() {
  return supabase
    .from(BIGBAG_TABLOSU)
    .select('*')
    .order('id', { ascending: false })
}

/** Yeni BigBag kaydı ekler. CSR numarasını veritabanından alır. */
export async function bigbagKaydiEkle(kayit) {
  // 1. Önce mükerrer kayıt kontrolü yap.
  // Mükerrer kayıt varsa CSR numarası henüz üretilmez.
  const { data: mevcutKayit, error: kontrolHatasi } = await supabase
    .from(BIGBAG_TABLOSU)
    .select('id')
    .eq('uretim_tarihi', kayit.uretim_tarihi)
    .eq('kaynak', kayit.kaynak)
    .eq('bigbag_no', kayit.bigbag_no)
    .limit(1)
    .maybeSingle()

  if (kontrolHatasi) {
    return {
      data: null,
      error: kontrolHatasi
    }
  }

  if (mevcutKayit) {
    return {
      data: null,
      error: {
        code: '23505',
        message: MUKERRER_KAYIT_MESAJI
      }
    }
  }

  // 2. Mükerrer kayıt olmadığı doğrulandıktan sonra CSR üret.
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

  let sonuc = await supabase
    .from(BIGBAG_TABLOSU)
    .insert([csrliKayit])
    .select()

  // Eski veritabanı şemasıyla uyumluluk
  if (
    sonuc.error &&
    (sonuc.error.message?.toLowerCase().includes('uretim_tarihi') ||
      sonuc.error.message?.toLowerCase().includes('column'))
  ) {
    const {
      uretim_tarihi: _uretimTarihi,
      melt_flow_index: _mfi,
      kul_orani: _kul,
      aciklama: _aciklama,
      son_islem_yapan: _islemYapan,
      son_islem_zamani: _islemZamani,
      islem_gecmisi: _gecmis,
      ...eskiSemayaUygunKayit
    } = csrliKayit

    sonuc = await supabase
      .from(BIGBAG_TABLOSU)
      .insert([eskiSemayaUygunKayit])
      .select()
  }

  // Veritabanının benzersiz indeksinden gelen son kontrol.
  if (sonuc.error?.code === '23505') {
    const hataDetayi = [
      sonuc.error.message,
      sonuc.error.details,
      sonuc.error.hint
    ].filter(Boolean).join(' ')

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

/** Detay formu güncellemesinde eski veritabanı şemasıyla uyumluluk sağlar. */
export async function bigbagDetayiniGuncelle(id, alanlar) {
  let sonuc = await bigbagKaydiGuncelle(id, alanlar)

  if (
    sonuc.error &&
    (sonuc.error.message?.toLowerCase().includes('uretim_tarihi') ||
      sonuc.error.message?.toLowerCase().includes('column'))
  ) {
    const {
      uretim_tarihi: _uretimTarihi,
      melt_flow_index: _mfi,
      kul_orani: _kul,
      aciklama: _aciklama,
      son_islem_yapan: _islemYapan,
      son_islem_zamani: _islemZamani,
      islem_gecmisi: _gecmis,
      ...eskiSemayaUygunAlanlar
    } = alanlar

    sonuc = await bigbagKaydiGuncelle(id, eskiSemayaUygunAlanlar)
  }

  return sonuc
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
