# CSR modülleri

- `Depo/DepoPage.jsx`: Depo ekranının JSX/sunum katmanı ayrıldı. State ve işlem denetleyicisi geçiş aşamasında `App.jsx` içinde.
- `Uretim/UretimPage.jsx`: Üretim ekranı ve kendi form/kayıt akışı bağımsız bileşene taşındı.
- `Bakim/BakimPage.jsx`: Bakım ekranı bağımsız bileşen.
- `Aritma/AritmaPage.jsx`: Kaynak projede henüz işlevsel ekran bulunmadığından placeholder.
- `Ayristirma/AyristirmaPage.jsx`: Kaynak projede bağımsız işlevsel ekran bulunmadığından placeholder. Üretim içindeki ayrıştırma formu Üretim modülünde korunuyor.

Bu, modülerleştirmenin ilk gerçek bileşen ayrımıdır. Depo veri/iş mantığının App'ten çıkarılması ve Arıtma/Ayrıştırma işlevlerinin geliştirilmesi henüz tamamlanmamıştır.
