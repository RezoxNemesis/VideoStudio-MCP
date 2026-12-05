#!/usr/bin/env python3
"""Sound for "My 10-Year-Old Self Gave Me Homework": an original score and every effect synthesised here (numpy), the narration
laid in from vo/*.wav (the app's studio voice). Reads cues.json (made by cues.mjs from the film itself) so every scratch of the
pencil falls where the pencil writes.   python3 audio.py  ->  audio.wav (48 kHz stereo, -14 LUFS by ffmpeg afterwards)"""
import json, os, sys, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(os.path.join(HERE, 'cues.json')))
TOTAL = C['total'] + 0.6
N = int(TOTAL * SR)
rs = np.random.RandomState(7)
SH = {s['id']: s for s in C['shots']}
EV = C['ev']

def buf(): return np.zeros((N, 2))
def put(dst, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(x) <= 0: return
    if i < 0: x = x[-i:]; i = 0
    x = x[:N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    if x.ndim == 1:
        dst[i:i + len(x), 0] += x * gain * l * 1.414; dst[i:i + len(x), 1] += x * gain * r * 1.414
    else: dst[i:i + len(x)] += x * gain
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)
def note(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR
def fade(x, a=0.005, r=0.02):
    n = len(x); e = np.ones(n); na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return x * e

# ------------------------------------------------------------------ instruments
def mbox(m, d=1.6, v=1.0):          # a music box: a clear tine, two inharmonic partials, a tiny pluck
    f, t = note(m), tt(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 3.2) + 0.32 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 7) + 0.14 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12)
    x += 0.25 * rs.randn(len(t)) * np.exp(-t * 900)
    return fade(x * v, 0.001, 0.05)
def keys(m, d=2.4, v=1.0):          # a felt piano
    f, t = note(m), tt(d); x = np.zeros(len(t))
    for k in range(1, 8): x += np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t + 0.3 * k) / k ** 1.7 * np.exp(-t * (1.1 + 0.55 * k))
    x *= 1 - np.exp(-t * 260)
    return fade(filt(x, 'low', 2600) * v, 0.002, 0.08)
def pluck(m, d=0.9, v=1.0):         # a muted string (Karplus-Strong)
    f = note(m); n = int(SR / f); b = rs.uniform(-1, 1, n); b = filt(b, 'low', 3200); out = np.zeros(int(d * SR))
    for i in range(len(out)):
        out[i] = b[i % n]; b[i % n] = 0.5 * (b[i % n] + b[(i + 1) % n]) * 0.994
    return fade(out * v, 0.001, 0.04)
def bass(m, d=0.6, v=1.0):
    f, t = note(m), tt(d); x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t); x *= np.exp(-t * 2.6) * (1 - np.exp(-t * 180))
    return fade(x * v, 0.003, 0.06)
def pad(ms, d, v=1.0):              # a warm bed: three detuned saws a note, slow in and out
    t = tt(d); x = np.zeros((len(t), 2))
    for j, m in enumerate(ms):
        for k, det in enumerate((-0.07, 0.0, 0.08)):
            f = note(m + det); ph = (f * t + rs.rand()) % 1.0; s = 2 * ph - 1
            x[:, k % 2] += s * (0.6 if k == 1 else 1.0); x[:, (k + 1) % 2] += s * (0.6 if k == 1 else 0.25)
    x = filt(x, 'low', 780, 2) / (len(ms) * 2.2)
    a, r = min(d * 0.35, 1.6), min(d * 0.4, 2.2); e = np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1)
    return x * (e * e * (3 - 2 * e))[:, None] * v
def shaker(v=1.0):
    t = tt(0.07); return filt(rs.randn(len(t)), 'high', 5200) * np.exp(-t * 60) * v
def bell(m, d=1.2, v=1.0):          # the small glass sound of a line arriving from another year
    f, t = note(m), tt(d); return fade((np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 6)) * np.exp(-t * 4.2) * v, 0.002, 0.05)

