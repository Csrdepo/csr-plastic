// CSR Plastic form kataloğu: uygulamadaki formların doküman numarası, adı, ilk yayın tarihi ve alanları.
// Alanlar değişince revizyon OTOMATİK artar: `npm run form-revizyon` imzaları formRevizyonlari.json'a işler,
// `npm test` imza ile kayıt uyuşmazsa hata verir (revizyon girmeden form değiştirmek mümkün olmaz).
// Mümkün olan formlarda alanlar ekranın kendi tanımından okunur (kaynak), böylece ekran değişince imza da değişir.
import { mekanik, saatlik, bakim as aritmaBakim, cuval, dozajNedenleri } from '../modules/Aritma/aritmaFormlari.js'
import { vardiyaSaatSatirlariOlustur, yeniSatir } from '../modules/Uretim/uretimFormKurallari.js'
import { bosSevkiyatFormuOlustur, SEVKİYAT_KONTROL_MADDELERI } from '../modules/Depo/sevkiyatUtils.js'
import { BASVURU_TURLERI } from '../modules/Istek/data/basvuruTurleri.js'
export { ILK_YAYIN, revizyonMetni, revizyonGecmisi, formUstBilgi, formEtiketMetni } from './formUstBilgi.js'

export const BOLUMLER = {
  URT: 'Üretim / Ayrıştırma / Forklift', HMD: 'Hammadde', DPL: 'Depo', CEV: 'Arıtma', BKM: 'Bakım', YNT: 'Yönetim', IK: 'İnsan Kaynakları', KYS: 'Kalite Yönetim Sistemi', IDA: 'İdari İşler', ISG: 'İş Sağlığı ve Güvenliği',
}

const anahtarlar = o => Object.keys(o).filter(k => k !== 'id').sort()

