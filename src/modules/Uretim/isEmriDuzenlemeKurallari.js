// Only editable plan fields are accepted. Work-order identity, source and LOT are immutable here.
export const EMIR_DUZENLE_ALANLARI = [
  ['lazer_filtre_elek_tipi','Lazer filtre elek (µ)'],
  ['mesh_filtre_elek_tipi','Mesh filtre elek tipi'],
  ['lazer_filtre_basinci','Lazer filtre basıncı (bar)'],
  ['mesh_filtre_basinci','Mesh filtre basıncı (bar)'],
  ['uretim_kapasitesi','Üretim kapasitesi (kg/h)'],
  ['ayristirma_kapasitesi','Ayrıştırma kapasitesi (kg/h)'],
  ['silo_bosaltimi','Silo boşaltımı'],
  ['not_aciklama','Not / açıklama']
]
export const EMIR_DUZENLE_KIMLIK = ['id','is_emri_no','tarih','uretim_aktif','ayristirma_aktif','urun_kodu','extruder_hatti','yikama_hatti','ayristirma_hatti','besleme_sekli','dolum_tipi','uretim_lot_no','ayristirma_lot_no','stok_bolgesi_uretim','stok_bolgesi_ayristirma']
export const EMIR_DUZENLE_SECIM = [...EMIR_DUZENLE_KIMLIK,...EMIR_DUZENLE_ALANLARI.map(([k])=>k)].join(',')
export function emirDuzenlenebilir(e,gun) {
  return !!(e?.id && e.is_emri_no && e.tarih === gun && (e.uretim_aktif === true || e.ayristirma_aktif === true))
}
export function emirDuzenlemeDegerleri(e) {
  return Object.fromEntries(EMIR_DUZENLE_ALANLARI.map(([k])=>[k,String(e[k] ?? '')]))
}
export function emirDuzenlemePatch(eski,yeni,gun) {
  if (!emirDuzenlenebilir(eski,gun)) throw Error('Yalnız güncel üretim gününün aktif iş emri düzenlenebilir.')
  const patch = {}
  for (const [k,etiket] of EMIR_DUZENLE_ALANLARI) {
    const once = String(eski[k] ?? '')
    const sonra = String(yeni[k] ?? once)
    if (once === sonra) continue
    const deger = sonra.trim()
    if (deger.length > (k === 'not_aciklama' ? 2000 : 150)) throw Error(`${etiket}: metin çok uzun.`)
    patch[k] = deger || null
  }
  const hedef={...eski,...patch}
  if (hedef.uretim_aktif && (!String(hedef.lazer_filtre_elek_tipi??'').trim() || !String(hedef.mesh_filtre_elek_tipi??'').trim())) throw Error('Aktif üretim emrinde lazer ve mesh elek bilgileri zorunludur.')
  return patch
}
// The update uses the existing authenticated RLS and compares the full editable snapshot.
// No broad update, no upsert, no insert and no change to source identity.
export function emirDuzenlemeKosullari(sorgu,eski) {
  for (const k of [...EMIR_DUZENLE_KIMLIK,...EMIR_DUZENLE_ALANLARI.map(([a])=>a)]) {
    const v=eski[k]
    sorgu=v==null?sorgu.is(k,null):sorgu.eq(k,v)
  }
  return sorgu
}
