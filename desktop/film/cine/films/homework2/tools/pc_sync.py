# forge.script on the PC: download files from the repo into the Cine folder; make Short film folders that share the long film's files.
# P: {base: raw URL of films/homework2 at a commit, root: '~/Videos/VideoStudio/Cine', files: {repo path: local path under root}, shorts: [{dir, film (repo path of its film.js)}], long: 'Homework2'}
import urllib.request, os, bmesh
root = os.path.expanduser(P.get('root', '~/Videos/VideoStudio/Cine')); log = []
for src, dst in P.get('files', {}).items():
    d = os.path.join(root, dst); os.makedirs(os.path.dirname(d), exist_ok=True)
    data = urllib.request.urlopen(P['base'] + '/' + src, timeout=120).read(); open(d, 'wb').write(data); log.append('%s -> %s %d' % (src, dst, len(data)))
L = os.path.join(root, P.get('long', 'Homework2'))
for sh in P.get('shorts', []):
    D = os.path.join(root, sh['dir']); os.makedirs(os.path.join(D, 'out'), exist_ok=True)
    for e in os.listdir(L):
        if e in ('film.js', 'out') or e.startswith('audio') or e.startswith('.'): continue
        p = os.path.join(D, e)
        if os.path.islink(p): os.unlink(p)
        if not os.path.exists(p): os.symlink(os.path.join(L, e), p)
    data = urllib.request.urlopen(P['base'] + '/' + sh['film'], timeout=120).read(); open(os.path.join(D, 'film.js'), 'wb').write(data); log.append('%s film.js %d, %d entries' % (sh['dir'], len(data), len(os.listdir(D))))
open(os.path.join(L, 'sync_log.txt'), 'w').write('\n'.join(log))
bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
