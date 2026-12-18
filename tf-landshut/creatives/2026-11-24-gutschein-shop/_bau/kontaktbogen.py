# Kontaktbogen aller Motive: python _bau/kontaktbogen.py <ausgabe.jpg> [feed|story] [breite]
import sys, glob, os
from PIL import Image, ImageDraw
aus, fmt, bw = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 432
hier = os.path.dirname(os.path.abspath(__file__)); ziel = os.path.dirname(hier)
fs = sorted(glob.glob(os.path.join(ziel, "0*", fmt + ".jpg")))
ims = [Image.open(f).convert("RGB") for f in fs]
h = int(ims[0].height * bw / ims[0].width)
sheet = Image.new("RGB", (bw * len(ims) + 10 * (len(ims) - 1), h + 30), (40, 40, 40))
d = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(fs, ims)):
    sheet.paste(im.resize((bw, h), Image.LANCZOS), (i * (bw + 10), 30))
    d.text((i * (bw + 10) + 6, 8), os.path.basename(os.path.dirname(f)) + " " + fmt, fill=(240, 200, 120))
sheet.save(aus, quality=88)
