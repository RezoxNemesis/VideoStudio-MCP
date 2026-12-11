#!/usr/bin/env python3
"""Two vertical Shorts (1080x1920) from the finished 1920x1080 film, without re-drawing a frame: the picture is a 1080x1080 window cut from the
master at its own size (nothing is enlarged), moved per camera set-up so the subject stays in it; a blurred copy of the frame fills the rest; a
headline in the first frame (the hook) and the channel mark are drawn once as pictures.   python3 shorts.py <master.mp4> <audio.wav>"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(f'{H}/cues.json')); SH = {s['id']: s for s in C['shots']}
master, audio = sys.argv[1], sys.argv[2]; OUT = f'{H}/out/pub'; os.makedirs(OUT, exist_ok=True)
FB, FM, FK = f'{H}/fonts/Poppins-Bold.ttf', f'{H}/fonts/Poppins-Medium.ttf', f'{H}/fonts/Kalam-Bold.ttf'
# where the 1080-wide window stands (its left edge in the 1920 frame) for each kind of set-up; a shot may name its own
WIN = {'ins': 420, 'ots': 420, 'face': 420, 'free': 420, 'wide': 560, 'kmed': 400}
OWN = {('a1', 'wide'): 600, ('a5', 'wide'): 600, ('a7', 'wide'): 600, ('k4', 'wide'): 520, ('a4', 'free'): 330, ('a2', 'free'): 420, ('a3', 'face'): 330}
EXTRA = {'a6': [(0, 700)], 'k5': [(0, 520), (3.75, 420), (5.0, 420), (8.9, 420)]}          # the two shots with their own lenses
def insx(o):
    """a page insert: the window stands over the written part of the page (its middle is 12 mm right of the page's middle), wherever the lens was aimed"""
    import math
    wm = 2 * o['d'] * math.tan(math.radians(15)) * 16 / 9; return int(max(0, min(840, 960 + (0.0125 - o['u']) * 1920 / wm - 540)))
def windows(a, b):
    """[(t in the Short, x)] for the film's seconds a..b"""
    ev = []
    for s in C['shots']:
        cuts = [(e['a'], insx(e['o']) if e.get('o') else WIN.get(e['what'], 420) if (s['id'], e['what']) not in OWN else OWN[(s['id'], e['what'])]) for e in C['ev'] if e['shot'] == s['id'] and e['kind'] == 'cut']
        cuts += [(s['t0'] + t, x) for t, x in EXTRA.get(s['id'], [])]
        ev += cuts
    ev.sort(); out = []
    for i, (t, x) in enumerate(ev):
        t1 = ev[i + 1][0] if i + 1 < len(ev) else 1e9
        if t1 <= a or t >= b: continue
        out.append((max(t, a) - a, x))
    return out
def plate(lines, sub, name):
    """the still layer over the Short: headline at the top (clear of the app's own buttons), the mark and one line at the foot"""
    im = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0)); g = ImageDraw.Draw(im)
    sh = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0)); gs = ImageDraw.Draw(sh)
    gs.rectangle([0, 0, 1080, 420], fill=(8, 10, 18, 150)); gs.rectangle([0, 1500, 1080, 1920], fill=(8, 10, 18, 150)); sh = sh.filter(ImageFilter.GaussianBlur(40)); im.alpha_composite(sh)
    y = 205
    for i, l in enumerate(lines):
        f = ImageFont.truetype(FB, 74 if len(l) < 20 else 66); w = g.textlength(l, font=f); g.text(((1080 - w) / 2, y), l, font=f, fill=(255, 214, 64, 255) if i == len(lines) - 1 else (255, 255, 255, 255), stroke_width=6, stroke_fill=(10, 10, 16, 255)); y += 92
    f = ImageFont.truetype(FK, 54); w = g.textlength(sub, font=f); g.text(((1080 - w) / 2, 1545), sub, font=f, fill=(255, 246, 220, 255), stroke_width=4, stroke_fill=(10, 10, 16, 255))
    f = ImageFont.truetype(FM, 34); t = '@vikasaruntandon'; w = g.textlength(t, font=f); g.text(((1080 - w) / 2, 1632), t, font=f, fill=(255, 255, 255, 190))
    p = f'{OUT}/{name}_plate.png'; im.save(p); return p
def make(name, a, b, lines, sub):
    wins = windows(a, b); expr = str(wins[-1][1])
    for t, x in reversed(wins[:-1]): pass
    expr = ''
    for i, (t, x) in enumerate(wins):
        t1 = wins[i + 1][0] if i + 1 < len(wins) else 1e9; expr += f"if(lt(t,{t1:.3f}),{x},"
    expr += '420' + ')' * len(wins); p = plate(lines, sub, name); d = b - a
    vf = (f"[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS,split=2[m][bgs];[bgs]scale=-2:1920,crop=1080:1920,boxblur=28:6,eq=brightness=-0.14:saturation=0.9[bg];"
          f"[m]crop=1080:1080:'{expr}':0[win];[bg][win]overlay=0:420[v0];[v0][2:v]overlay=0:0,format=yuv420p[v];"
          f"[1:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st={d - 0.5:.3f}:d=0.5[a]")
    o = f'{OUT}/{name}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', master, '-i', audio, '-loop', '1', '-i', p, '-filter_complex', vf, '-map', '[v]', '-map', '[a]', '-t', f'{d:.3f}', '-r', '24', '-c:v', 'libx264', '-preset', 'ultrafast' if os.environ.get('SHORT_TEST') else 'medium', '-crf', '15', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', o], check=True)
    print(name, round(d, 2), 's', o, wins); return {'a': a, 'b': b}
T = os.environ.get('SHORT_TEST')
A = make('shortA', 0.0, 12.0 if T else SH['k3b']['t0'], ['MY OLD NOTEBOOK', 'WROTE BACK AT 2 A.M.'], 'Full film on the channel')
B = make('shortB', SH['a4']['t0'] + 0.3, SH['a4']['t0'] + 9.3 if T else SH['a7']['t0'], ['MY 10-YEAR-OLD SELF', 'ASKED ME ONE QUESTION'], 'Full film on the channel')
if not T: json.dump({'shortA': A, 'shortB': B}, open(f'{H}/shorts.json', 'w'))
