# forge.script on the PC: gather the week's release into one folder (videos, Hindi audio cut to each video's exact length, captions,
# thumbnail and covers, metadata, the upload prompt) and write a manifest (sizes, lengths, md5) that cine.read can return.
# P: {base: raw URL of films/homework2 at a commit, out: '~/Videos/VideoStudio/Homework2_Release', film: 'Homework2' (where the manifest is also written),
#     copy: {dst name: absolute source}, audio: {dst name: [wav source, mp4 whose length it must match]}, fetch: {dst name: repo path}}
import os, shutil, hashlib, struct, wave, urllib.request, bmesh
OUT = os.path.expanduser(P.get('out', '~/Videos/VideoStudio/Homework2_Release')); os.makedirs(OUT, exist_ok=True); log = []
def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()
def mp4_seconds(p):
    """the movie's length from its mvhd box (version 0 or 1)"""
    with open(p, 'rb') as f: d = f.read(64 << 20) if os.path.getsize(p) < (64 << 20) else None
    if d is None or b'mvhd' not in d:
        with open(p, 'rb') as f: f.seek(max(0, os.path.getsize(p) - (32 << 20))); d = f.read()
    i = d.find(b'mvhd'); v = d[i + 4]
    if v == 1: ts, du = struct.unpack('>IQ', d[i + 24:i + 36])
    else: ts, du = struct.unpack('>II', d[i + 16:i + 24])
    return du / ts
for dst, src in P.get('copy', {}).items():
    q = os.path.join(OUT, dst)
    try: shutil.copyfile(src, q); log.append('copy %s %d bytes md5 %s' % (dst, os.path.getsize(q), md5(q)) + ('  %.3f s' % mp4_seconds(q) if dst.endswith('.mp4') else ''))
    except Exception as e: log.append('COPY FAILED %s: %s' % (dst, e))
for dst, (src, vid) in P.get('audio', {}).items():
    q = os.path.join(OUT, dst)
    try:
        secs = mp4_seconds(vid); w = wave.open(src, 'rb'); ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); data = w.readframes(n); w.close()
        want = int(round(secs * sr)); fb = ch * sw; data = data[:want * fb] + b'\x00' * max(0, (want - n) * fb)
        o = wave.open(q, 'wb'); o.setnchannels(ch); o.setsampwidth(sw); o.setframerate(sr); o.writeframes(data); o.close()
        log.append('audio %s: %.3f s (source %.3f s, video %.3f s) %d Hz %d ch md5 %s' % (dst, want / sr, n / sr, secs, sr, ch, md5(q)))
    except Exception as e: log.append('AUDIO FAILED %s: %s' % (dst, e))
for dst, rp in P.get('fetch', {}).items():
    q = os.path.join(OUT, dst)
    try: data = urllib.request.urlopen(P['base'].rstrip('/') + '/' + rp, timeout=120).read(); open(q, 'wb').write(data); log.append('fetch %s %d bytes md5 %s' % (dst, len(data), hashlib.md5(data).hexdigest()))
    except Exception as e: log.append('FETCH FAILED %s: %s' % (dst, e))
log.append('folder %s: %s' % (OUT, ', '.join(sorted(os.listdir(OUT)))))
txt = '\n'.join(log); open(os.path.join(OUT, 'manifest.txt'), 'w').write(txt)
F_ = os.path.join(os.path.expanduser('~/Videos/VideoStudio/Cine'), P.get('film', 'Homework2'), 'release_log.txt'); open(F_, 'w').write(txt)
bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
