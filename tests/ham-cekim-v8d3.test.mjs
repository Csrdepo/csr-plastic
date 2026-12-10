import test from 'node:test'
import assert from 'node:assert/strict'
import {hamCekimGecerli,acikHamGorev,hamStokAciklama} from '../src/modules/Forklift/hamCekimKurallari.js'
const b={balya_adedi:0,daginik_malzeme:true}, a=[{id:1,kullanim_durumu:'KULLANIMA_ACIK'}], f={arac:'1',balya:'0',daginik:true}
test('dağınık malzeme için açık karar zorunlu',()=>{assert.equal(hamCekimGecerli(b,{...f,tamami:null},a),false);assert.equal(hamCekimGecerli(b,f,a),false);for(const tamami of [true,false])assert.equal(hamCekimGecerli(b,{...f,tamami},a),true)})
test('yalnız sunucunun boş dediği görev gizlenir',()=>{assert.equal(acikHamGorev({bos:true}),false);for(const g of [{bos:false},{},{bos:null}])assert.equal(acikHamGorev(g),true)})
test('dağınık stok ağırlıktan bağımsız açıklanır',()=>{assert.equal(hamStokAciklama(b),'Var');assert.equal(hamStokAciklama({daginik_malzeme:false}),'Yok');assert.equal(hamStokAciklama({}),'Doğrulanmadı')})
