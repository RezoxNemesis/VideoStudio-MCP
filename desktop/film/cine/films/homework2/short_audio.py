#!/usr/bin/env python3
"""Sound for a Homework v2 Short, cut from the long film's stems (audio.py ... --stems).
   python3 short_audio.py <short json> <en|hi> <out.wav>
The short json: {"segs": [{"id": shot, "a": from, "b": to}, ...], "musOffset": seconds into the long score where the Short's music starts}.
Effects and room tone are cut with the pictures; every spoken line that STARTS inside a piece is laid in whole (a Hindi line may run longer
than its English twin); the score runs on unbroken from musOffset and is ducked under this Short's own voices, as in the long film."""
import json, os, sys, wave, numpy as np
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

def rd(f):
    w = wave.open(f, 'rb'); sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes(); b = w.readframes(n); w.close()
    x = np.frombuffer(b, dtype=np.int16).reshape(-1, ch).astype(np.float64) / 32768.0
    if ch == 1: x = np.repeat(x, 2, 1)
    assert sr == SR, (f, sr)
    return x

def wr(f, x):
    w = wave.open(f, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); w.close()

J = json.load(open(sys.argv[1])); LANG = sys.argv[2]; OUT = sys.argv[3]
C = json.load(open(os.path.join(HERE, 'cues.json'))); T0 = {s['id']: s['t0'] for s in C['shots']}
SP = json.load(open(os.path.join(HERE, 'spoken_%s.json' % LANG)))['spoken']
vo, fx, amb, mus = (rd(os.path.join(HERE, f)) for f in ('stem_vo_%s.wav' % LANG, 'stem_fx.wav', 'stem_amb.wav', 'stem_mus.wav'))
T = sum(g['b'] - g['a'] for g in J['segs']); N = int((T + 0.05) * SR)
o_vo, o_fx, duck = np.zeros((N, 2)), np.zeros((N, 2)), np.ones(N)
X = int(0.008 * SR); ramp = np.linspace(0, 1, X)[:, None]
pos, lines, done = 0.0, [], set()
for g in J['segs']:
    L0, L1 = T0[g['id']] + g['a'], T0[g['id']] + g['b']
    i0, i1, j = int(L0 * SR), int(L1 * SR), int(pos * SR)
    piece = (fx[i0:i1] + amb[i0:i1]).copy(); n = min(len(piece), N - j)
    piece = piece[:n]; piece[:X] *= ramp[:min(X, n)]; piece[-X:] *= ramp[::-1][-min(X, n):]
    o_fx[j:j + n] += piece
    for name, t0, t1 in SP:
        if L0 - 0.6 <= t0 < L1 - 0.1 and name not in done:   # a line that starts up to 0.6 s before the cut comes in over the end of the piece before (a J-cut)
            done.add(name)
            a, b = int((t0 - 0.03) * SR), int((t1 + 0.3) * SR); d = int((pos + t0 - 0.03 - L0) * SR)
            seg = vo[a:b][:max(0, N - d)]; o_vo[d:d + len(seg)] += seg
            lines.append((name, round(pos + t0 - L0, 2), round(pos + t1 - L0, 2)))
            k0, k1 = int((pos + t0 - L0 - 0.25) * SR), int((pos + t1 - L0 + 0.35) * SR); duck[max(0, k0):min(N, k1)] = 0.3
    pos += L1 - L0
m0 = int(J.get('musOffset', 0) * SR); msrc = mus[m0:m0 + N]
if len(msrc) < N: msrc = np.vstack([msrc, np.zeros((N - len(msrc), 2))])
k = int(0.3 * SR); ker = np.hanning(2 * k + 1); ker /= ker.sum(); L_ = 1 << (len(duck) + len(ker) - 2).bit_length(); duck = np.fft.irfft(np.fft.rfft(duck, L_) * np.fft.rfft(ker, L_), L_)[k:k + len(duck)]
mix = o_vo + msrc * duck[:, None] * 0.9 + o_fx
e = np.ones(N); a = int(0.06 * SR); e[:a] = np.linspace(0, 1, a); r = int(J.get('fadeOut', 1.0) * SR); e[-r:] = np.linspace(1, 0, r) ** 2; mix *= e[:, None]
mix, l0 = to_lufs(mix); print('loudness was %.1f LUFS, now -14' % l0)
wr(OUT, mix)
json.dump({'spoken': lines, 'total': round(T, 3)}, open(OUT[:-4] + '_spoken.json', 'w'))
for l in lines: print(*l)
for a_, b_ in zip(lines, lines[1:]):
    if a_[2] > b_[1] + 0.05: print('OVERLAP', a_[0], b_[0], a_[2], b_[1])
print('wrote', OUT, round(T, 2), 's, peak', round(float(np.abs(mix).max()), 3))
