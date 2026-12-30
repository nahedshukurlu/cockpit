# Sabiha Gökçen (LTFJ), 1-ci mərhələ: yastı xəritə

Tarix: 29.12.2026. Vəziyyət: təsdiq gözləyir. Səhifə: `ltfj.html`. Şəkillər: `docs/gyd-saw/ltfj/1-*.jpg`.

## Mənbələr

| Nə | Mənbə |
|---|---|
| Zolaq astanaları, ölçü, hündürlük, maillik, PAPI bucağı, taksi yollarının eni, apron hündürlükləri, dayanacaq siyahısı | DHMİ AIP, AD 2 LTFJ mətni, ADC xəritəsi (29.10.2026), PRKG xəritəsi (09.07.2026) |
| Taksi xətləri, apron, bina və körpü konturları, dayanacaqların çoxu | OpenStreetMap, 28.12.2026 |
| 71 dayanacaq xətti (Apron 7, 8, GA, 41, 501–508) və 4 Pegasus anqar konturu | PRKG xəritəsindən ölçülüb, OSM-də yoxdur |
| Peyk şəkli | Sentinel-2, 05.09.2026, 10 m/piksel |

## Yoxlamalar

- AIP astanalarından hesablanan uzunluq: 2999,8 m və 3539,6 m (AIP: 3000 və 3540). Həqiqi istiqamət 64,1° (AIP: 64,10°).
- AIP mailliklərindən hesablanan son hündürlük: 92,8 m və 94,0 m (AIP: 92,7 və 94,0).
- OSM zolaq xətləri AIP oxundan ən çoxu 1,0 m kənardadır.
- Peyk şəklində zolaq oxu AIP oxundan orta hesabla 1,4 m (06L/24R) və 1,2 m (06R/24L) fərqlənir.
- PRKG xəritəsi OSM taksi xətlərinə oturdulub: istifadə olunan nöqtələrdə median 3,0 m, 90 %-i 7,4 m daxilində. 10 m-dən uzaq nöqtələr oturtmaya daxil edilməyib.
- Yeni qüllə: PRKG xəritəsində 4 nömrəli "ATC TWR" işarəsi Apron 6-nın qərbindəki binaların arasındadır, OSM-də 91 m-lik yeni qüllə də oradadır. İşləyən qüllə kimi bu götürülür.
- 120 kadr/s, 1728×873, Apple M5, beş görünüşün hamısında.

## Təsdiqlənməyənlər

- Dayanacaq 103–114 və 54A yalnız OSM-dədir. AIP-də Apron 5-də onların yerində 501–508 var. Xəritədə hər ikisi göstərilir.
- C5, C6, F4, L3, L4 taksi yolları AIP-də var, OSM-də ayrıca xətti yoxdur. Çəkilməyib.
- L1 və L2 adları xəritədəki yazıya ən yaxın OSM xəttinə verilib (16 və 31 m).
- OSM-dəki "L" və "M" adları AIP-də yoxdur (AIP: L1–L4, M1–M4).
- 58 taksi xəttinin eni məlum deyil: 56-sı adsızdır, 2-si "L" və "M". Yalnız ox xətti çəkilib.
- 154 nömrəsiz dayanacaq xətti (OSM) nazik xətlə göstərilir.
- 30 gözləmə nöqtəsi yalnız OSM-dəndir, AIP ilə bir-bir tutuşdurulmayıb.
- Dayanacaqda burnun dəqiq dayanma nöqtəsi heç bir mənbədə yoxdur.
- Bina konturları (Pegasus anqarları istisna) OSM-dəndir, hündürlüklərin çoxu yoxdur.

## Reallıqdan qalan fərqlər

- Hər şey yastıdır, səviyyə 90 m-dir. Real maillik 2-ci mərhələdədir.
- Səth toxuması, nişanlar, işıqlar, həcmli binalar və relyef yoxdur.
- 10 m-lik peyk şəkli zolaq və apron üçün yetərlidir, ayrı-ayrı dayanacaqları yoxlamaq üçün yox. `.env.local` faylında `VITE_ESRI_KEY` olsa, iti şəkil axınla gəlir. Axın başqa açıq mənbə ilə sınanıb, real Esri açarı ilə yox.
- Peyk şəkli 10×10 km-dir, ondan kənar boş rəngdir.
- Kokpitdə maqnit meyli Bakınınkıdır (7°), LTFJ üçün 6,1° olmalıdır.
