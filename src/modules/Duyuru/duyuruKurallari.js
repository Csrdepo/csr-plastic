// İDA.FR.001 Duyuru Formu: ortak yardımcılar.
export const DUYURU_FORM_NO = 'İDA.FR.001'
export const duyuruTarih = t => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : (t || '') }
export function duyuruHatalari(f) {
  const h = []
  if (String(f.baslik || '').trim().length < 3) h.push('Başlık')
  if (String(f.metin || '').trim().length < 3) h.push('Duyuru metni')
  return h
}
