# Çatışmayan fayllar

Layihə qovluğunda, Desktop, Downloads və Documents-də model, foto və POH axtardım: heç nə tapılmadı.
**2-ci mərhələ üçün A və B mütləqdir.**

## A. Təyyarə modeli (GLB / glTF; FBX və ya BLEND də olar)

Alarkən yoxlayın:
- [ ] Məhz **172S** (və ya 172R): enjeksiyonlu, **carb heat yoxdur**. 172P/N/M və 1958–1976 modelləri uyğun deyil
- [ ] Panel **analoq six-pack**-dir, G1000 deyil
- [ ] **Həm xarici, həm tam daxili** var: panel, pedestal, oturacaqlar, tavan, qapıların içi
- [ ] Ayrı obyektlər: əqrəblər, throttle, mixture, flap dəstəyi, hər toggle, magneto, trim, yoke, pedallar, fuel selector, qapılar, eleron, flap, elevator, rudder, trim tab, pərvanə, təkərlər
- [ ] **PBR teksturalar**: base color, normal, roughness, metalness; kabina üçün ən azı 4K
- [ ] Panel yazıları yaxından oxunur (satıcıdan panelin yaxın render şəklini istəyin)
- [ ] UV açılıb; təxminən 150–500 min üçbucaq
- [ ] Lisenziya **oyunda / veb-də yayımlamağa** icazə verir. "Editorial" lisenziya **olmaz**. Brauzer oyununda GLB faylını istifadəçi endirə bilir: lisenziyanın buna icazəsini satıcıdan yazılı soruşun

Axtarış sözləri: `Cessna 172S interior PBR`, `172SP steam gauge cockpit`, `C172 analog cockpit game ready`.

### Baxdığım variantlar

| Variant | Nəticə |
|---|---|
| CGTrader / TurboSquid, 1958 / 1967 / 1976 modelləri | Yanlış nəsil |
| CGTrader "Low poly Cessna 172 with interiors" | G1000 panel, low-poly: uyğun deyil |
| CGTrader "Angkasa Aviation Academy" 172 | glTF və PBR göstərilir; kabina və analoq panel barədə məlumat yoxdur. Yalnız axtarış nəticəsinə baxmışam: satıcıdan soruşmaq lazımdır |
| **FlightGear c172p** (GPL-2.0, pulsuz) | Fayllarını yoxladım, aşağıda |

### FlightGear c172p: hissələrin yoxlanışı

- **172P-dir, 172S deyil**: carb heat və primer var, panel düzülüşü fərqlidir. Repozitoriyadakı `c172sp-panel` isə G1000 panelidir.
- Ayrı obyektlərdir: throttle, mixture, master, avionics, beacon / landing / nav / strobe / taxi / pitot açarları, avtomatlar, trim, fuel selector (4 mövqe obyekti), parking brake, qapılar, pəncərə kilidləri, günlüklər, elevator, rudder, pərvanə. Cihazlar, yoke və pedallar ayrıca fayllardadır, o cümlədən KX 165, KR 87, KT 76A, KAP 140.
- Yenidən qurulmalıdır: əsas panel, sol aşağı açar paneli, cüt mühərrik cihazları, annunciator, flap lövhəsi, KMA 26, KT 76C, KLN 89, Davtron saatı.
- Baxdığım üç əsas modeldə (`c172p-interior`, `c172sp-interior`, `c172-common`) səth başına yalnız bir rəng teksturası var. Normal / roughness / metalness xəritələrini biz hazırlamalı olarıq.
- **GPL-2.0**: ondan törəmə model də GPL ilə, mənbəyi ilə yayımlanmalıdır; bunun oyunun qalan hissəsinə təsiri hüquqi sualdır. Qapalı və ya satılan oyun planlaşdırırsınızsa, istifadə etməyin.

## B. Fotolar (öz çəkdiyiniz və ya istifadəsinə icazəniz olan)

Eyni təyyarədən, mümkünsə buludlu gün işığında, flaşsız, ən azı 12 MP:
1. Sol oturacaqdan, göz səviyyəsində, düz irəli
2. Bütün panel tam qarşıdan (düz perspektiv)
3. Yaxın plan: six-pack; sol 4 cihaz + saat; annunciator
4. Yaxın plan: sol aşağı açar paneli (**bütün yazılar oxunsun**); avionics avtomatları
5. Yaxın plan: radio rack (autopilot daxil olmaqla)
6. Throttle, mixture, flap lövhəsi, dimmerlər; pedestal; fuel selector və shutoff
7. Yoke, pedallar, parking brake
8. Oturacaqlar, qapı içi, tavan, kompas, glareshield
9. Gecə, panel işıqları yanılı
10. Xaricdən: 4 tərəf, təkərlər, pərvanə, qanad altı

## C. Qərarlar

1. **POH: qərar verilib.** Sizdə nüsxə yoxdur, ona görə Information Manual Rev. 5 (172SPHUS05) əsas mənbədir
2. **Yayım: hələlik pulsuz.** Sonra dəyişə bilər, ona görə GPL hissələr ayrıca fayllarda saxlanmalı və əvəz edilə bilən olmalıdır
3. **Avadanlıq: ilkin seçim, təsdiq gözləyir.** 172S8704–9490 arası, ikihissəli avionics master, iki KX 155A, KLN 94, KAP 140 iki oxlu. Fotolar başqa variant göstərsə, dəyişəcək
4. **Model: FlightGear c172p** (GPL-2.0) gövdə və kabin üçün; panel, cihazlar, sükan, oturacaqlar özümüzündür

## D. Sonra lazım olacaq, özüm tapa bilərəm

CC0 HDRI və yer teksturaları (məsələn, Poly Haven, ambientCG), səslər (hər biri CREDITS-ə yazılacaq).

## Faylları hara qoymalı

```
skyhawk/reference/model/    model + lisenziya faylı
skyhawk/reference/photos/   fotolar
skyhawk/reference/poh/      kitabça
```
