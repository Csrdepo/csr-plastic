export const MENU_KARTLARI = [
 {id:'depo',baslik:'Depo',aciklama:'Stok ve sevkiyat',renk:'green'},
 {id:'uretim',baslik:'Üretim',aciklama:'Üretim ve vardiya',renk:'orange'},
 {id:'ayristirma',baslik:'Ayrıştırma',aciklama:'Malzeme takibi',renk:'peach'},
 {id:'bakim',baslik:'Mekanik / Elektrik',aciklama:'Arıza ve bakım',renk:'cream'},
 {id:'aritma',baslik:'Arıtma',aciklama:'Ölçüm ve kontrol',renk:'mint'},
 {id:'hammadde',baslik:'Hammadde Stok',aciklama:'Mal kabul ve LOT takibi',renk:'green',gorsel:'/csr-menu/hammadde.webp'},
 {id:'forklift',baslik:'Forklift',aciklama:'Taşıma ve araç yönetimi',renk:'cream',gorsel:'/csr-menu/forklift.svg'},
 {id:'istek',baslik:'İstek / Öneri',aciklama:'Personel talepleri',renk:'lime'},
]
export function MenuKart({kart,kilitli=false,onClick,expanded,sayac=0}) {
 return <button type="button" className={'csr-menu-card csr-tone-'+kart.renk} onClick={onClick} aria-expanded={expanded}>
  <span className="csr-card-art"><img src={kart.gorsel || '/csr-menu/'+kart.id+'.webp'} alt="" draggable="false"/>{kilitli && <span className="csr-card-lock" aria-label="Giriş gerekli">🔒</span>}</span>
  {sayac>0 && <span className="csr-menu-notify-count" aria-label={`${sayac} okunmamış bildirim`}>{sayac>99?"99+":sayac}</span>}
  <span className="csr-card-bottom"><span><strong>{kart.baslik}</strong><small>{kart.aciklama}</small></span><span className="csr-card-arrow" aria-hidden="true">›</span></span>
 </button>
}
