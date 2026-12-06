# forge.script on the PC: run one of the film's Python tools (numpy from Blender's Python) in the film folder.
# P: {dir: film folder under ~/Videos/VideoStudio/Cine, script: 'audio.py', argv: [...], log: 'run_audio_en.txt'}
import os, sys, io, contextlib, bmesh, traceback
D = os.path.join(os.path.expanduser(P.get('root', '~/Videos/VideoStudio/Cine')), P['dir']); f = os.path.join(D, P['script'])
buf = io.StringIO(); old = os.getcwd(); os.chdir(D); sys.argv = [f] + list(P.get('argv', []))
try:
    with contextlib.redirect_stdout(buf): exec(compile(open(f).read(), f, 'exec'), {'__file__': f, '__name__': '__main__'})
except Exception: buf.write('\nERROR\n' + traceback.format_exc())
os.chdir(old); open(os.path.join(D, P.get('log', 'run_log.txt')), 'w').write(buf.getvalue())
bm = bmesh.new(); F.box(bm, (0, 0, 0.05), (0.1, 0.1, 0.1), 0); F.obj('done', bm, [F.mat('#808080', 0.5, 0, None)])
