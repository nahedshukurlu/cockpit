# Skyhawk 172S

Cessna 172S (analoq panel) kabinə simulyatoru. Hazırda **mərhələ 2**: statik kabin və xarici görünüş, uçuş yoxdur.

Bu, əyləncə üçün oyundur, real uçuş təlimi üçün deyil.

## İşə salmaq

1. [Node.js](https://nodejs.org) 22 və ya daha yeni versiyanı quraşdırın.
2. Terminalda bu qovluğa keçin: `cd skyhawk`
3. İlk dəfə: `npm install`
4. `npm run dev`, sonra brauzerdə http://localhost:5173 açın.

`index.html`-i birbaşa iki kliklə açmaq işləmir, server lazımdır.

## İdarə

| Düymə | Funksiya |
|---|---|
| 0 | Pilot görünüşü |
| 1, 2, 3 | Panel, radiolar, alt panel |
| 4, 5, 6 | Sol pəncərə, sağ pəncərə, salon |
| C, V | Xarici görünüşlər |
| Siçanla sürüşdürmək | Ətrafa baxmaq |
| Təkər | Yaxınlaşdırmaq |
| H | Menyunu gizlətmək / göstərmək |

## Yayımlamaq

1. `npm run build` əmri `dist/` qovluğunu yaradır.
2. `npm run preview` ilə yoxlayın.
3. `dist/` qovluğunun içini istənilən statik hostinqə yükləyin (Netlify, Cloudflare Pages, GitHub Pages).
4. Modelin lisenziyasına (GPL-2.0) görə mənbə kodunu da açıq yerləşdirin və oyunda ona link verin.

## Qovluqlar

- `src/cockpit`: panel, cihazlar, radiolar, düymələr
- `src/aircraft`: gövdə, sükan, oturacaqlar
- `src/scene`: kabin işığı, görüntü emalı
- `public/models`, `public/textures`, `public/hdri`: modellər, teksturalar, işıq
- `tools`: FlightGear modelini və teksturaları hazırlayan skriptlər
- `docs`: nəzarət cədvəli, müqayisə və çatışmayanlar

Kabinin həndəsəsi dəyişəndə `public/textures/cabin_light.bin` yenidən hesablanmalıdır (`src/scene/cabinlight.js`, `bake`).

## Uçuş (0.3.0)
`npm run dev`, sonra "Uçuşa başla". `Shift` qaz verir, 55 düyündə `S` burnu qaldırır. Bütün düymələr menyuda yazılıb.

- `npm test`: uçuş modelini kitabça ilə tutuşdurur və klaviatura ilə tam uçuş sınağı keçirir.
- `src/sim/`: fizika, sistemlər, idarəetmə, səs. `src/world/`: relyef, hava limanları, binalar, səma.
- `tools/make-world.py`: `public/world` fayllarını OpenStreetMap, EOX və relyef plitələrindən yaradır.
- `docs/4-ucus-hesabati.md`: nəyin dəqiq, nəyin sadələşdirilmiş olduğu.
