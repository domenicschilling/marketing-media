# Karte für die Motive 01–04 und den Spot aus dem echten Shop-PDF (Quick-Look-Bild 2400×1691):
# oberer Teil bis unter „Weihnachts-Gutschein für alle Leistungen bei Tattoo Fashion Munich“ (über Gruß und Code-Kasten),
# darunter der echte untere Rand des PDFs (Rahmenlinie, Band) – nahtlos überblendet. Nur Pixel aus dem PDF, nichts gezeichnet.
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W, H = im.size
assert (W, H) == (2400, 1691), (W, H)
px = im.load()
# Quick Look setzt oben eine weiße Pixelzeile → durch die Zeile darunter ersetzen
for x in range(W):
    px[x, 0] = px[x, 1]

T0, N = 1003, 14          # Überblendung: Zeilen 1003–1016 oben (unter Textzeile 2, über Code-Kasten ab 1018)
B0 = 1577                 # entsprechen 1577–1590 unten (unter der Fußzeile 1552–1575)
B_END = H                 # bis zur Unterkante (Rahmenlinie 1642–1645)
# Zeilen 1591–1639 enthalten nur Hintergrund, Band und seitliche Rahmenlinien (senkrecht) → senkrecht gedehnt auf 80 Zeilen für mehr Luft unter dem Text
S0, S1, SN = B0 + N, 1640, 80
out = Image.new("RGB", (W, T0 + N + SN + (B_END - S1)))
out.paste(im.crop((0, 0, W, T0)), (0, 0))
op = out.load()
for i in range(N):
    a = (i + 1) / (N + 1)
    for x in range(W):
        r1, g1, b1 = px[x, T0 + i]
        r2, g2, b2 = px[x, B0 + i]
        op[x, T0 + i] = (round(r1 * (1 - a) + r2 * a), round(g1 * (1 - a) + g2 * a), round(b1 * (1 - a) + b2 * a))
out.paste(im.crop((0, S0, W, S1)).resize((W, SN), Image.BICUBIC), (0, T0 + N))
out.paste(im.crop((0, S1, W, B_END)), (0, T0 + N + SN))
out = out.resize((1600, round(out.height * 1600 / W)), Image.LANCZOS)
out.save(dst, optimize=True)
print(dst, out.size)
