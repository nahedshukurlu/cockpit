# Tapşırıq, D mərhələsi: qayıdış, qaz və əyləc, xəritə, son yoxlama

## Nə dəyişdi
- Qaz: tam gücə 2,4 saniyə (əvvəl 7,2). Ctrl qazı 1,4 saniyəyə 0-a endirir. Əyləc 0,2 saniyəyə tam tutur. Taksidə sürət təxminən 20 düyünü keçmir.
- "IDLE" sözü ekrandan çıxdı: "Qazı 0-a endir". Sol altdakı göstərici qolun yerini, mühərrikin gücünü və əyləci göstərir, basılan düymə yanır.
- Xəritə: M böyük xəritəni açır, uçuş dayanır. Yerdə paneldə hava limanının xəritəsi var.
- Enişdən sonra "Missiyanı bitirmək üçün" siyahısı, yaşıl xətt, dayanacaqda yaşıl xana. K dayanacağın qarşısına keçirir.
- İstanbul–Bakı qayıdışı: zolaq 06R-dən 34-ə, dayanacaq A02. Sonda iki uçuşun qazancı.

## Yoxlama
Node: 7 dəst, 222 yoxlama, hamısı keçdi. Brauzer: gecə gediş, gecə qayıdış, gündüz qayıdış; robot yalnız ekrandakı düyməni basır.

## Son yoxlamada tapılıb düzəldilən
- `?field=3` ünvanı ilə oyun açılmırdı.
- Panel "Çox alçaqsan, qalx" deyəndə tapşırıq "Belə saxla" deyirdi (enişdə 10–18 saniyə). İndi panel "Bir az alçaqsan, düzəlir" yazır. Testi var.
- Avtomat qaz işləyəndə göstərici "Mühərrik güclənir…" yazırdı.

## Oyun üçün seçilən, real olmayan
- Mühərrik real mühərrikdən təxminən 3 dəfə tez reaksiya verir.
- A02 real hava yolunun ayırdığı dayanacaq deyil: sınananlardan taksi yolları ilə çatılan yeganə dayanacaqdır.
- Qazanc, uçuş vaxtı cədvəli və xəritədəki sahil xətləri oyunun özünündür.
- Təqdimat kartlarının şəkilləri gündüz uçuşunda da gecə şəkilləridir.

Fayllar: `src/nav/drive.js`, `chart.js`, `arrival.js`, `src/world/goal.js`, `test/return.mjs`. Şəkillər: `docs/mission/d-*.jpg`.
