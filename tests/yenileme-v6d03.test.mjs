import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gorunurYenileme} from '../src/components/gorunurYenileme.js';
for (const [path,ms,seq,lock] of [
 ['Forklift/ForkliftPage.jsx',60000,'nesil','kilit'],
 ['Hammadde/TeslimPanel.jsx',30000,'seq','lock']
]) {
 test(`${path} ortak yenileme bağlantısı ve kapanış koruması`,()=>{
  const src=readFileSync(new URL('../src/modules/'+path,import.meta.url),'utf8');
  assert.ok(src.includes("import { gorunurYenileme } from '../../components/gorunurYenileme.js'"));
  assert.ok(src.includes(`const stop=gorunurYenileme(()=>{if(!${lock}.current)return yenile()},${ms});return()=>{stop();${seq}.current++}`));
  assert.ok(!src.includes('setInterval('));
 });
 test(`${path} otomatik sorgu yazma kilidinde durur`,async()=>{
  const document=new EventTarget(),window=new EventTarget();document.hidden=false;
  const navigator={onLine:true};let tick;const ortam={document,window,navigator,setInterval(fn){tick=fn;return 1},clearInterval(){}};
  let locked=true,calls=0;const stop=gorunurYenileme(()=>{if(!locked)return Promise.resolve(++calls)},ms,ortam);
  await Promise.resolve();assert.equal(calls,0);locked=false;tick();await Promise.resolve();assert.equal(calls,1);
  document.hidden=true;tick();assert.equal(calls,1);stop();document.hidden=false;tick();assert.equal(calls,1);
 });
}
