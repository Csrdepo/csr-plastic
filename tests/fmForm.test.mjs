import {test} from 'node:test';import assert from 'node:assert/strict';import {payload,M,C,trTime} from '../src/modules/Ayristirma/fmForm.mjs';
const d={baslangic:'2026-12-08T20:00:00+03:00',bitis:'2026-12-09T02:00:00+03:00',kg:900,kg_surum:'2'};const f={oranlar:['98.2'],satirlar:[{baslangic:'2026-12-08T22:00',durus:'2026-12-09T01:00',durma_dk:30}]};
test('FM form gece yarısı ve kapasite',()=>{const p=payload(M,f,d);assert.equal(p.calisma_dk,180);assert.equal(p.kapasite,300);assert.equal(p.hat_besleme_surumu,'2')});
test('FM dönem dışı duruş reddedilir',()=>assert.throws(()=>payload(M,{...f,satirlar:[{...f.satirlar[0],durus:'2026-12-09T03:00'}]},d)));
test('FM çakışan durma reddedilir',()=>assert.throws(()=>payload(M,{...f,satirlar:[{...f.satirlar[0],durma_dk:61}]},d)));
test('FM oran gerekli',()=>assert.throws(()=>payload(M,{...f,oranlar:[]},d)));
test('FM çizelge toplamı',()=>assert.equal(payload(C,{demir_kg:'1.5',cop_kg:'2.5'},d).toplam_kg,4));
test('FM negatif çizelge reddedilir',()=>assert.throws(()=>payload(C,{demir_kg:-1},d)));
test('FM geçersiz takvim günü',()=>assert.throws(()=>trTime('2026-02-30T10:00')));
