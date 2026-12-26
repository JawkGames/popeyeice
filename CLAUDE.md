# Popeye Ice

JawkGames/popeyeice, ana dal main. Klasik buz bloğu itme labirent oyunu (özgün bölüm, isim ve görseller): Popeye kuzey denizinde buz tutmuş limanda, buz blokları arasında yürür. Önündeki bloğu iter: önü boşsa blok bir engele çarpana kadar kayar, yolundaki korsan ve martıları ezer; önü doluysa blok kırılır. Düşmanlar buz bloklarının içinden çıkar (yumurtalı blok, bölüm başında yanıp söner); kırılırsa içindeki düşman da yok olur. Oyun alanı kenarına (liman duvarı) itince duvar sarsılır, o duvara değen düşmanlar sersemler; sersem düşmana dokunmak onu nakavt eder. Üç ıspanak bloğu yan yana gelince büyük bonus + tüm düşmanlar sersemler. Tüm düşmanlar bitince bölüm biter, hızlı bitirene zaman bonusu. Mobil (Android, yatay); tarayıcı sürümü yalnız test içindir. Hedef yaş 13+. Bluto yok.

- Her değişiklikte `js/config.js` `C.surum` artırılır; `index.html` içindeki `?v=` değerleri de aynı sürüme getirilir. NOTLAR.md sürüm geçmişi güncellenir.
- Sözdizimi denetimi: `for f in js/*.js js/lang/*.js scripts/*.js; do node --check $f; done`.
- Oyun içi deneme (sahte Phaser, bot): `node tools/sim.mjs <sn> <bölüm> [only]`. Bot zayıftır; amaç çökme / takılma yakalamak.
- Kurallar: `js/logic.js` (17x11 ızgara, bölüm üretimi `makeLevel(stage)` tohumlu labirent + yumurtalı ve ıspanak blokları, `stageInfo`, `spinLine`, BFS), `js/game.js` (Phaser sahnesi: Popeye, kayan bloklar, kırılma, düşmanlar, yumurtadan çıkış, duvar sarsıntısı, ıspanak çizgisi), `js/config.js` (hızlar, süreler, puanlar, `enemySpeed`, `stunTime`, temalar, `board(W)` yerleşim, `AD_CONFIG`).
- Bölümler sonsuz ve kodla üretilir; aynı bölüm numarası hep aynı labirenti verir. Zorluk `stageInfo` (düşman sayısı, sahadaki en çok düşman, martı oranı, korsanın blok kemirmesi) ve `enemySpeed` ile artar.
- Ekran: yükseklik 720, en 960..1720. Üstte HUD, iki yanda dokunmatik sütun (`LAYOUT.side`), ortada oyun alanı + çevresinde duvar (`LAYOUT.frame`). Solda yön tablası `#dpad`, sağda itme düğmesi `#push`. Klavye: oklar/WASD, Boşluk/Z/X/J/K/Enter it, P duraklat, O tam ekran.
- Kodla çizim `js/art.js` (buz bloğu, ıspanak bloğu, çatlak, liman duvarı, kutup ışıklı kuzey limanı, kapak). Karakterler Popeye Cube'un ChatGPT sayfaları (`assets/src/hero.png`, `items.png`), `python3 tools/sprites.py` ile kesilir. Simge: `python3 tools/ikon.py`.
- Sesler: SFX Kit (CC0) + kodla üretilen buz sesleri (`js/audio.js` SYNTH). Liste ATTRIBUTIONS.md.
- Android: `scripts/hazirla.js` (paket com.jawk.popeyeice), `.github/workflows/derle.yml` (elle ya da `mobil` dalı). AdMob kimlikleri yalnız `AD_CONFIG` içinde.