# ------------------------------------------------------------------ effects
def scratch(d, seed, ghost=False, slow=False):
    """a pencil on paper: bursts of bright noise, one a stroke, with the lifts between them"""
    r = np.random.RandomState(seed); n = int(d * SR); x = np.zeros(n); e = np.zeros(n); t = 0.0
    while t < d:
        L = r.uniform(0.07, 0.2) * (1.5 if slow else 1); g = r.uniform(0.03, 0.09) * (1.6 if slow else 1); a, b = int(t * SR), min(n, int((t + L) * SR))
        if b > a: w = np.hanning(b - a) ** 0.6; e[a:b] = w * r.uniform(0.6, 1.0)
        t += L + g
    nz = r.randn(n); x = filt(nz, 'band', [1700, 6800]) * e * (0.75 + 0.25 * filt(r.randn(n), 'low', 40) * 6)
    x += 0.35 * filt(nz, 'band', [350, 900]) * e          # the table under the paper
    return fade(x, 0.004, 0.03) * (0.8 if ghost else 1.0)
def sparkle(dst, t0, t1, seed, v=1.0):
    r = np.random.RandomState(seed); t = t0
    while t < t1:
        m = [86, 88, 90, 93, 95, 98][r.randint(6)]; put(dst, bell(m, 0.9, v * r.uniform(0.5, 1.0)), t, 1.0, r.uniform(-0.7, 0.7)); t += r.uniform(0.11, 0.26)
def whoosh(d=0.9, up=True, v=1.0):
    t = tt(d); nz = rs.randn(len(t)); out = np.zeros(len(t)); bands = 10
    for k in range(bands):
        f = 300 * (9000 / 300) ** (k / (bands - 1)); c = (k / (bands - 1)) if up else 1 - k / (bands - 1); e = np.exp(-((t / d - (0.2 + 0.6 * c)) ** 2) / 0.03)
        out += filt(nz, 'band', [f * 0.8, min(f * 1.25, 20000)]) * e
    return fade(out * v * 0.5, 0.02, 0.1)
def tap(v=1.0):
    t = tt(0.25); return (filt(rs.randn(len(t)), 'band', [900, 5000]) * np.exp(-t * 55) * 0.8 + np.sin(2 * np.pi * 110 * t) * np.exp(-t * 30) * 0.5) * v
def click(v=1.0):
    t = tt(0.06); return (filt(rs.randn(len(t)), 'high', 2500) * np.exp(-t * 220) + 0.6 * np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 160)) * v
def flip(d=0.8, v=1.0):
    t = tt(d); e = np.exp(-((t / d - 0.45) ** 2) / 0.05) * (0.7 + 0.3 * np.sin(2 * np.pi * 23 * t)); return fade(filt(rs.randn(len(t)), 'band', [900, 7000]) * e * v, 0.01, 0.05)

fx, mus, amb = buf(), buf(), buf()

# ------------------------------------------------------------------ the rooms
def room_tone(kind, d):
    n = int(d * SR)
    if kind == 'a':          # a city flat at 2 a.m.: a low far hum, a clock
        x = np.stack([filt(rs.randn(n), 'low', 150, 2), filt(rs.randn(n), 'low', 150, 2)], 1) * 2.4 + np.stack([filt(rs.randn(n), 'band', [700, 1400]), filt(rs.randn(n), 'band', [700, 1400])], 1) * 0.05
        t = tt(d)
        for k in np.arange(0.3, d, 1.0):
            i = int(k * SR); tk = tt(0.03); c = np.sin(2 * np.pi * (3900 if int(k) % 2 else 3300) * tk) * np.exp(-tk * 260) * 0.5; x[i:i + len(c), 0] += c[:n - i] * 0.5; x[i:i + len(c), 1] += c[:n - i] * 0.8
        return x * 0.05
    x = np.stack([filt(rs.randn(n), 'low', 220, 2), filt(rs.randn(n), 'low', 220, 2)], 1) * 1.6          # a small town's summer night: crickets
    t = 0.2
    while t < d - 0.4:
        f = rs.uniform(4100, 4700); tk = tt(0.22); c = np.sin(2 * np.pi * f * tk) * (0.5 + 0.5 * np.sin(2 * np.pi * 28 * tk)) * np.hanning(len(tk)); i = int(t * SR); p = rs.uniform(-0.8, 0.8)
        x[i:i + len(c), 0] += c * 0.16 * (1 - p) / 2; x[i:i + len(c), 1] += c * 0.16 * (1 + p) / 2; t += rs.uniform(0.35, 0.9)
    return x * 0.05
