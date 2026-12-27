#!/usr/bin/env python3
"""Build launcher icons (legacy + adaptive foreground) from assets/icon-src.jpg."""
import os
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'assets', 'icon-src.jpg')
RES = os.path.join(ROOT, 'android', 'res')
NAVY = (19, 15, 62, 255)

def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m

def main():
    src = Image.open(SRC).convert('RGBA')
    W, H = src.size
    assert W == H, 'icon source must be square'
    # legacy / store icon: crop the inner artwork, round the corners, put on navy
    crop = src.crop((int(W * 0.05), int(H * 0.05), int(W * 0.95), int(H * 0.95))).resize((1024, 1024), Image.LANCZOS)
    mask = rounded_mask(1024, 230)
    base = Image.new('RGBA', (1024, 1024), NAVY)
    base.paste(crop, (0, 0), mask)
    master = base.resize((512, 512), Image.LANCZOS)

    sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for d, px in sizes.items():
        out = os.path.join(RES, 'mipmap-' + d)
        os.makedirs(out, exist_ok=True)
        master.resize((px, px), Image.LANCZOS).save(os.path.join(out, 'ic_launcher.png'))

    # adaptive icon foreground (108dp canvas, full-bleed art; launcher applies its own mask)
    fg = src.crop((int(W * 0.07), int(H * 0.07), int(W * 0.93), int(H * 0.93))).resize((432, 432), Image.LANCZOS)
    canvas = Image.new('RGBA', (432, 432), (0, 0, 0, 0))
    inner = fg.resize((408, 408), Image.LANCZOS)
    canvas.paste(inner, (12, 12), inner)
    fsizes = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
    for d, px in fsizes.items():
        out = os.path.join(RES, 'mipmap-' + d)
        os.makedirs(out, exist_ok=True)
        canvas.resize((px, px), Image.LANCZOS).save(os.path.join(out, 'ic_launcher_foreground.png'))

    # web / docs icon
    master.save(os.path.join(ROOT, 'assets', 'icon.png'))
    print('icons written')

if __name__ == '__main__':
    main()
