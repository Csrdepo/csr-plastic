export const NUMUNE_BUCKET = 'csr-bigbag-numune-v8d'
export const NUMUNE_PREFIX = 'csr-file:'
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const pathPattern=new RegExp(`^${uuid}/${uuid}[.](jpg|webp)$`)
export function numuneYolu(value) {
  if(typeof value!=='string'||!value.startsWith(NUMUNE_PREFIX))return null
  const path=value.slice(NUMUNE_PREFIX.length)
  if(!pathPattern.test(path))throw Error('Geçersiz numune dosya adresi.')
  return path
}
export function numuneToken(path) {
  if(typeof path!=='string'||!pathPattern.test(path))throw Error('Geçersiz numune dosya yolu.')
  return NUMUNE_PREFIX+path
}
export function eskiNumuneMi(value){return typeof value==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)}
