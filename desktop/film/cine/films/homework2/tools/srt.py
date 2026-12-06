#!/usr/bin/env python3
"""Caption files from the film's own timings.  python3 tools/srt.py <spoken json> <texts json> <lang> <out.srt>
spoken json: {"spoken": [[name, t0, t1], ...]} (audio.py / short_audio.py); texts json: {"en": {name: text}, "hi": {name: text}} (name without _hi)."""
import json, sys
sp = json.load(open(sys.argv[1]))['spoken']; TX = json.load(open(sys.argv[2])); lang = sys.argv[3]
def ts(t): t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return '%02d:%02d:%02d,%03d' % (h, m, int(s), round((s - int(s)) * 1000) % 1000)
def wrap(s, n=42):
    if len(s) <= n: return s
    w = s.split(' '); best = min(range(1, len(w)), key=lambda i: abs(len(' '.join(w[:i])) - len(' '.join(w[i:])))); return ' '.join(w[:best]) + '\n' + ' '.join(w[best:])
out, k = [], 0
for i, (name, t0, t1) in enumerate(sp):
    key = name[:-3] if name.endswith('_hi') else name; text = TX[lang].get(key)
    if not text: continue
    end = max(t1 + 0.35, t0 + 1.2)
    if i + 1 < len(sp): end = min(end, sp[i + 1][1] - 0.05)
    k += 1; out.append('%d\n%s --> %s\n%s\n' % (k, ts(t0), ts(end), wrap(text)))
open(sys.argv[4], 'w', encoding='utf-8').write('\n'.join(out)); print('wrote', sys.argv[4], k, 'captions')