// alanlar: [bölüm başlığı, [alan, ...]]  ·  kaynak: ekrandaki tanım (imzaya girer)
export const FORMLAR = [
  { no: 'ÜRT.FR.001', bolum: 'URT', ad: 'İş Emri Formu', alanlar: [
    ['Genel', ['İş emri no', 'Tarih', 'Ürün kodu', 'Ayrıştırma LOT no', 'Üretim LOT no']],
    ['Stok', ['Ayrıştırma stok bölgesi', 'Üretim stok bölgesi']],
    ['Ayrıştırma', ['Ayrıştırma hattı', 'Manuel ayrıştırma', 'Besleme şekli', 'Ayrıştırma kapasitesi']],
    ['Üretim', ['Yıkama hattı', 'Extruder hattı', 'Üretim kapasitesi', 'Mesh filtre basıncı', 'Mesh filtre elek tipi', 'Lazer filtre basıncı', 'Lazer filtre elek tipi', 'Dolum tipi', 'Silo boşaltımı']],
    ['Onay', ['Not / açıklama', 'İmza']]] },
  { no: 'ÜRT.FR.002', bolum: 'URT', ad: 'Üretim Kayıt Formu', alanlar: [
    ['Genel', ['İş emri no', 'Tarih', 'Vardiya', 'Hammadde', 'Hammadde cinsi', 'Renkli detay', 'Hammadde LOT no', 'Hat kombinasyonu']],
    ['Besleme', ['Hattan besleme (kg)', 'Stoktan balya (kg)']],
    ['Üretim', ['Üretilen ürün', 'Üretilen (kg)', 'Kesintisiz süre (saat)', 'Saatlik kapasite', 'Dolum tipi', 'BigBag listesi (no / kg)']],
    ['Ara mamul (kg)', ['Gaz', 'Renk', 'Koku', 'Yanık', 'Kirlilik']],
    ['Filtre ve fire', ['Mesh filtre takoz (kg)', 'Lazer filtre takoz (kg)', 'Havuz altı (kg)', 'Lazer filtre elek', 'Mesh filtre elek tipi', 'Mesh filtre elek adedi']],
    ['Onay', ['Operatör açıklaması', 'Formu dolduran', 'Kontrol eden']]] },
  { no: 'ÜRT.FR.003', bolum: 'URT', ad: 'Üretim Hattı Kontrol Formu', alanlar: [
    ['Genel', ['Tarih', 'İş emri no', 'Hammadde LOT no', 'Vardiya', 'Aktif hatlar']],
    ['Saatlik kontrol (her saat)', ['Saat', 'Kapasite (kg/h)', 'Lazer filtre basıncı (bar)', 'Agromel sıcaklığı', 'Dengeleme silosu doluluk (%)', 'Yıkama havuzu çökme', 'Temiz su debisi (m³/h)', 'Chiller pompa kontrolü', 'Chiller su seviyesi (bar)', 'Chiller aktif soğutma (°C)', 'Kompresör hava basıncı (bar)', 'Makine etrafı temizlik']],
    ['Onay', ['Formu dolduran', 'Kontrol eden']]],
    kaynak: () => anahtarlar(vardiyaSaatSatirlariOlustur('GÜNDÜZ')[0]) },
  { no: 'ÜRT.FR.004', bolum: 'URT', ad: 'Makina Kullanım Formu', alanlar: [
    ['Genel', ['Tarih', 'Vardiya', 'İş emri no', 'Hammadde LOT no', 'Extruder', 'Yıkama hattı']],
    ['Yıkama ve granül satırları', ['Başlangıç saati', 'Duruş saati', 'Çalışma süresi', 'Durma süresi', 'Durma sebebi']],
    ['Onay', ['Formu dolduran', 'Kontrol eden']]],
    kaynak: () => anahtarlar(yeniSatir('x')) },
  { no: 'ÜRT.FR.005', bolum: 'URT', ad: 'QR Çuval Ara Ürün Kayıt Formu', alanlar: [
    ['Çuval', ['QR çuval no', 'Ürün kodu', 'İş emri', 'Ara ürün sebebi (gaz / renk / koku / yanık / kirlilik)', 'Eklenen kg']],
    ['Onay', ['Ekleyen operatör', 'Amir onayı / ret gerekçesi']]] },
  { no: 'ÜRT.FR.006', bolum: 'URT', ad: 'Ayrıştırma Çizelgesi', alanlar: [
    ['Genel', ['İş emri no', 'Tarih', 'Vardiya', 'Verilen balya no', 'Verilen toplam (kg)', 'Hat 1 / Hat 2', 'Elle ayrıştırma']],
    ['Ayrışan malzeme (kg)', ['Ara şeffaf (dağınık, üretime)', 'Bal köpüğü', 'Renkli', 'Jelatin', 'PP/PET şerit', 'Hammadde torbası', 'Demir', 'Kasa', 'Çöp']],
    ['Pres (kg)', ['Pres ara şeffaf', 'Pres renkli', 'Pres bal köpüğü', 'Pres hammadde torbası']],
    ['Onay', ['Toplam (kg)', 'Açıklama', 'Yapan', 'Kontrol eden']]] },
  { no: 'ÜRT.FR.007', bolum: 'URT', ad: 'Ayrıştırma Makina Kullanım Formu', alanlar: [
    ['Genel', ['Tarih', 'Vardiya', 'Makineye verilen (kg)', 'Ortalama konveyör hızı (Hz)', 'Balya adedi', 'Kırıcı sıkışma adedi']],
    ['Çalışma satırları', ['Başlangıç', 'Duruş', 'Durma sebebi']],
    ['Onay', ['Formu dolduran', 'Vardiya sorumlusu']]] },
  { no: 'ÜRT.FR.008', bolum: 'URT', ad: 'Ayrıştırma Teslim Formu', alanlar: [
    ['Teslim', ['Tarih', 'Vardiya', 'Gönderen forklift operatörü', 'İş emri', 'LOT', 'Balya adedi', 'Teslim alınan (kg)']],
    ['Onay', ['Teslim alan', 'Karar (kabul / ret)', 'Düzeltme gerekçesi']]] },
  { no: 'ÜRT.FR.009', bolum: 'URT', ad: 'Forklift Günlük Kontrol Formu', alanlar: [
    ['Araç', ['Forklift', 'Takılı kafa (bıçaklı / ataşmanlı)', 'Saat sayacı']],
    ['Kontrol kriterleri (Evet / Hayır)', ['Forklift göz ile kontrol edildi mi? (Vuruk-Ezik-Yağ Kaçağı)', 'Günlük temizlik yapıldı mı?', 'Motor iç kısmı temizliği yapıldı mı?', 'Yakıt, hidrolik, motor yağı, radyatör suyu vb. kaçak var mı?', 'Hidrolik yağ kaçağı var mı?', 'Lastiklerde deformasyon var mı?', 'Göstergeler (yağ basıncı, çalışma saati, yakıt vb.) çalışıyor mu?', 'Çatalların durumu kontrol edildi mi?', "Ataşman'da sorun var mı?", 'Operatör korkuluğu takılı mı?', 'Motor kayışları gözle muayene edildi mi?', 'Hidrolik yağ seviyesi kontrol edildi mi?', 'Motor yağ seviyesi kontrol edildi mi?', 'Forklift tanıtım etiketi mevcut mu?', 'Gaz veya yön kontrol pedalı çalışıyor mu?', 'Ayak freni düzgün çalışıyor mu?', 'Park freni düzgün çalışıyor mu?', 'Direksiyon ve/veya sürüş kumandası düzgün çalışıyor mu?', 'Asansör eğim kumandası çalışıyor mu? (Öne/Arkaya)', 'Yük kaldırma ve indirme düzgün çalışıyor mu?', 'Korna ve ışıklar düzgün çalışıyor mu?', 'Akü şarjı yeterli mi? (Değilse yedek akü takıldı mı?)', 'Akü kabloları ve soketi sağlam mı?']],
    ['Sonuç', ['Notlar', 'Kontrol sonucu (Uygundur / Uygun değildir)', 'Dolduran', 'Onaylayan vardiya amiri']]] },
  { no: 'ÜRT.FR.010', bolum: 'URT', ad: 'Tır İndirme Formu', alanlar: [
    ['İndirme', ['Stok bölgesi', 'LOT', 'Forklift', 'İndirilen balya adedi', 'Dağınık malzeme var mı', 'Bölge tamamlandı mı']],
    ['Onay', ['Operatör', 'Mal kabul son onayı']]] },
  { no: 'ÜRT.FR.011', bolum: 'URT', ad: 'Hammadde Çekim Formu', alanlar: [
    ['Çekim', ['İş emri', 'Kaynak bölge', 'LOT', 'Hedef ayrıştırma hattı', 'Forklift', 'Taşınan balya', 'Dağınık malzeme taşındı mı', 'Dağınık malzemenin tamamı alındı mı']],
    ['Onay', ['Operatör', 'Ayrıştırma teslim onayı']]] },
  { no: 'ÜRT.FR.012', bolum: 'URT', ad: 'Presten Balya Taşıma Formu', alanlar: [
    ['Taşıma', ['Malzeme türü (bal köpüğü / ara şeffaf / renkli)', 'Hedef bölge', 'Forklift', 'Taşınan balya adedi', 'Tartılmış toplam (kg)']],
    ['Onay', ['Operatör']]] },
  { no: 'ÜRT.FR.013', bolum: 'URT', ad: 'Üretime Ara Mamul Taşıma Formu', alanlar: [
    ['Taşıma', ['İş emri', 'Ürün kodu', 'Hedef hat', 'Kaynak bölge', 'Forklift', 'Taşınan balya', 'Tartılmış toplam (kg)']],
    ['Onay', ['Operatör']]] },
  { no: 'ÜRT.FR.014', bolum: 'URT', ad: 'Homojenizasyon Silosu BigBag Dolum Formu', alanlar: [
    ['BigBag satırları (günlük, otomatik)', ['Ürün kodu', 'İş emri numarası', 'Dolum miktarı (kg)', 'Tarih', 'Çuval no', 'Dolumu yapan operatör']],
    ['Onay', ['Formu dolduran', 'Kontrol eden (vardiya amiri / depo şefi)']]] },
  { no: 'ÜRT.FR.015', bolum: 'URT', ad: 'Dolum İstasyonu BigBag Dolum Formu', alanlar: [
    ['BigBag satırları (vardiya, otomatik)', ['Ürün kodu', 'İş emri numarası', 'Dolum miktarı (kg)', 'Tarih', 'Çuval no', 'Ara ürün QR çuvalı', 'Dolumu yapan operatör']],
    ['Onay', ['Formu dolduran', 'Kontrol eden (vardiya amiri / depo şefi)']]] },

  { no: 'HMD.FR.001', bolum: 'HMD', ad: 'Mal Kabul Formu', alanlar: [
    ['Sevkiyat', ['Sipariş no (yurt içi otomatik 1, 2, 3…; yurt dışı elle)', 'Tedarikçi', 'Giriş tarihi', 'Araç plakası', 'Konteyner no', 'Nakliye firması', 'Navlun tipi', 'Menşei', 'Yurt dışı']],
    ['Malzeme', ['Hammadde cinsi', 'Oran', 'Balya adedi', 'Kantar fiş no', 'Net (kg)', 'Stok bölgesi']],
    ['Onay', ['Açıklama', 'Mal kabul kararı']]] },
  { no: 'HMD.FR.002', bolum: 'HMD', ad: 'Stok Sahası Bölge Formu', alanlar: [
    ['Bölge', ['Bölge adı', 'Sabit malzeme türü', 'Aktif / pasif', 'Açıklama']]] },
  { no: 'HMD.FR.003', bolum: 'HMD', ad: 'Tedarikçi Kayıt Formu', alanlar: [
    ['Tedarikçi', ['Firma adı', 'Kısaltma', 'Yurt dışı', 'Aktif / pasif']]] },

  { no: 'DPL.FR.001', bolum: 'DPL', ad: 'Depo Stok Kayıt Formu (CSR/QR)', alanlar: [
    ['Ürün', ['CSR no', 'Ürün kodu', 'Miktar (kg)', 'Üretim tarihi', 'İş emri', 'Hat', 'Kaynak']],
    ['Kalite', ['MFI', 'Nem (%)', 'Back-flush filtre', 'Lazer filtre elek', 'Laboratuvar açıklaması', 'Koku (yok / hafif / var)', 'Gaz (yok / hafif / var)', 'Numune fotoğrafı', 'Laboratuvar analiz görseli']],
    ['Depo', ['BigBag bölgesi', 'Durum', 'Müşteri', 'Satış tarihi', 'Sayım durumu']]] },
  { no: 'DPL.FR.002', bolum: 'DPL', ad: 'BigBag Kayıt / Teslim Formu', alanlar: [
    ['BigBag', ['CSR no', 'Ürün kodu', 'İş emri', 'Operatör', 'KG', 'Depo bölgesi']],
    ['Teslim', ['Teslim alan', 'Teslim zamanı', 'KG düzeltme gerekçesi']]] },
  { no: 'DPL.FR.003', bolum: 'DPL', ad: 'Sevkiyat Listesi', alanlar: [
    ['Sevkiyat', ['Firma', 'Tarih', 'Ürün', 'CSR / BigBag listesi', 'Toplam miktar']]] },
  { no: 'DPL.FR.004', bolum: 'DPL', ad: 'Sevkiyat Formu', alanlar: [
    ['Sevkiyat', ['Firma', 'Sevk adresi', 'Araç plakası', 'Ürün kodu', 'Tarih']],
    ['Ürün satırları', ['Sıra no', 'Ürün', 'İş emri', 'LOT no', 'Üretim / dolum tarihi', 'BigBag no', 'Miktar']],
    ['Araç kontrolü (Uygun / Uygun değil)', SEVKİYAT_KONTROL_MADDELERI],
    ['Onay', ['Açıklamalar', 'Teslim eden (Adı-Soyadı, İmza)', 'Teslim alan (Kurum, Adı-Soyadı, İmza, Kaşe)']]],
    kaynak: () => [anahtarlar(bosSevkiyatFormuOlustur('2027-01-01')), anahtarlar(bosSevkiyatFormuOlustur('2027-01-01').satirlar[0])] },
  { no: 'DPL.FR.005', bolum: 'DPL', ad: 'Depo Günlük İş Emri Formu', alanlar: [
    ['İş emri', ['Tarih', 'Çalışılan hat', 'İş emri no', 'Ürün kodu', 'Açıklama']]] },

  { no: 'ÇEV.FR.001', bolum: 'CEV', ad: 'Arıtma Mekanik Kontrol Formu', alanlar: mekanik.map(([b, l]) => [b, l]) },
  { no: 'ÇEV.FR.002', bolum: 'CEV', ad: 'Arıtma Saatlik Kontrol Formu', alanlar: [...saatlik.map(([b, l]) => [b + ' (2 saatte bir)', l]), ['Dozaj değişikliği nedenleri', dozajNedenleri]] },
  { no: 'ÇEV.FR.003', bolum: 'CEV', ad: 'Arıtma Vardiya Teslim Formu', alanlar: [
    ['Vardiya', ['Tarih', 'Vardiya', 'Teslim eden', 'Teslim alan']],
    ['Çuval sayımı', cuval],
    ['Notlar', ['Açıklama']]] },
  { no: 'ÇEV.FR.004', bolum: 'CEV', ad: 'Arıtma Bakım Formu', alanlar: [['Bakım işleri', aritmaBakim]] },

  { no: 'BKM.FR.001', bolum: 'BKM', ad: 'Arıza Bildirim Formu', alanlar: [
    ['Arıza', ['Ekipman', 'Konum', 'Açıklama', 'Öncelik (Düşük / Normal / Yüksek / Acil)', 'Fotoğraf', 'Bildiren']],
    ['Müdahale', ['Atanan personel', 'Müdahale notu', 'Çözüm açıklaması', 'Kapanış fotoğrafı', 'Kapatan']]] },
  { no: 'BKM.FR.002', bolum: 'BKM', ad: 'Günlük Bakım İşleri Formu', alanlar: [
    ['Bakım işi', ['Bakım tarihi', 'Başlık', 'Açıklama', 'Yapan personel', 'Ekleyen']]] },

  { no: 'YNT.FR.001', bolum: 'YNT', ad: 'Haftalık Vardiya Planı', alanlar: [
    ['Plan', ['Hafta', 'Personel', 'Pazartesi – Pazar (Sabah / Gece / Normal mesai / İzin / Rapor / Tatil)', 'İşlem gerekçesi']]] },
  { no: 'YNT.FR.002', bolum: 'YNT', ad: 'Fazla Mesai Formu', alanlar: [
    ['Fazla mesai', ['Personel', 'Başlangıç', 'Bitiş', 'Gerekçe']]] },
  { no: 'YNT.FR.003', bolum: 'YNT', ad: 'Rol / Yetki Atama Formu', alanlar: [
    ['Atama', ['Kullanıcı', 'Görünen isim', 'Rol', 'Atayan']]] },
  { no: 'YNT.FR.004', bolum: 'YNT', ad: 'İstek / Öneri Başvuru Formu', alanlar: [
    ['Başvuru', ['Başvuru türü', 'Konu', 'Açıklama', 'Başvuran']],
    ['Başvuru türleri', BASVURU_TURLERI.map(t => t.ad)],
    ['Cevap', ['Durum', 'Yönetim cevabı']]] },

  { no: 'İK.FR.004', bolum: 'IK', ad: 'İzin Talep Formu', alanlar: [
    ['Personel', ['Ad Soyad', 'Sicil No', 'Birim/Departman', 'Görevi/Ünvanı', 'İşe Giriş Tarihi', 'Telefon/Dahili', 'E-posta', 'Çalışma Lokasyonu', 'Vekil (İzin Süresince)', 'Vekil İletişim', 'Talep Tarihi']],
    ['İzin Detayları', ['İzin Türü (Yıllık / Ücretsiz / Raporlu (Sağlık) / Mazeret / Doğum / Babalık / Evlilik / Ölüm / Diğer)', 'İzin Başlangıç Tarihi/Saati', 'İzin Bitiş Tarihi/Saati', 'Toplam Süre (gün / saat)', 'Çalışmaya Dönüş Tarihi', 'İzin Gerekçesi / Açıklama', 'İzin Süresince Ulaşılabilecek İletişim Bilgileri', 'Ek/Belge (Sağlık raporu / Resmi evrak / Diğer)']],
    ['Onay', ['1) Yönetici Onayı', '2) Mali ve İdari İşler', '3) Nihai Durum (Onaylandı / Reddedildi / Revize Edilecek)']]] },
  { no: 'İDA.FR.001', bolum: 'IDA', ad: 'Duyuru Formu', alanlar: [
    ['Duyuru', ['Duyuru tarihi', 'Başlık', 'Toplantı/etkinlik tarihi, saati, yeri (varsa)', 'Duyuru metni (maddeler)', 'Yayın bitiş tarihi']],
    ['İmza', ['Kalite Yönetim Sorumlusu', 'Mali ve İdari İşler Müdürü / İş Veren Vekili']]] },
  { no: 'İSG.FR.005', bolum: 'ISG', ad: 'İş Kazası Bildirim Formu', alanlar: [
    ['İşyeri', ['İl', 'Vardiya başlangıç/bitiş saati', 'Adres', 'Unvan', 'Telefon / Faks', 'Kaza sonrası işyeri durumu']],
    ['Sigortalı', ['Ad soyad', 'TC kimlik no', 'İşe giriş tarihi', 'Görevi', 'Ücretli izin gün sayısı', 'Adres / il / ilçe', 'Mesleki eğitim', 'İSG eğitimi', 'Kaza günü işbaşı saati', 'Kazadan sonra ne yaptı', 'İşi bırakma tarihi/saati', 'Genel faaliyet', 'Özel faaliyet', 'Kullandığı araç-gereç', 'Yaralanmaya neden olan olay', 'Yaranın türü', 'Vücuttaki yeri', 'Neden olan araç-gereç']],
    ['Kaza Sonucu', ['İş göremezlik', 'İşgünü kaybı', 'Gerçekleştiği yer', 'Ortam', 'Çalışılan ortam', 'Çalışılan çevre']],
    ['Tıbbi Müdahale', ['Yapıldı mı', 'Yapan kişi', 'Yer / il / ilçe', 'Tarih / saat', 'SGK bildirim tarihi / saati']],
    ['İş Kazası', ['Kişi sayısı', 'İl / ilçe', 'Kaza tarihi / saati', 'Adres', 'Yer / bölüm', 'Sebep açıklama', 'Sebep', 'Sebep olan araç-gereç']],
    ['Şahitler', ['TC', 'Ad soyad', 'E-posta', 'Telefon', 'Adres']]] },
  { no: 'İSG.FR.007', bolum: 'ISG', ad: 'Ramak Kala Olay Bildirim Formu', alanlar: [
    ['A. Bildiren kişi', ['Raporlayan (İsim-İmza)', 'Tarih / Saat', 'Görevi', 'Görgü tanıklarının isimleri', 'Gözlem yapılan bölüm', 'Gözlem yapılan bölümden sorumlu yönetici', 'Ramak kala / olay hakkında açıklama', 'Öneriler']],
    ['B. İSG uzmanı', ['Risk derecelendirme (Düşük-Yeşil / Orta-Sarı / Yüksek-Kırmızı)', 'Acil önleyici faaliyet(ler)', 'Düzeltici/önleyici faaliyetler (No / Aksiyon / Sorumlu / Hedef tarih / Kapanma onayı / Tarih)', 'Araştırma formu gerekli mi (Evet / Hayır)', 'İSG uzmanı (İsim-İmza) / Tarih', 'Sorumlu departman/bölüm yöneticisi (İmza) / Tarih']]] },
  { no: 'İK.FR.048', bolum: 'IK', ad: 'Şikâyet Kayıt Formu', alanlar: [
    ['Şikâyet', ['Şikâyet No', 'Şikâyet Tarihi', 'Şikâyet Sahibi Adı / Soyadı', 'Şikâyetin Konusu', 'Olayın Yeri', 'Şikâyet Nedeni']],
    ['Değerlendirme', ['Yapılacak İşlem (vardiya amiri)', 'Sonuç (İnsan Kaynakları)', 'Onay Tarihi', 'Etik Kurul Onayı']]] },
  { no: 'KYS.FR.006', bolum: 'KYS', ad: 'Uygun Olmayan Malzeme Kontrol Formu', alanlar: [
    ['Bildirim', ['Rapor No (ay/yıl/sıra)', 'Lot Numarası', 'Ürün Kodu', 'Uygunsuzluk Tarihi', 'Uygunsuzluğun Tanımı', 'Tespit Yapılan Bölüm (Giriş Muayene / Ayrıştırma / Üretim / Arıtma / Kurutma / Kesme Soğutma / Son Kontrol)', 'Önerilen Düzeltici Faaliyetler', 'DÖF No', 'Tespit Eden', 'Kalite Yönetim Temsilcisi', 'İlgili Bölüm Yöneticisi']],
    ['Değerlendirme', ['Kabul (olduğu gibi kullan) / Red (zayi) / Şartlı kabul (yeniden işlem / ürün kodu değişikliği)', 'Tarih']],
    ['Kararı Onaylayanlar', ['Operasyon Müdürü', 'Kalite Yönetim Sorumlusu', 'Mali ve İdari İşler Müdürü']]] },
  { no: 'KYS.FR.010', bolum: 'KYS', ad: 'Uygunsuzluk Formu', alanlar: [
    ['Bildirim', ['Uygunsuzluk Rapor No', 'Uygunsuzluk Tarihi', 'Uygunsuzluğun Tespit Edildiği Süreç (Kalite / Üretim / Satın Alma / Bakım ve Yrd. İşletmeler / Çevre ve Atık Yönetimi / Satış / İnsan Kaynakları / Depolama ve Lojistik / İdari İşler / İSG)', 'Uygunsuzluk Tanımı', 'Uygunsuzluğu Tespit Eden', 'Önerilen Düzeltici Faaliyet']],
    ['Değerlendirme', ['Uygunsuzluğun Değerlendirilmesi', 'Sonuç (Kabul / Red / Şartlı Kabul)', 'DÖF Gerekli / DÖF Gereksiz', 'DÖF No']],
    ['İmza', ['Kalite Yönetim Sorumlusu', 'Bölüm Sorumlusu', 'İlgili Bölüm Yöneticisi']]] },
  { no: 'KYS.FR.012', bolum: 'KYS', ad: 'Hammadde Kabul Etiketi', alanlar: [
    ['Etiket (mal kabulden otomatik)', ['Tarih', 'Tedarikçi adı', 'Sipariş no', 'LOT no', 'Balya sayısı', 'Hammadde adı / cinsi', 'Miktar']],
    ['Karar', ['Kabul / Şartlı kabul', 'Açıklama: hammaddenin stok alanındaki bölgesi', 'Onay (kg)']]] },
  { no: 'KYS.FR.014', bolum: 'KYS', ad: 'Numune Gönderim Formu', alanlar: [
    ['Firma', ['Firma bilgisi']],
    ['Numuneler (en fazla 5 ürün)', ['Ürün bilgisi', 'İş emri no', 'BigBag numarası', 'BigBag üretim tarihi', 'BigBag miktarı (kg)', 'Numune sayısı', 'Numune miktarı', 'Fotoğraf']],
    ['Gönderen', ['Açıklama', 'Tarih', 'Formu dolduran kişi']],
    ['Kalite', ['Onay / Düzeltme istendi', 'Onaylayan', 'Not']]] },
  { no: 'KYS.FR.020', bolum: 'KYS', ad: 'Kontrol Onay Formu', alanlar: [
    ['Klasör', ['Klasör Adı', 'Ay/Yıl']],
    ['Kontroller', ['Eksik doküman kontrolü', 'Yazım/doldurma hataları', 'Uygunsuzluk ya da düzeltme gerektiren kayıtlar', 'Formların imza/tarih uygunluğu', 'Doküman bütünlüğü ve dosyalama']],
    ['Sonuç', ['İnceleme Sonucu (Uygun / Uygunsuz)', 'Açıklama (hatalı formlar: tarih / iş emri / not)']],
    ['Kontrol Edenler', ['Kalite Yönetim Sorumlusu', 'Operasyon Müdürü', 'Kontrol Tarihi']]] },
  { no: 'KYS.FR.035', bolum: 'KYS', ad: 'Satın Alınan Malzeme/Ürün Giriş Kontrol Formu', alanlar: [
    ['Giriş', ['Tedarikçi Adı', 'Belge No', 'Teslim Alan', 'Birim (Arıtma / Depo / Bakım / Laboratuvar / Üretim / Ofis)', 'Malzeme Adı', 'Kategori (Ambalaj / Kimyasal / Laboratuvar Sarfı / Yedek Parça / Üretim Sarfı / Kırtasiye / Temizlik / Diğer)', 'SKT (varsa)', 'Seri No (varsa)', 'Depolama (Üretim / Ayrıştırma / Kimyasal / Bakım Depo / Laboratuvar / Ofis Depo)']],
    ['Zorunlu Doküman / Sertifika Kontrolü', ['MSDS/SDS', 'TDS / Teknik Şartname', 'Analiz Sertifikası (COA)', 'CE/EN', 'Gerekli mi / Var mı / No-Tarih / Uygunluk']],
    ['Fiziksel / Görsel Kontrol', ['Ambalaj bütünlüğü', 'Etiketleme', 'Miktar doğrulama', 'Hasar/kırık kontrol', 'Kontaminasyon', 'Doğru ürün', 'Paletleme/istif']],
    ['Karar', ['Kabul / Şartlı kabul / Red', 'Kontrol Eden', 'Onaylayan']]] },
  { no: 'KYS.FR.036', bolum: 'KYS', ad: 'Durum Bildirim ve Değerlendirme Talep Formu', alanlar: [
    ['1. Bildirim Bilgileri', ['Bildirim no', 'Bildirim tarihi', 'Bildiren adı soyadı', 'Görevi / vardiya', 'İlgili personel', 'Birimi / görevi', 'Olay / gözlem tarihi', 'Çalışma alanı / bölüm']],
    ['2. Bildirim Konusu', ['Konu (İSG ve güvenli çalışma / İşyeri hekimi değerlendirmesi / KKD kullanımı / Eğitim ve bilgilendirme ihtiyacı / Görev ve çalışma koşulları / Diğer)', 'İlgili birim (İşyeri hekimi / İSG birimi / İnsan Kaynakları / Birim yönetimi)', 'Öncelik (Rutin / Öncelikli / Acil güvenlik riski)', 'Gözlemlenen durum ve etkisi', 'Talep edilen değerlendirme / geçici tedbir']],
    ['3. Değerlendirme ve Takip', ['Değerlendirme sonucu / planlanan faaliyet', 'Faaliyet sorumlusu', 'Hedef tarih', 'Durum (Açık / Tamamlandı)', 'Kapanış tarihi', 'Değerlendiren', 'Takip eden']]] },
]

// İmza: alanlar + ekrandaki kaynak tanımı. Görsel/yazı değişiklikleri imzayı etkilemez.
export function formImzaVerisi(f) {
  return JSON.stringify({ alanlar: f.alanlar, kaynak: f.kaynak ? f.kaynak() : null })
}

export function formBul(no) { return FORMLAR.find(f => f.no === no) || null }
