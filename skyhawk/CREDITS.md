# Mənbələr və lisenziyalar

## Oyunda istifadə olunan fayllar

| Fayl | Mənbə | Müəllif | Lisenziya |
|---|---|---|---|
| `public/models/exterior.glb`, `cabin.glb`, `pedals.glb`; `public/textures/fuselage*`, `wing*`, `tail*`, `interior*`, `panel_parts*` | [c172p-team/c172p](https://github.com/c172p-team/c172p) (FlightGear). Dəyişdirilib: GLB-yə çevrilib, 172P-yə aid hissələr çıxarılıb, qeydiyyat nişanı və istehsalçı loqosu silinib, rənglər dəyişib | onox, ludomotico, Gilberto Agostinho, Fernando Barbosa, Wayne Bragg, Daniel Dubreuil, Jonathan Redpath, Tuomas Kuosmanen, Anders Gidenstam, Waldo Kitty, Jonathan Schellhase, Horacio, D-ECHO, Jarl Arntzen, Benedikt Hallinger; pərvanə: Syd Adams, Heiko Schulz | GPL-2.0 |
| `public/hdri/airfield_*` | [Derelict Airfield 01](https://polyhaven.com/a/derelict_airfield_01) | Poly Haven | CC0 |
| `public/textures/leather_white_*` | [Leather White](https://polyhaven.com/a/leather_white) | Poly Haven | CC0 |
| `public/textures/dirty_carpet_*` | [Dirty Carpet](https://polyhaven.com/a/dirty_carpet) | Poly Haven | CC0 |
| Arimo, Roboto Condensed şriftləri | Fontsource | Steve Matteson; Christian Robertson | OFL / Apache-2.0, paketlərin öz lisenziya fayllarına baxın |
| three.js, three-mesh-bvh, Vite, glTF Transform | npm | müvafiq müəlliflər | MIT |

Panel, cihazlar, radiolar, sükanlar, oturacaqlar, pedestal və kompas bu layihə üçün sıfırdan yazılıb.

FlightGear hissələri GPL-2.0 olduğuna görə oyun yayımlananda mənbə kodu da açıq verilməlidir. Oyun gələcəkdə satılsa və ya qapalı olsa, bu fayllar əvəz edilməlidir. Onlar yalnız `src/aircraft/aircraft.js` vasitəsilə yüklənir.

## Yalnız baxış üçün istifadə olunan fotolar (layihəyə daxil edilməyib)

- "Cessna 172 SP - I-ACVD cockpit", _ Night Flier _, CC BY-NC-SA 2.0
- "Cockpit Cessna 172", flightlog, CC BY 2.0
- "Yosemite", Mot the barber, CC BY 2.0
- Wikimedia Commons: "FTDI2.JPG", "Cessna 172SP G1000 05.jpg", CC BY-SA 3.0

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
