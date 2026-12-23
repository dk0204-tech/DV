from PIL import Image
import sys, os, glob

src, dst, width = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, '*.png'))):
    im = Image.open(p).convert('RGB')
    w, h = im.size
    if w > width:
        im = im.resize((width, round(h * width / w)), Image.LANCZOS)
    out = os.path.join(dst, os.path.splitext(os.path.basename(p))[0] + '.jpg')
    im.save(out, quality=82)
    print(os.path.basename(p), (w, h), '->', im.size)
