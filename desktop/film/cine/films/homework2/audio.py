#!/usr/bin/env python3
"""Sound for "Homework" v2 (6 Dec 2026): an original score and every effect synthesised here (numpy), the narration
laid in from vo/*.wav (the app's studio voice). Reads cues.json (made by cues.mjs from the film itself) so every scratch of the
pencil falls where the pencil writes.   python3 audio.py  ->  audio.wav (48 kHz stereo, -14 LUFS by ffmpeg afterwards)"""
import json, os, sys, wave, numpy as np
# numpy only (it also runs inside Blender's Python on the PC, which has numpy and no scipy): zero-phase Butterworth filters in the frequency domain,
# FFT convolution, linear resampling, WAV through the wave module.
class wavfile:
    @staticmethod
    def read(f):
        w = wave.open(f, 'rb'); sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes(); b = w.readframes(n); w.close()
        x = np.frombuffer(b, dtype={2: np.int16, 4: np.int32}[sw]).reshape(-1, ch)
        if sw == 4: x = (x / 65536).astype(np.int16)
        return sr, (x[:, 0] if ch == 1 else x)
    @staticmethod
    def write(f, sr, x):
        x = np.asarray(x); ch = 1 if x.ndim == 1 else x.shape[1]; w = wave.open(f, 'wb'); w.setnchannels(ch); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.astype('<i2').tobytes()); w.close()
def resample_poly(x, up, down):
    n = len(x); m = int(round(n * up / down)); return np.interp(np.arange(m) * down / up, np.arange(n), x)
def fftconvolve(a, b):
    n = len(a) + len(b) - 1; L = 1 << (n - 1).bit_length(); return np.fft.irfft(np.fft.rfft(a, L) * np.fft.rfft(b, L), L)[:n]
def smooth(x, ker):   # np.convolve(x, ker, 'same') through the FFT: the direct form took 2 of the 2.5 minutes here and ran past the PC's 10-minute limit
    o = len(ker) // 2; return fftconvolve(x, ker)[o:o + len(x)]

SR = 48000

def loudness(x, sr=48000):
    """integrated loudness (ITU-R BS.1770: K-weighting by its exact magnitude response in the frequency domain, 400 ms blocks, -70 LUFS and -10 LU gates)"""
    x = np.asarray(x, dtype=np.float64); x = x[:, None] if x.ndim == 1 else x; n = len(x); L = 1 << (n - 1).bit_length(); w = np.exp(-1j * 2 * np.pi * np.fft.rfftfreq(L, 1 / sr) / sr)
    H = lambda b, a: (b[0] + b[1] * w + b[2] * w * w) / (a[0] + a[1] * w + a[2] * w * w)
    K = H([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]) * H([1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621])
    y = np.fft.irfft(np.fft.rfft(x, L, axis=0) * np.abs(K)[:, None], L, axis=0)[:n]
    blk, hop = int(0.4 * sr), int(0.1 * sr); ms = np.array([(y[i:i + blk] ** 2).mean(0).sum() for i in range(0, max(1, n - blk), hop)])
    lk = -0.691 + 10 * np.log10(ms + 1e-12); ms = ms[lk > -70]; lk = lk[lk > -70]
    if not len(ms): return -70.0
    g = -0.691 + 10 * np.log10(ms.mean()) - 10; return float(-0.691 + 10 * np.log10(ms[lk > g].mean()))
