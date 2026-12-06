# forge.script on the PC: a listing of a few folders (names, sizes, wav lengths) written to a text file that cine.read can return.
# P: {dir: film folder, look: ['vo', 'plates', 'plates/f1', 'out'], out: 'ls.txt'}
import os, wave, bmesh
D = os.path.join(os.path.expanduser(P.get('root', '~/Videos/VideoStudio/Cine')), P['dir']); lines = []
for sub in P.get('look', ['.']):
    p = os.path.join(D, sub)
    if not os.path.isdir(p): lines.append('## %s (missing)' % sub); continue
    es = sorted(os.listdir(p)); lines.append('## %s (%d)' % (sub, len(es)))
    if P.get('countOnly', {}).get(sub): lines.append('  first %s last %s' % (es[0] if es else '-', es[-1] if es else '-')); continue
    for e in es:
        q = os.path.join(p, e); s = os.path.getsize(q) if os.path.isfile(q) else -1; extra = ''
        if e.endswith('.wav') and s > 44:
            try: w = wave.open(q); extra = ' %.2fs %dHz' % (w.getnframes() / w.getframerate(), w.getframerate()); w.close()
            except Exception as ex: extra = ' (%s)' % ex
        lines.append('  %s %d%s' % (e, s, extra))
open(os.path.join(D, P.get('out', 'ls.txt')), 'w').write('\n'.join(lines))
bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
