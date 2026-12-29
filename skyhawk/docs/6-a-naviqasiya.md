# Tapşırıq, A mərhələsi: naviqasiya, istiqamət, məsafə, vaxt, hündürlük

## Nə dəyişdi
- `src/sim/aircraft-data.js`, `physics.js`, `pilot.js`: A320 uçuş modeli (köhnə yüngül təyyarə modeli çıxarıldı). Çəki, ölçü, dart və hədlər dərc olunmuş dəyərlərdir; aerodinamik əmsallar bu sinif üçün tipikdir və testlə tənzimlənib.
- `src/sim/autopilot.js`: avtopilot və avtomatik qaz.
- `src/nav/`: böyük dairə hesabı, marşrut, tapşırıq məntiqi, ekran paneli.
- `src/world/high.js`, `rings.js`: buludlar, uzaq yer, yol halqaları.

## Hesablama
- Bütün istiqamətlər həqiqi şimala görədir. Kabin cihazları maqnit istiqaməti göstərir, ona görə paneldən təxminən 7° fərqlənir.
- Marşrut: zolaq 34-dən qalxış, Sabiha Gökçenə böyük dairə, cənub-şərqdən dönmə, zolaq 06R. Birbaşa məsafə 1748 km, marşrut 1817 km.
- Qalan vaxt = marşrut üzrə qalan yol, indiki sürət (yaxın 40 km) və plan sürəti (qalanı), vaxt sürətinə bölünür.

## Real olmayanlar
- Abşeron xəritəsindən kənardakı yer (82 km-dən uzaq) xəritə deyil, şərti rəsmdir.
- Marşrut nöqtələrinin adları şərtidir, real aeronaviqasiya nöqtələri deyil. Uçuş tarixi və cədvəl oyun üçün seçilib.
- Birbaşa böyük dairə xətti Ermənistanın şimalı üzərindən keçir.

## Yoxlama
`npm test` (sistemlər, uçuş göstəriciləri, klaviatura uçuşu, naviqasiya, geri itələmə). Brauzerdə: `test/browser/mission.js` yalnız ekrandakı tapşırığa baxıb klaviatura hadisələri ilə oynayır, `test/browser/steady.js` titrəməni ölçür.
