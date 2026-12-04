// Every effect owns its own request lifetime. Older replies cannot commit.
export function istekNesli() {
  let active = true, latest = 0
  return {
    baslat() { const id = ++latest; return () => active && id === latest },
    kapat() { active = false },
    aktif() { return active }
  }
}
export function kapsamaAit(sonuc, kapsam, bos) {
  return sonuc?.kapsam === kapsam ? sonuc.veri : bos
}