for s in C['shots']:
    x = room_tone(s['room'], s['dur'] + 0.1); e = np.ones(len(x)); k = int(0.06 * SR); e[:k] = np.linspace(0, 1, k); e[-k:] = np.linspace(1, 0, k); put(amb, x * e[:, None], s['t0'] - 0.03)

# ------------------------------------------------------------------ the pencil, the pages, the plane
for i, e in enumerate(EV):
    k, a, b = e['kind'], e['a'], e['b']
    if k == 'write': put(fx, scratch(b - a, 100 + i, slow=e['what'] in ('happy', 'forgot')), a, 0.11 if e['shot'][0] == 'k' else 0.095, -0.1)
    elif k == 'ghost': put(fx, scratch(b - a, 300 + i, ghost=True), a, 0.07, 0.1); sparkle(fx, a, b, 500 + i, 0.02 if e['what'] != 'happy' else 0.012)
    elif k == 'flip': put(fx, flip(b - a + 0.25), a - 0.1, 0.16)
    elif k == 'throw': put(fx, whoosh(1.1, True), a - 0.25, 0.2, -0.3)
    elif k == 'fly': put(fx, whoosh(b - a, False), a, 0.12, -0.4)
    elif k == 'land': put(fx, tap(), a, 0.3, 0.1); put(fx, bell(86, 1.4, 0.06), a + 0.02)
    elif k == 'press': put(fx, click(), a, 0.3, 0.3)

# ------------------------------------------------------------------ the score (D major; one pulse from the first answer to the last laugh)
BEAT = 0.64
def at(shot, dt=0.0): return SH[shot]['t0'] + dt
def gate(x, spans, edge=0.09):          # an arrangement lives only inside its spans (the cut changes who plays, never the pulse)
    g = np.zeros(N);
    for a, b in spans:
        i, j = max(0, int(a * SR)), min(N, int(b * SR)); g[i:j] = 1
    k = int(edge * SR); ker = np.hanning(2 * k + 1); ker /= ker.sum(); g = np.convolve(g, ker, 'same'); return x * g[:, None]
CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]]            # D  Bm  G  A
TH = [74, 78, 81, 78, 83, 81, 78, 76, 79, 83, 86, 83, 81, 76, 78, 74]                    # the tune: one note a beat, sixteen beats
def groove(t0, t1, bright=True, full=False, v=1.0):
    out = buf(); nb = int((t1 - t0) / BEAT) + 1
    for b in range(nb):
        t = t0 + b * BEAT; ch = CH[(b // 4) % 4]
        if bright:
            put(out, mbox(TH[b % 16], 1.3, 0.2 * v), t, 1.0, 0.25); put(out, pluck(ch[1 + b % 3] + 12, 0.5, 0.13 * v), t + BEAT / 2, 1.0, -0.35)
            if b % 2 == 0: put(out, pluck(ch[0] + 12, 0.7, 0.16 * v), t, 1.0, -0.2)
        else:
            if b % 2 == 0: put(out, keys(TH[b % 16] - 12, 2.0, 0.13 * v), t, 1.0, 0.15)
            put(out, keys(ch[b % 4 if b % 4 < 3 else 1], 1.6, 0.06 * v), t + BEAT / 2, 1.0, -0.25)
        if b % 4 == 0: put(out, bass(ch[0] - 12, 0.9, 0.2 * v), t)
        if full:
            put(out, shaker(0.05 * v), t + BEAT / 2, 1.0, 0.5); put(out, shaker(0.03 * v), t + BEAT * 0.75, 1.0, -0.5)
            if b % 4 == 2: put(out, bass(ch[0] - 12, 0.5, 0.13 * v), t)
    return out
# the hook: a held breath, three notes of the tune from a long way off
put(mus, pad([50, 57, 64], 11.4, 0.16), 0.0);
for dt, m in ((0.5, 74), (1.2, 78), (1.9, 81)): put(mus, mbox(m, 2.2, 0.16), dt, 1.0, 0.3)
put(mus, keys(38, 3.0, 0.2), 2.7); put(mus, keys(62, 2.5, 0.1), 5.6); put(mus, keys(66, 2.5, 0.1), 6.9); put(mus, mbox(81, 2.0, 0.14), 10.2)
# the questions and answers: the boy's side bright, the man's side the same tune on tired keys
T0, T1 = at('k1'), at('k3a', 0.4)
kid = [(at(s), at(s) + SH[s]['dur']) for s in ('k1', 'k2')]; man = [(at(s), at(s) + SH[s]['dur']) for s in ('a2', 'a3')]
put(mus, gate(groove(T0, T1, True), kid + [(at('k3a'), T1)]), 0); put(mus, gate(groove(T0, T1, False), man), 0)
put(mus, gate(groove(at('a3', 2.1), at('a3', 4.0), True, v=0.6), [(at('a3', 2.1), at('a3', 4.0))]), 0)          # his laugh: for two seconds the bright tune is in his room
put(mus, mbox(78, 3.5, 0.16), T1 + 0.2, 1.0, 0.2)                                                               # "I wish." — the tune stops on one note
put(mus, pad([47, 54, 61], at('k3b') - T1 + 5.6, 0.1), T1)
for dt, m in ((0.7, 66), (2.3, 69), (3.9, 73)): put(mus, keys(m, 3.0, 0.12), at('k3b', dt))                     # "Are we happy?"
# the question arrives: almost nothing
a4 = at('a4'); put(mus, pad([47, 54, 59, 62], 15.8, 0.085), a4)
for dt, m, v in ((4.8, 47, 0.2), (7.0, 62, 0.11), (9.2, 66, 0.12), (11.1, 40, 0.24), (12.3, 55, 0.13), (13.1, 59, 0.13), (13.9, 62, 0.14), (14.8, 61, 0.1)): put(mus, keys(m, 3.4, v), a4 + dt)
# the boy reads it; then he knows what to do
k4 = at('k4'); put(mus, pad([43, 50, 57, 59], 6.2, 0.1), k4)
for dt, m in ((4.44, 69), (4.76, 73), (5.08, 76)): put(mus, pluck(m, 0.6, 0.18), k4 + dt, 1.0, -0.2)
G0 = k4 + 5.4; G1 = at('a6', 1.45)
put(mus, gate(groove(G0, G1, True, True, 1.05), [(G0, at('a5'))] + [(at('a5', 4.2), G1)]), 0)                 # HOMEWORK: the tune comes back with its feet under it
put(mus, gate(groove(G0, G1, False, True, 1.1), [(at('a5'), at('a5', 4.5))]), 0)
put(mus, pad([50, 57, 62, 66, 69], G1 - at('a5', 4.0) + 3.0, 0.15), at('a5', 4.0))
# the throw: everything lifts
th = at('a6', 1.6)
for k, m in enumerate((74, 78, 81, 86, 90, 93)): put(mus, mbox(m, 2.6, 0.2), th + 0.09 * k, 1.0, -0.4 + 0.16 * k)
put(mus, pad([50, 57, 62, 66, 69, 74], at('k5', 1.0) - th + 2.5, 0.2), th - 0.3); put(mus, bass(38, 2.5, 0.3), th)
# it arrives: the tune an octave up, the boy laughing
k5 = at('k5'); put(mus, gate(groove(k5 + 3.5, k5 + 9.6, True, True, 1.0), [(k5 + 3.5, k5 + 9.6)]), 0)
for k, m in enumerate((86, 90, 93)): put(mus, mbox(m, 1.8, 0.14), k5 + 3.5 + 0.12 * k, 1.0, 0.3)
# marked. The night. The tune once more, slowly, as a lullaby
a7 = at('a7'); put(mus, pad([50, 57, 62, 66], 6.6, 0.17), a7); put(mus, pad([43, 50, 59, 62], 5.4, 0.13), a7 + 5.6); put(mus, pad([50, 57, 66, 69], 2.6, 0.12), a7 + 9.0)
for k, m in enumerate((74, 78, 81, 83)): put(mus, keys(m, 2.6, 0.12), a7 + 1.0 + 0.9 * k, 1.0, 0.1)
for k, m in enumerate((74, 78, 81, 78, 83, 81, 78, 74)): put(mus, mbox(m, 2.6, 0.17), a7 + 6.5 + 0.5 * k * (1 + 0.04 * k), 1.0, 0.25)
put(mus, bass(38, 3.0, 0.22), a7 + 6.5); put(mus, mbox(86, 3.0, 0.1), a7 + 10.9 - 1.0)

# a little room on the music and the effects
def room(x, wet=0.16, d=1.1):
    n = int(d * SR); ir = rs.randn(n, 2) * np.exp(-np.arange(n) / SR * 5.2)[:, None]; ir = filt(ir, 'low', 5000); ir /= np.sqrt((ir ** 2).sum(0))[None, :]
    from scipy.signal import fftconvolve
    y = np.stack([fftconvolve(x[:, k], ir[:, k])[:len(x)] for k in (0, 1)], 1); return x + wet * y
mus = room(mus, 0.2); fx = room(fx, 0.08, 0.5)

# ------------------------------------------------------------------ the narration (the app's studio voice), and the music under it
vo = buf(); duck = np.ones(N)
LINES = [('n1', 0.4), ('n3', at('a7', 2.3)), ('n4', at('a7', 7.45))]
if len(sys.argv) > 1 and sys.argv[1] == 'hi': LINES = [(n + '_hi', t) for n, t in LINES]
spoken = []
for name, t in LINES:
    f = os.path.join(HERE, 'vo', name + '.wav')
    if not os.path.exists(f): print('no', f); continue
    sr, x = wavfile.read(f); x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr)
    x = x / (np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)) + 1e-9) * 0.11          # every line at one level
    put(vo, x, t, 1.0, 0.0); i, j = int((t - 0.25) * SR), int((t + len(x) / SR + 0.35) * SR); duck[max(0, i):min(N, j)] = 0.24; spoken.append((name, round(t, 2), round(t + len(x) / SR, 2)))
