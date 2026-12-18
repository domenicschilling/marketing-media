"""Funnel- und Tastatur-Prüfung nach dem Schilling-Konzept (Kapitel 13, Abschnitt 14).

Aufruf:
  pw-python funnel-tastatur.py <url> [--out ordner] [--flaeche 330] [--nur webkit|chromium]

Markierungen im HTML (wie im Muster scripts/funnel-muster.html):
  data-funnel-oeffnen    jeder Knopf, der den Funnel öffnet (der erste wird geprüft)
  data-funnel            das <dialog> des Funnels
  data-funnel-schritt    jeder Schritt ("1", "2", …, "danke")
  data-funnel-antwort    Antwort-Kachel (der Test tippt je Schritt die erste)
  data-funnel-weiter     Weiter-Knopf bei Mehrfachauswahl
  data-funnel-aktion     Hauptknopf des Schritts (Weiter bzw. Senden), muss mit Tastatur sichtbar bleiben
  data-funnel-zu         Schließen
  data-funnel-pflicht    was mit Tastatur sichtbar bleiben muss (Datenschutz-Kurzhinweis, Preis vor dem Zahlknopf)

Was das Skript tut (Playwright, WebKit und Chromium, Handy 375 x 667 mit Touch):
  1. Seite auf 300 px scrollen, Funnel öffnen: Hintergrund gesperrt, Fortschritt als Text.
  2. Bis zum ersten Schritt mit Textfeld tippen. Dort je Feld: Schrift >= 16 px, autocomplete gesetzt, Label vorhanden.
  3. Tastatur nachstellen (Ersatz-visualViewport, Grenze: keine echte iOS-Tastatur):
     A  nur die sichtbare Fläche schrumpft (Android-Standard, iOS ohne Verschiebung)
     B  sichtbare Fläche verschoben (iOS schiebt nach oben, offsetTop > 0)
     C  Tastatur zu: Funnel wieder voll
     D  echtes Verkleinern des Fensters (resizes-content, alte WebViews)
     Bestanden: aktives Feld und Aktionsknopf ganz in der sichtbaren Fläche, Funnel endet an ihr, kein waagrechtes Scrollen.
  4. Zurück (Browser/Android) geht einen Schritt zurück, Funnel bleibt offen.
  5. Esc schließt, Fokus zurück auf den Knopf, Scrollposition 300 wiederhergestellt, Sperre weg.
  6. Tab bleibt im Funnel (Fokusfalle).
  Es wird nichts abgeschickt. Exit-Code 0 nur, wenn alles besteht.
"""
import argparse, sys, pathlib, datetime
from playwright.sync_api import sync_playwright

ERSATZ_VV = """(() => {
  const t = new EventTarget();
  const vv = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1,
    addEventListener: (...a) => t.addEventListener(...a), removeEventListener: (...a) => t.removeEventListener(...a) };
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  window.__kb = (h, top) => { vv.height = h; vv.offsetTop = top || 0; vv.width = innerWidth;
    t.dispatchEvent(new Event('resize')); t.dispatchEvent(new Event('scroll')); };
})()"""

