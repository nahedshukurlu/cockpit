# A320 uçuş oyunu

Bakı (GYD) – İstanbul Sabiha Gökçen (SAW) gediş-dönüş reysi üzrə oyun. Hazırda **Bakı hava limanı mərhələsi**: A320-nin xarici görünüşü, kabini, sistemləri və Bakı hava limanı hazırdır. Səs və uçuş xüsusiyyətləri hələ köhnə Cessna 172S-dəndir və ayrıca mərhələdə əvəz olunacaq.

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
| 1, 2, 3 | Kapitanın paneli, orta panel və FCU, pedestal |
| 4, 5, 6 | Sol tərəf və sidestick, sağ tərəf, tavan paneli |
| X | Bütün kabin arxadan |
| C, V | Xarici görünüşlər |
| 7, 8, 9 | Yandan, öndən, arxadan |
| Y | Yedək maşını (geri itələmə): çağırmaq və ayırmaq |
| S, W, A, D (maşın qoşulu olanda) | Geri, irəli, quyruq sola, quyruq sağa |
| Enter | Yuxarıdan görünüş / kabin |
| S (menyuda "Asan rejim" seçiləndə, yerdə dayananda) | Maşınsız yavaş geri getmək |
| O, H, M | Bakı hava limanı: havadan, Terminal 1-in önü, apron |
| Shift / Ctrl | Qaz qolları irəli / geri (yerdə revers də) |
| F, R | Flap bir pillə aşağı / yuxarı |
| G, /, J | Təkər (yalnız havada), spoyler, spoyler ARM |
| K | Uçuşu keç və enişə hazırlaş |
| B, N | Əyləc, dayanacaq əyləci |
| I | Hər şeyi avtomatik işə salmaq |
| Sol / sağ düymə, təkər | Kabindəki düymə, qol və fırlanğaclar; sidestick və qollar sürüşdürülür |
| Siçanla sürüşdürmək | Ətrafa baxmaq |
| Təkər | Yaxınlaşdırmaq |
| P | Menyu və fasilə |

## İti peyk şəkli (istəyə bağlı)

Bu qovluqda `.env.local` faylı yaradın və içinə bir sətir yazın: `VITE_ESRI_KEY=açarınız`. Sonra serveri yenidən başladın. Fayl git-ə düşmür, amma açar brauzerdə görünür, ona görə ArcGIS hesabında onu yalnız öz saytınız üçün məhdudlaşdırın. Açar yoxdursa, saxlanmış Sentinel-2 şəkli göstərilir.

## Yayımlamaq

1. `npm run build` əmri `dist/` qovluğunu yaradır.
2. `npm run preview` ilə yoxlayın.
3. `dist/` qovluğunun içini istənilən statik hostinqə yükləyin (Netlify, Cloudflare Pages, GitHub Pages).
4. Kodun lisenziyasına (GPL-2.0-or-later) görə mənbə kodunu da açıq yerləşdirin və oyunda ona link verin.

## Qovluqlar

- `src/cockpit`: A320 kabini: ekranlar, FCU, pedestal, tavan paneli, oturacaqlar (hamısı kodla qurulub)
- `src/aircraft/a320`: A320-nin xarici modeli (kodla qurulub, müvəqqəti)
- `src/scene`: kabin işığı, görüntü emalı
- `public/textures`, `public/hdri`: teksturalar, işıq
- `tools`: teksturaları və dünyanı hazırlayan skriptlər (`convert-ac3d.py` köhnə Cessna modelindən qalıb, işlənmir)
- `docs/stage-1`, `docs/stage-2`: A320 mərhələlərinin şəkilləri; nömrəli sənədlər köhnə Cessna versiyasına aiddir

Kabinin həndəsəsi dəyişəndə `public/textures/deck_light.bin` yenidən hesablanmalıdır (`src/scene/cabinlight.js`, `bake`).

## Uçuş (0.3.0)
`npm run dev`, sonra "Uçuşa başla". `Shift` qaz verir, 55 düyündə `S` burnu qaldırır. Bütün düymələr menyuda yazılıb.

- `npm test`: uçuş modelini kitabça ilə tutuşdurur və klaviatura ilə tam uçuş sınağı keçirir.
- `src/sim/`: fizika, sistemlər, idarəetmə, səs. `src/world/`: relyef, hava limanları, binalar, səma.
- `tools/make-world.py`: `public/world` fayllarını OpenStreetMap, EOX və relyef plitələrindən yaradır.
- `docs/4-ucus-hesabati.md`: nəyin dəqiq, nəyin sadələşdirilmiş olduğu.

## Sabiha Gökçen (LTFJ)

`ltfj.html`: 1–3-cü mərhələ (xəritə, yer səthi və işıqlar, binalar), `Gecə` düyməsi ilə. Hələ oyuna qoşulmayıb. Hesabatlar: `docs/gyd-saw/3-sabiha-gokcen-xerite.md`, `docs/gyd-saw/4-sabiha-gokcen-yer-binalar.md`.

## Tapşırıq: Bakı–İstanbul
Naviqasiya paneli, avtopilot (T), vaxt sürəti (, və .), A320 uçuş modeli: [docs/6-a-naviqasiya.md](docs/6-a-naviqasiya.md). Keçid (K) və Sabiha Gökçənə eniş: [docs/7-b-kecid-ve-enis.md](docs/7-b-kecid-ve-enis.md). Təqdimat, ulduzlar və gecə uçuşu: [docs/8-c-teqdimat-ve-netice.md](docs/8-c-teqdimat-ve-netice.md). Qayıdış, xəritə (M), qaz və əyləc göstəricisi: [docs/9-d-qayidis-ve-yoxlama.md](docs/9-d-qayidis-ve-yoxlama.md).
