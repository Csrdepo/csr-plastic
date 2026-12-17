import { useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { DURUM, ISLEM, EKLER, turAdi, tarih, tarihSaat, zamanYaz } from './izinKurallari.js'

// İK.FR.004 dolu hali (A4, yazdırılabilir) + onaycı ise karar düğmeleri.
export default function IzinDetay({ t, kararVerebilir, onDegisti, duzelt, geriCekildi }) {
  const [cekNot, setCekNot] = useState('')
  const [gerekce, setGerekce] = useState(''), [mesaj, setMesaj] = useState(''), [yaz, setYaz] = useState(false)
  const kilit = useRef(false)
  async function karar(k) {
    if (kilit.current) return
    if (k !== 'ONAYLA' && !gerekce.trim()) { setMesaj('Reddetmek veya revize istemek için gerekçe yazın.'); return }
    if (k === 'ONAYLA' && !window.confirm(`${t.ad_soyad} — izin talebi onaylansın mı?`)) return
    kilit.current = true; setYaz(true); setMesaj('')
    try {
      const { data, error } = await supabase.rpc('csr_izin_karar', { p_id: t.id, p_surum: t.surum, p_karar: k, p_gerekce: gerekce.trim() || null })
      if (error) throw new Error(error.message)
      onDegisti?.(data)
    } catch (e) { setMesaj(e.message) }
    finally { kilit.current = false; setYaz(false) }
  }
  const satir = (a, b, c, d) => <tr><th>{a}</th><td>{b || '—'}</td><th>{c}</th><td>{d || '—'}</td></tr>
  const ilkTarih = t.ilk_onay_zamani, sonTarih = t.son_onay_zamani
  const tekAdim = !(t.son_onay_rolleri || []).length
  return <article className="ik-a4">
    <FormBaslik no="İK.FR.004" />
    <table className="ik-tablo"><tbody>
      {satir('Ad Soyad', t.ad_soyad, 'Sicil No', t.sicil_no)}
      {satir('Birim/Departman', t.birim, 'Görevi/Ünvanı', t.gorev)}
      {satir('İşe Giriş Tarihi', t.ise_giris && tarih(t.ise_giris), 'Telefon/Dahili', t.telefon)}
      {satir('E-posta', t.eposta, 'Çalışma Lokasyonu', t.lokasyon)}
      {satir('Vekil (İzin Süresince)', t.vekil, 'Vekil İletişim', t.vekil_iletisim)}
      {satir('Talep Tarihi', zamanYaz(t.olusturma_zamani), 'İmza (Personel)', 'Sistem üzerinden gönderildi')}
    </tbody></table>
    <h3>İzin Detayları</h3>
    <table className="ik-tablo"><tbody>
      <tr><th>İzin Türü</th><td colSpan={3}>{turAdi(t.izin_turu)}{t.izin_turu === 'DIGER' && t.izin_turu_diger ? `: ${t.izin_turu_diger}` : ''}</td></tr>
      {satir('İzin Başlangıç Tarihi/Saati', tarihSaat(t.baslangic), 'İzin Bitiş Tarihi/Saati', tarihSaat(t.bitis))}
      {satir('Toplam Süre', `${t.sure_gun} gün / ${Number(t.sure_saat)} saat`, 'Çalışmaya Dönüş Tarihi', t.donus_tarihi && tarih(t.donus_tarihi))}
      <tr><th>İzin Gerekçesi / Açıklama</th><td colSpan={3} className="ik-cok">{t.gerekce || '—'}</td></tr>
      <tr><th>İzin Süresince İletişim</th><td colSpan={3}>{t.izin_iletisim || '—'}</td></tr>
      <tr><th>Ek/Belge</th><td colSpan={3}>{(t.ekler || []).map(k => EKLER.find(e => e[0] === k)?.[1] + (k === 'DIGER' && t.ek_diger ? `: ${t.ek_diger}` : '')).join(', ') || '—'}</td></tr>
    </tbody></table>
    <h3>Onay</h3>
    <table className="ik-tablo"><thead><tr><th>Onay Adımı</th><th>Ad Soyad / Ünvan</th><th>Tarih</th><th>İmza</th></tr></thead><tbody>
      <tr><th>1) Yönetici Onayı</th><td>{t.ilk_onaylayan || `Bekliyor: ${(t.ilk_onay_adlari || []).join(' / ')}`}</td><td>{ilkTarih ? zamanYaz(ilkTarih) : '—'}</td><td>{ilkTarih ? 'Sistemde onaylandı' : ''}</td></tr>
      <tr><th>2) Mali ve İdari İşler</th><td>{tekAdim ? 'Tek adım (yönetici onayı yeterli)' : t.son_onaylayan || `Bekliyor: ${(t.son_onay_adlari || []).join(' / ')}`}</td><td>{sonTarih ? zamanYaz(sonTarih) : '—'}</td><td>{sonTarih ? 'Sistemde onaylandı' : ''}</td></tr>
      <tr><th>3) Nihai Durum</th><td colSpan={3}><b>{DURUM[t.durum] || t.durum}</b>{t.karar_gerekcesi ? ` — ${t.karar_veren}: ${t.karar_gerekcesi}` : ''}</td></tr>
    </tbody></table>
    <p className="ik-not">Bu form, izin süreçlerinin kayıt altına alınması amacıyla düzenlenir. Formun aslı İK/İdari İşler tarafından saklanır.</p>
    {(t.gecmis || []).length > 0 && <details className="ik-gecmis no-print"><summary>İşlem geçmişi</summary><ul>
      {t.gecmis.map((g, i) => <li key={i}>{zamanYaz(g.zaman)} · {ISLEM[g.islem] || g.islem} · {g.yapan || '—'}{g.gerekce ? ` — ${g.gerekce}` : ''}</li>)}
    </ul></details>}
    {kararVerebilir && <div className="ik-karar no-print">
      <label>Gerekçe (red/revize için zorunlu)<textarea rows={2} value={gerekce} maxLength={2000} onChange={e => setGerekce(e.target.value)} /></label>
      <div className="ik-karar-butonlar">
        <button type="button" className="ik-ana-buton" disabled={yaz} onClick={() => karar('ONAYLA')}>Onayla</button>
        <button type="button" disabled={yaz} onClick={() => karar('REVIZE')}>Revize iste</button>
        <button type="button" className="ik-red" disabled={yaz} onClick={() => karar('REDDET')}>Reddet</button>
      </div>
    </div>}
    {geriCekildi && ['ILK_ONAY', 'SON_ONAY', 'REVIZE'].includes(t.durum) && <details className="ik-karar no-print"><summary>Talebi geri çek</summary>
      <label>Gerekçe<textarea rows={2} maxLength={1900} value={cekNot} onChange={e => setCekNot(e.target.value)} /></label>
      <div className="ik-karar-butonlar"><button type="button" disabled={yaz} onClick={async () => {
        if (cekNot.trim().length < 3) { setMesaj('Geri çekme gerekçesini yazın.'); return }
        if (!window.confirm('İzin talebi geri çekilsin mi? Talep "Reddedildi (geri çekildi)" olarak arşive düşer.')) return
        setYaz(true); setMesaj('')
        const { error } = await supabase.rpc('csr_izin_geri_cek', { p_id: t.id, p_surum: t.surum, p_gerekce: cekNot.trim() })
        setYaz(false); if (error) setMesaj(error.message); else geriCekildi()
      }}>Geri çek</button></div>
    </details>}
    {duzelt && t.durum === 'REVIZE' && <button type="button" className="ik-ana-buton no-print" onClick={duzelt}>Düzelt ve yeniden gönder</button>}
    {mesaj && <p role="alert" className="ik-hata">{mesaj}</p>}
  </article>
}
