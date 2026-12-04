import test from 'node:test'; import assert from 'node:assert/strict';
import {kgTopla,dolumToplam,BOTH,BIG,SILO,dolumToggle} from '../src/modules/Uretim/dolum.js';
import {granulSaat,saatNormal,makinaSureleri} from '../src/modules/Uretim/uretimSure.mjs';
import {bosSevkiyatFormuOlustur} from '../src/modules/Depo/sevkiyatUtils.js';
import {dakikaMetni} from '../src/modules/Bakim/bakimRaporHesap.js';
test('ondalık kg kesin toplam',()=>assert.equal(kgTopla(['0,1','0.2']),'0.3'));
test('negatif kg geçersiz',()=>assert.equal(kgTopla(['-1']),'') );
test('çift dolum toplamı',()=>assert.equal(dolumToplam({dolum_tipi:BOTH,bigbag_listesi:[{kg:'7500'}],silo_kg:'2000'}),'9500'));
test('çift dolum seçimi',()=>assert.equal(dolumToggle(BIG,SILO),BOTH));
test('gece yarısı',()=>assert.equal(granulSaat([{baslangic_saati:'20:00',durus_saati:'04:30'}],'GECE'),8.5));
test('geçersiz süre',()=>assert.equal(saatNormal('25:00'),''));
test('çakışan süreler',()=>assert.equal(granulSaat([{baslangic_saati:'08:00',durus_saati:'10:00'},{baslangic_saati:'09:00',durus_saati:'11:00'}],'SABAH'),null));
test('sevkiyat boş form',()=>{const f=bosSevkiyatFormuOlustur('2026-12-03');assert.equal(f.satirlar.length,22);assert.equal(f.aracKontrol.length,4)});
test('bakım süre',()=>assert.equal(dakikaMetni(5400000),'1 sa 30 dk'));

import {profiliCoz} from '../src/modules/Yetki/profil.js';
test('geçersiz yetki profili reddedilir',()=>assert.throws(()=>profiliCoz({surum:'yanlis',ozet:{}})));
test('rol yönetimi izni yalnız onaylı profilden',()=>{const p=profiliCoz({surum:'20261128_v1',ozet:{'Ana menü / kapsam':'Üretim','Rol yönetimi':'Kapalı'}});assert.deepEqual(p.bolumler,['uretim']);assert.ok(!p.izinler.includes('rol_yonet'))});
