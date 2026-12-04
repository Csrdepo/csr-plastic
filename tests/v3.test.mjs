import test from 'node:test'; import assert from 'node:assert/strict';
import { gorunurYenileme } from '../src/components/gorunurYenileme.js';
import { normalizeAraMamul, araMamulHata } from '../src/components/araUrunKurallari.js';
import { MENU_KARTLARI } from '../src/components/menuKartlari.js';
const flush=()=>new Promise(r=>setImmediate(r));
function ortam(){ const doc=new EventTarget(), win=new EventTarget(); doc.hidden=false; let tick; let cleared=false; return {document:doc,window:win,navigator:{onLine:true},setInterval(fn){tick=fn;return 1},clearInterval(){cleared=true},tick(){tick()},cleared:()=>cleared}; }
test('otomatik sorgu üst üste binmez',async()=>{const o=ortam();let n=0,done;const stop=gorunurYenileme(()=>{n++;return new Promise(r=>done=r)},30,o);o.tick();o.window.dispatchEvent(new Event('focus'));assert.equal(n,1);done();await flush();o.tick();assert.equal(n,2);done();stop();});
test('gizli ve çevrimdışı sorgu durur, görünür olunca döner',async()=>{const o=ortam();o.document.hidden=true;let n=0;const stop=gorunurYenileme(async()=>{n++},30,o);assert.equal(n,0);o.document.hidden=false;o.navigator.onLine=false;o.tick();assert.equal(n,0);o.navigator.onLine=true;o.window.dispatchEvent(new Event('online'));await flush();assert.equal(n,1);stop();o.tick();o.window.dispatchEvent(new Event('focus'));assert.equal(n,1);assert.equal(o.cleared(),true);});
test('başarısız otomatik sorgudan sonra tekrar denenir',async()=>{const o=ortam();let n=0;const stop=gorunurYenileme(async()=>{n++;throw Error('network')},30,o);await flush();o.tick();await flush();assert.equal(n,2);stop();});
test('ara ürün ondalık toplamı korunur',()=>{const v={d_surumu:1,d_satirlar:[{sebep:'gaz',kod:'r-LDPE 6000',kg:'0,1'},{sebep:'gaz',kod:'r-LDPE 6000',kg:'0.2'}]};assert.equal(normalizeAraMamul(v).gaz,'0.3');assert.equal(araMamulHata(v),'');});
test('ara ürün geçersiz kod engellenir',()=>assert.notEqual(araMamulHata({d_surumu:1,d_satirlar:[{sebep:'gaz',kod:'x',kg:'1'}]}),''));
test('menü kartları benzersiz ve eksiksiz',()=>{assert.equal(MENU_KARTLARI.length,8);assert.equal(new Set(MENU_KARTLARI.map(x=>x.id)).size,8);});
