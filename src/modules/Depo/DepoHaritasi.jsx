import { useMemo, useState } from 'react'
import { DEPOLAR, KONUM_ISARETLERI, bolgeKonumSayisi, depoKonumSayisi, haritaHesapla, kareEtiketi, konumCoz, konumKodu, sevkSerileri, siraHarfi, sonDepoOku, sonDepoYaz, uretimBinasiKareleri, uretimKodu } from './depoHaritasi.js'
import { rLdpeKodNormalizeEt, urunRengiGetir } from './depoUtils.js'
import './depoHaritasi.css'

const kg = v => (v == null || v === '' ? '—' : Number(v).toLocaleString('tr-TR') + ' kg')

/**
 * Fiziksel depo haritasi.
 * Gorunum modu: kare durumlari + tiklayinca icindeki BigBag.
 * Secim modu (onSec verilirse): bos kare (ya da duzenlenen BigBag'in kendi karesi) secilir.
 */
export default function DepoHaritasi({ kayitlar, sevkiyatListeleri, onBigBag, onSec, seciliKod, haricId }) {
  const secimModu = typeof onSec === 'function'
  const baslangic = konumCoz(seciliKod)
  const [depoNo, setDepoNo] = useState(() => baslangic?.depo || sonDepoOku())
  const [secili, setSecili] = useState(baslangic?.kod || null)
  const sevkSeriler = useMemo(() => sevkSerileri(sevkiyatListeleri), [sevkiyatListeleri])
  const { hucreler, haritaDisi } = useMemo(() => haritaHesapla(
    (kayitlar || []).filter(k => k.id !== haricId), sevkSeriler), [kayitlar, sevkSeriler, haricId])
  const depo = DEPOLAR.find(d => d.no === depoNo) || DEPOLAR[0]

  const ub = useMemo(() => uretimBinasiKareleri(hucreler), [hucreler])
  const sayac = durumSay(depo, hucreler, ub)
  const seciliHucre = secili ? hucreler.get(secili) : null

  function tikla(kod, durum) {
    if (secimModu) { if (durum === 'BOS') { sonDepoYaz(depoNo); onSec(kod) } return }
    setSecili(kod)
  }

  return <div className="dh-wrap">
    <div className="dh-ust">
      <div className="dh-depolar" role="group" aria-label="Depo seçimi">
        {DEPOLAR.map(d => <button key={d.no} type="button" aria-pressed={d.no === depoNo} onClick={() => { setDepoNo(d.no); sonDepoYaz(d.no); if (!secimModu) setSecili(null) }}>
          {d.ad}<small>{d.serbest ? `${ub.nolar.length} BigBag` : `${depoKonumSayisi(d)} konum`}</small></button>)}
      </div>
      <div className="dh-legend" aria-label="Ürün renkleri ve işaretler">
        {!depo.serbest && <span><i className="dh-renk dh-BOS" />Boş <b>{sayac.BOS}</b></span>}
        {[...sayac.urunler].sort((a, b) => a[0].localeCompare(b[0], 'tr-TR', { numeric: true })).map(([u, n]) =>
          <span key={u}><i className="dh-renk" style={{ background: urunRengiGetir(u) }} />{u} <b>{n}</b></span>)}
        {KONUM_ISARETLERI.map(([k, isaret, ad]) => <span key={k}><i className={'dh-isaret-ornek dh-' + k}>{isaret}</i>{ad} <b>{sayac[k]}</b></span>)}
      </div>
    </div>
    {secimModu && <p className="dh-not">{depo.serbest ? 'Üretim binasında sabit kare yok: "+ YENİ" kareye dokunun, sıradaki numara verilir.' : 'Boş (yeşil) bir kareye dokunun. Bir kareye tek BigBag konur.'}</p>}

    {depo.serbest && <section className="dh-bolge">
      <h3>{depo.ad} <span>| {ub.nolar.length} BİGBAG</span></h3>
      <div className="dh-ub">
        {ub.nolar.map(n => {
          const kod = uretimKodu(n)
          const h = hucreler.get(kod)
          const ilk = h.bigbagler[0]
          const urun = rLdpeKodNormalizeEt(ilk.urun_kodu) || 'Ürün yok'
          const isaret = KONUM_ISARETLERI.find(([k]) => k === h.durum)
          const pasif = secimModu && kod !== seciliKod
          return <button key={kod} type="button" disabled={pasif} aria-pressed={secili === kod || seciliKod === kod}
            className={'dh-hucre dh-dolu' + (isaret ? ' dh-' + h.durum : '')} style={{ background: urunRengiGetir(urun) }}
            title={kod + ' · ' + ilk.seri_no + ' · ' + urun + (isaret ? ' · ' + isaret[2] : '')} onClick={() => tikla(kod, kod === seciliKod ? 'BOS' : h.durum)}>
            {isaret && <i className="dh-isaret" aria-hidden="true">{isaret[1]}</i>}
            <b>{n}</b>
            <strong>{ilk.seri_no}</strong>
            <span>{urun.replace(/^r-LDPE /, '')}</span>
          </button>
        })}
        {secimModu && !(konumCoz(seciliKod)?.depo === depo.no) && <button type="button" className="dh-hucre dh-BOS dh-yeni" title={uretimKodu(ub.siradaki) + ' · yeni'}
          onClick={() => tikla(uretimKodu(ub.siradaki), 'BOS')}><b>+ YENİ</b><strong>{uretimKodu(ub.siradaki)}</strong></button>}
        {!secimModu && !ub.nolar.length && <p className="dh-not">Üretim binasında BigBag yok. Kayıtta bölge olarak "Haritadan seç → ÜRETİM BİNASI" seçilince kareler burada oluşur.</p>}
      </div>
    </section>}

    {depo.bolgeler.map((b, i) => <section key={b.no} className="dh-bolge">
      <h3>BÖLGE {b.no} <span>| {bolgeKonumSayisi(b)} KONUM</span></h3>
      <div className="dh-kaydir">
        <div className="dh-izgara" style={{ gridTemplateColumns: `28px repeat(${Math.max(...b.siralar)}, minmax(46px, 1fr))` }}>
          <span />
          {Array.from({ length: Math.max(...b.siralar) }, (_, c) => <span key={c} className="dh-kolon">{c + 1}</span>)}
          {b.siralar.map((adet, r) => [
            <span key={'s' + r} className="dh-sira">{siraHarfi(r + 1)}</span>,
            ...Array.from({ length: Math.max(...b.siralar) }, (_, c) => {
              if (c >= adet) return <span key={r + '-' + c} />
              const kod = konumKodu(depo.no, b.no, c + 1, r + 1)
              const h = hucreler.get(kod)
              const durum = h?.durum || 'BOS'
              const ilk = h?.bigbagler[0]
              const pasif = secimModu && durum !== 'BOS' && kod !== seciliKod
              const urun = ilk ? rLdpeKodNormalizeEt(ilk.urun_kodu) || 'Ürün yok' : null
              const isaret = KONUM_ISARETLERI.find(([k]) => k === durum)
              return <button key={kod} type="button" disabled={pasif} aria-pressed={secili === kod || seciliKod === kod}
                className={'dh-hucre ' + (ilk ? 'dh-dolu' : 'dh-BOS') + (isaret ? ' dh-' + durum : '')} style={ilk ? { background: urunRengiGetir(urun) } : undefined}
                title={kod + (ilk ? ' · ' + ilk.seri_no + ' · ' + urun : ' · BOŞ') + (isaret ? ' · ' + isaret[2] : '')} onClick={() => tikla(kod, kod === seciliKod ? 'BOS' : durum)}>
                {isaret && <i className="dh-isaret" aria-hidden="true">{isaret[1]}</i>}
                <b>{kareEtiketi(c + 1, r + 1)}</b>
                <strong>{ilk ? ilk.seri_no : 'BOŞ'}</strong>
                {ilk && <span>{urun.replace(/^r-LDPE /, '')}</span>}
              </button>
            })
          ])}
        </div>
      </div>
      {i === 0 && depo.bolgeler.length > 1 && <div className="dh-forklift">FORKLİFT GEÇİŞ ALANI</div>}
    </section>)}

    {!secimModu && (secili
      ? <section className="dh-detay" aria-live="polite">
        <div className="dh-detay-ust"><h3>Konum {secili}</h3><button type="button" onClick={() => setSecili(null)}>Kapat</button></div>
        {!seciliHucre ? <p>Bu kare <b>boş</b>.</p> : <>
          {seciliHucre.bigbagler.length > 1 && <p className="dh-uyari">Bu karede {seciliHucre.bigbagler.length} BigBag kayıtlı; bir kareye tek BigBag konur. Konumları kontrol edin.</p>}
          <table><thead><tr><th>CSR No</th><th>Ürün</th><th>Kg</th><th>Durum</th><th>Üretim</th><th /></tr></thead>
            <tbody>{seciliHucre.bigbagler.map(k => <tr key={k.id}>
              <td><b>{k.seri_no}</b></td><td>{k.urun_kodu || '—'}</td><td>{kg(k.miktar)}</td>
              <td>{k.durum}{sevkSeriler.has(k.seri_no) ? ' · sevkiyat listesinde' : ''}</td><td>{k.uretim_tarihi || '—'}</td>
              <td>{onBigBag && <button type="button" onClick={() => onBigBag(k)}>Detay</button>}</td>
            </tr>)}</tbody></table>
        </>}
      </section>
      : <p className="dh-not">İçindeki BigBag'i görmek için bir kareye dokunun.</p>)}

    {!secimModu && haritaDisi.length > 0 && <details className="dh-disi">
      <summary>Haritada yeri olmayan depodaki BigBag: {haritaDisi.length}</summary>
      <p className="dh-not">Bölgesi boş ya da eski serbest yazımla girilmiş. Detaydan "Haritadan seç" ile kare verin.</p>
      <ul>{haritaDisi.map(k => <li key={k.id}><button type="button" onClick={() => onBigBag?.(k)}><b>{k.seri_no}</b> · {k.urun_kodu || '—'} · {kg(k.miktar)} · Bölge: {k.bigbag_bolgesi || '—'}</button></li>)}</ul>
    </details>}
  </div>
}

function durumSay(depo, hucreler, ub) {
  const s = { BOS: 0, DOLU: 0, SEVK: 0, KONTROL: 0, urunler: new Map() }
  if (depo.serbest) for (const n of ub.nolar) {
    const h = hucreler.get(uretimKodu(n))
    s[h.durum]++
    const u = rLdpeKodNormalizeEt(h.bigbagler[0].urun_kodu) || 'Ürün yok'; s.urunler.set(u, (s.urunler.get(u) || 0) + 1)
  }
  for (const b of depo.bolgeler) b.siralar.forEach((adet, r) => {
    for (let c = 1; c <= adet; c++) {
      const h = hucreler.get(konumKodu(depo.no, b.no, c, r + 1))
      s[h?.durum || 'BOS']++
      if (h) { const u = rLdpeKodNormalizeEt(h.bigbagler[0].urun_kodu) || 'Ürün yok'; s.urunler.set(u, (s.urunler.get(u) || 0) + 1) }
    }
  })
  return s
}

/** Form alanlari icin: metin kutusu + "Haritadan seç" penceresi. */
export function KonumSecici({ deger, degistir, kayitlar, sevkiyatListeleri, haricId, disabled, inputStil }) {
  const [acik, setAcik] = useState(false)
  const gecersiz = deger && !konumCoz(deger)
  return <>
    <div className="dh-secici">
      <input type="text" disabled={disabled} value={deger || ''} onChange={e => degistir(e.target.value)} placeholder="Örn: D1-B1-13-C / UB-5" style={inputStil} />
      <button type="button" disabled={disabled} onClick={() => setAcik(true)}>🗺 Haritadan seç</button>
    </div>
    {gecersiz && <small className="dh-gecersiz">Bu bölge haritada yok; haritada görünmesi için kare seçin.</small>}
    {acik && <div className="dh-modal" role="dialog" aria-modal="true" aria-label="Depo konumu seç" onClick={e => { if (e.target === e.currentTarget) setAcik(false) }}>
      <div className="dh-modal-ic">
        <div className="dh-detay-ust"><h3>Depo konumu seç</h3><button type="button" onClick={() => setAcik(false)}>Kapat</button></div>
        <DepoHaritasi kayitlar={kayitlar} sevkiyatListeleri={sevkiyatListeleri} haricId={haricId} seciliKod={konumCoz(deger)?.kod}
          onSec={kod => { degistir(kod); setAcik(false) }} />
      </div>
    </div>}
  </>
}
