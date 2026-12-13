// Formların üst bilgisi (doküman no, ilk yayın, revizyon). Yalnız revizyon kaydını okur;
// ekran modülleri bunu döngüsel import olmadan kullanabilir.
import revizyonKaydi from './formRevizyonlari.json' with { type: 'json' }

export const ILK_YAYIN = '01.01.2027'

// "— / 00" (revizyonsuz) ya da "15.03.2027 / 01"
export function revizyonMetni(no) {
  const r = revizyonKaydi[no]?.revizyonlar || []
  const son = r[r.length - 1]
  return son ? `${son.tarih} / ${String(son.no).padStart(2, '0')}` : '— / 00'
}
export function revizyonGecmisi(no) { return revizyonKaydi[no]?.revizyonlar || [] }

// Kayıtlara yazılan üst bilgi alanları
export function formUstBilgi(no) {
  return { dokuman_no: no, ilk_yayin_tarihi: ILK_YAYIN, revizyon_tarihi_no: revizyonMetni(no) }
}
// Tek satır: "ÜRT.FR.009 · İlk yayın: 01.01.2027 · Revizyon: — / 00"
export function formEtiketMetni(no) { return `${no} · İlk yayın: ${ILK_YAYIN} · Revizyon: ${revizyonMetni(no)}` }
