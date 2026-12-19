#!/usr/bin/env python3
"""Bilder schneller ausliefern (Tempo-Runde 19.12.2026): AVIF/WebP in passenden Breiten + srcset.

Zwei Schritte:
  1) erzeugen  – legt Varianten in public/assets/opt/ an (Name mit Prüfsumme der Quelle, darum 1 Jahr Cache).
                 Braucht Pillow mit AVIF:  uvx --with pillow python dev/bilder-tempo.py erzeugen
  2) einbauen  – setzt <picture data-opt> mit <source type="image/avif|webp" srcset sizes> um die <img>-Tags
                 der genannten Seiten. Reines Python, läuft am Ende von dev/website/website-bauen.py mit.
                 Wiederholbar: alte <picture data-opt> werden erst ausgepackt, dann neu gesetzt.

Das Aussehen bleibt gleich: <img> (src, Größe, alt, loading, Klassen) bleibt unverändert als Rückfall stehen,
<picture> bekommt display:contents und erzeugt damit keine eigene Box im Layout.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
OPT = PUB / "assets" / "opt"
LISTE = ROOT / "dev" / "bilder-tempo.json"

HANDY = "(min-width: 1000px) 345px, 68vw"
# Quelle → Breiten (px) und sizes (wie breit das Bild auf der Seite erscheint; gemessen 19.12. bei 390 und 1280 px)
BILDER = {
    "/assets/start/kampagne/app-lena-offen.webp": {"breiten": [480, 600], "sizes": HANDY},
    "/assets/start/kampagne/app-zahlungen.webp": {"breiten": [480, 600], "sizes": HANDY},
    "/assets/start/kampagne/app-mitteilung.webp": {"breiten": [480, 600], "sizes": HANDY},
    "/assets/start/zahlungslink-whatsapp.webp": {"breiten": [480, 592], "sizes": HANDY},
    "/assets/start/handy-kunde.webp": {"breiten": [480, 600], "sizes": HANDY},
    # Hero-Handybilder (handy-*-oben.webp) bewusst NICHT: das Kopf-Skript der Startseite lädt sie vor und tauscht img.src
    # je nach utm_content – mit <source> davor würde der Tausch nicht greifen.
    "/assets/start/figur.webp": {"breiten": [240, 400], "sizes": "(min-width: 1000px) 260px, 160px", "q": 80},
    # Wortmarke (PNG mit Farbpalette, 12 KB) bleibt: verlustfreies WebP wäre größer, AVIF macht die Kanten weich
    "/media/studio-video/cover.jpg": {"breiten": [360, 720], "sizes": "(min-width: 700px) 240px, 45vw"},
}

# Video-Vorschaubilder (poster kann kein srcset): daneben als WebP in 720 px Breite, app.html/app.js zeigen darauf
POSTER = ["/media/studio-video/cover.jpg", "/media/studio-video/cover-feed.jpg"]

# Seiten, in denen <img> mit diesen Quellen ein <picture> bekommen (Ordner-Seiten: index.html darin)
SEITEN = ["index.html", "studios.html", "studios-raten.html", "raten.html", "app.html",
          "ratgeber.html", "tattoo-anzahlung.html", "tattoo-finanzieren.html", "ratenzahlung-tattoostudio.html",
          "impressum.html", "datenschutz.html", "vertrag.html", "avv.html", "404.html"]
for _d in ("funktionen", "so-gehts", "preis", "fragen", "ueber-uns"):
    for _p in sorted((PUB / _d).rglob("index.html")) if (PUB / _d).exists() else []:
        SEITEN.append(str(_p.relative_to(PUB)))


def kurz(pfad):
    return hashlib.sha1((PUB / pfad.lstrip("/")).read_bytes()).hexdigest()[:8]


def erzeugen():
    from PIL import Image, features  # nur hier gebraucht
    if not features.check("avif"):
        sys.exit("Pillow ohne AVIF – bitte: uvx --with pillow python dev/bilder-tempo.py erzeugen")
    OPT.mkdir(parents=True, exist_ok=True)
    liste, behalten = {}, set()
    for src, cfg in BILDER.items():
        quelle = PUB / src.lstrip("/")
        if not quelle.exists():
            print("fehlt:", src); continue
        h = kurz(src)
        stamm = Path(src).stem
        im = Image.open(quelle)
        im.load()
        alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        im = im.convert("RGBA" if alpha else "RGB")
        eintrag = {"avif": [], "webp": []}
        for w in cfg["breiten"]:
            w = min(w, im.width)
            hgt = round(im.height * w / im.width)
            v = im if w == im.width else im.resize((w, hgt), Image.LANCZOS)
            if w == im.width and src.endswith(".webp"):
                eintrag["webp"].append([src, w])  # volle Breite: das Original-WebP bleibt (kein zweites Verlust-Kodieren)
            else:
                n_webp = f"{stamm}-{w}.{h}.webp"
                v.save(OPT / n_webp, "WEBP", quality=82, method=6)
                eintrag["webp"].append([f"/assets/opt/{n_webp}", w]); behalten.add(n_webp)
            if cfg.get("avif", True):
                n_avif = f"{stamm}-{w}.{h}.avif"
                v.save(OPT / n_avif, "AVIF", quality=cfg.get("q", 60), speed=4)
                eintrag["avif"].append([f"/assets/opt/{n_avif}", w]); behalten.add(n_avif)
        orig = quelle.stat().st_size
        gross = (eintrag["avif"] or eintrag["webp"])[-1][0]
        print(f"{src}: {orig // 1024} KB → {Path(gross).name} {(PUB / gross.lstrip('/')).stat().st_size // 1024} KB")
        eintrag["sizes"] = cfg["sizes"]
        liste[src] = eintrag
    for src in POSTER:
        q = PUB / src.lstrip("/")
        im = Image.open(q).convert("RGB")
        w = min(720, im.width)
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(q.with_suffix(".webp"), "WEBP", quality=80, method=6)
        print(f"{src}: {q.stat().st_size // 1024} KB → {q.with_suffix('.webp').name} {q.with_suffix('.webp').stat().st_size // 1024} KB")
    for f in OPT.iterdir():  # alte Varianten (andere Prüfsumme) weg
        if f.name not in behalten:
            f.unlink()
    LISTE.write_text(json.dumps(liste, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


AUSPACKEN = re.compile(r'<picture data-opt[^>]*>(?:<source[^>]*>)*(<img\b[^>]*>)</picture>')


def einbauen(seiten=None):
    if not LISTE.exists():
        print("bilder-tempo: keine Liste, nichts eingebaut"); return 0
    liste = json.loads(LISTE.read_text(encoding="utf-8"))
    n = 0
    for s in seiten or SEITEN:
        p = PUB / s
        if not p.exists():
            continue
        t0 = p.read_text(encoding="utf-8")
        t = AUSPACKEN.sub(lambda m: m.group(1), t0)

        def ersetze(m):
            nonlocal n
            tag, src = m.group(0), m.group(1)
            e = liste.get(src)
            if not e:
                return tag
            n += 1
            quellen = ""
            for typ in ("avif", "webp"):
                if e[typ]:
                    srcset = ", ".join(f"{u} {w}w" for u, w in e[typ])
                    quellen += f'<source type="image/{typ}" srcset="{srcset}" sizes="{e["sizes"]}">'
            return f'<picture data-opt style="display:contents">{quellen}{tag}</picture>'

        t = re.sub(r'<img\b[^>]*?\ssrc="([^"?]+)(?:\?[^"]*)?"[^>]*>', ersetze, t)
        if t != t0:
            p.write_text(t, encoding="utf-8")
    print(f"bilder-tempo: {n} Bilder mit AVIF/WebP-srcset")
    return n


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "erzeugen":
        erzeugen()
    einbauen(sys.argv[2:] if len(sys.argv) > 2 else None)
