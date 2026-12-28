# Uçuş mərhələsi: nə işləyir, nə dəqiq deyil

## Kitabça ilə müqayisə
`npm test` uçuş modelini 172S Information Manual (Rev. 5) cədvəlləri ilə tutuşdurur. Seçilmiş nəticələr (2550 lb):

| Göstərici | Model | Kitabça |
|---|---|---|
| Dəniz səviyyəsində qalxma sürəti | 727 fut/dəq | təxm. 730 |
| 10 000 futda qalxma sürəti | 319 fut/dəq | təxm. 285 |
| Kruiz, 2000 fut, 2400 RPM | 110 KTAS | 110 |
| Kruiz, 8000 fut, tam qaz | 123 KTAS, 2669 RPM | 124, 2700 RPM |
| Sürət itkisi, flap 0 / 30 | 47 / 38 KIAS | 48 / 40 |
| Sürüşmə nisbəti (mühərrik sönülü) | 8,5 : 1 | təxm. 9 : 1 |

15 °C və standart atmosfer üçün bəzi kitabça rəqəmləri cədvəl sətirləri arasında interpolyasiya edilib. Bucaq sürətləri, ətalət və dayanıqlıq əmsalları kitabçada yoxdur; onlar 172 sinfi üçün dərc olunmuş dəyərlərdən götürülüb və sazlanıb.

## Sadələşdirilib və ya yoxdur
- Radio, GPS, NAV göstəriciləri, ADF və KAP 140 avtopilotu hələ işləmir (ekranlar sabitdir).
- Avtomatlar (breaker), ELT, kabin istiliyi, hündürlükölçən və DG tənzimləmə düymələri basılmır.
- Altimetr həmişə standart təzyiqə görə göstərir. Vint-dalğa (spin) modeli təxminidir.
- PAPI yeri, zolaq işıqları, külək göstəricisinin yeri və zolaq rəngləmə detalları ICAO qaydasına görə qoyulub, real hava limanı sxemi ilə yoxlanmayıb (UNVERIFIED).
- Yalnız hava limanlarının ətrafındakı bütün binalar və şəhərin iri binaları 3D-dir. Hündürlüyü xəritədə olmayan binalara təxmini hündürlük verilib.
- Peyk şəkli təxm. 10 m/piksel mənbədəndir, ona görə alçaq uçuşda yer bulanıq görünür.
- Buludlar səma şəklidir, içindən keçmək olmur.
- Orta səviyyəli Windows kompüterində sınanmayıb.