def to_lufs(x, target=-14.0, ceil=0.84, sr=48000):
    """gain to the target loudness, then a soft limit under the ceiling (0.84 = -1.5 dBFS)"""
    l0 = loudness(x, sr); x = x * 10 ** ((target - l0) / 20); pk = np.abs(x).max()
    if pk > ceil * 0.9: k = ceil * 0.9; x = np.where(np.abs(x) > k, np.sign(x) * (k + (ceil - k) * np.tanh((np.abs(x) - k) / (ceil - k))), x)
    return x, l0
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
    """a Butterworth magnitude response applied in the frequency domain (zero phase)"""
    x = np.asarray(x, dtype=np.float64); n = x.shape[0]; L = 1 << max(1, (n - 1).bit_length()); fr = np.fft.rfftfreq(L, 1 / SR)
    if kind == 'low': H = 1 / np.sqrt(1 + (fr / f) ** (2 * order))
    elif kind == 'high': H = 1 / np.sqrt(1 + (f / np.maximum(fr, 1e-6)) ** (2 * order))
    else: lo, hi = f; H = (1 / np.sqrt(1 + (lo / np.maximum(fr, 1e-6)) ** (2 * order))) * (1 / np.sqrt(1 + (fr / hi) ** (2 * order)))
    X = np.fft.rfft(x, L, axis=0); X *= H[:, None] if x.ndim > 1 else H; return np.fft.irfft(X, L, axis=0)[:n]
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
def wind(d, v=1.0):
    t = tt(d); n = filt(rs.randn(len(t), 2), 'band', [180, 1600]); e = np.clip(t / 1.2, 0, 1) * np.clip((d - t) / 1.5, 0, 1); return n * (0.6 + 0.4 * np.sin(2 * np.pi * 0.31 * t))[:, None] * e[:, None] * v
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
    if k == 'write': put(fx, scratch(b - a, 100 + i, slow=e['what'] in ('happy', 'forgot', 'plane')), a, 0.11 if e['shot'][0] == 'k' else 0.095, -0.1)
    elif k == 'ghost': put(fx, scratch(b - a, 300 + i, ghost=True), a, 0.07, 0.1); sparkle(fx, a, b, 500 + i, 0.02 if e['what'] != 'happy' else 0.012)
    elif k == 'flip': put(fx, flip(b - a + 0.25), a - 0.1, 0.16)
    elif k == 'throw': put(fx, whoosh(1.1, True), a - 0.25, 0.2, -0.3)
    elif k == 'fly':
        put(fx, whoosh(min(b - a, 3.0), False), a, 0.12, -0.4)
        if e['shot'] == 'f1': put(fx, wind(b - a), a, 0.1)
    elif k == 'land': put(fx, tap(), a, 0.3, 0.1); put(fx, bell(86, 1.4, 0.06), a + 0.02)
    elif k == 'press': put(fx, click(), a, 0.3, 0.3)

# ------------------------------------------------------------------ the score (D major; one pulse from the first answer to the last laugh) — v2 shot map
BEAT = 0.64
def at(shot, dt=0.0): return SH[shot]['t0'] + dt
def span(*ids): return [(at(s), at(s) + SH[s]['dur']) for s in ids]
def gate(x, spans, edge=0.09):
    g = np.zeros(N)
    for a, b in spans:
        i, j = max(0, int(a * SR)), min(N, int(b * SR)); g[i:j] = 1
    k = int(edge * SR); ker = np.hanning(2 * k + 1); ker /= ker.sum(); g = smooth(g, ker); return x * g[:, None]
CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]]            # D  Bm  G  A
TH = [74, 78, 81, 78, 83, 81, 78, 76, 79, 83, 86, 83, 81, 76, 78, 74]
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
# the city, 2 a.m.: a held breath, three notes of the tune from a long way off; his flat: tired keys
put(mus, pad([50, 57, 64], at('a1') + 1.0, 0.15), 0.0)
for dt, m in ((1.4, 74), (2.2, 78), (3.0, 81)): put(mus, mbox(m, 2.4, 0.15), dt, 1.0, 0.3)
for dt, m in ((7.4, 38), (10.6, 62), (13.0, 59), (15.4, 57)): put(mus, keys(m, 3.0, 0.14 if m < 50 else 0.09), dt)
put(mus, mbox(81, 2.0, 0.14), at('a1', 0.1))
# the questions and answers: the boy's side bright, the man's side the same tune on tired keys; it keeps going while they keep writing
T0, T1 = at('k1'), at('a3d', 0.6)
kid = span('k1', 'k2', 'k3a', 'k3c', 'k3d'); man = span('a2', 'a3', 'a3b', 'a3c')
put(mus, gate(groove(T0, T1, True), kid), 0); put(mus, gate(groove(T0, T1, False), man), 0)
put(mus, gate(groove(at('a3', 2.1), at('a3', 4.0), True, v=0.6), [(at('a3', 2.1), at('a3', 4.0))]), 0)          # his laugh: two seconds of the bright tune in his room
# "Busy with WHAT?" — the tune stops; nothing for him to say
put(mus, mbox(78, 3.5, 0.15), at('a3d', 0.3), 1.0, 0.2); put(mus, pad([47, 54, 61], at('k3b') - at('a3d') + 2.0, 0.09), at('a3d'))
for dt, m in ((1.0, 62), (3.2, 59)): put(mus, keys(m, 3.0, 0.1), at('k3e', dt))
for dt, m in ((2.0, 57), (4.0, 54)): put(mus, keys(m, 3.2, 0.1), at('a4a', dt))                                  # Maa: the phone, three missed calls
for dt, m in ((0.7, 66), (2.9, 69), (4.6, 73)): put(mus, keys(m, 3.0, 0.12), at('k3b', dt))                     # "Are we happy?"
a4 = at('a4'); put(mus, pad([47, 54, 59, 62], SH['a4']['dur'] + 0.4, 0.085), a4)
for dt, m, v in ((2.6, 47, 0.2), (4.6, 62, 0.11), (6.6, 66, 0.12), (8.3, 40, 0.24), (9.5, 55, 0.13), (10.3, 59, 0.13), (11.1, 62, 0.14), (12.0, 61, 0.1)): put(mus, keys(m, 3.4, v), a4 + dt)
# the boy reads it; then he knows what to do
k4 = at('k4'); put(mus, pad([43, 50, 57, 59], 6.2, 0.1), k4)
for dt, m in ((4.44, 69), (4.76, 73), (5.08, 76)): put(mus, pluck(m, 0.6, 0.18), k4 + dt, 1.0, -0.2)
G0 = k4 + 5.4; G1 = at('a6', 1.45)
put(mus, gate(groove(G0, G1, True, True, 1.05), [(G0, at('a5'))] + [(at('a5', 5.2), G1)]), 0)
put(mus, gate(groove(G0, G1, False, True, 1.1), [(at('a5'), at('a5', 5.5))]), 0)
put(mus, pad([50, 57, 62, 66, 69], G1 - at('a5', 5.0) + 3.0, 0.15), at('a5', 5.0))
# the throw, and the flight over the city: everything lifts, the tune in full
th = at('a6', 1.6)
for k, m in enumerate((74, 78, 81, 86, 90, 93)): put(mus, mbox(m, 2.6, 0.2), th + 0.09 * k, 1.0, -0.4 + 0.16 * k)
put(mus, pad([50, 57, 62, 66, 69, 74], at('k5', 1.0) - th + 2.5, 0.2), th - 0.3); put(mus, bass(38, 2.5, 0.3), th)
f1 = at('f1'); put(mus, gate(groove(f1 + 0.6, f1 + SH['f1']['dur'], True, True, 1.1), [(f1 + 0.6, f1 + SH['f1']['dur'])]), 0)
for k, m in enumerate((86, 90, 93, 98)): put(mus, mbox(m, 2.2, 0.12), f1 + 0.6 + 1.28 * k, 1.0, 0.3 - 0.2 * k)
# it arrives in 2011: the tune an octave up, the boy laughing
k5 = at('k5'); put(mus, gate(groove(k5 + 3.5, k5 + 9.6, True, True, 1.0), [(k5 + 3.5, k5 + 9.6)]), 0)
for k, m in enumerate((86, 90, 93)): put(mus, mbox(m, 1.8, 0.14), k5 + 3.5 + 0.12 * k, 1.0, 0.3)
# marked; the lamp off; the city light
a7 = at('a7'); put(mus, pad([50, 57, 62, 66], 6.6, 0.17), a7); put(mus, pad([43, 50, 59, 62], 4.0, 0.13), a7 + 5.6)
for k, m in enumerate((74, 78, 81, 83)): put(mus, keys(m, 2.6, 0.12), a7 + 1.0 + 0.9 * k, 1.0, 0.1)
# dawn: the call (very quiet under the voices), then the tune once more, slowly, as he draws
a8 = at('a8'); put(mus, pad([50, 57, 62, 69], SH['a8']['dur'], 0.07), a8)
for dt, m in ((0.4, 62), (5.5, 66), (11.0, 69), (12.6, 74)): put(mus, keys(m, 3.0, 0.07 if dt < 11 else 0.11), a8 + dt)
a9 = at('a9'); put(mus, pad([50, 57, 66, 69], SH['a9']['dur'], 0.14), a9)
for k, m in enumerate((74, 78, 81, 78, 83, 81, 78, 74)): put(mus, mbox(m, 2.6, 0.17), a9 + 1.4 + 0.62 * k * (1 + 0.04 * k), 1.0, 0.25)
put(mus, bass(38, 3.0, 0.22), a9 + 1.4); put(mus, mbox(86, 3.0, 0.1), a9 + SH['a9']['dur'] - 1.4)

# a little room on the music and the effects
def room(x, wet=0.16, d=1.1):
    n = int(d * SR); ir = rs.randn(n, 2) * np.exp(-np.arange(n) / SR * 5.2)[:, None]; ir = filt(ir, 'low', 5000); ir /= np.sqrt((ir ** 2).sum(0))[None, :]
    y = np.stack([fftconvolve(x[:, k], ir[:, k])[:len(x)] for k in (0, 1)], 1); return x + wet * y
mus = room(mus, 0.2); fx = room(fx, 0.08, 0.5)

