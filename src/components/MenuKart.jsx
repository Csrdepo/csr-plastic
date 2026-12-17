// Ana sayfa kartları. V2 görseli olan kartlar (public/csr-menu/v2) kullanıcının verdiği tasarımdaki renk ve görseli kullanır.
const V2 = new Set(['depo','uretim','ayristirma','bakim','hammadde','forklift','istek','iade','canli-akis','bildirim','arsiv','onay','ik','formlar','vardiya','yetki','aritma','sevk-onay','uygunsuzluk','kalite','isg'])
const SVG = new Set(['aritma','sevk-onay','uygunsuzluk','kalite','isg'])
export function MenuKart({kart,kilitli=false,onClick,expanded,sayac=0}) {
 const v2 = V2.has(kart.id)
 return <button type="button" className={'csr-menu-card csr-tone-'+kart.renk+(v2?' csr-kart-v2 csr-kart-'+kart.id:'')} onClick={onClick} aria-expanded={expanded}>
  <span className="csr-card-art"><img src={v2 ? '/csr-menu/v2/'+kart.id+(SVG.has(kart.id)?'.svg':'.webp') : (kart.gorsel || '/csr-menu/'+kart.id+'.webp')} alt="" draggable="false" decoding="async"/>{kilitli && <span className="csr-card-lock" aria-label="Giriş gerekli">🔒</span>}</span>
  {sayac>0 && <span className="csr-menu-notify-count" aria-label={`${sayac} okunmamış bildirim`}>{sayac>99?"99+":sayac}</span>}
  <span className="csr-card-bottom"><span><strong>{kart.baslik}</strong><small>{kart.aciklama}</small></span><span className="csr-card-arrow" aria-hidden="true">›</span></span>
 </button>
}
