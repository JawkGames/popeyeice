# Popeye Ice — notlar

## Kontroller
- Dokunmatik: solda yön tablası (basılı tut, parmağı kaydırarak yön değiştir), sağda büyük itme düğmesi.
- Klavye (test): oklar / WASD, Boşluk Z X J K Enter it, P / Esc duraklat, O tam ekran.

## Kurallar
- Oyun alanı 17x11 hücre, çevresi liman duvarı. Popeye hücreden hücreye yürür; bloğa doğru basınca ona döner.
- İt: önündeki blok, önü boşsa `C.slide` (13 hücre/sn) hızla bir engele çarpana kadar kayar; yolundaki düşmanlar ezilir. Önü doluysa blok kırılır (`C.breakT`). Ispanak bloğu kırılmaz, yalnız kayar.
- Yumurtalı blok: içinde donmuş korsan ya da martı vardır; bölüm başında `C.intro` boyunca silüeti yanıp söner. Kırılırsa düşman da yok olur (+500). Sahadaki düşman `stageInfo().active`'den azsa en uzak yumurtalı bloklardan biri çatlar, düşman çıkar (`C.hatchT` boyunca zararsız, iki çıkış arası `C.hatchGap`).
- Duvar: kenardayken duvara doğru itince duvar sarsılır, o duvara değen düşmanlar `stunTime(stage)` sn sersemler. Sersem düşmana dokunmak onu nakavt eder (+100); kayan blok da ezer.
- Ispanak çizgisi: üç ıspanak bloğu bir satır ya da sütunda yan yana gelince (bölümde bir kez) 10000 (biri duvar kenarındaysa 5000) + tüm düşmanlar `C.lineStun` sn sersemler.
- Korsan, 3. bölümden sonra Popeye'ye yol bulamazsa önündeki buz bloğunu `C.chewT` sn kemirip kırabilir (yumurtalı / ıspanak bloğunu değil). Martılar 4. bölümden sonra gelir, `C.gullK` kat hızlıdır, kemirmez.
- `C.angryAt` sn sonra düşmanlar kızarır ve `C.angryK` kat hızlanır.
- Ölünce labirent aynen kalır; Popeye düşmanlardan uzak boş bir hücrede `C.graceT` sn dokunulmaz doğar. Duraklat menüsünde "bölümü baştan başlat" (−1 can). Oyun bittiğinde bir kez reklamla devam (1 can, aynı labirent).
- Her `C.lifeEvery` (30000) puanda +1 can (en çok 9).
- Bölümler sonsuz, `makeLevel(stage)` ile tohumlu üretilir (aynı numara = aynı labirent). Bölüm seçiminde açılmış bölümler.

## Zorluk (logic.js `stageInfo`, config.js `enemySpeed`)
| Bölüm | Toplam düşman | Sahada | Martı | Kemirme |
|---|---|---|---|---|
| 1 | 4 | 2 | yok | yok |
| 3 | 5 | 2 | yok | var |
| 4 | 5 | 3 | %15 | var |
| 7 | 7 | 4 | %30 | var |
| 15+ | 11 | 4 | %50 | en çok |
Düşman hızı Popeye'nin %52'si + bölüm başına %1.4 (en çok %92).

## Puanlar (config.js `C.scores`)
| Olay | Puan |
|---|---|
| Kayan blokla ezme (aynı itişte 1 / 2 / 3 / 4) | 400 / 1600 / 3200 / 6400 |
| Yumurtalı bloğu kırma | 500 |
| Sersem düşmanı nakavt | 100 |
| Buz kırma | 30 |
| Ispanak çizgisi | 10000 (kenarda 5000) |
| Zaman bonusu (≤30 / 45 / 60 / 80 / 100 sn) | 5000 / 2000 / 1000 / 500 / 100 |

## AdMob
Ana yayıncı hesabı (pub-7983529419004158).
| Birim | Kimlik |
|---|---|
| Uygulama | ca-app-pub-7983529419004158~5869648899 |
| Geçiş | ca-app-pub-7983529419004158/7482113466 |
| Ödüllü | ca-app-pub-7983529419004158/9934208952 |
| Ödüllü geçiş | ca-app-pub-7983529419004158/6799587180 |

## Sürüm geçmişi
- v0.03 (2026-12-26): tarayıcıda (raw.githack) ana ekranda kalma düzeltildi: test sunucusu görselleri başka kökenden verdiği için tuval kirleniyor, sahne açılmıyordu; sprite sayfaları artık CORS ile (`crossOrigin`) yükleniyor.
- v0.02: AdMob gerçek kimlikleri (ana hesap).
- v0.01: ilk sürüm. Oyun mantığı Node'da sahte Phaser ve botla denendi; tarayıcıda oynanarak denenmedi.
