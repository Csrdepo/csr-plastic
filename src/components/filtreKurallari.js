export const filtreMetni = v => String(v ?? '').trim()
export const emirNumarasi = v => filtreMetni(v).toUpperCase()
export function emirFiltreleri(emirler, kayitlar) {
  const numaralar = [...new Set(emirler.map(x => emirNumarasi(x.is_emri_no)).filter(Boolean))]
  const mesh = new Set(), lazer = new Set()
  for (const no of numaralar) {
    const matches = kayitlar.filter(x => emirNumarasi(x.is_emri_no) === no && (filtreMetni(x.extruder_hatti) || filtreMetni(x.yikama_hatti)))
    if (matches.length !== 1) throw Error(`${no}: İş emri eksik veya belirsiz.`)
    const m = filtreMetni(matches[0].mesh_filtre_elek_tipi), l = filtreMetni(matches[0].lazer_filtre_elek_tipi)
    if (!m || !l) throw Error(`${no}: Lazer veya mesh elek bilgisi eksik.`)
    mesh.add(m); lazer.add(l)
  }
  return {mesh:[...mesh].sort().join(' / '),lazer:[...lazer].sort().join(' / ')}
}
