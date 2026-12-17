import { useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { SURECLER, SONUCLAR, DOFLAR, DURUM, ISLEM, tarih, zamanYaz, degerlendirmeHatalari } from './uygunsuzlukKurallari.js'

// KYS.FR.010 dolu hali (2 sayfa, yazdırılabilir). mod: 'amir' → Onayla / Düzeltme iste; 'kalite' → değerlendirme.
export default function UygunsuzlukDetay({ u, mod, onDegisti, duzelt, profil, arsiv, sahip }) {
  const [iptalNot, setIptalNot] = useState('')
  const [atama, setAtama] = useState({ uid: u.atanan_uid || '', termin: '', not: '' }), [cevap, setCevap] = useState(''), [islem, setIslem] = useState('')
  const [gerekce, setGerekce] = useState(''), [d, setD] = useState({ degerlendirme: '', sonuc: '', dof: '', dof_no: '' })
  const [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false), kilit = useRef(false)
  async function cagir(ad, p, onayMetni) {
    if (kilit.current) return
    if (onayMetni && !window.confirm(onayMetni)) return
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const { data, error } = await supabase.rpc(ad, p)
      if (error) throw new Error(error.message)
      onDegisti?.(data)
    } catch (e) { setMesaj(e.message) }
    finally { kilit.current = false; setYaz(false) }
  }
  function amirKarar(k) {
    if (k === 'DUZELTME' && !gerekce.trim()) { setMesaj('Düzeltme istemek için ne düzeltilmesi gerektiğini yazın.'); return }
    cagir('csr_uyg_amir_karar', { p_id: u.id, p_surum: u.surum, p_karar: k, p_gerekce: gerekce.trim() || null },
      k === 'ONAYLA' ? `${u.rapor_no} onaylanıp Kalite sorumlusuna gönderilsin mi?` : null)
  }
  function degerlendir() {
    const h = degerlendirmeHatalari(d)
    if (h.length) { setMesaj('Eksik: ' + h.join(' · ')); return }
    cagir('csr_uyg_degerlendir', { p_id: u.id, p_surum: u.surum, p_degerlendirme: d.degerlendirme.trim(), p_sonuc: d.sonuc, p_dof: d.dof, p_dof_no: d.dof === 'GEREKLI' ? d.dof_no.trim() : null },
      `${u.rapor_no} değerlendirmesi kaydedilip form kapatılsın mı?`)
  }
  function ata() {
    if (!atama.uid || !atama.termin) { setMesaj('Sorumluyu ve termin tarihini seçin.'); return }
    const k = (profil?.atanacaklar || []).find(x => x.uid === atama.uid)
    cagir('csr_uyg_ata', { p_id: u.id, p_surum: u.surum, p_atanan: atama.uid, p_termin: atama.termin, p_not: atama.not.trim() || null },
      `${u.rapor_no} ${k?.ad || ''} kişisine ${tarih(atama.termin)} termin ile ${u.durum === 'ATANDI' ? 'ek termin verilerek ' : ''}atansın mı?`)
  }
  function tamamla() {
    if (cevap.trim().length < 3) { setMesaj('Yapılan faaliyeti yazın.'); return }
    cagir('csr_uyg_sorumlu_tamam', { p_id: u.id, p_surum: u.surum, p_cevap: cevap.trim() }, `${u.rapor_no} tamamlandı olarak Kaliteye gönderilsin mi?`)
  }
  const kaliteSirasi = u.durum === 'KALITE' || (u.durum === 'ATANDI' && u.termin_doldu)
  const isaret = (liste, secili) => liste.map(([k, ad]) => `${k === secili ? '☒' : '☐'} ${ad}`).join('   ')
  return <article className="ik-a4">
    <FormBaslik no="KYS.FR.010" />
    <table className="ik-tablo"><tbody>
      <tr><th>Uygunsuzluk Rapor No</th><td>{u.rapor_no}</td><th>Uygunsuzluk Tarihi</th><td>{tarih(u.uygunsuzluk_tarihi)}</td></tr>
      <tr><th>Uygunsuzluğun Tespit Edildiği Süreç</th><td colSpan={3}>{SURECLER.map(([k, ad]) => <span key={k} className="uyg-kutu">{(u.surecler || []).includes(k) ? '☒' : '☐'} {ad}</span>)}</td></tr>
      <tr><th>Uygunsuzluk Tanımı</th><td colSpan={3} className="ik-cok">{u.tanim}</td></tr>
      <tr><th>Uygunsuzluğu Tespit Eden</th><td colSpan={3}>{u.tespit_eden} · {zamanYaz(u.olusturma_zamani)}</td></tr>
      <tr><th>Önerilen Düzeltici Faaliyet</th><td colSpan={3} className="ik-cok">{u.duzeltici_faaliyet || '—'}</td></tr>
    </tbody></table>
    <div className="uyg-sayfa2">
      <h3>Uygunsuzluğun Değerlendirilmesi</h3>
      <table className="ik-tablo"><tbody>
        <tr><td colSpan={4} className="ik-cok uyg-deger">{u.degerlendirme || (u.durum === 'KAPANDI' ? '—' : DURUM[u.durum])}</td></tr>
        <tr><th>Sonuç</th><td colSpan={3}>{isaret(SONUCLAR, u.sonuc)}</td></tr>
        <tr><th>DÖF</th><td>{isaret(DOFLAR, u.dof)}</td><th>DÖF No</th><td>{u.dof_no || '—'}</td></tr>
      </tbody></table>
      <table className="ik-tablo"><tbody>
        <tr><th>Kalite Yönetim Sorumlusu</th><td>{u.degerlendiren ? `${u.degerlendiren} · ${zamanYaz(u.degerlendirme_zamani)}` : `Bekliyor: ${(u.kalite_adlari || []).join(' / ') || 'Kalite sorumlusu'}`}</td></tr>
        <tr><th>Bölüm Sorumlusu</th><td>{u.amir_onaylayan ? `${u.amir_onaylayan} (Vardiya amiri) · ${zamanYaz(u.amir_onay_zamani)}` : 'Vardiya amiri onayı bekliyor'}</td></tr>
        <tr><th>İlgili Bölüm Yöneticisi</th><td className="uyg-bos">{u.atanan ? `${u.atanan} (sorumlu)` : ''}</td></tr>
        {u.atanan && <tr><th>Atama / Termin</th><td>{u.atanan} · termin {tarih(u.termin)}{u.ek_termin_sayisi ? ` (${u.ek_termin_sayisi} ek termin)` : ''}{u.termin_doldu ? ' — SÜRE DOLDU' : ''}{u.atama_notu ? ` — ${u.atama_notu}` : ''}</td></tr>}
        {u.sorumlu_cevap && <tr><th>Sorumlunun yaptığı faaliyet</th><td className="ik-cok">{u.sorumlu_cevap} · {zamanYaz(u.sorumlu_cevap_zamani)}</td></tr>}
      </tbody></table>
      {u.durum === 'IPTAL' && <p className="ik-uyari"><b>İptal edildi</b> · {u.iptal_eden} · {zamanYaz(u.iptal_zamani)} — {u.iptal_gerekcesi}</p>}
      <p className="ik-not"><b>Durum:</b> {DURUM[u.durum] || u.durum}{u.durum === 'DUZELTME' && u.duzeltme_gerekcesi ? ` — ${u.duzeltme_isteyen}: ${u.duzeltme_gerekcesi}` : ''}</p>
    </div>
    {(u.gecmis || []).length > 0 && <details className="ik-gecmis no-print"><summary>İşlem geçmişi</summary><ul>
      {u.gecmis.map((g, i) => <li key={i}>{zamanYaz(g.zaman)} · {ISLEM[g.islem] || g.islem} · {g.yapan || '—'}{g.gerekce ? ` — ${g.gerekce}` : ''}</li>)}
    </ul></details>}
    {mod === 'amir' && u.durum === 'AMIR_ONAYI' && <div className="ik-karar no-print">
      <label>Düzeltme notu (düzeltme isterken zorunlu)<textarea rows={2} maxLength={2000} value={gerekce} onChange={e => setGerekce(e.target.value)} /></label>
      <div className="ik-karar-butonlar">
        <button type="button" className="ik-ana-buton" disabled={yaz} onClick={() => amirKarar('ONAYLA')}>Onayla → Kaliteye gönder</button>
        <button type="button" disabled={yaz} onClick={() => amirKarar('DUZELTME')}>Düzeltme iste</button>
      </div>
    </div>}
    {mod === 'sorumlu' && u.durum === 'ATANDI' && <div className="ik-karar no-print">
      <p className="ik-not">Bu uygunsuzluk size atandı. Termin: <b>{tarih(u.termin)}</b>{u.atama_notu ? ` — ${u.atama_notu}` : ''}</p>
      <label>Yapılan faaliyet<textarea rows={4} maxLength={4000} value={cevap} onChange={e => setCevap(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" disabled={yaz} onClick={tamamla}>Tamamlandı → Kaliteye gönder</button></div>
    </div>}
    {mod === 'kalite' && kaliteSirasi && <div className="ik-karar no-print">
      {u.termin_doldu && <p className="ik-uyari">Termin doldu ({tarih(u.termin)}). Formu kapatın ya da ek termin verin.</p>}
      <fieldset className="ik-secenek"><legend>Ne yapılacak?</legend>
        <label><input type="radio" name="uyg-islem" checked={islem === 'ata'} onChange={() => { setIslem('ata'); setMesaj('') }} />{u.atanan ? 'Ek termin ver / yeniden ata' : 'Sorumluya ata (termin ile)'}</label>
        <label><input type="radio" name="uyg-islem" checked={islem === 'kapat'} onChange={() => { setIslem('kapat'); setMesaj('') }} />Değerlendir ve kapat</label>
      </fieldset>
      {islem === 'ata' && <>
      <div className="ik-izgara">
        <label>Sorumlu<select value={atama.uid} onChange={e => setAtama(o => ({ ...o, uid: e.target.value }))}><option value="">Seçin</option>
          {(profil?.atanacaklar || []).map(k => <option key={k.uid} value={k.uid}>{k.ad}</option>)}</select></label>
        <label>Termin<input type="date" value={atama.termin} onChange={e => setAtama(o => ({ ...o, termin: e.target.value }))} /></label>
        <label className="ik-genis">Not (isteğe bağlı)<input value={atama.not} maxLength={2000} onChange={e => setAtama(o => ({ ...o, not: e.target.value }))} /></label>
      </div>
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" disabled={yaz} onClick={ata}>{u.atanan ? 'Ek termin ver' : 'Ata ve bildir'}</button></div>
      </>}
      {islem === 'kapat' && <>
      <label>Uygunsuzluğun değerlendirilmesi<textarea rows={5} maxLength={6000} value={d.degerlendirme} onChange={e => setD(o => ({ ...o, degerlendirme: e.target.value }))} /></label>
      <fieldset className="ik-secenek"><legend>Sonuç</legend>{SONUCLAR.map(([k, ad]) => <label key={k}><input type="radio" name="sonuc" checked={d.sonuc === k} onChange={() => setD(o => ({ ...o, sonuc: k }))} />{ad}</label>)}</fieldset>
      <fieldset className="ik-secenek"><legend>DÖF</legend>{DOFLAR.map(([k, ad]) => <label key={k}><input type="radio" name="dof" checked={d.dof === k} onChange={() => setD(o => ({ ...o, dof: k }))} />{ad}</label>)}</fieldset>
      {d.dof === 'GEREKLI' && <label>DÖF No<input value={d.dof_no} maxLength={100} onChange={e => setD(o => ({ ...o, dof_no: e.target.value }))} /></label>}
      <div className="ik-karar-butonlar"><button type="button" className="ik-ana-buton" disabled={yaz} onClick={degerlendir}>Değerlendirmeyi kaydet ve kapat</button></div>
      </>}
    </div>}
    {!arsiv && ((sahip && ['AMIR_ONAYI', 'DUZELTME'].includes(u.durum)) || (mod === 'amir' && ['AMIR_ONAYI', 'DUZELTME'].includes(u.durum)) || (mod === 'kalite' && ['KALITE', 'ATANDI', 'DUZELTME'].includes(u.durum))) &&
      <details className="ik-karar no-print"><summary>{sahip ? 'Formu geri çek / iptal et' : 'Formu iptal et (mükerrer / geçersiz)'}</summary>
        <label>Gerekçe<textarea rows={2} maxLength={2000} value={iptalNot} onChange={e => setIptalNot(e.target.value)} /></label>
        <div className="ik-karar-butonlar"><button type="button" disabled={yaz} onClick={() => iptalNot.trim().length < 3 ? setMesaj('İptal gerekçesini yazın.')
          : cagir('csr_uyg_iptal', { p_id: u.id, p_surum: u.surum, p_gerekce: iptalNot.trim() }, `${u.rapor_no} iptal edilsin mi? Form arşive "İptal" olarak düşer.`)}>İptal et</button></div>
      </details>}
    {duzelt && u.durum === 'DUZELTME' && <button type="button" className="ik-ana-buton no-print" onClick={duzelt}>Düzelt ve yeniden gönder</button>}
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </article>
}
