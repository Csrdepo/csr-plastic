import test from 'node:test'
import assert from 'node:assert/strict'
import { planliBeslemeSecimi, yeniBeslemeAlanlari, beslemeKgHatasi } from '../src/modules/Uretim/beslemeKurallari.js'
for (const [plan,hat,stok] of [['Ayrıştırma Hattı',true,false],['Ayrıştırma Hattından Besleme',true,false],["Shredder'dan Besleme",false,true],["Ayrıştırma Hattı + Shredder'dan Besleme",true,true]]) {
  test(plan,()=>assert.deepEqual(planliBeslemeSecimi(plan),{besleme_hat_secili:hat,besleme_stok_secili:stok}))
}
test('eski tanımsız plan varsayılan seçimi değiştirmez',()=>assert.deepEqual(planliBeslemeSecimi('DIŞAN HATTI'),{}))
test('yeni formda KG boş, eski Back-Flush alanı aktarılmaz',()=>assert.deepEqual(yeniBeslemeAlanlari({besleme_sekli:"Shredder'dan Besleme",backflush_elek_no:'120'}),{besleme_hat_secili:false,besleme_stok_secili:true,besleme_hat_kg:'',stok_balya_kg:'',planli_besleme_sekli:"Shredder'dan Besleme"}))
test('iki kaynak için iki pozitif KG gerekir',()=>{const f={besleme_hat_secili:true,besleme_stok_secili:true,besleme_hat_kg:'10',stok_balya_kg:'20'};assert.equal(beslemeKgHatasi(f),'');for(const kg of ['',0,-1,'NaN','Infinity'])assert.ok(beslemeKgHatasi({...f,stok_balya_kg:kg}));assert.ok(beslemeKgHatasi({}));assert.equal(beslemeKgHatasi({...f,besleme_stok_secili:false,stok_balya_kg:''}),'')})