# ------------------------------------------------------------------ the voices: each reads what he writes, in his head (the app's studio voices); Maa on the phone
vo = buf(); duck = np.ones(N)
def wstart(what, shot=None):
    for e in EV:
        if e['kind'] in ('write', 'ghost') and e['what'] == what and (shot is None or e['shot'] == shot): return e['a']
    raise KeyError(what)
LINES = [('m01', 1.0), ('m02', at('a0', 0.6)), ('m03', at('a0', 5.5)),
  ('b01', wstart('hello', 'a1') + 0.1), ('m04', wstart('yes')), ('b02', wstart('pilot', 'k1')), ('m05', wstart('slides', 'a2')), ('b03', wstart('park', 'k2')), ('m06', wstart('wish', 'a3')),
  ('b04', wstart('draw', 'k3a')), ('m07', wstart('college', 'a3b')), ('b05', wstart('why', 'k3c')), ('m08', wstart('busy', 'a3c')), ('b06', wstart('busywhat', 'k3d')),
  ('b07', wstart('maa', 'k3e')), ('m09', wstart('callher', 'a4a') - 1.0), ('b08', wstart('happy', 'k3b')), ('m11', wstart('forgot', 'a4')),
  ('b09', wstart('hw', 'k4')), ('b10', wstart('grade', 'k5')), ('a01', at('a8', 0.8)), ('m12', at('a8', 4.6)), ('a02', at('a8', 10.2)), ('m13', at('a9', 4.2))]
LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
if LANG == 'hi': LINES = [(n + '_hi', t) for n, t in LINES]
spoken = []
for name, t in LINES:
    f = os.path.join(HERE, 'vo', name + '.wav')
    if not os.path.exists(f): print('no', f); continue
    sr, x = wavfile.read(f); x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr)
    nz = np.where(np.abs(x) > 0.01)[0]
    if len(nz): x = x[max(0, nz[0] - int(0.04 * SR)):nz[-1] + int(0.12 * SR)]          # the take's own silence at either end is cut: the line starts when its event does
    x = x / (np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)) + 1e-9) * (0.085 if name.startswith('a0') else 0.1)
    if name[:3] in ('a01', 'a02'): x = filt(x, 'band', [320, 3600], 2) * 1.35                                    # Maa comes out of a phone's speaker
    put(vo, x, t, 1.0, 0.0); i, j = int((t - 0.25) * SR), int((t + len(x) / SR + 0.35) * SR); duck[max(0, i):min(N, j)] = 0.3; spoken.append((name, round(t, 2), round(t + len(x) / SR, 2)))
k = int(0.3 * SR); ker = np.hanning(2 * k + 1); ker /= ker.sum(); duck = smooth(duck, ker)
bed = mus * duck[:, None] * 0.9 + fx * (0.5 + 0.5 * duck[:, None]) + amb
for name, t0, t1 in spoken:
    i, j = int(t0 * SR), int(t1 * SR); rv = np.sqrt((vo[i:j] ** 2).mean()); rb = np.sqrt((bed[i:j] ** 2).mean()); print(name, t0, t1, 'voice over bed: %.1f dB' % (20 * np.log10(rv / (rb + 1e-9))))
for a_, b_ in zip(spoken, spoken[1:]):
    if a_[2] > b_[1] + 0.05: print('OVERLAP', a_[0], b_[0], a_[2], b_[1])
mix = vo + bed
mix = filt(mix, 'high', 28)
e = np.ones(N); END = int((C['total'] - 0.1) * SR); k = int(1.2 * SR); e[END - k:END] = np.linspace(1, 0, k) ** 2; e[END:] = 0; mix *= e[:, None]   # (7 Dec) the fade ends just before the picture's last frame: the render is a frame or two shorter than the cue total, and the join cut the old fade off mid-music
mix, l0 = to_lufs(mix); print('loudness was %.1f LUFS, now -14' % l0)
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'audio_raw.wav')
wavfile.write(out, SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
json.dump({'spoken': spoken, 'total': TOTAL}, open(os.path.join(HERE, 'spoken_%s.json' % LANG), 'w'))
if '--stems' in sys.argv:   # for the Shorts (short_audio.py): the voices, the effects, the room tone and the un-ducked score, each on its own
    for nm, x in (('vo', vo), ('fx', fx), ('amb', amb), ('mus', mus)):
        if nm == 'mus' and LANG != 'en': continue
        f = os.path.join(HERE, 'stem_%s%s.wav' % (nm, '' if nm in ('mus', 'amb', 'fx') else '_' + LANG)); wavfile.write(f, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))

print('wrote', out, 'peak', round(float(np.abs(mix).max()), 3))