k = int(0.3 * SR); ker = np.hanning(2 * k + 1); ker /= ker.sum(); duck = np.convolve(duck, ker, 'same')
bed = mus * duck[:, None] * 0.9 + fx * (0.45 + 0.55 * duck[:, None]) + amb
for name, t0, t1 in spoken:
    i, j = int(t0 * SR), int(t1 * SR); rv = np.sqrt((vo[i:j] ** 2).mean()); rb = np.sqrt((bed[i:j] ** 2).mean()); print(name, 'voice over bed: %.1f dB' % (20 * np.log10(rv / (rb + 1e-9))))
mix = vo + bed
mix = filt(mix, 'high', 28)
e = np.ones(N); k = int(0.5 * SR); e[-k:] = np.linspace(1, 0, k) ** 2; mix *= e[:, None]
pk = np.abs(mix).max(); mix = np.tanh(mix / max(pk, 1e-9) * 1.15) / 1.15 * min(pk, 0.9) if pk > 0.9 else mix
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'audio_raw.wav')
wavfile.write(out, SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
json.dump({'spoken': spoken, 'total': TOTAL}, open(os.path.join(HERE, 'spoken.json'), 'w'))
print('wrote', out, 'peak', round(float(np.abs(mix).max()), 3), 'spoken', spoken)
