export function MenuKart({kart,kilitli=false,onClick,expanded,sayac=0}) {
 return <button type="button" className={'csr-menu-card csr-tone-'+kart.renk} onClick={onClick} aria-expanded={expanded}>
  <span className="csr-card-art"><img src={kart.gorsel || '/csr-menu/'+kart.id+'.webp'} alt="" draggable="false" decoding="async"/>{kilitli && <span className="csr-card-lock" aria-label="Giriş gerekli">🔒</span>}</span>
  {sayac>0 && <span className="csr-menu-notify-count" aria-label={`${sayac} okunmamış bildirim`}>{sayac>99?"99+":sayac}</span>}
  <span className="csr-card-bottom"><span><strong>{kart.baslik}</strong><small>{kart.aciklama}</small></span><span className="csr-card-arrow" aria-hidden="true">›</span></span>
 </button>
}
