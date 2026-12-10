"""Shrinks the study charts in assets/charts/ (128-colour palette, lossless after that).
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
