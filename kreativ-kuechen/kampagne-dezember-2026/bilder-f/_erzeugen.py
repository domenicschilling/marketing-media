#!/usr/bin/env python3
# Erzeugt die HTML-Quellen für die 10 Bilder zu den Felix-Videos (feed + story) in bilder-f/
# Regel Domenic 08.12.2026: keine Fotos/Standbilder von Felix, alle Texte in Ich-Form aus Felix' Sicht.
import os
OUT = os.path.expanduser("~/mm-kk-dez/content/kreativ-kuechen/kampagne-dezember-2026/bilder-f")
R = "../../../../landingpages/kreativ-kuechen/img/"
LW = R + "logo-weiss.png"
LD = R + "logo-dunkel.png"
VIZ = R + "viz/"


def page(name, title, h, css, body):
    html = f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><link rel="stylesheet" href="../../../_ds-werbekonzept/vorlagen/boom.css"><link rel="stylesheet" href="kf.css"><title>{title}</title><style>
{css}
</style></head><body>
<div class="ds" data-w="1080" data-h="{h}">
{body}
</div></body></html>
'''
    open(os.path.join(OUT, name), "w").write(html)


KNOPF = '<div class="knopf cta"><span>Kostenlosen Planungstermin vereinbaren</span><span class="pfeil">→</span></div>'


def kn(s, feed_bottom, story_top=1128):
    """Knopf: im Feed unten, in der Story innerhalb der Safe-Zone (endet vor y 1248)."""
    return f".knopf{{left:60px;right:60px;{'bottom:%dpx' % feed_bottom if not s else 'top:%dpx' % story_top}}}"


# ---------------- f1-b1 Riesenzahl 90 → 100 ----------------
def f1b1(h):
    s = h == 1920
    css = f'''
