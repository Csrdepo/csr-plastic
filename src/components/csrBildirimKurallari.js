// Mesajın içeriğini koru; genel 403 tek başına vardiya kanıtı değildir.
export function bildirimBilgisi(value) {
  const original = String(value?.message ?? value ?? '').trim()
  const raw = original.replace(/^(Kaydedilemedi:\s*|Hata:\s*|İşlem tamamlanmadı:\s*)?(42501|22023|23505|403|401)\s*[-:]?\s*/i, '$1') || original
  if (!raw) return null
  const s = raw.toLocaleLowerCase('tr-TR')
  const folded = s.normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i')
  if (/^(otomatik taslak|kaydediliyor|yükleniyor|cihaza kaydedildi|taslak hazır|sunucu taslağı açıldı|yeni form açıldı|yerel taslak geri yüklendi)/i.test(s)) return null
  if (/aktif vardiya secilmelidir/.test(folded)) return {type:'warning',title:'Vardiya seçimi gerekli',message:raw}
  if (/aktif (planli )?vardiya(niz)? (bulunma|yok|gerekli|veya)|vardiya (disi|saatleri disinda|sona erdi)|aktif calisma yok|aktif fazla mesai gerekli/.test(folded)) return {type:'warning',title:'Aktif vardiya gerekli',message:'İşlem yapabilmek için aktif vardiya veya fazla mesai kaydınız bulunmalıdır.'}
  if (/failed to fetch|networkerror|network request failed|fetch failed|load failed|internet baglantisi|baglanti hatasi/.test(folded)) return {type:'error',title:'Bağlantı hatası',message:'Sunucu bağlantısı kurulamadı. Bağlantınızı kontrol edin; tekrar kaydetmeden önce kayıt durumunu doğrulayın.\n'+raw}
  if (/row.level security|permission denied|\b42501\b|\b403\b|forbidden/.test(original.toLowerCase())) return {type:'error',title:'İşlem reddedildi',message:'Sunucu bu işleme izin vermedi. Vardiya, oturum ve işlem yetkinizi kontrol edin.\n'+raw}
  if (/jwt expired|refresh token|\b401\b|invalid jwt/.test(original.toLowerCase())) return {type:'error',title:'Oturum hatası',message:'Oturum doğrulanamadı. Kaydedilmemiş bilgilerinizi koruyarak oturumunuzu kontrol edin.\n'+raw}
  if (/kaydedilemedi|basarisiz|hata|dogrulanamadi|tamamlanmadi|okunamadi|yuklenemedi|silinemedi|gonderilemedi|error|exception|cakisma/.test(folded)) return {type:'error',title:'İşlem uyarısı',message:raw}
  if (/yetki|zorunlu|eksik|bulunamadi|once |secin|girin|yazin|gecersiz|zaten|kilitli|kontrol edin|amire bildirin/.test(folded)) return {type:'warning',title:'Dikkat',message:raw}
  if (/kaydedildi|onaya gonderildi|amir onayi bekleniyor|onaylandi|tamamlandi|guncellendi|eklendi|silindi|kaldirildi|gonderildi|yayinlandi|onay ve nihai aktarim tamamlandi|✓/.test(folded)) return {type:'success',title:'İşlem başarılı',message:raw}
  return {type:'info',title:'Bilgilendirme',message:raw}
}
export function veriGiriliyor(el) {
  return !!el?.matches?.('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),textarea,select,[contenteditable=true]')
}
