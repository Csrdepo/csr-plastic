import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {qrNoAyikla,kgCoz,qrHata,bigbagSonucMetni,sebepAdi} from '../src/modules/Uretim/qrCuvalKurallari.js'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('QR numarası etiket, link ve elle yazımdan ayıklanır',()=>{
 assert.equal(qrNoAyikla('ARU000123'),'ARU000123');assert.equal(qrNoAyikla(' aru000045 '),'ARU000045')
 assert.equal(qrNoAyikla('https://x/qr?c=ARU-001234'),'ARU001234');assert.equal(qrNoAyikla('ARU12345'),'');assert.equal(qrNoAyikla('ARU0012345'),'');assert.equal(qrNoAyikla(null),'')})
test('KG virgül/nokta kabul eder, sıfır ve bozuk değeri reddeder',()=>{
 assert.equal(kgCoz('12,5'),12.5);assert.equal(kgCoz('7'),7);for(const v of ['0','-3','abc','1e3','','1.2345','9999999999'])assert.equal(kgCoz(v),null,v)})
test('veritabanı mesajı (P0001) gösterilir, diğerleri genel mesaja düşer',()=>{
 assert.equal(qrHata({code:'P0001',message:'Bu QR çuvalı kapatılmış.'}),'Bu QR çuvalı kapatılmış.');assert.match(qrHata({code:'42501',message:'x'}),/yetkiniz yok/)})
test('BigBag sonucu açıklanır',()=>{
 assert.match(bigbagSonucMetni({bigbag_olustu:true,seri_no:'CSR-1',kg:42}),/BigBag oluştu: CSR-1/)
 assert.match(bigbagSonucMetni({bigbag_olustu:false,cuval_durum:'DOLDU',bekleyen_hareket:2}),/2 kayıt amir onayından sonra/)
 assert.match(bigbagSonucMetni({geri_acildi:true}),/yeniden açıldı/);assert.equal(bigbagSonucMetni(null),'');assert.equal(sebepAdi('yanik'),'Yanık')})
test('QR sekmesi bayrakla açılır ve formdaki ara ürün satırlarının yerini alır',()=>{
 const q=read('src/modules/Uretim/QrCuval.jsx'),p=read('src/modules/Uretim/UretimPage.jsx')
 assert.match(q,/VITE_CSR_QR_CUVAL === '1'/);assert.match(q,/!CSR_URETIM_PILOT/)
 for(const f of ['csr_qr_ozet','csr_qr_cuval_oku','csr_qr_kg_ekle','csr_qr_cuval_doldu','csr_qr_hareket_onayla','csr_qr_cuval_olustur'])assert.ok(q.includes(`'${f}'`),f)
 assert.match(q,/if \(kilit.current\) return/);assert.match(q,/size:A4 portrait/)
 assert.match(p,/\['qr_cuval',qrGor\]/);assert.match(p,/QR_CUVAL_AKTIF \? <div/);assert.match(p,/aktifForm==='qr_cuval' && <QrCuval \/>/)})

test('V8E3: eski QR\'siz cuvali uretim kapatir, depo sekmesi QR acikken gizli', () => {
  const q = readFileSync(new URL('../src/modules/Uretim/QrCuval.jsx', import.meta.url), 'utf8')
  const d = readFileSync(new URL('../src/modules/Depo/DepoPage.jsx', import.meta.url), 'utf8')
  const m = readFileSync(new URL('../supabase/migrations/20261212180000_csr_v8e3_eski_cuval_uretim_kapatir.sql', import.meta.url), 'utf8')
  assert.match(q, /csr_qr_eski_cuval_kapat/); assert.match(q, /csr_qr_eski_cuvallar/)
  assert.match(d, /QR_CUVAL_ACIK\?\[\]:\[\{id:'ara'/)
  assert.match(m, /'TESLIM_BEKLIYOR'/); assert.match(m, /d_qr_yetki\(ARRAY\['uretim_operatoru'\],'uretim_yaz'\)/)
})

test('V8E4: QR kg forma gun + vardiya + is emri ile baglanir, raporda bir kez sayilir', async () => {
  const { qrFormAnahtari, qrRaporAraToplami } = await import('../src/modules/Uretim/qrCuvalKurallari.js')
  assert.equal(qrFormAnahtari('2026-12-12', 'GECE', ' L-1 '), qrFormAnahtari('2026-12-12', 2, 'L-1'))
  assert.notEqual(qrFormAnahtari('2026-12-12', 'SABAH', 'L-1'), qrFormAnahtari('2026-12-12', 'GECE', 'L-1'))
  const formlar = [{ tarih: '2026-12-12', vardiya: 'SABAH', is_emri_no: 'L-1' }, { tarih: '2026-12-12', vardiya: 'GECE', is_emri_no: 'L-2' }]
  const qr = [
    { uretim_gunu: '2026-12-12', vardiya: 1, is_emri_no: 'L-1', gaz: 50, kirlilik: 0 },
    { uretim_gunu: '2026-12-12', vardiya: 2, is_emri_no: 'L-2', renk: 70 },
    { uretim_gunu: '2026-12-12', vardiya: 2, is_emri_no: 'L-9', renk: 999 } // filtrede olmayan form: sayilmaz
  ]
  assert.equal(qrRaporAraToplami(formlar, qr), 120)
  assert.equal(qrRaporAraToplami([], qr), 0)
  const p = read('src/modules/Uretim/UretimPage.jsx'), o = read('src/modules/Uretim/UretimOnay.jsx'), q = read('src/modules/Uretim/QrCuval.jsx')
  assert.match(p, /csr_qr_form_ara/); assert.match(p, /csr_qr_ara_rapor/); assert.match(o, /\+\(Number\(qrAraKg\)\|\|0\)/)
  assert.match(q, /p_is_emri_no: emir/)
})
