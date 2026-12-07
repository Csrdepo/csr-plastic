// Preserve the existing global sign-out scope. Never treat an SDK error as success.
export async function cikisiDogrula(bildirimKapat, signOut) {
  let bildirimHatasi = false
  try { await bildirimKapat() } catch { bildirimHatasi = true }
  try {
    const sonuc = await signOut()
    return { basarili: Boolean(sonuc && sonuc.error === null), bildirimHatasi }
  } catch {
    return { basarili: false, bildirimHatasi }
  }
}
