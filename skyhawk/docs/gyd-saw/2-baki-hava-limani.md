# 2-ci mərhələ: Bakı hava limanı (UBBB)

Tarix: 29.12.2026. Vəziyyət: təsdiq gözləyir. Şəkillər: `docs/gyd-saw/baku/`.

İstifadəçi fotosu gəlmədiyi üçün müqayisə Wikimedia Commons-un açıq lisenziyalı fotoları ilə aparılıb (siyahı `CREDITS.md`-də). Fotolar oyuna daxil edilməyib.

## Nə haradan götürülüb

| Nə | Mənbə | Etibarlılıq |
|---|---|---|
| Zolaq astanaları | tapşırıqdakı koordinatlar, peyk şəklindəki boya ilə yoxlanıb | yaxşı |
| Astana hündürlükləri (16: −4 m, 34: −7 m, 17: +3 m, 35: −4 m) | OurAirports | rəsmi AIP deyil |
| Taksi yolları, apronlar, dayanacaqlar və nömrələri, telekörpülər, bina konturları, yollar, avtodayanacaqlar | OpenStreetMap | yaxşı, rəsmi xəritə ilə tutuşdurulmayıb |
| Qüllənin yeri | OSM bina 424764011, peyk şəkli və hava limanının planı üst-üstə düşür | yaxşı |
| Qüllənin hündürlüyü 65 m | president.az | yaxşı |
| T1, T2 və digər binaların hündürlüyü | fotolardan ölçülüb | təxmini, bir neçə metr səhv ola bilər |
| Günəş | hesablanıb: 20 aprel, yerli vaxt 10:20 (hündürlük 47,8°, azimut 124°) | yaxşı, hələ yalnız bu an |

## Foto ilə fərqlər

- **Terminal 1**: forma, ağ dam, altıbucaqlı fənərlər, əyilən yaşıl şüşə və giriş günbəzləri var. Fotoda şüşə qövs boyunca daha canlı əks verir, içəridə ağ polad dirəklər görünür; oyunda içəri sadə mərtəbələrdir. Giriş örtüyünün qanad forması təxminidir. Damdakı fənərlərin yeri peyk şəklindən gözlə götürülüb.
- **Terminal 2**: altıbucaqlı plan, üç pilləli günbəz, qara tor fasad var. Fotodakı torun naxışı daha incə və mürəkkəbdir. Avtomobil estakadası düz yol kimi çəkilib, yuxarı qaldırılmayıb.
- **Qüllə**: forma və yer uyğundur, fasad detalları sadədir.
- **Apron**: fotoda beton daha köhnə, çatlı və yamaqlıdır.
- **Maşınlar və texnika**: yaxından sadə görünür.
- **Ağaclar**: hamısı eyni tipdir, sərv və şam ayrılmayıb.

## Təsdiqlənməyən və ya hələ dəqiq olmayan

- Azərbaycanın rəsmi AIP xəritələri açıq tapılmayıb. Gözləmə nöqtələri zolaq oxundan 90 m-də (ICAO minimumu) hesablanıb, real yerləri fərqli ola bilər. Lövhələrin yeri də belədir.
- İşıqlandırma dirəklərinin yeri fotolardan təxmin edilib.
- Taksi yollarının eni OSM-də yoxdur, 23 m götürülüb.
- Bəzi dayanacaqlarda təyyarənin burnunun hansı tərəfə baxdığı xəritədə göstərilmir, terminala doğru götürülüb.
- Zolaq ətrafında saxlanmış peyk şəkli 10 m dəqiqliklidir. Esri açarı ilə iti görüntü axınla gəlir, amma real açarla sınanmayıb.
- Yaxınlaşma işıqları sadədir, dirəksizdir.

## Yoxlamalar

- `npm test`: 0 xəta. Yığma xətasızdır.
- Hər iki zolaq boyunca 5 m addımla ölçülən qabarma: 0,0 mm (hamar və düz).
- Təyyarə A02 dayanacağında 6 saniyə fizika ilə işlədi: toqquşma və sürüşmə yoxdur.
- Medium keyfiyyət, 1890×927, Apple M5: bütün görünüşlərdə təxminən 120 kadr/s. Orta səviyyəli Windows kompüterində ölçülməyib.
- Şəkil axını başqa açıq mənbə ilə (EOX) sınanıb: işləyir. Mənbə bağlı olanda mesaj çıxır və saxlanmış şəkil qalır.
