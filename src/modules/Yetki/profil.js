const acik = v => typeof v === 'string' && v.trim() !== '' && v !== 'Kapalı'
export function profiliCoz(data) {
  const o = data?.ozet
  if (data?.surum !== '20261128_v1' || !o || typeof o['Ana menü / kapsam'] !== 'string') throw new Error('Yetki profili geçersiz')
  const bolumler = []
  const menu = o['Ana menü / kapsam']
  const tum = ['Tüm yetkiler', 'Tüm menüler', 'Tüm modüller', 'Tüm menüler; 3 modül kapalı'].includes(menu)
  if (tum || menu.includes('Üretim')) bolumler.push('uretim')
  if (tum || menu.includes('Depo') || menu.includes('Sevkiyat')) bolumler.push('depo')
  if (acik(o['Bakım / arıza'])) bolumler.push('bakim')
  if (acik(o['Arıtma'])) bolumler.push('aritma')
  if (acik(o['Ayrıştırma'])) bolumler.push('ayristirma')
  const izinler = []
  const istek = o['İstek/Şikâyet (diğerleri)']
  if (acik(istek)) { bolumler.push('istek'); izinler.push('istek_oku') }
  if (istek === 'Tüm yetkiler' || (istek?.startsWith('Tümü;') && !istek.includes('kimlik sınırlı'))) izinler.push('istek_yonet')
  if (['Evet', 'Tüm yetkiler'].includes(o['Rol yönetimi'])) { bolumler.push('yetki'); izinler.push('rol_yonet') }
  return { izinler, bolumler, rol: null, hazir: true, hata: null, ozet: o }
}
