// Only verified, non-empty stock can open a new raw material withdrawal.
export function cekilebilirHamStok(b) {
  if (!b || b.balya_adedi == null || String(b.balya_adedi).trim() === '') return false
  const n = Number(b.balya_adedi)
  return Number.isSafeInteger(n) && n >= 0 && (n > 0 || b.daginik_malzeme === true)
}
export function hamCekimGecerli(b, form, araclar) {
  if (!cekilebilirHamStok(b) || !form || !araclar.some(a => String(a.id) === String(form.arac) && a.kullanim_durumu !== 'KULLANIM_DISI')) return false
  const s = String(form.balya ?? '').trim(), n = Number(s)
  return /^\d+$/.test(s) && Number.isSafeInteger(n) && n <= 2147483647 && n <= Number(b.balya_adedi) && (n > 0 || form.daginik === true) && (!form.daginik || b.daginik_malzeme === true) && (form.daginik === true ? typeof form.tamami === 'boolean' : form.tamami !== true)
}
export function hareketKimligi(id) {
  return (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) || (typeof id === 'string' && /^[1-9]\d*$/.test(id))
}

// Hide only tasks explicitly confirmed empty by the server. Unknown is not empty.
export function acikHamGorev(g) { return g?.bos !== true }
export function hamStokAciklama(b) { return b?.daginik_malzeme === true ? 'Var' : b?.daginik_malzeme === false ? 'Yok' : 'Doğrulanmadı' }
