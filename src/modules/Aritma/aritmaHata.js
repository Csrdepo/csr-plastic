import {hataMesaji} from '../../components/hataMesaji.js'
import {saatlik} from './aritmaFormlari.js'

// Sunucudan gelen alan adlarını doğrudan ekrana basma.
function olcumEtiketi(alan) {
 const m=/^([0-2][0-9]:[0-5][0-9])_([0-5])_([0-9])$/.exec(alan)
 if(!m||Number(m[1].slice(0,2))>23)return ''
 const grup=saatlik[Number(m[2])], ad=grup?.[1]?.[Number(m[3])]
 return ad?`${m[1]} – ${grup[0]} / ${ad}: `:''
}
export function aritmaHata(error) {
 const code=String(error?.code||'')
 const msg=String(error?.message||'')
 if(code==='P0001'||code==='42501') {
  const m=/^(Geçersiz debi|Geçersiz pH|Geçersiz sayı|Sayı sınırı|Zorunlu alan eksik|Gelecek saat için ölçüm girilemez): (.+)$/.exec(msg)
  if(m&&code==='P0001') {
   const alan=olcumEtiketi(m[2]); const metin={
    'Geçersiz debi':'Negatif olmayan geçerli bir debi değeri giriniz.',
    'Geçersiz pH':'Geçerli bir pH sayısı giriniz.',
    'Geçersiz sayı':'Geçerli bir sayı giriniz.',
    'Sayı sınırı':'Değer izin verilen sınırların dışında.',
    'Zorunlu alan eksik':'Zorunlu alanları tamamlayınız.',
    'Gelecek saat için ölçüm girilemez':'Bu ölçüm saati henüz gelmedi.'
   }[m[1]]
   return alan+metin
  }
  const sabit=new Map([
   ['Gelecek saat için ölçüm girilemez','Bu ölçüm saati henüz gelmedi.'],
   ['Atandığınız aktif vardiya gerekli','Aktif vardiyanız yok veya kayıt süreniz sona erdi.'],
   ['Atandığınız aktif fazla mesai gerekli','Aktif fazla mesainiz yok veya kayıt süreniz sona erdi.'],
   ['Fazla mesai bulunamadı veya yetkisiz','Bu fazla mesaiye erişim yetkiniz yok.'],
   ['Arıtma yetkisi yok','Arıtma bölümüne erişim yetkiniz yok.'],
   ['Arıtma erişimi kapalı veya yetkisiz','Arıtma erişiminiz kapalı veya yetkiniz yok.'],
   ['Arıtma şefi gerekli','Bu işlemi yalnızca Arıtma şefi yapabilir.'],
   ['Gönderilmiş kaydı yalnız şef düzeltir','Gönderilen formu yalnızca şef düzeltebilir.'],
   ['Fazla mesai saatleri değişmiş; şef kontrolü gerekli','Fazla mesai saatleri değişmiş. Şefinize danışınız.'],
   ['Dozaj değişim nedeni gerekli','Dozaj değişim nedenini belirtiniz.'],
   ['Gerekçe gerekli','En az üç karakterlik işlem gerekçesi yazınız.'],
   ['Gerekçe çok uzun','İşlem gerekçesi çok uzun.'],
   ['Geçersiz tarih aralığı','Geçerli bir tarih aralığı seçiniz (en fazla 366 gün).'],
   ['Kayıt bulunamadı','Kayıt bulunamadı. Listeyi yeniden yükleyiniz.'],
   ['Geçersiz form verisi','Form verilerini kontrol ediniz.']
  ])
  if(sabit.has(msg))return sabit.get(msg)
 }
 if(code==='PGRST303'||code==='PGRST301')return 'Oturum doğrulanamadı. Yeniden giriş yapınız.'
 if(code==='57014'||code==='55P03')return 'Sunucu meşgul. Biraz sonra tekrar deneyiniz.'
 if((!code&&/^(TypeError: )?(Failed to fetch|NetworkError when attempting to fetch resource\.?|Load failed|Network request failed)$/i.test(msg))||code==='PGRST000'||code==='PGRST001'||code==='PGRST002')return 'Sunucu bağlantısı kurulamadı. İnternet bağlantınızı kontrol ediniz.'
 return hataMesaji(error)
}
