import test from 'node:test';import assert from 'node:assert/strict';import {formlar,mekanik,saatlik,bakim,cuval,dozajNedenleri,kontrolSaatleri} from '../src/modules/Aritma/aritmaFormlari.js';
test('dört belge ve revizyon',()=>assert.deepEqual(formlar.map(f=>f.no),['ÇEV.FR.002','ÇEV.FR.003','ÇEV.FR.004','ÇEV.FR.006']));
test('mekanik kontrol 22 ekipman',()=>assert.equal(mekanik.flatMap(x=>x[1]).length,22));
test('saatlik 17 ölçüm ve klor dozaj grubunda',()=>{assert.equal(saatlik.flatMap(x=>x[1]).length,17);assert.equal(saatlik.at(-1)[1][0],'Klor')});
test('gündüz ve gece kontrol saatleri',()=>{assert.deepEqual(kontrolSaatleri('08:00–20:00'),['08:00','10:00','12:00','14:00','16:00','18:00']);assert.deepEqual(kontrolSaatleri('20:00–08:00'),['20:00','22:00','00:00','02:00','04:00','06:00'])});
test('bakım ve teslim kaynak alanları',()=>{assert.equal(bakim.length,10);assert.equal(cuval.length,7);assert.equal(dozajNedenleri.length,8)});
