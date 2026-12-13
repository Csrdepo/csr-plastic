import { sayi } from '../Hammadde/hammaddeService'
import { FormBaslik } from '../../formlar/FormBaslik.jsx'
import { sorunlu, kafaAdi, zamanYaz, gunYaz, durumEtiketi } from './kontrolFormKurallari.js'

// Kaydedilmiş bir forklift kontrol formunu kağıttaki gibi salt okunur gösterir.
export default function KontrolFormDetay({ form: f }) {
  const maddeler = Array.isArray(f.maddeler) ? f.maddeler : []
  const [durum, sinif] = durumEtiketi(f)
  return <article className="fk-panel fk-form-detay">
    <FormBaslik no="ÜRT.FR.009" />
    <header className="fk-head"><h2>{f.arac_adi} · {gunYaz(f.uretim_gunu)} · {f.vardiya}. vardiya</h2><span className={'fk-durum ' + sinif}>{durum}</span></header>
    <p>Dolduran: <strong>{f.yapan || '—'}</strong> · {zamanYaz(f.zaman)} · Kafa: {kafaAdi(f.atasman)} · Saat sayacı: <strong>{sayi(f.saat_sayaci)}</strong></p>
    {f.onay_durumu === 'ONAYLANDI' && <p>Onaylayan: <strong>{f.onaylayan || '—'}</strong> · {zamanYaz(f.onay_zamani)}</p>}
    {f.iptal_zamani && <p className="fk-error">Geri gönderen: {f.iptal_eden || '—'} · {zamanYaz(f.iptal_zamani)} · Gerekçe: {f.iptal_gerekcesi}</p>}
    <ol className="fk-sorular fk-sorular-ozet">{maddeler.map(m => { const c = f.cevaplar?.[m.kod]; return <li key={m.kod} className={sorunlu(m, c) ? 'fk-sorun' : ''}>
      <span>{m.etiket}</span><strong>{c === true ? 'EVET' : c === false ? 'HAYIR' : '—'}</strong></li> })}</ol>
    {f.notlar && <p><strong>Notlar:</strong> {f.notlar}</p>}
    <p className={f.sonuc === 'UYGUN' ? 'fk-indirme-mesaj' : 'fk-error'}><strong>KONTROL SONUCU: {f.sonuc === 'UYGUN' ? 'UYGUNDUR' : 'UYGUN DEĞİLDİR'}</strong></p>
  </article>
}
