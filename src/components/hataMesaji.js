const mesajlar = {
  '23505': 'Bu kayıt zaten mevcut. Tekrar göndermeden kayıtları kontrol edin.',
  '42501': 'Bu işlem için yetkiniz yok veya aktif vardiyanız bulunmuyor.',
  '23503': 'Bağlı kayıtlar nedeniyle işlem tamamlanamadı.',
  'PGRST202': 'Sunucu işlevi bulunamadı. Yöneticiye bildirin.',
  'PGRST301': 'Oturum doğrulanamadı. Yeniden giriş yapın.',
  '23514': 'Girilen değer kayıt kurallarına uygun değil.'
}
export function hataMesaji(error) {
  const code = String(error?.code || '')
  if (Object.hasOwn(mesajlar, code)) return mesajlar[code]
  if (error?.name === 'TypeError' && /fetch|network/i.test(String(error.message))) return 'Sunucu bağlantısı kurulamadı. Bağlantıyı kontrol edin.'
  return 'İşlem tamamlanamadı. Yöneticiye bildirin.'
}
