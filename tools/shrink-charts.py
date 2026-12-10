"""Shrinks the study charts in assets/charts/ (128-colour palette, lossless after that) and
refreshes the app screenshots in assets/apps/.
Run after `node build.mjs --sync`:  python3 tools/shrink-charts.py"""
import glob, os
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
for f in sorted(glob.glob(os.path.join(here, '..', 'assets', 'charts', '*.png'))):
    before = os.path.getsize(f)
    im = Image.open(f)
    if im.mode != 'P':
        im.convert('RGB').quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE).save(f, optimize=True)
    print(os.path.basename(f), before, '->', os.path.getsize(f))


# App screenshots shown on the "get it" page, taken from the code repository if it is alongside.
SHOTS = {
    'android-clock.png': ('emulator-phone/clock.png', None, 540),
    'android-widgets.png': ('emulator-phone/widgets-on-launcher.png', (0, 0, 1080, 1240), 540),
    'wear-tile.png': ('emulator-wear/tile.png', None, 360),
}
src = os.path.join(here, '..', '..', 'metric-time', 'apps', 'android', 'screenshots')
dst = os.path.join(here, '..', 'assets', 'apps')
if os.path.isdir(src):
    os.makedirs(dst, exist_ok=True)
    for name, (rel, box, width) in SHOTS.items():
        f = os.path.join(src, rel)
        if not os.path.exists(f):
            continue
        im = Image.open(f).convert('RGB')
        if box:
            im = im.crop(box)
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE).save(os.path.join(dst, name), optimize=True)
        print(name, im.size, os.path.getsize(os.path.join(dst, name)))

# The Apple apps, captured in Apple's simulators on a hosted Mac.
APPLE = {
    'apple-iphone.png': ('ios-clock-dark.png', None, 540),
    'apple-watch.png': ('watch-clock.png', None, 360),
}
asrc = os.path.join(here, '..', '..', 'metric-time', 'apps', 'apple', 'screenshots')
if os.path.isdir(asrc):
    os.makedirs(dst, exist_ok=True)
    for name, (rel, box, width) in APPLE.items():
        f = os.path.join(asrc, rel)
        if not os.path.exists(f):
            continue
        im = Image.open(f).convert('RGB')
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE).save(os.path.join(dst, name), optimize=True)
        print(name, im.size, os.path.getsize(os.path.join(dst, name)))
