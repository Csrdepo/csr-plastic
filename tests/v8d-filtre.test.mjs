import test from 'node:test'
import assert from 'node:assert/strict'
import { emirFiltreleri } from '../src/components/filtreKurallari.js'
import { gorselBoyutu, KAMERA_MAX_BYTES } from '../src/modules/Depo/gorselUtils.js'
const row=(is_emri_no,lazer_filtre_elek_tipi,mesh_filtre_elek_tipi)=>({is_emri_no,lazer_filtre_elek_tipi,mesh_filtre_elek_tipi,extruder_hatti:'1. HAT'})
test('tek iş emri: gerçek mesh ve lazer',()=>assert.deepEqual(emirFiltreleri([{is_emri_no:'a'}],[row('A','200','20-30')]),{mesh:'20-30',lazer:'200'}))
test('birden çok iş emri: değerler tekilleşir',()=>assert.deepEqual(emirFiltreleri([{is_emri_no:'a'},{is_emri_no:'b'},{is_emri_no:'a'}],[row('A','200','20-30'),row('B','150','20-30')]),{mesh:'20-30',lazer:'150 / 200'}))
test('eksik, belirsiz ve üretim hattı olmayan emir reddedilir',()=>{const e=[{is_emri_no:'A'}];for(const records of [[],[row('A','200','')],[row('A','200','20'),row('A','200','20')],[{...row('A','200','20'),extruder_hatti:''}]])assert.throws(()=>emirFiltreleri(e,records))})
test('iş emri olmayan eski stok boş değer döndürür',()=>assert.deepEqual(emirFiltreleri([],[]),{mesh:'',lazer:''}))
test('fotoğraf 2048 sınırı; küçük görsel büyütülmez',()=>{assert.deepEqual(gorselBoyutu(4032,3024),{genislik:2048,yukseklik:1536});assert.deepEqual(gorselBoyutu(1024,768),{genislik:1024,yukseklik:768});assert.equal(KAMERA_MAX_BYTES,2500000)})
