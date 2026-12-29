# A hissəsi: işığın sıçraması və şəklin titrəməsi

Tarix: 29.12.2026. Vəziyyət: təsdiq gözləyir. Sınaq: `test/browser/steady.js` (səhifənin içində işləyir, kadrları qeyri-bərabər vaxtla özü sürür).

## Səbəb: hissələri bir-bir söndürəndə

Dayanan təyyarə, kabin, düzəlişdən əvvəl. Ədəd: ən pis kadrda dəyişən piksellərin payı.

| Söndürülən | Dəyişən piksel |
|---|---|
| heç nə | 87,0 % |
| kölgə | 87,0 % |
| ambient occlusion | 87,0 % |
| bloom | 87,0 % |
| əks olunma | 68,2 % |
| kamera titrəməsi | 86,9 % |
| külək | 87,2 % |
| **dənəvərlik (film grain)** | **9,7 %** |
| **dənəvərlik + külək + kamera titrəməsi** | **1,9 %** |

Günəş oyunda ümumiyyətlə tərpənmir, avtomatik ekspozisiya da yoxdur, ona görə bu iki sıra üçün söndürməyə heç nə yox idi.

## Tapılan səbəblər və düzəlişlər

| Səbəb | Nə görünürdü | Düzəliş |
|---|---|---|
| Dənəvərlik hər kadrda yeni naxış çəkirdi | bütün ekran qaynayırdı | naxış sabitdir və 3,5 dəfə zəifdir |
| Kabin kölgəsi yalnız təyyarə 0,07° dönəndən sonra yenilənirdi | işıq ləkəsi pillə-pillə sıçrayırdı | dönmə olan hər kadrda yenilənir, sahəsi bütöv kölgə pikselinə oturur |
| Yer təyyarənin mövqeyini qabaqlayırdı, bucağını yox | dönəndə və qaçışda xırda titrəmə | mövqe və bucaq birlikdə iki fizika addımı arasında hesablanır |
| Bakıdakı sabit kameralar yerdən fərqli mövqedən hesablanırdı | təyyarə hərəkət edəndə bina titrəyirdi | eyni mövqe |
| Külək dayanan təyyarəni yırğalayırdı | dayanacaqda xırda tərpənmə | əyləcdə dayananda təyyarə tam sabitdir |
| Kamera titrəməsi həmişə açıq idi | qaçışda silkələnmə | menyuda ayar, standart olaraq sönülü |
| Xarici kamera iki tam dövrədən sonra bucağı itirirdi | bir kadrda 25 m sıçrayış | düzəldilib |
| Uzaqda dərinlik dəqiqliyi çatmırdı | terminal divarı və detallar sayrışırdı | tərs dərinlik buferi |
| Kabinin kölgə xəritəsi yerə də düşürdü | apronda yad ləkə | çöl üçün sönülüdür |
| Görünüş dəyişəndə parlaqlıq tədricən sürüşürdü | qısa parlama | parlaqlıq hər görünüşdə sabitdir |
| Gecə apron işığı 0,4 saniyədən bir pillə ilə dəyişirdi | gecə işığın sıçraması | hamar keçid |

## Nəticə

Hər sətir 60 saniyədir (3594 kadr). Kölgənin gecikməsi heç birində 0,0005°-dən çox deyil, parlaqlıq və günəşin istiqaməti dəyişmir.

| Mərhələ | Görünüş | Ən böyük titrəmə, mm | Ən böyük titrəmə, piksel | Nəticə |
|---|---|---|---|---|
| dayanan | kabin | 0,02 | 0,001 | keçdi |
| dayanan | çöl | 0,00 | 0,000 | keçdi |
| taksi | kabin | 0,12 | 0,004 | keçdi |
| taksi | çöl | 3,46 | 0,084 | keçdi |
| qalxış | kabin | 0,93 | 0,046 | keçdi |
| qalxış | çöl | 0,05 | 0,001 | keçdi |
| dönmə | kabin | 0,00 | 0,000 | keçdi |
| dönmə | çöl | 0,51 | 0,027 | keçdi |
| kruiz 16x | kabin | 0,00 | 0,033 | keçdi |
| kruiz 16x | çöl | 0,00 | 0,003 | keçdi |
| eniş, toxunma ilə | kabin | 1,08 | 0,011 | keçdi |
| eniş, toxunma ilə | çöl | 0,05 | 0,001 | keçdi |

Dayanan təyyarə: kabində mühərriklər işləyəndə də, sönülü olanda da 0 % piksel dəyişir. Çöldən mühərriklər sönülü 0 %, işləyəndə 0,1 % (pərlər).

Canlı kadr sürəti (1728×817, orta keyfiyyət): dayanan kabin 112, çöl 122, hava limanı 108, dönmədə kabin 98, çöl 122.

"Titrəmə": istiqaməti kadrdan-kadra tərsinə dönən hərəkət, 16,7 ms-lik kadra gətirilib. Hamar manevr sayılmır.

Titrəyən səthlər (təyyarə kadrda 4 mm irəliləyir, milyonda kəskin dəyişən piksel):

| Yer | Əvvəl | İndi |
|---|---|---|
| yaxınlaşma 3 km | 28,7 | 14,9–17,7 |
| yaxınlaşma 1 km | 26,2 | 7,3 |
| zolaq başı | 22,7 | 4,1 |
| zolaq üstü 300 m | 1,2 | 0,9 |
| uzaqdan 8 km | 5,1 | 2,8 |

## Bilinməli

- Günəş dünyada sabitdir və oyun vaxtı ilə hərəkət etmir. Səma şəkli və hava limanının hazır kölgələri bir günəş mövqeyinə bağlıdır. Hamar hərəkət üçün hər ikisi dəyişməlidir.
- Oyunda 16x hələ yoxdur. Sınaq fizikanı 16 dəfə sürətləndirərək aparılıb (`__s.dbg.warp`), hündürlük təxminən 1000 m.
- Uçuş hələ köhnə yüngül təyyarə fizikası ilədir, ona görə burun əmrlərə A320-dən sürətli reaksiya verir. Bu, titrəmə deyil.
- Xaricdən baxanda mühərrik pərləri fırlandığı üçün bir neçə piksel dəyişir. Mühərriklər sönülü olanda şəkil sabitdir.
