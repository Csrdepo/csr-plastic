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

const istSaat = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function donemSaatleri(baslangic,bitis) {
 const b=Date.parse(baslangic),e=Date.parse(bitis)
 if(!Number.isFinite(b)||!Number.isFinite(e)||e<=b||e-b>86400000)return []
 return Array.from({length:Math.ceil((e-b)/7200000)},(_,i)=>({saat:istSaat.format(new Date(b+i*7200000)),zaman:b+i*7200000}))
}
export function donemKimlik(d) {return d?JSON.stringify([d.kod,d.gun,d.fm_id??null,d.baslangic,d.bitis]):''}
export function donemSecenekleri(plan) {
 return [plan?.aktif_donem,plan?.taslak_ek_sure].filter(d=>d&&(d.kaynak==='PLAN'&&['1','2','M'].includes(d.kod)||d.kaynak==='FAZLA_MESAI'&&d.kod==='FM'&&d.fm_id))
}
export function donemSec(plan,tercih='') {
 const ds=donemSecenekleri(plan)
 return ds.find(d=>donemKimlik(d)===tercih)??(!plan?.fm_yazma_acik?ds.find(d=>d.kaynak==='PLAN'):null)??ds[0]??null
}
export function donemEtiket(d) {
 if(!d)return ''
 if(d.kod==='FM'||d.vardiya==='FM') {const s=donemSaatleri(d.baslangic,d.bitis);return s.length?'FM · '+istSaat.format(new Date(d.baslangic))+'–'+istSaat.format(new Date(d.bitis)): 'FM · saat bilgisi eksik'}
 return {'1':'08:00–20:00','2':'20:00–08:00',M:'08:00–18:00'}[d.kod??d.vardiya]??''
}
export function taslakCagrisi(d,tab) {
 return d.kod==='FM'?{ad:'csr_aritma_fm_taslak',args:{p_fm_id:d.fm_id,p_form:tab}}:{ad:'csr_aritma_taslak',args:{p_form:tab,p_gun:d.gun,p_vardiya:d.kod}}
}
