# stitch 9 thumbnail tiles (given in order t00..t22 as file-name suffixes) from the tool-results folder into one image
import sys, glob
from PIL import Image
D = '/root/.claude/projects/-home-claude/27e89ec8-d6d6-56d6-a05e-d95898a2fc7e/tool-results/'
out_path, ids = sys.argv[1], sys.argv[2:]
out = Image.new('RGB', (1920, 1080))
for i, s in enumerate(ids):
    f = glob.glob(D + '*' + s + '.jpg')[0]; im = Image.open(f).convert('RGB'); r, c = divmod(i, 3); out.paste(im.resize((640, 360)), (c * 640, r * 360))
out.save(out_path, quality=95); print('saved', out_path)
