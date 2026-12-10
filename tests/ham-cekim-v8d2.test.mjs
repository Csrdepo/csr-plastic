import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cekilebilirHamStok,hamCekimGecerli,hareketKimligi} from '../src/modules/Forklift/hamCekimKurallari.js'
const b={balya_adedi:2,daginik_malzeme:false}, a=[{id:1,kullanim_durumu:'KULLANIMA_ACIK'}], f={arac:'1',balya:'2',daginik:false,tamami:false}
test('tükenen stok ve bilinmeyen stok yeni çekim açmaz',()=>{for(const x of [null,{}, {balya_adedi:0},{balya_adedi:null},{balya_adedi:-1}])assert.equal(cekilebilirHamStok(x),false)})
test('yalnız dağınık stok sıfır balya ile çekilebilir',()=>{const x={balya_adedi:0,daginik_malzeme:true};assert.ok(hamCekimGecerli(x,{...f,balya:'0',daginik:true,tamami:true},a));assert.ok(!hamCekimGecerli(x,{...f,balya:'0'},a))})
test('forklift ve stok miktarı zorunlu',()=>{assert.ok(hamCekimGecerli(b,f,a));for(const x of [{arac:''},{balya:'3'},{balya:''},{balya:'-1'},{daginik:true},{tamami:true}])assert.ok(!hamCekimGecerli(b,{...f,...x},a))})
test('hareket kimliği doğrulanır',()=>{for(const x of [1,'12'])assert.ok(hareketKimligi(x));for(const x of [null,0,{},false,'',-1])assert.ok(!hareketKimligi(x))})
test('kayıt başarısı yenileme hatasından ayrı, yeni çekim doğrulamalı',()=>{const s=readFileSync(new URL('../src/modules/Forklift/ForkliftPage.jsx',import.meta.url),'utf8');assert.match(s,/!cekimTekrar&&!cekimHazir/);assert.match(s,/cekilebilir&&<button/);assert.match(s,/cekimBekleyen.current=null;setCekimTekrar\(false\);setCekim\(null\);setCekimBasarili\(true\)/);assert.match(s,/try \{ await yenile\(\) \} catch/);})
