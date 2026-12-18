import { webkit, chromium } from "playwright";
const G = [["Mini",320,460,1],["iPhone quer",844,340,1],["iPhone SE",375,548,1],["iPhone 14",390,664,1],["iPhone Pro Max",430,739,1],["Android",412,839,0],["iPad",768,954,1],["iPad Pro",1024,1292,1],["Laptop klein",1280,720,0],["Laptop",1366,768,0],["Desktop",1440,900,0],["Desktop groß",1920,1080,0]];
const url = process.argv[2]; const wk = await webkit.launch(), ch = await chromium.launch(); let fehler = 0;
for (const [n, w, h, s] of G) {
  const ctx = await (s ? wk : ch).newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 1100 && (!!s || n === "Android"), hasTouch: w < 1100 });
  const p = await ctx.newPage(); await p.goto(url, { waitUntil: "networkidle" }); await p.waitForTimeout(900);
  const m = await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; };
    return { ban: r("#tl-cc"), knopf: r(".hero-knopf"), h1: r(".hero h1"), preise: r(".preise-zeile"), buehne: r(".buehne"), film: r(".film") }; });
  const deckt = (x) => x && m.ban && x.b > m.ban.t + 1 && x.r > m.ban.l && x.l < m.ban.r;
  // Andys Gesicht: im Bild bei 33–58 % Höhe, 38–62 % Breite des Videos
  const f = m.film, gT = f.t + (f.b - f.t) * 0.33, gB = f.t + (f.b - f.t) * 0.58;
  const unter = m.h1.l < m.buehne.r && m.h1.r > m.buehne.l && m.h1.t > m.buehne.t; const grenze = unter ? Math.min(m.buehne.b, m.h1.t) : m.buehne.b; const gesicht = gT >= m.buehne.t - 1 && gB <= grenze + 1;
  const probleme = [deckt(m.knopf) && "Knopf unter Cookie-Fenster", deckt(m.h1) && "Überschrift unter Cookie-Fenster", deckt(m.preise) && "Gewinne unter Cookie-Fenster", !gesicht && `Gesicht nicht ganz frei (${Math.round(gT)}–${Math.round(gB)} / frei ${Math.round(m.buehne.t)}–${Math.round(grenze)})`].filter(Boolean);
  if (probleme.length) fehler++;
  console.log(`${probleme.length ? "NEIN" : "ok  "} ${n} ${w}×${h}${m.ban ? "" : " (kein Fenster!)"} ${probleme.join(" · ")}`);
  await ctx.close();
}
await wk.close(); await ch.close(); console.log(fehler ? `${fehler} Geräte mit Problem` : "alle 12 ok (Cookie-Fenster sichtbar)");
