import test from 'node:test'
import assert from 'node:assert/strict'
import {aritmaHata} from '../src/modules/Aritma/aritmaHata.js'
const pg=message=>({code:'P0001',message})
test('debi etiketi kullanıcıya anlaşılır',()=>assert.equal(aritmaHata(pg('Geçersiz debi: 08:00_1_0')),'08:00 – Temiz Su / Debi 1. Hat: Negatif olmayan geçerli bir debi değeri giriniz.'))
test('pH alanı ve gece ölçümü',()=>assert.match(aritmaHata(pg('Geçersiz pH: 00:00_0_2')),/^00:00 – Dengeleme ve Giriş \/ pH:/))
test('zorunlu alan teknik anahtar göstermez',()=>assert.equal(aritmaHata(pg('Zorunlu alan eksik: bakim0')),'Zorunlu alanları tamamlayınız.'))
test('gelecek saat iki mesaj biçimi',()=>{for(const m of ['Gelecek saat için ölçüm girilemez','Gelecek saat için ölçüm girilemez: 12:00'])assert.equal(aritmaHata(pg(m)),'Bu ölçüm saati henüz gelmedi.')})
test('vardiya ve FM erişimi ayrılır',()=>{assert.match(aritmaHata({code:'42501',message:'Atandığınız aktif vardiya gerekli'}),/vardiyanız/);assert.match(aritmaHata({code:'42501',message:'Atandığınız aktif fazla mesai gerekli'}),/fazla mesainiz/)})
test('şef ve operatör yetki hataları',()=>assert.match(aritmaHata({code:'42501',message:'Gönderilmiş kaydı yalnız şef düzeltir'}),/yalnızca şef/))
test('ağ hatası',()=>assert.match(aritmaHata({message:'TypeError: Failed to fetch'}),/İnternet/))
test('oturum hatası',()=>assert.match(aritmaHata({code:'PGRST301'}),/Yeniden giriş/))
test('bilinmeyen hata ve alan içeriği gizlenir',()=>{assert.equal(aritmaHata(pg('secret internal table')),'İşlem tamamlanamadı. Yöneticiye bildirin.');assert.equal(aritmaHata(pg('Geçersiz debi: secret')),'Negatif olmayan geçerli bir debi değeri giriniz.')})
test('sunucu meşgul mesajı',()=>assert.match(aritmaHata({code:'55P03'}),/meşgul/))