.ds{{background:radial-gradient(120% 80% at 80% 10%,#2a2622 0%,#151617 60%)}}
.logo-bild{{left:60px;top:{60 if not s else 290}px}}
.ort{{right:60px;top:{74 if not s else 304}px;font-size:26px}}
.lab{{position:absolute;left:62px;font:800 40px/1 var(--bf);letter-spacing:.01em}}
.lab1{{top:{200 if not s else 395}px;color:#9a958e}}
.n90{{position:absolute;left:44px;top:{225 if not s else 420}px;font:800 {300 if not s else 250}px/.9 var(--hf);font-variation-settings:"opsz" 144;letter-spacing:-.04em;color:#5f5b57;white-space:nowrap}}
.n90::after{{content:"";position:absolute;left:-10px;right:-20px;top:48%;height:{26 if not s else 22}px;background:var(--rot);transform:rotate(-9deg);border-radius:4px;box-shadow:0 4px 0 rgba(0,0,0,.3)}}
.lab2{{top:{555 if not s else 690}px;color:var(--signal)}}
.zeile.n100{{position:absolute;left:40px;top:{585 if not s else 718}px;font-size:{370 if not s else 300}px;font-weight:800;font-style:italic;color:var(--signal);line-height:.9;letter-spacing:-.04em;white-space:nowrap}}
.unterzeile{{left:62px;right:60px;top:{955 if not s else 1000}px;font-size:40px}}
{kn(s, 70)}
.fuss{{position:absolute;left:0;right:0;top:1250px;bottom:0;background:url({VIZ}anthrazit.webp) 38% 70%/cover no-repeat}}
.fuss span{{position:absolute;right:20px;bottom:20px}}
.fuss::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#151617 0%,rgba(21,22,23,0) 35%)}}
'''
    body = f'''{'<div class="fuss"><span class="viz pflicht">Visualisierung</span></div>' if s else ''}<img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen"><span class="ort">Oberhaid bei Bamberg</span>
<div class="lab lab1">Rabatt</div><div class="n90">90 %</div>
<div class="lab lab2">Qualität und Service</div><h1 class="zeile n100">100 %</h1>
<p class="unterzeile">Keine Fake-Rabatte. Dafür ein <b>ehrlicher Preis</b>, und ich plane Ihre Küche persönlich.</p>
{KNOPF}'''
    return css, body


# ---------------- f1-b2 Gegenüberstellung Rabatt-Theater vs. ehrliches Angebot ----------------
def f1b2(h):
    s = h == 1920
    H = 880 if not s else 1920
    band_top = 0 if not s else 900
    bt = 150 if not s else 392   # Blatt oben
    css = f'''
.haelfte{{height:{H}px;bottom:auto}}
.links{{left:0;background:#FFE11A;color:#D7191F;border-right:6px solid #151617}}
.links .inhalt{{position:absolute;left:0;right:0;top:{150 if not s else 405}px;display:flex;flex-direction:column;align-items:center;text-align:center}}
.links .mega{{font:900 70px/.9 "Archivo";font-stretch:70%;text-transform:uppercase;transform:rotate(-4deg)}}
.links .proz{{font:900 200px/.85 "Archivo";font-stretch:62%;letter-spacing:-.02em;margin-top:14px;transform:rotate(-4deg);text-shadow:6px 6px 0 #151617;white-space:nowrap}}
.links .bis{{font:900 44px/1 "Archivo";font-stretch:80%;text-transform:uppercase;background:#D7191F;color:#FFE11A;padding:10px 16px;margin-top:26px;transform:rotate(3deg)}}
.links .stern{{font:600 30px/1.25 var(--bf);color:#4a3c00;margin-top:26px}}
.rechts{{left:540px;background:#E9E3D8}}
.rechts::before{{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(21,22,23,.035) 0 2px,transparent 2px 46px)}}
.blatt{{position:absolute;left:58px;right:52px;top:{bt}px;background:#FFFDF9;color:#151617;border-radius:6px;padding:{"40px 38px 36px" if not s else "34px 36px 30px"};box-shadow:0 2px 0 rgba(0,0,0,.06),0 22px 40px rgba(60,45,25,.28);transform:rotate(1.6deg)}}
.blatt::before{{content:"";position:absolute;left:50%;top:-16px;width:120px;height:34px;margin-left:-60px;background:rgba(242,181,68,.75);transform:rotate(-3deg)}}
.blatt .kopf{{font:800 30px/1 var(--bf);letter-spacing:.1em;text-transform:uppercase;color:#7A5029}}
.blatt .titel{{font:700 46px/1.02 var(--hf);font-variation-settings:"opsz" 144;letter-spacing:-.02em;margin-top:14px}}
.blatt ul{{list-style:none;margin:{22 if not s else 16}px 0 0;padding:0}}
.blatt li{{font:700 30px/1.2 var(--bf);padding:{12 if not s else 9}px 0;border-top:2px solid #E6DFD3;display:flex;gap:14px;align-items:center}}
.blatt li i{{flex:none;width:34px;height:34px;border-radius:50%;background:#2FB36B;color:#fff;font:900 26px/34px var(--bf);font-style:normal;text-align:center}}
.blatt .ende{{margin-top:{14 if not s else 8}px;padding-top:{16 if not s else 10}px;border-top:4px double #151617;font:800 30px/1 var(--bf);letter-spacing:.08em;text-transform:uppercase;color:#4F4A44}}
.blatt .ende span{{display:block;margin-top:10px;font:italic 700 38px/1 var(--hf);letter-spacing:0;text-transform:none;color:#8C5E33}}
.etikett{{top:{40 if not s else 290}px;font:800 44px/1 var(--bf);text-transform:none;z-index:2}}
.etikett span{{display:inline-block;padding:14px 20px;border-radius:12px}}
.links .etikett span{{background:#151617;color:#FFE11A}}
.rechts .etikett span{{background:#151617;color:var(--signal)}}
.urteil{{top:{H-150}px;z-index:3;{"display:none" if s else ""}}}
.etikett span b{{display:inline-block;width:44px;height:44px;border-radius:50%;margin-right:12px;font:900 30px/44px var(--bf);text-align:center;vertical-align:-4px;color:#fff}}
.band{{position:absolute;left:0;right:0;top:{H if not s else band_top}px;bottom:0;background:#151617;box-shadow:0 -10px 30px rgba(0,0,0,.3)}}
.band .logo-bild{{right:60px;top:{50 if not s else 46}px}}
.fuss{{position:absolute;left:0;right:0;top:{1270-band_top}px;bottom:0;background:url({VIZ}k/insel-weiss-eiche.webp) 50% 60%/cover no-repeat}}
.fuss::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#151617 0%,rgba(21,22,23,0) 30%)}}
.fuss span{{position:absolute;right:20px;bottom:20px}}
.zeile{{position:absolute;left:60px;right:60px;top:{H+36 if not s else band_top+30}px;font-size:92px}}
{kn(s, 56, 1140)}
'''
    body = f'''<div class="haelfte links"><div class="etikett"><span>{'<b style="background:#E3342B">✕</b>' if s else ''}Rabatt-Theater</span></div>
<div class="inhalt"><div class="mega">Mega-Aktion</div><div class="proz">−90 %*</div><div class="bis">nur bis Sonntag!</div><div class="stern">*auf einen „Listenpreis“,<br>den keiner zahlt</div></div>
<div class="urteil nein">✕</div></div>
<div class="haelfte rechts"><div class="etikett"><span>{'<b style="background:#2FB36B">✓</b>' if s else ''}Bei mir</span></div>
<div class="blatt"><div class="kopf">Ihr Angebot</div><div class="titel">Ihre Küche, persönlich geplant</div>
<ul><li><i>✓</i>ehrlicher Preis</li><li><i>✓</i>kein Sternchen</li><li><i>✓</i>keine Frist</li></ul>
<div class="ende">Endpreis<span>von Anfang an klar.</span></div></div>
<div class="urteil ja">✓</div></div>
<div class="band"><img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">{'<div class="fuss"><span class="viz pflicht">Visualisierung</span></div>' if s else ''}</div>
<h1 class="zeile">Fake-Rabatt oder<br><em>ehrlicher Preis?</em></h1>
{KNOPF}'''
    return css, body


# ---------------- f1-b3 Zitat (Typografie über Küchen-Visualisierung) ----------------
def f1b3(h):
    s = h == 1920
    css = f'''
.ds{{background:#151617}}
.bild{{position:absolute;left:0;right:0;top:{0 if not s else 800}px;{"height:800px" if not s else "bottom:0"};background:url({VIZ}k/insel-anthrazit-marmor.webp) {"30% 55%" if not s else "24% 60%"}/cover no-repeat}}
.bild::after{{content:"";position:absolute;inset:0;background:{"linear-gradient(180deg,rgba(21,22,23,.7) 0%,rgba(21,22,23,0) 20%,rgba(21,22,23,0) 55%,#151617 92%)" if not s else "linear-gradient(180deg,#151617 0%,rgba(21,22,23,0) 24%,rgba(21,22,23,0) 70%,rgba(21,22,23,.35) 100%)"}}}
.viz{{right:20px;top:{20 if not s else 1880}px;z-index:2}}
.logo-bild{{left:60px;top:{56 if not s else 290}px;z-index:2}}
.zitat{{position:absolute;left:60px;right:60px;{"bottom:230px" if not s else "top:400px"}}}
.qm{{font:800 200px/.6 var(--hf);color:var(--signal);font-variation-settings:"opsz" 144;height:90px;margin-left:-14px}}
.zeile{{font-size:{98 if not s else 94}px;font-weight:700;line-height:.98;margin:0}}
.zeile s{{text-decoration:none;position:relative;white-space:nowrap;color:#9a958e}}
.zeile s::after{{content:"";position:absolute;left:-6px;right:-6px;top:52%;height:12px;background:var(--rot);transform:rotate(-6deg);border-radius:3px}}
.wer{{margin:30px 0 0;font:700 32px/1.2 var(--bf);color:rgba(246,243,238,.88)}}
.wer b{{font:italic 700 40px/1 var(--hf);color:var(--signal)}}
{kn(s, 56)}
'''
    body = f'''<div class="bild"></div><span class="viz pflicht">Visualisierung</span><img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">
<div class="zitat"><div class="qm">“</div>
<h1 class="zeile">Bei mir gibt’s keine <s>90&nbsp;%</s> Rabatt. Sondern <em>100&nbsp;% Qualität und Service.</em></h1>
<p class="wer">– <b>Felix</b>, FS Kreativ Küchen, Oberhaid</p></div>
{KNOPF}'''
    return css, body


# ---------------- f1-b4 Preisschild mit Stempel ----------------
def f1b4(h):
    s = h == 1920
    tagtop = 370 if not s else 548
    css = f'''
.foto{{inset:0;background-image:url({VIZ}anthrazit.webp);background-size:cover;background-position:58% 50%}}
.foto::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(21,22,23,.94) 0%,rgba(21,22,23,.78) {"26%" if not s else "28%"},rgba(21,22,23,.45) 50%,rgba(21,22,23,.88) {"72%" if not s else "58%"},rgba(21,22,23,{".97" if not s else ".9"}) {"100%" if not s else "66%"},rgba(21,22,23,.35) 100%)}}
.viz{{right:20px;top:{20 if not s else 1880}px}}
.logo-bild{{left:60px;top:{56 if not s else 1310}px}}
.zeile{{position:absolute;left:60px;right:60px;top:{140 if not s else 300}px;font-size:94px}}
.schnur{{position:absolute;left:560px;top:{tagtop-110}px;width:4px;height:140px;background:#d9cbb4;transform:rotate(22deg);transform-origin:top;display:none}}
.tag{{position:absolute;left:290px;top:{tagtop}px;width:500px;height:470px;background:#F4EBDD;border-radius:30px;transform:rotate(-7deg);box-shadow:0 26px 40px rgba(0,0,0,.55);color:#D7191F;text-align:center}}
.tag::before{{content:"";position:absolute;top:26px;left:50%;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#151617}}
.tag .a{{position:absolute;left:0;right:0;top:92px;font:900 54px/1 "Archivo";font-stretch:75%;text-transform:uppercase;color:#151617}}
.tag .p{{position:absolute;left:0;right:0;top:160px;font:900 190px/1 "Archivo";font-stretch:62%;white-space:nowrap}}
.tag .b{{position:absolute;left:0;right:0;top:370px;font:900 46px/1 "Archivo";font-stretch:80%;text-transform:uppercase;color:#151617}}
.stempel{{position:absolute;left:250px;top:{tagtop+330}px;transform:rotate(-12deg);border:9px solid var(--rot);color:var(--rot);background:#F6F3EE;font:900 56px/1 var(--bf);text-transform:uppercase;padding:16px 26px;border-radius:14px;box-shadow:0 14px 24px rgba(0,0,0,.4);white-space:nowrap}}
.unterzeile{{left:60px;right:60px;top:{955 if not s else 1062}px;font-size:{48 if not s else 42}px}}
{kn(s, 66, 1140)}
'''
    body = f'''<div class="foto"></div><span class="viz pflicht">Visualisierung</span><img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">
<h1 class="zeile">Dieses Schild finden Sie <em>bei mir nicht.</em></h1>
<div class="schnur"></div><div class="tag"><div class="a">Super-Aktion</div><div class="p">−90 %</div></div>
<div class="stempel">Gibt’s hier nicht</div>
<p class="unterzeile">Dafür einen <b>ehrlichen Endpreis</b> von Anfang an.</p>
{KNOPF}'''
    return css, body


# ---------------- f1-b5 "Dann scrollen Sie weiter" (Handy, an dem Rabatt-Plakate vorbeiscrollen) ----------------
def f1b5(h):
    s = h == 1920
    # Feed: Handy rechts neben dem Text. Story: Text oben über die ganze Breite, Handy ragt unter dem Knopf von unten ins Bild.
    # Anschnitte der Plakate liegen immer in deren leerem Rand, nie in einer Schrift (Befund Prüfer 08.12.).
    if not s:
        hx, hw, pt, ph, rot, lauf_top, ph_post, bfs = 618, 404, 118, 1050, 4, -269, 300, 120
    else:
        hx, hw, pt, ph, rot, lauf_top, ph_post, bfs = 290, 540, 1300, 900, -4, 22, 300, 124
    css = f'''
.ds{{background:radial-gradient(90% 70% at {"85% 35%" if not s else "50% 85%"},#3a3129 0%,#1b1a19 55%,#151617 100%)}}
.logo-bild{{left:60px;top:{56 if not s else 290}px}}
.frage{{position:absolute;left:60px;{"width:500px" if not s else "right:60px"};top:{150 if not s else 420}px;font:800 46px/1.15 var(--bf);color:var(--tinte)}}
.zeile{{position:absolute;left:60px;{"width:520px" if not s else "right:60px"};top:{315 if not s else 545}px;font-size:{100 if not s else 130}px}}
.strich{{position:absolute;left:62px;width:120px;height:8px;background:var(--signal);top:{640 if not s else 840}px;border-radius:4px}}
.gegen{{position:absolute;left:60px;{"width:470px" if not s else "right:60px"};top:{680 if not s else 876}px;font:700 40px/1.2 var(--bf);color:var(--tinte)}}
.gegen b{{display:block;color:var(--signal);font-weight:800;margin-top:14px;font-size:46px}}
.handy{{position:absolute;left:{hx}px;width:{hw}px;top:{pt}px;height:{ph}px;border-radius:58px;background:#0c0c0d;padding:16px;box-shadow:0 0 0 3px #4a4440,0 40px 60px rgba(0,0,0,.6);transform:rotate({rot}deg)}}
.schirm{{position:relative;width:100%;height:100%;border-radius:44px;overflow:hidden;background:#232220}}
.lauf{{position:absolute;left:14px;right:14px;top:{lauf_top}px;display:grid;gap:14px;filter:blur(1.6px)}}
.post{{height:{ph_post}px;border-radius:18px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;font-family:"Archivo";text-transform:uppercase;overflow:hidden}}
.post b{{font:900 {bfs}px/.85 "Archivo";font-stretch:62%;letter-spacing:-.02em}}
.post small{{font:900 34px/1 "Archivo";font-stretch:75%;margin-top:10px;padding:6px 10px}}
.p1{{background:#FFE11A;color:#D7191F}} .p1 small{{background:#D7191F;color:#FFE11A}}
.p2{{background:#D7191F;color:#FFE11A}} .p2 small{{background:#FFE11A;color:#D7191F}}
.p3{{background:#FFE11A;color:#D7191F}} .p3 small{{background:#151617;color:#FFE11A}}
.p4{{background:#D7191F;color:#fff}} .p4 small{{background:#fff;color:#D7191F}}
.schirm::after{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(35,34,32,.15),rgba(35,34,32,0) 40%,rgba(35,34,32,.25))}}
.wisch{{position:absolute;left:{560 if not s else 150}px;top:{(pt + ph * 0.42) if not s else 1340:.0f}px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:3}}
.wisch .pf{{width:96px;height:96px;border-radius:50%;background:var(--signal);color:#151617;font:900 62px/96px var(--bf);text-align:center;box-shadow:0 10px 0 rgba(0,0,0,.35)}}
.wisch .sp{{width:8px;height:{150 if not s else 200}px;border-radius:4px;background:linear-gradient(180deg,rgba(242,181,68,.9),rgba(242,181,68,0))}}
{kn(s, 60, 1140)}
'''
    posts = ('<div class="post p2"><b>−70 %</b><small>nur heute</small></div>'
             '<div class="post p1"><b>−90 %*</b><small>Mega-Aktion</small></div>'
             '<div class="post p3"><b>−80 %</b><small>nur bis Sonntag</small></div>'
             '<div class="post p4"><b>−90 %</b><small>Räumung</small></div>'
             '<div class="post p2"><b>−75 %</b><small>nur heute</small></div>')
    if s:
        posts = ('<div class="post p1"><b>−90 %*</b><small>Mega-Aktion</small></div>'
                 '<div class="post p3"><b>−80 %</b><small>nur bis Sonntag</small></div>'
                 '<div class="post p2"><b>−70 %</b><small>nur heute</small></div>')
    body = f'''<img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">
<div class="handy"><div class="schirm"><div class="lauf">{posts}</div></div></div>
<div class="wisch"><div class="pf">↑</div><div class="sp"></div></div>
<p class="frage">Sie wollen 90&nbsp;% Rabatt auf Ihre neue Küche?</p>
<h1 class="zeile">Dann scrollen Sie <em>weiter.</em></h1>
<div class="strich"></div>
<p class="gegen">Ihnen ist Qualität wichtiger als Fake-Rabatte?<b>Dann kommen Sie zu mir.</b></p>
{KNOPF}'''
    return css, body


# ---------------- f2-b1 Riesenzahl 15–20 Jahre (hell) ----------------
def f2b1(h):
    s = h == 1920
    d = 0 if not s else 210
    css = f'''
.ds{{background:var(--kalk);color:#151617}}
.logo-bild{{left:60px;top:{60+d}px}}
.ort{{right:60px;top:{76+d}px;color:#625D57;font-size:26px}}
.vor{{position:absolute;left:62px;top:{200+d}px;font:800 48px/1.1 var(--bf);color:#151617}}
.zeile.zahl{{position:absolute;left:40px;top:{262+d}px;font-size:{390 if not s else 330}px;color:#151617;letter-spacing:-.05em;line-height:.88;white-space:nowrap}}
.jahre{{position:absolute;left:52px;top:{590+d if not s else 765}px;font:italic 700 {210 if not s else 170}px/.9 var(--hf);color:var(--eiche);font-variation-settings:"opsz" 144,"SOFT" 30;letter-spacing:-.03em}}
.linie{{position:absolute;left:62px;width:140px;height:8px;background:var(--eiche);top:{835 if not s else 962}px;border-radius:4px}}
.nach{{position:absolute;left:62px;right:60px;top:{870 if not s else 988}px;font:600 {38 if not s else 34}px/1.28 var(--bf);color:#2b2a28}}
.nach b{{font-weight:800;color:#151617}}
{kn(s, 66, 1135)}
.knopf{{background:#151617;color:var(--tinte)}}
.knopf .pfeil{{color:var(--signal)}}
.fuss{{position:absolute;left:0;right:0;top:1260px;bottom:0;background:url({VIZ}eiche.webp) 50% 60%/cover no-repeat}}
.fuss::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,var(--kalk) 0%,rgba(246,243,238,0) 30%)}}
.fuss span{{position:absolute;right:20px;bottom:20px}}
'''
    body = f'''{'<div class="fuss"><span class="viz pflicht">Visualisierung</span></div>' if s else ''}<img class="logo-bild" src="{LD}" alt="FS Kreativ Küchen"><span class="ort">Oberhaid bei Bamberg</span>
<p class="vor">Eine Küche kauft man für</p>
<h1 class="zeile zahl">15–20</h1><div class="jahre">Jahre.</div>
<div class="linie"></div>
<p class="nach">Warum dann mit <b>08/15-Planung</b> zufriedengeben? Ich plane Ihre Küche persönlich, passend zu Ihren Wünschen und Ihrem Budget.</p>
{KNOPF}'''
    return css, body


# ---------------- f2-b2 Skizze → Küche ----------------
def f2b2(h):
    s = h == 1920
    it, ih = (350, 770) if not s else (760, 1160)
    lab = it + ih - 80 if not s else 1150
    import math
    P = 8 if not s else 6
    W = math.degrees(math.atan(2 * P / 100 * 1080 / ih))
    css = f'''
.logo-bild{{left:60px;top:{40 if not s else 290}px}}
.zeile{{position:absolute;left:60px;right:60px;top:{118 if not s else 380}px;font-size:{94 if not s else 92}px}}
.bild{{position:absolute;left:0;right:0;top:{it}px;height:{ih}px;overflow:hidden}}
.bild div{{position:absolute;inset:0;background-size:cover;background-position:40% 55%}}
.skizze{{background-image:url({VIZ}skizze.webp)}}
.fertig{{background-image:url({VIZ}weiss.webp);clip-path:polygon({50+P}% 0,100% 0,100% 100%,{50-P}% 100%)}}
.naht{{position:absolute;top:{it}px;height:{ih}px;left:0;right:0}}
.naht::after{{content:"";position:absolute;top:0;bottom:0;left:50%;width:10px;margin-left:-5px;background:var(--signal);transform:skewX(-{W:.2f}deg)}}
.marke{{position:absolute;font:800 32px/1 var(--bf);padding:12px 16px;border-radius:10px;top:{lab}px}}
.m1{{left:40px;background:#151617;color:var(--tinte)}}
.m2{{right:40px;background:var(--signal);color:#151617}}
.viz{{right:40px;top:{it+20}px}}
{kn(s, 60, 600)}
'''
    body = f'''<img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">
<h1 class="zeile">Nicht vom Fließband. <em>Für Ihren Raum geplant.</em></h1>
<div class="bild"><div class="skizze"></div><div class="fertig"></div></div><div class="naht"></div>
<span class="viz pflicht">Visualisierung</span>
<span class="marke m1">Ihre Maße &amp; Wünsche</span><span class="marke m2">Ihre Küche</span>
{KNOPF}'''
    return css, body


# ---------------- f2-b3 Zitat (Karte über Küche nach Maß) ----------------
def f2b3(h):
    s = h == 1920
    css = f'''
.ds{{background:#1d1f1c}}
.foto{{{"inset:0" if not s else "left:0;right:0;top:834px;bottom:0"};background-image:url({VIZ}k/u-salbei-eiche.webp);background-size:cover;background-position:{"46% 50%" if not s else "44% 50%"}}}
.foto::before{{content:"";position:absolute;inset:0;background:{"linear-gradient(180deg,rgba(21,22,23,.55) 0%,rgba(21,22,23,0) 16%,rgba(21,22,23,0) 45%,rgba(21,22,23,.55) 70%,rgba(21,22,23,.85) 100%)" if not s else "linear-gradient(180deg,#1d1f1c 0%,rgba(29,31,28,0) 22%,rgba(29,31,28,0) 75%,rgba(29,31,28,.3) 100%)"}}}
.viz{{right:20px;top:{20 if not s else 1880}px}}
.logo-bild{{left:60px;top:{56 if not s else 290}px}}
.karte{{position:absolute;left:44px;right:44px;top:{690 if not s else 430}px;background:var(--kalk);color:#151617;border-radius:28px;padding:44px 46px 38px;box-shadow:0 24px 50px rgba(0,0,0,.5);transform:rotate(-1.2deg)}}
.karte .zeile{{font-size:{72 if not s else 82}px;font-weight:700;line-height:1.02;color:#151617}}
.karte .zeile em{{color:var(--eiche)}}
.karte .ich{{font:600 32px/1.3 var(--bf);color:#2b2a28;margin-top:20px}}
.karte .wer{{font:700 28px/1.2 var(--bf);color:#625D57;margin-top:16px}}
.karte .wer b{{font:italic 700 36px/1 var(--hf);color:var(--eiche)}}
{kn(s, 44, 1136)}
'''
    body = f'''<div class="foto"></div><span class="viz pflicht">Visualisierung</span><img class="logo-bild" src="{LW}" alt="FS Kreativ Küchen">
<div class="karte"><h1 class="zeile">„Keine Planung am Fließband, <em>nichts von der Stange …</em>“</h1><p class="ich">Ich plane Ihre Küche nach Ihren Wünschen und Ihrem Budget.</p><p class="wer">– <b>Felix</b>, FS Kreativ Küchen, Oberhaid</p></div>
{KNOPF}'''
    return css, body


# ---------------- f2-b4 Zeitstrahl bis 2046 ----------------
def f2b4(h):
    s = h == 1920
    tl = 870 if not s else 830
    css = f'''
.foto{{inset:0;background-image:url({VIZ}eiche.webp);background-size:cover;background-position:55% 50%}}
.foto::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(21,22,23,.95) 0%,rgba(21,22,23,.85) {"30%" if not s else "25%"},rgba(21,22,23,0) {"40%" if not s else "30%"},rgba(21,22,23,0) {"52%" if not s else "36%"},rgba(21,22,23,.92) {"61%" if not s else "41%"},rgba(21,22,23,.95) {"100%" if not s else "66%"},rgba(21,22,23,.4) 100%)}}
.viz{{right:20px;top:{20 if not s else 1880}px}}
.zeile{{position:absolute;left:60px;right:60px;top:{56 if not s else 290}px;font-size:{120 if not s else 112}px}}
.vor{{position:absolute;left:62px;right:60px;top:{300 if not s else 425}px;font:700 42px/1.2 var(--bf);color:var(--tinte)}}
.strahl{{position:absolute;left:80px;right:80px;top:{tl}px;height:8px;background:linear-gradient(90deg,var(--signal),rgba(242,181,68,.4));border-radius:4px}}
.tick{{position:absolute;top:{tl-10}px;width:4px;height:28px;background:rgba(246,243,238,.55)}}
.jahr{{position:absolute;top:{tl+34}px;font:700 30px/1 var(--bf);color:rgba(246,243,238,.75);transform:translateX(-50%)}}
.punkt{{position:absolute;top:{tl-18}px;width:44px;height:44px;margin-left:-22px;border-radius:50%;background:var(--signal);box-shadow:0 0 0 10px rgba(242,181,68,.25)}}
.jahr.gross{{font:800 38px/1 var(--bf);color:var(--signal);top:{tl+40}px}}
.notiz{{position:absolute;top:{tl-72}px;font:800 30px/1 var(--bf);color:var(--tinte);white-space:nowrap}}
.unterzeile{{left:60px;right:60px;top:{tl+110}px;font-size:{38 if not s else 36}px}}
{kn(s, 56, 1138)}
'''
    xs = [100 + i * (880 / 4) for i in range(5)]
    years = [2026, 2031, 2036, 2041, 2046]
    ticks = "".join(f'<div class="tick" style="left:{x-2:.0f}px"></div>' for x in xs[1:4])
    labs = "".join(f'<span class="jahr" style="left:{x:.0f}px">{y}</span>' for x, y in zip(xs[1:4], years[1:4]))
    body = f'''<div class="foto"></div><span class="viz pflicht">Visualisierung</span>
<h1 class="zeile">Planen Sie{"<br>" if not s else " "}<em>bis 2046.</em></h1>
<p class="vor">Eine Küche kauft man für 15 bis 20 Jahre.</p>
<div class="strahl"></div>{ticks}{labs}
<div class="punkt" style="left:100px"></div><span class="jahr gross" style="left:100px">2026</span><span class="notiz" style="left:62px">Heute geplant</span>
<div class="punkt" style="left:980px"></div><span class="jahr gross" style="left:980px">2046</span><span class="notiz" style="right:62px">Immer noch Ihre Küche</span>
<p class="unterzeile">Darum plane ich sie persönlich: <b>passend zu Ihren Wünschen und Ihrem Budget.</b></p>
{KNOPF}'''
    return css, body


# ---------------- f2-b5 Umfrage "Wie lange soll sie halten?" ----------------
def f2b5(h):
    s = h == 1920
    w = 440 if not s else 630
    css = f'''
.foto{{inset:0;background-image:url({VIZ}hoch.webp);background-size:cover;background-position:50% {"62%" if not s else "50%"}}}
.foto::before{{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(21,22,23,.94) 0%,rgba(21,22,23,.7) {"30%" if not s else "32%"},rgba(21,22,23,.35) {"48%" if not s else "46%"},rgba(21,22,23,.6) {"60%" if not s else "52%"},rgba(21,22,23,.92) {"80%" if not s else "62%"},rgba(21,22,23,.85) {"100%" if not s else "67%"},rgba(21,22,23,.25) 100%)}}
.viz{{right:20px;top:{20 if not s else 1880}px}}
.anruf{{position:absolute;left:60px;top:{56 if not s else 290}px;font:800 40px/1 var(--bf);text-transform:none;letter-spacing:0;padding:16px 24px}}
.zeile{{position:absolute;left:60px;right:60px;top:{150 if not s else 380}px;font-size:{108 if not s else 106}px}}
.wahl{{position:absolute;left:60px;width:620px;top:{w}px;display:grid;gap:{20 if not s else 16}px}}
.chip{{display:flex;align-items:center;gap:22px;background:#fff;color:#151617;border-radius:22px;padding:{"24px 28px" if not s else "20px 28px"};font:800 48px/1 var(--bf);box-shadow:0 12px 28px rgba(0,0,0,.35)}}
.chip i{{width:40px;height:40px;border-radius:50%;border:5px solid #b8b2a9;flex:none}}
.chip.an{{outline:7px solid var(--signal)}}
.chip.an i{{border-color:#151617;background:radial-gradient(circle,#151617 0 42%,transparent 46%)}}
.chip.leise{{opacity:.82}}
.tap{{position:absolute;font-size:100px;line-height:1;left:600px;top:{w+2*116+30 if not s else w+2*104+26}px;filter:drop-shadow(0 8px 10px rgba(0,0,0,.45))}}
.unterzeile{{left:60px;right:60px;top:{840 if not s else 965}px;font-size:{42 if not s else 36}px;text-shadow:0 2px 12px rgba(0,0,0,.6)}}
{kn(s, 64, 1135)}
'''
    body = f'''<div class="foto"></div><span class="viz pflicht">Visualisierung</span>
<div class="anruf">Neue Küche geplant?</div>
<h1 class="zeile">Wie lange soll sie <em>halten?</em></h1>
<div class="wahl"><div class="chip leise"><i></i>5 Jahre</div><div class="chip leise"><i></i>10 Jahre</div><div class="chip an"><i></i>15–20 Jahre</div></div>
<div class="tap">👆</div>
<p class="unterzeile">Dann verdient sie mehr als <b>08/15-Planung.</b> Ich plane sie persönlich, nach Ihren Wünschen und Ihrem Budget.</p>
{KNOPF}'''
    return css, body


ALLE = {"f1-b1": ("Riesenzahl 90→100", f1b1), "f1-b2": ("Gegenüberstellung", f1b2), "f1-b3": ("Zitat", f1b3),
        "f1-b4": ("Preisschild", f1b4), "f1-b5": ("Scroll weiter", f1b5), "f2-b1": ("Riesenzahl 15–20", f2b1),
        "f2-b2": ("Skizze→Küche", f2b2), "f2-b3": ("Zitat", f2b3), "f2-b4": ("Zeitstrahl 2046", f2b4),
        "f2-b5": ("Umfrage Haltbarkeit", f2b5)}
if __name__ == "__main__":
    for k, (t, fn) in ALLE.items():
        for fmt, h in (("feed", 1350), ("story", 1920)):
            css, body = fn(h)
            page(f"{k}-{fmt}.html", f"{k} {t} {fmt}", h, css, body)
    print("ok")
