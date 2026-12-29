# Mənbələr və lisenziyalar

## Oyunda istifadə olunan fayllar

| Fayl | Mənbə | Müəllif | Lisenziya |
|---|---|---|---|
| `public/hdri/airfield_*` | [Derelict Airfield 01](https://polyhaven.com/a/derelict_airfield_01) | Poly Haven | CC0 |
| Arimo, Roboto Condensed şriftləri | Fontsource | Steve Matteson; Christian Robertson | OFL / Apache-2.0, paketlərin öz lisenziya fayllarına baxın |
| three.js, three-mesh-bvh, Vite, glTF Transform | npm | müvafiq müəlliflər | MIT |

A320-nin xarici modeli və "Simurq Hava Yolları" livreyası bu layihə üçün sıfırdan yazılıb; aviaşirkət uydurmadır.

A320 kabini (panel, ekranlar, FCU, pedestal, tavan paneli, oturacaqlar) bu layihə üçün sıfırdan yazılıb.

FlightGear-dən götürülmüş 3D modellər və teksturalar silinib. Layihənin öz kodu GPL-2.0-or-later ilə yayımlanıb; oyun yayımlananda mənbə kodu da açıq verilməlidir.

## Yalnız baxış üçün istifadə olunan fotolar (layihəyə daxil edilməyib)

- "Cessna 172 SP - I-ACVD cockpit", _ Night Flier _, CC BY-NC-SA 2.0
- "Cockpit Cessna 172", flightlog, CC BY 2.0
- "Yosemite", Mot the barber, CC BY 2.0
- Wikimedia Commons: "FTDI2.JPG", "Cessna 172SP G1000 05.jpg", CC BY-SA 3.0

- Wikimedia Commons: "GYD (2).jpg", Anar Aliyev (PR at Azerbaijan Airlines), CC BY-SA 4.0
- Wikimedia Commons: "Gyd plan.jpg", Azad.ism, CC BY-SA 4.0
- Wikimedia Commons: "Heydar Aliyev Aeropuerto- Baku (Azerbaiyán).png", IsaMCRosado1, CC BY-SA 4.0
- Wikimedia Commons: "Heydar Aliyev International Airport. Domestic terminal at night.jpg", Ds02006 (talk), Public domain
- Wikimedia Commons: "Reflection in Contemporary Building - Baku - Azerbaijan (17713668030).jpg", Adam Jones from Kelowna, BC, Canada, CC BY-SA 2.0
- Wikimedia Commons: "Scenary from Baku International Airport.jpg", MirfayzbekAbdullayev, CC0
- Wikimedia Commons: "Taxi in Baku Airport.jpg", Xoqoni Said, CC0
- Wikimedia Commons: "Terminal 1 (Baku airport).jpg", Xoqoni Said, CC0
- Wikimedia Commons: "Terminal 2 (Baku airport).jpg", Xoqoni Said, CC0

Ölçü və düzülüş mənbəyi: Cessna 172S Information Manual, Rev. 5 (yalnız arayış, layihəyə daxil edilməyib).

## Uçuş dünyası (0.3.0)

| Nə | Mənbə | Müəllif | Lisenziya |
|---|---|---|---|
| Zolaqlar, taksi yolları, binalar, yollar, ağaclıqlar (`public/world/*.json`, `trees.bin`) | openstreetmap.org, Overpass API, 28.12.2026 | © OpenStreetMap iştirakçıları | ODbL 1.0. Bu fayllar törəmə verilənlər bazasıdır və eyni lisenziya ilə paylaşılır |
| Peyk şəkli (`sat_*.webp`) | EOxCloudless, 2016 təbəqəsi, cloudless.eox.at | EOX IT Services GmbH (dəyişdirilmiş Copernicus Sentinel 2016 məlumatı) | CC BY 4.0. Rəng və kəskinlik dəyişdirilib |
| Relyef (`height*.bin`) | AWS Terrain Tiles (Terrarium), registry.opendata.aws/terrain-tiles | Tilezen/Mapzen; SRTM, GMTED2010, ETOPO1 və b. | Açıq məlumat, mənbə göstərilməklə |
| Səma `kloofendal_48d_partly_cloudy_puresky` (`sky_4k.jpg`, `sky_env.hdr`) | polyhaven.com | Poly Haven | CC0 |
| Yer teksturaları `asphalt_02`, `concrete_floor_worn_001`, `dry_ground_01`, `sparse_grass` | polyhaven.com | Poly Haven | CC0 |
| Uçuş modeli, sistemlər, səs | bu layihə (səs tam sintezdir, yazı istifadə olunmayıb) | | GPL-2.0-or-later |

0.2.0 versiyasındakı aerodrom panoraması artıq istifadə olunmur və silinib.

## Bakı hava limanı

- `public/world/ubbb.json`: © OpenStreetMap iştirakçıları, ODbL 1.0 (`tools/make-airport.mjs` ilə yaradılır, xam məlumat `docs/gyd-saw/data`). Törəmə verilənlər bazasıdır, eyni lisenziya ilə paylaşılır.
- Zolaq astanalarının hündürlüyü: OurAirports (ictimai mülkiyyət).
- Binalar, texnika və dayanan təyyarələr bu layihə üçün kodla qurulub. TURAC AIR, NARJET, ULDUZ və YEL KARGO uydurma livreyalardır.
- İstəyə bağlı peyk axını: Esri World Imagery. Yalnız yaddaşda saxlanır, fayla yazılmır, mənbə ekranda göstərilir.
- `public/world/ltfj.json`: © OpenStreetMap iştirakçıları, ODbL 1.0 (`tools/make-ltfj.mjs` ilə yaradılır). Faktlar DHMİ AIP Türkiyə, AD 2 LTFJ sənədindəndir; xəritənin özü layihəyə daxil edilməyib.
- `public/world/ltfj_sat.webp`: dəyişdirilmiş Copernicus Sentinel məlumatı 2026 (Sentinel-2, 05.09.2026, `tools/make-ltfj-sat.mjs`).
- `public/world/ltfj_land.json`: © OpenStreetMap iştirakçıları, ODbL 1.0 (`tools/make-ltfj.mjs`).
- `public/world/ltfj_h.bin`: AWS Terrain Tiles (Terrarium; Tilezen/Mapzen, SRTM və b.) və DHMİ AIP hündürlükləri (`tools/make-ltfj-ground.mjs`).
- LTFJ binaları kodla qurulub. Fotolar yalnız istinad üçün baxılıb, siyahı `docs/gyd-saw/4-sabiha-gokcen-yer-binalar.md` faylındadır.
