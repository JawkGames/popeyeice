# Uygulama simgeleri: saydam zeminde Popeye + buz bloğu -> android-res/mipmap-*, assets/icon.png, assets/icon-512.png
# Kullanım: python3 tools/ikon.py
from PIL import Image, ImageDraw
import os
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = Image.open(os.path.join(ROOT, 'assets/src/hero.png')).convert('RGBA')
cw, ch = src.width / 4, src.height / 3
cell = src.crop((round(3 * cw), round(2 * ch), round(4 * cw), round(3 * ch)))  # kare 11: kol kası (kazandı)
hero = cell.crop(cell.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())

def ice(w):
    # yarı saydam buz bloğu: yuvarlak köşe, camgöbeği degrade, parlama, üstte kar
    from PIL import ImageFilter
    im = Image.new('RGBA', (w, w))
    g = Image.new('RGBA', (w, w))
    px = g.load()
    for y in range(w):
        for x in range(w):
            k = (x + y) / (2 * w)
            px[x, y] = (int(200 - 90 * k), int(245 - 60 * k), 255, 235)
    mask = Image.new('L', (w, w), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, w - 1), radius=w // 7, fill=255)
    im.paste(g, (0, 0), mask)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((w * 0.13, w * 0.13, w * 0.87, w * 0.87), radius=w // 12, fill=(235, 252, 255, 110))
    d.ellipse((w * 0.14, w * 0.18, w * 0.48, w * 0.3), fill=(255, 255, 255, 220))
    d.rounded_rectangle((0, 0, w - 1, w - 1), radius=w // 7, outline=(20, 70, 120, 255), width=max(3, w // 28))
    d.rectangle((w * 0.1, 0, w * 0.9, w * 0.06), fill=(255, 255, 255, 240))
    return im

def art(size=1024):
    im = Image.new('RGBA', (size, size))
    s = size / 1024
    k = 900 * s / max(hero.size)
    hh = hero.resize((round(hero.width * k), round(hero.height * k)), Image.LANCZOS)
    b = ice(round(520 * s))
    im.alpha_composite(b, (round(480 * s), round(1000 * s - b.height)))
    im.alpha_composite(hh, (round(40 * s), round(1000 * s - hh.height)))
    return im.crop(im.getbbox())

base = art()
def fit(size, fill):
    im = Image.new('RGBA', (size, size))
    k = fill * size / max(base.size)
    c = base.resize((round(base.width * k), round(base.height * k)), Image.LANCZOS)
    im.alpha_composite(c, ((size - c.width) // 2, (size - c.height) // 2))
    return im

dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for dn, sz in dens.items():
    out = os.path.join(ROOT, 'android-res', 'mipmap-' + dn)
    os.makedirs(out, exist_ok=True)
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher.png'))
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher_round.png'))
    fs = sz * 108 // 48  # uyarlanabilir simge ön katmanı (güvenli alan %66)
    fit(fs, 0.64).save(os.path.join(out, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(ROOT, 'android-res/values'), exist_ok=True)
open(os.path.join(ROOT, 'android-res/values/ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#00000000</color>\n</resources>\n')
fit(192, 0.96).save(os.path.join(ROOT, 'assets/icon.png'))
fit(512, 0.96).save(os.path.join(ROOT, 'assets/icon-512.png'))
print('ok')
