#!/usr/bin/env python3
"""The thumbnail (1280x720) from two frames of the film itself: his face at the moment the page writes to him (one face, one feeling), the page
with the child's line, and three words. Nothing in it that is not in the film.   python3 thumb.py face.jpg page.jpg out.jpg"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import os; H = os.path.dirname(os.path.abspath(__file__))
face, page, out = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB'), sys.argv[3]
W, Hh = 1280, 720
# the face: a window of the 2560x1440 frame round his head, his eyes on the upper-right third
fx, fy, fw = 236, 240, 1547; f = face.crop((fx, fy, fx + fw, fy + int(fw * 9 / 16))).resize((W, Hh), Image.LANCZOS)
f = ImageEnhance.Brightness(f).enhance(1.28); f = ImageEnhance.Contrast(f).enhance(1.12); f = ImageEnhance.Color(f).enhance(1.15)
# darker towards the left, where the page and the words go
g = Image.new('L', (W, Hh), 0); gd = ImageDraw.Draw(g)
for x in range(W): gd.line([(x, 0), (x, Hh)], fill=int(215 * max(0, 1 - x / 700) ** 1.1))
f = Image.composite(Image.new('RGB', (W, Hh), (6, 9, 22)), f, g)
# the page: the part with the line, tipped a little, with a warm glow round it
px, py, pw, ph = 330, 250, 1700, 520; p = page.crop((px, py, px + pw, py + ph)); p = p.resize((640, int(640 * ph / pw)), Image.LANCZOS); p = ImageEnhance.Contrast(p).enhance(1.25)
card = Image.new('RGBA', (p.width + 16, p.height + 16), (255, 250, 236, 255)); card.paste(p, (8, 8)); card = card.rotate(5, expand=True, resample=Image.BICUBIC)
glow = Image.new('RGBA', (W, Hh), (0, 0, 0, 0)); gl = Image.new('RGBA', card.size, (255, 196, 90, 255)); gl.putalpha(card.split()[3]); glow.paste(gl, (30, 446), gl); glow = glow.filter(ImageFilter.GaussianBlur(26))
im = f.convert('RGBA'); im.alpha_composite(glow); im.alpha_composite(card, (30, 446))
# three words
d = ImageDraw.Draw(im); F1 = ImageFont.truetype(f'{H}/fonts/Poppins-Bold.ttf', 118); F2 = ImageFont.truetype(f'{H}/fonts/Poppins-Bold.ttf', 150)
for i, (t, col) in enumerate((('HE WROTE', (255, 255, 255)), ('BACK', (255, 212, 48)))):
    d.text((44, 30 + i * 128), t, font=F1 if i == 0 else F2, fill=col, stroke_width=10, stroke_fill=(8, 8, 14))
im.convert('RGB').save(out, quality=93); print(out, im.size)
