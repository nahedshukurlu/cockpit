# Tapşırıq, B mərhələsi: keçid və enişə hazırlıq

## Necə işləyir
- Keçid (K): 3 000 futdan yuxarı, sabit yüksəliş, təkər və flap yığılı olanda təklif olunur. Şərt çatmırsa, səbəbi yazılır. 3-2-1, sonra təxminən 18 saniyəlik keçid; Space qısaldır. Sabiha Gökçən hazır olmayınca keçid bitmir.
- Keçməyən oyunçu son düz xəttə çatanda eyni səhnəyə qısa keçidlə düşür.
- Enişə hazırlıq: 7,2 km, 1 460 fut, 190 düyün, avtopilot. Toxunmaya 2 dəqiqədən az qalır (testlərdə 1:31–1:56, 16 düyün qarşı küləklə birlikdə). Yandan görünüş, "Enişə başla", 3-2-1, 9 addım.
- 500 futdan aşağı eniş təhlükəlidirsə, səbəb yazılır və "Yenidən cəhd et" hazırlığın əvvəlinə qaytarır.
- Düymələr: K keçid, / spoyler (əvvəl K idi).

## Fayllar
- `src/nav/landing.js` addımlar və hədlər, `arrival.js` başlanğıc vəziyyəti, `taxi.js` dayanacağa yol, `film.js` keçid, `brief.js` ekranlar.
- `src/ltfj/place.js` iki hava limanını dəyişir, `around.js` sahil və uzaq yer.

## Təsdiqlənməyənlər və şərtilər
- Hava limanından təxminən 10 km kənarda yer və sahil xətti təxmini rəsmdir.
- Dayanacaq 813, uçuş vaxtı və bəzi eniş hədləri oyun üçün seçilib.
- Keçiddə yanacaq hesabı modeldir: tam uçuşla fərqi 2,5 % (5 199 və 5 074 kq).

## Yoxlama
`npm test`, o cümlədən `test/landing.mjs`. Brauzerdə `test/browser/mission.js`.