RECHTECK = """(sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel;
  if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, h: r.height, w: r.width }; }"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--out", default="_schilling/messung/funnel")
    ap.add_argument("--flaeche", type=int, default=330, help="sichtbare Höhe mit Tastatur (kleinstes Handy)")
    ap.add_argument("--nur", choices=["webkit", "chromium"])
    a = ap.parse_args()
    out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
    W, H, F = 375, 667, a.flaeche
    zeilen, fehler = [], 0

    def ok(name, bed, info=""):
        nonlocal fehler
        if not bed: fehler += 1
        zeilen.append(f"{'OK  ' if bed else 'NEIN'} {name}" + (f"  ({info})" if info and not bed else ""))

    with sync_playwright() as p:
        for motor in ([a.nur] if a.nur else ["webkit", "chromium"]):
            br = getattr(p, motor).launch()
            ctx = br.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = ctx.new_page()
            pg.add_init_script(ERSATZ_VV)
            pg.goto(a.url, wait_until="load")
            pg.evaluate("scrollTo(0, 300)")
            r = lambda s: pg.evaluate(RECHTECK, s)
            pg.click("[data-funnel-oeffnen]")
            pg.wait_for_timeout(150)
            ok(f"{motor}: Funnel offen", pg.evaluate("document.querySelector('[data-funnel]').open === true"))
            ok(f"{motor}: Hintergrund gesperrt", pg.evaluate(
                "getComputedStyle(document.body).position === 'fixed' || getComputedStyle(document.documentElement).overflow === 'hidden'"))
            ok(f"{motor}: Fortschritt als Text", pg.evaluate(
                "/\\d+\\s*(von|\\/)\\s*\\d+/.test(document.querySelector('[data-funnel]').innerText)"))

            sichtbar = "[data-funnel-schritt]:not([hidden])"
            text_feld = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([tabindex='-1']), textarea"
            schritte = 0
            for _ in range(12):
                if pg.locator(f"{sichtbar} :is({text_feld})").count():
                    break
                kachel = pg.locator(f"{sichtbar} [data-funnel-antwort]")
                if not kachel.count():
                    break
                kachel.first.click()
                w = pg.locator(f"{sichtbar} [data-funnel-weiter]")
                if w.count() and w.first.is_visible():
                    w.first.click()
                pg.wait_for_timeout(250)
                schritte += 1
            felder = pg.locator(f"{sichtbar} :is({text_feld})")
            ok(f"{motor}: Textschritt erreicht nach {schritte} Antipp-Schritt(en)", felder.count() > 0)
            ok(f"{motor}: Kontaktdaten nicht im ersten Schritt", schritte >= 1)

            for i in range(felder.count()):
                f = felder.nth(i)
                fid = f.get_attribute("id") or f.get_attribute("name") or str(i)
                gr = float(f.evaluate("e => parseFloat(getComputedStyle(e).fontSize)"))
                ok(f"{motor}: Feld {fid} Schrift >= 16 px", gr >= 16, f"{gr}px")
                ac = (f.get_attribute("autocomplete") or "").strip()
                ok(f"{motor}: Feld {fid} autocomplete", ac not in ("", "off"), ac or "fehlt")
                ok(f"{motor}: Feld {fid} hat Label", f.evaluate("e => e.labels && e.labels.length > 0"))
                f.focus()
                pg.wait_for_timeout(60)
                for fall, (h, top) in {"A": (F, 0), "B": (F, H - F)}.items():
                    pg.evaluate(f"__kb({h}, {top})"); pg.wait_for_timeout(120)
                    d = r("[data-funnel]")
                    fe = f.evaluate("e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom }; }")
                    kn = pg.evaluate("""() => { const k = document.querySelector('[data-funnel-schritt]:not([hidden]) [data-funnel-aktion]');
                        if (!k) return null; const r = k.getBoundingClientRect(); return { t: r.top, b: r.bottom }; }""")
                    oben, unten = top, top + h
                    ok(f"{motor}: {fid} Fall {fall} Funnel endet an der sichtbaren Fläche", abs(d["b"] - unten) <= 1 and abs(d["t"] - oben) <= 1, str(d))
                    ok(f"{motor}: {fid} Fall {fall} Feld sichtbar", fe["t"] >= oben - 0.5 and fe["b"] <= unten + 0.5, str(fe))
                    ok(f"{motor}: {fid} Fall {fall} Aktionsknopf sichtbar", kn is not None and kn["t"] >= oben - 0.5 and kn["b"] <= unten + 0.5, str(kn))
                    pf = pg.evaluate("""() => [...document.querySelectorAll('[data-funnel-schritt]:not([hidden]) [data-funnel-pflicht]')]
                        .map(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom }; })""")
                    for j, q in enumerate(pf):
                        ok(f"{motor}: {fid} Fall {fall} Pflichtzeile {j + 1} sichtbar", q["t"] >= oben - 0.5 and q["b"] <= unten + 0.5, str(q))
                    pg.screenshot(path=str(out / f"{motor}-{fid}-fall-{fall}.png"))
                ok(f"{motor}: {fid} kein waagrechtes Scrollen", pg.evaluate(
                    "(() => { const d = document.querySelector('[data-funnel]'); return d.scrollWidth <= d.clientWidth + 1; })()"))
                pg.evaluate(f"__kb({H}, 0)"); pg.wait_for_timeout(120)
            # Fall C: Tastatur zu
            pg.evaluate("document.activeElement && document.activeElement.blur()")
            pg.evaluate(f"__kb({H}, 0)"); pg.wait_for_timeout(450)
            d = r("[data-funnel]")
            ok(f"{motor}: Fall C Tastatur zu, Funnel wieder voll", abs(d["t"]) <= 1 and abs(d["b"] - H) <= 1, str(d))
            # Fall D: echtes Verkleinern
            if felder.count():
                felder.first.focus()
                pg.set_viewport_size({"width": W, "height": F}); pg.evaluate(f"__kb({F}, 0)"); pg.wait_for_timeout(150)
                kn = pg.evaluate("""() => { const k = document.querySelector('[data-funnel-schritt]:not([hidden]) [data-funnel-aktion]');
                    return k ? k.getBoundingClientRect().bottom : null; }""")
                ok(f"{motor}: Fall D Fenster {W}x{F}, Aktionsknopf sichtbar", kn is not None and kn <= F + 0.5, str(kn))
                pg.screenshot(path=str(out / f"{motor}-fall-D.png"))
                pg.set_viewport_size({"width": W, "height": H}); pg.evaluate(f"__kb({H}, 0)")
                pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.wait_for_timeout(450)
            # Zurück
            vorher = pg.evaluate("document.querySelector('[data-funnel-schritt]:not([hidden])').dataset.funnelSchritt")
            pg.go_back(); pg.wait_for_timeout(250)
            nachher = pg.evaluate("document.querySelector('[data-funnel-schritt]:not([hidden])').dataset.funnelSchritt")
            offen = pg.evaluate("document.querySelector('[data-funnel]').open")
            ok(f"{motor}: Zurück geht einen Schritt zurück", offen and nachher != vorher, f"{vorher} -> {nachher}, offen={offen}")
            # Fokusfalle
            raus = 0
            for _ in range(20):
                pg.keyboard.press("Tab")
                if pg.evaluate("""(() => { const a = document.activeElement, d = document.querySelector('[data-funnel]');
                        return a && a !== document.body && !d.contains(a); })()"""):
                    raus += 1
            ok(f"{motor}: Tab bleibt im Funnel", raus == 0, f"{raus}x draußen")
            # Esc
            pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
            ok(f"{motor}: Esc schließt", pg.evaluate("document.querySelector('[data-funnel]').open === false"))
            ok(f"{motor}: Fokus zurück auf den Knopf", pg.evaluate(
                "document.activeElement && document.activeElement.matches('[data-funnel-oeffnen]')"))
            y = pg.evaluate("scrollY")
            ok(f"{motor}: Scrollposition wiederhergestellt", abs(y - 300) <= 1, str(y))
            ok(f"{motor}: Sperre aufgehoben", pg.evaluate("getComputedStyle(document.body).position !== 'fixed'"))
            br.close()

    kopf = f"# Funnel-Tastatur-Prüfung {datetime.date.today()} {a.url} (Fläche mit Tastatur {F} px)"
    text = "\n".join([kopf, ""] + zeilen + ["", f"{fehler} Nein. Grenze: Ersatz-Tastatur, echte iOS-Tastatur im Simulator prüfen (13 §14)."])
    (out / "funnel-protokoll.md").write_text(text, encoding="utf-8")
    print("\n".join(z for z in zeilen if z.startswith("NEIN")) or "alle Prüfungen bestanden")
    print(f"{len(zeilen) - fehler}/{len(zeilen)} bestanden, Protokoll: {out / 'funnel-protokoll.md'}")
    sys.exit(1 if fehler else 0)


if __name__ == "__main__":
    main()
