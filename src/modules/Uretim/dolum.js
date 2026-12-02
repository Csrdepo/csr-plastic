export const BIG = 'Big Bag'
export const SILO = 'Homojenizasyon Silosu'
export const BOTH = 'Big Bag + Homojenizasyon Silosu'
export function dolumTipi(v) {
  const s = String(v ?? '').trim().toLowerCase().replace(/\s+/g,' ')
  if (s === 'big bag' || s === 'bigbag') return BIG
  if (s === 'homojenizasyon silosu') return SILO
  if (s === 'big bag + homojenizasyon silosu' || s === 'homojenizasyon silosu + big bag') return BOTH
  return ''
}
export const bigVar = v => [BIG,BOTH].includes(dolumTipi(v))
export const siloVar = v => [SILO,BOTH].includes(dolumTipi(v))
export const kgDolu = v => v != null && String(v).trim() !== ''
// Exact decimal sums: no floating-point rounding in the approval snapshot.
export function kgTopla(values) {
  const parts = values.filter(kgDolu).map(v => String(v).trim().replace(',','.'))
  if (parts.some(v => !/^\d+(?:\.\d+)?$/.test(v) || v.length > 32)) return ''
  const scale = Math.max(0,...parts.map(v => (v.split('.')[1] || '').length))
  const total = parts.reduce((n,v) => {const [a,b=''] = v.split('.'); return n + BigInt(a+b.padEnd(scale,'0'))},0n)
  if (!scale) return String(total)
  const str = String(total).padStart(scale+1,'0')
  return (str.slice(0,-scale)+'.'+str.slice(-scale)).replace(/0+$/,'').replace(/\.$/,'')
}
export const siloDegeri = f => siloVar(f.dolum_tipi) ? (f.silo_kg ?? (dolumTipi(f.dolum_tipi) === SILO ? f.uretilen_kg : '') ?? '') : ''
export function dolumToplam(f) {
  if (!dolumTipi(f.dolum_tipi)) return ''
  return kgTopla([...(bigVar(f.dolum_tipi) ? (f.bigbag_listesi || []).map(b=>b.kg) : []), ...(siloVar(f.dolum_tipi) ? [siloDegeri(f)] : [])])
}
export function dolumDegistir(f, tip) {
  const next = dolumTipi(tip)
  if (!next) return f
  return {...f, dolum_tipi:next, silo_kg:siloVar(next) ? siloDegeri(f) : '',
    bigbag_listesi:bigVar(next) ? (f.bigbag_listesi?.length ? f.bigbag_listesi : [{no:1,kg:''}]) : [],
    uretilen_kg:''}
}
export function dolumToggle(tip, option) {
  const b = option === BIG ? !bigVar(tip) : bigVar(tip)
  const s = option === SILO ? !siloVar(tip) : siloVar(tip)
  return b && s ? BOTH : b ? BIG : s ? SILO : ''
}
