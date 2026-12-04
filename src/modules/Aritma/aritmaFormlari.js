export const formlar = [
 {id:'mekanik', no:'ÇEV.FR.002', ad:'Mekanik Kontrol', ilk:'02.04.2025', rev:'21.10.2025/01'},
 {id:'saatlik', no:'ÇEV.FR.003', ad:'Saatlik Kontrol', ilk:'17.04.2024', rev:'25.09.2025/01'},
 {id:'teslim', no:'ÇEV.FR.004', ad:'Vardiya Teslim', ilk:'17.04.2024', rev:'05.12.2025/04'},
 {id:'bakim', no:'ÇEV.FR.006', ad:'Bakım', ilk:'02.09.2024', rev:'21.10.2025/01'},
]
export const mekanik = [
 ['pH Sensörleri Kontrolü',['İlk Reaksiyon Tankı','Son Kontrol Tankı']],
 ['Seviye Sensörlerinin Kontrolü',['Dengeleme Havuzu','Temiz Su Havuzu','Yoğunlaştırma Tankı']],
 ['Karıştırıcı Mikser Kontrolü',['Dengeleme Havuzu','Reaksiyon Havuzları','Yoğunlaştırma Tankı','Flokülant Tankı','Koagülant Tankı']],
 ['Pompaların Kontrolü',['Atıksu Pompası','Temiz Su Pompası','Titreşimli Elek Pompası','Statik Elek Pompası','Çamur Transfer Pompası','FiltrePres Pompası']],
 ['Dozaj Pompaları',['Koagülant Pompası','Flokülant Pompası','Klor Pompası','Diğer Dozaj Pompası']],
 ['Debimetre Kontrolü',['Atıksu','Temiz Su']],
]
export const saatlik = [
 ['Dengeleme ve Giriş',['Debi','Seviye','pH']],['Temiz Su',['Debi 1. Hat','Debi 2. Hat','Seviye','pH']],['Çamur Tankı',['Çamur Seviyesi','Çamur Çekimi']],['Çöktürme',['By-pass']],['FiltrePres',['Çamur Çekimi','Kek']],['Dozaj Ayarları',['Klor','Köpük Kesici','PACS','Poli-1','Poli-2']]
]
export const bakim = ['Yağ tutucunun temizliği','Lamella havuzlarının temizliği','Çamur çekimi','Statik elek temizliği','1. Hat titreşimli elek terfi havuzu temizliği','Kanal temizliği','Terfi havuzu temizliği','Çevre temizliği','Genel ekipman kontrolü','Ekstra bakım işi']
export const cuval = ['1. Santrifüj','Turbolar','Kaba Elek','Speco','Statik Elek','Filtrepres','Arıtma Dışı']
export const dozajNedenleri = ['Küçük Flok','Kirli Atıksu Girişi','Suyu Açmak İçin','Çamur Kabarması','Flok Kaçışı','Debi Artışı','Kimyasal Eksikliği','Diğer']
export function kontrolSaatleri(v) { const s = v==='20:00–08:00'?20:8; const n=v==='08:00–18:00'?5:6; return Array.from({length:n},(_,i)=>String((s+2*i)%24).padStart(2,'0')+':00') }
