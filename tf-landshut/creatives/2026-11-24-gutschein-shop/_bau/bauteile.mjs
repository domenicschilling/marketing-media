// Bauteile für die Gutschein-Werbung Tattoo Fashion Landshut (Weihnachten 2026, Online-Shop)
// Look: TF-Glücksrad-Seiten (Schwarz #0B0B0B, Gold-Verlauf, Oswald-Großbuchstaben, Inter, goldene Pillen-Knöpfe, Eyebrow-Pillen)
// Alles lokal: Schriften in fonts/, Logo und echte Studio-Fotos in img/.
import fs from "fs";
import path from "path";

export const HIER = path.dirname(new URL(import.meta.url).pathname);
export const u = (p) => "file://" + path.join(HIER, p);
export const LOGO = "data:image/png;base64," + fs.readFileSync(path.join(HIER, "img/logo-tf.png")).toString("base64");
// Goldenes Logo mit „LANDSHUT“ genau wie auf dem echten PDF und der Hero-Karte der Seite
// (Quelle ~/mm-tfm-design/tattoofin/website/public/assets/gs-shop/tfla/logo-gold-960.webp)
export const LOGO_GOLD = "data:image/webp;base64," + fs.readFileSync(path.join(HIER, "img/logo-gold-landshut.webp")).toString("base64");

// Angebot (je Studio gleich, echt). Unbegrenzt (Domenic 24.11.2026): keine Stückzahl mehr, Knappheit nur über die Frist 24.12., 16 Uhr
export const STUFEN = {
  1: { wert: "2.000 €", preis: "1.500 €", wertZahl: 2000, preisZahl: 1500 },
  2: { wert: "1.500 €", preis: "1.250 €", wertZahl: 1500, preisZahl: 1250 },
  3: { wert: "1.000 €", preis: "750 €", wertZahl: 1000, preisZahl: 750 },
  4: { wert: "500 €", preis: "375 €", wertZahl: 500, preisZahl: 375 },
  5: { wert: "300 €", preis: "200 €", wertZahl: 300, preisZahl: 200 },
};

export const STUDIO = {
  name: "Tattoo Fashion Landshut",
  ort: "Landshut",
  google: "4,8",
  bewertungen: "167",
  link: "https://tattoofin.de/gutschein-kaufen/tattoo-fashion-landshut",
};

// Fußnote in zwei festen Zeilen (kein Datum allein in einer Zeile)
// Botschaft „kaufen, bekommen“ (24.11.2026): Bedingung wortgleich mit Seite, München und Landshut („danach der Kaufpreis“)
// Mehrkauf (Domenic 27.11.2026, Sicherung _alt-endspurt/vor-mehrfachkauf/): Kunden dürfen mehrere Aktions-Gutscheine kaufen.
// Die Grenze je Käufer ist aus Zeile 2 raus, „solange verfügbar“ bleibt an seiner Stelle (Zeile 2, klein). Harte Prüfung in bilder.mjs.
export const FUSSNOTE = "Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.<br>Solange verfügbar.";

export const CSS = `
@font-face{font-family:"Oswald";src:url(${u("fonts/oswald-var.woff2")}) format("woff2");font-weight:200 700}
@font-face{font-family:"Inter";src:url(${u("fonts/inter-latin.woff2")}) format("woff2");font-weight:100 900}
:root{--ink:#0B0B0B;--ink2:#141311;--gold:#C8A35A;--gold2:#E8CD92;--gold3:#F6E7C3;--txt:#F4EFE6;--mute:#B3AB9C;--rot:#9E1A24;
  --goldverlauf:linear-gradient(180deg,#F6E7C3 0%,#E8CD92 40%,#C8A35A 75%,#A9843F 100%)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--ink)}
body{font-family:Inter,system-ui,sans-serif;color:var(--txt);-webkit-font-smoothing:antialiased;overflow:hidden}
.bühne{position:relative;overflow:hidden;background:var(--ink)}
.hg{position:absolute;inset:0;z-index:0}
.korn{position:absolute;inset:0;background:url(${u("img/korn-fein.png")});opacity:.09;mix-blend-mode:soft-light;z-index:80;pointer-events:none}
.g{background:var(--goldverlauf);-webkit-background-clip:text;background-clip:text;color:transparent}
.hf{font-family:Oswald,system-ui,sans-serif;text-transform:uppercase}
.logo{background:var(--goldverlauf);-webkit-mask:url(${LOGO}) center/contain no-repeat;mask:url(${LOGO}) center/contain no-repeat}
.eyebrow{display:inline-flex;align-items:center;gap:12px;font:600 22px/1 Oswald,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--gold2);border:1.5px solid rgba(200,163,90,.65);border-radius:999px;padding:13px 22px 13px 20px;background:rgba(11,11,11,.6);white-space:nowrap}
.eyebrow .dot{width:11px;height:11px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 5px rgba(200,163,90,.22)}
.h1{font-family:Oswald,sans-serif;font-weight:700;text-transform:uppercase;line-height:1.1;letter-spacing:.005em}
.h1 .w{color:#fff}
.h1 .g,.h1 .zweite{display:inline-block;margin-top:.07em}
.h1 .zweite{display:block}
.sub{font-weight:500;color:rgba(244,239,230,.88);line-height:1.32}
.sub b{color:var(--gold2);font-weight:600}
.btn{display:flex;align-items:center;justify-content:center;gap:16px;border-radius:999px;color:#0B0B0B;background:linear-gradient(180deg,var(--gold2),var(--gold));font-family:Oswald,sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.06em;box-shadow:0 18px 50px rgba(200,163,90,.32),inset 0 2px 0 rgba(255,255,255,.55),inset 0 -3px 0 rgba(0,0,0,.12)}
.btn svg{flex:0 0 auto}
.info{display:flex;align-items:center;justify-content:center;gap:16px;color:rgba(244,239,230,.86);font-weight:500;white-space:nowrap}
.info .sterne{display:inline-flex;gap:3px}
.info b{color:#fff;font-weight:700}
.info .trenn{width:6px;height:6px;border-radius:50%;background:rgba(200,163,90,.7)}
.fuss{color:rgba(179,171,156,.78);line-height:1.35;text-align:center}
/* Gutschein-Karte – Korrektur-Runde 1 (24.11.2026): Look des echten PDFs seit Shop-Runde 2/3 (Muster tattoofin/intern/
   gutschein-shop-tfm/pdf-muster-tfm.jpg, Hintergrund dev/gutschein/pdf-grund.html, Landshut: public/assets/gs-shop/tfla/pdf-grund.jpg)
   und wie die Hero-Karte der Seite: schwarz-goldener Grund, Goldrand mit leichtem Schein, dünner Innenrahmen, rotes Satinband
   senkrecht links und waagerecht oben mit Schleife auf der Kreuzung, oben „GUTSCHEIN“ gesperrt in Gold, Betrag groß in Gold
   (Oswald), darunter „Weihnachts-Gutschein“ (keine Aktions-Nummer, wie im PDF), Logo mit LANDSHUT rechts, Code-Kasten mit QR.
   Alle Maße in Anteilen der Kartenbreite (--kw), damit die Karte von 250 px (Spot) bis 660 px gleich aussieht. */
.kwrap{position:absolute}
.karte{position:absolute;inset:0;border-radius:var(--kr);overflow:hidden;
  background:radial-gradient(60% 70% at 70% 30%,rgba(200,163,90,.13),rgba(11,11,11,0) 70%),linear-gradient(140deg,#241d13 0%,#100e0b 52%,#19140d 100%);
  border:max(1px,calc(var(--kw) * .0028)) solid rgba(217,180,110,.92);
  /* Schatten wächst mit der Kartenbreite; Goldschein, damit sich die dunkle Karte vom dunklen Grund abhebt */
  box-shadow:0 calc(var(--kw) * .075) calc(var(--kw) * .14) rgba(0,0,0,.72),0 calc(var(--kw) * .026) calc(var(--kw) * .05) rgba(0,0,0,.45),0 0 calc(var(--kw) * .07) rgba(232,205,146,.30),inset 0 1px 0 rgba(255,240,210,.12)}
.karte .kglanz{position:absolute;inset:-40%;background:linear-gradient(115deg,rgba(255,240,205,0) 44%,rgba(255,240,205,.06) 49%,rgba(255,240,205,0) 55%);pointer-events:none}
.karte .krahmen{position:absolute;inset:calc(var(--kw) * .018);border:max(1px,calc(var(--kw) * .0016)) solid rgba(200,163,90,.38);border-radius:calc(var(--kw) * .018)}
.karte .kgs{position:absolute;left:calc(var(--kw) * .2);right:calc(var(--kw) * .02);top:calc(var(--kw) * .047);text-align:center;font:600 calc(var(--kw) * .026)/1 Oswald,sans-serif;letter-spacing:.42em;padding-left:.42em;color:#d9be86;text-transform:uppercase;white-space:nowrap}
.karte .kbs,.karte .kbw{position:absolute;border-color:rgba(217,180,110,.9);border-style:solid;border-width:0}
.karte .kbs{left:calc(var(--kw) * .13);width:calc(var(--kw) * .046);top:0;bottom:0;border-left-width:max(1px,calc(var(--kw) * .0017));border-right-width:max(1px,calc(var(--kw) * .0017));
  background:linear-gradient(90deg,#4c0b13 0%,#8f1825 30%,#c0394a 50%,#861622 72%,#4c0b13 100%)}
.karte .kbw{top:calc(var(--kw) * .105);height:calc(var(--kw) * .046);left:0;right:0;border-top-width:max(1px,calc(var(--kw) * .0017));border-bottom-width:max(1px,calc(var(--kw) * .0017));
  background:linear-gradient(180deg,#4c0b13 0%,#8f1825 30%,#c0394a 50%,#861622 72%,#4c0b13 100%)}
.karte .kschl{position:absolute;left:calc(var(--kw) * .003);top:calc(var(--kw) * .0316);width:calc(var(--kw) * .3);height:calc(var(--kw) * .2357);filter:drop-shadow(0 calc(var(--kw) * .006) calc(var(--kw) * .007) rgba(0,0,0,.55))}
.karte .kwert{position:absolute;left:calc(var(--kw) * .27);font:700 1px/1 Oswald,sans-serif;letter-spacing:0;white-space:nowrap;padding-bottom:.22em;filter:drop-shadow(0 calc(var(--kw) * .003) 0 rgba(0,0,0,.5))}
.karte .kart{position:absolute;left:calc(var(--kw) * .272);top:calc(var(--kw) * .338);font:600 calc(var(--kw) * .025)/1 Inter,sans-serif;color:#ECE5D6;white-space:nowrap}
.karte .kart2{position:absolute;left:calc(var(--kw) * .272);top:calc(var(--kw) * .372);font:400 calc(var(--kw) * .019)/1 Inter,sans-serif;color:#B3AB9C;white-space:nowrap}
.karte .kgz{position:absolute;left:calc(var(--kw) * .272);top:calc(var(--kw) * .448);font-family:Oswald,sans-serif;font-weight:600;line-height:1;letter-spacing:.03em;color:#E8CD92;text-transform:uppercase;white-space:nowrap}
.karte .kgz2{position:absolute;left:calc(var(--kw) * .272);font:400 calc(var(--kw) * .0148)/1 Inter,sans-serif;color:#ECE5D6;white-space:nowrap}
.karte .kgz3{position:absolute;left:calc(var(--kw) * .272);font:400 calc(var(--kw) * .0148)/1 Inter,sans-serif;color:#B3AB9C;white-space:nowrap}
.karte .kfuss{position:absolute;left:calc(var(--kw) * .272);top:calc(var(--kw) * .552);font:400 calc(var(--kw) * .0148)/1 Inter,sans-serif;color:#B3AB9C;white-space:nowrap}
.karte .klogo{position:absolute;left:calc(var(--kw) * .655);top:calc(var(--kw) * .178);width:calc(var(--kw) * .29);height:calc(var(--kw) * .29 * 518 / 960);background:url(${LOGO_GOLD}) center/contain no-repeat}
.karte .kcode{position:absolute;left:calc(var(--kw) * .652);top:calc(var(--kw) * .37);width:calc(var(--kw) * .31);height:calc(var(--kw) * .196);border-radius:calc(var(--kw) * .02);background:rgba(11,11,11,.72);border:max(1px,calc(var(--kw) * .0017)) solid rgba(214,180,112,.75)}
.karte .kcl{position:absolute;left:calc(var(--kw) * .018);top:calc(var(--kw) * .02);font:400 calc(var(--kw) * .0148)/1 Inter,sans-serif;color:#B3AB9C;white-space:nowrap}
.karte .kcc{position:absolute;left:calc(var(--kw) * .018);top:calc(var(--kw) * .043);font:600 calc(var(--kw) * .028)/1 Oswald,sans-serif;letter-spacing:.06em;color:#F4EFE6;white-space:nowrap}
.karte .kch{position:absolute;left:calc(var(--kw) * .018);bottom:calc(var(--kw) * .02);font:400 calc(var(--kw) * .0135)/1.35 Inter,sans-serif;color:#B3AB9C;white-space:nowrap}
.karte .kcode svg{position:absolute;right:calc(var(--kw) * .016);bottom:calc(var(--kw) * .016);width:calc(var(--kw) * .094);height:calc(var(--kw) * .094)}
.band{position:absolute;top:0;bottom:0;right:calc(var(--kw) * .115);width:calc(var(--kw) * .085);
  background:linear-gradient(90deg,#4A070D 0%,#8E1520 18%,#C22A35 46%,#D9414B 52%,#A51C27 70%,#5C0A12 100%);
  box-shadow:-6px 0 14px rgba(0,0,0,.45),6px 0 14px rgba(0,0,0,.35)}
.band:before,.band:after{content:"";position:absolute;top:0;bottom:0;width:3px;background:linear-gradient(180deg,var(--gold3),var(--gold) 60%,#8a6a2c)}
.band:before{left:0}.band:after{right:0}
.schleife{position:absolute;pointer-events:none;filter:drop-shadow(0 14px 18px rgba(0,0,0,.55))}
/* Preis-Siegel */
.siegel{position:absolute;filter:drop-shadow(0 18px 26px rgba(0,0,0,.6))}
.siegel .in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#120E08;text-align:center}
.siegel .o{font:600 var(--s1)/1 Oswald,sans-serif;letter-spacing:.16em;text-transform:uppercase}
.siegel .p{font:700 var(--s2)/1 Oswald,sans-serif;letter-spacing:-.01em;margin-top:.12em;white-space:nowrap}
.siegel .u{font:600 var(--s3)/1 Oswald,sans-serif;letter-spacing:.14em;text-transform:uppercase;margin-top:.45em;padding-top:.4em;border-top:2px solid rgba(18,14,8,.35)}
/* Lichter */
.bokeh{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(246,231,195,.95) 0%,rgba(232,205,146,.55) 35%,rgba(200,163,90,0) 70%)}
.funkeln{position:absolute}
.chip{display:inline-flex;align-items:center;gap:12px;border:1.5px solid rgba(200,163,90,.45);background:rgba(20,19,17,.85);border-radius:999px;color:var(--txt);font-weight:600;white-space:nowrap}
.chip svg{flex:0 0 auto}
.foto{position:absolute;overflow:hidden}
.foto img{width:100%;height:100%;object-fit:cover;display:block}
/* Frist-Kasten oben rechts (Weihnachtsaktion + Frist groß) */
.frist{display:flex;flex-direction:column;align-items:flex-end;gap:9px;border:1.5px solid rgba(200,163,90,.6);border-radius:22px;padding:14px 22px 15px 24px;background:rgba(11,11,11,.62)}
.frist .f1{display:flex;align-items:center;gap:10px;font:600 21px/1 Oswald,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--gold2);white-space:nowrap}
.frist .f2{display:flex;align-items:center;gap:12px;font:700 40px/1 Oswald,sans-serif;letter-spacing:.03em;text-transform:uppercase;color:#fff;white-space:nowrap}
.frist svg{flex:0 0 auto}
/* Lichterkette */
.kette{position:absolute;inset:0;pointer-events:none;z-index:2}
.birne{position:absolute;border-radius:50%}
.zweig{position:absolute;pointer-events:none}
.fuss{text-wrap:balance}
`;

// --- kleine Grafiken ---------------------------------------------------------
export const pfeil = (s = 34, farbe = "#0B0B0B") => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${farbe}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const STERN_D = "M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3l-6 3.3 1.3-6.7-5-4.7 6.8-.8z";
let sternNr = 0;
// Stern mit Füllgrad (1 = voll, 0,8 = zu 80 % gefüllt, Rest nur als Umriss)
export function stern(s = 26, fuell = 1) {
  if (fuell >= 1) return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="#F2C45A" d="${STERN_D}"/></svg>`;
  const id = "sf" + ++sternNr;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><defs><clipPath id="${id}"><rect x="0" y="0" width="${(2.2 + 19.6 * fuell).toFixed(2)}" height="24"/></clipPath></defs><path fill="rgba(242,196,90,.16)" stroke="rgba(242,196,90,.75)" stroke-width="1" d="${STERN_D}"/><path fill="#F2C45A" clip-path="url(#${id})" d="${STERN_D}"/></svg>`;
}
// Sterne passend zur echten Bewertung (4,8 → vier volle Sterne, der fünfte zu 80 % gefüllt)
export const sterne = (s = 26, wert = 4.8) => `<span class="sterne">${[0, 1, 2, 3, 4].map((i) => stern(s, Math.max(0, Math.min(1, wert - i)))).join("")}</span>`;
export const haken = (s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="url(#gv)"/><path d="M9.5 16.5l4.2 4.2 8.8-9.2" fill="none" stroke="#0B0B0B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const mail = (s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#E8CD92" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>`;
export const uhr = (s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#E8CD92" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>`;
export const DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
<linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E7C3"/><stop offset=".4" stop-color="#E8CD92"/><stop offset=".75" stop-color="#C8A35A"/><stop offset="1" stop-color="#A9843F"/></linearGradient>
<linearGradient id="gs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBF0D2"/><stop offset=".35" stop-color="#E8CD92"/><stop offset=".7" stop-color="#C8A35A"/><stop offset="1" stop-color="#9C7A38"/></linearGradient>
<linearGradient id="rs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9414B"/><stop offset=".45" stop-color="#B0222D"/><stop offset="1" stop-color="#6E0E16"/></linearGradient>
<linearGradient id="rs2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5C0A12"/><stop offset=".5" stop-color="#C22A35"/><stop offset="1" stop-color="#5C0A12"/></linearGradient>
<radialGradient id="rk" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#E0505A"/><stop offset="1" stop-color="#7A101A"/></radialGradient>
<linearGradient id="pbv" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#4c0b13"/><stop offset=".3" stop-color="#8f1825"/><stop offset=".5" stop-color="#c0394a"/><stop offset=".72" stop-color="#861622"/><stop offset="1" stop-color="#4c0b13"/></linearGradient>
<linearGradient id="psl" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#c63c4d"/><stop offset=".45" stop-color="#9a1b29"/><stop offset="1" stop-color="#560c15"/></linearGradient>
<linearGradient id="psr" x1="1" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c63c4d"/><stop offset=".45" stop-color="#9a1b29"/><stop offset="1" stop-color="#560c15"/></linearGradient>
</defs></svg>`;

// Funkeln (vierzackiger Stern, wie Lichtreflex)
export function funkeln(x, y, s, o = 1, rot = 0) {
  return `<svg class="funkeln" style="left:${x - s / 2}px;top:${y - s / 2}px;opacity:${o};transform:rotate(${rot}deg)" width="${s}" height="${s}" viewBox="-50 -50 100 100"><path fill="#F6E7C3" d="M0-50C3-14 14-3 50 0 14 3 3 14 0 50-3 14-14 3-50 0-14-3-3-14 0-50z"/><circle r="9" fill="#fff" opacity=".85"/></svg>`;
}
export function bokeh(list) {
  return list.map(([x, y, d, o = 0.5, b = 8]) => `<div class="bokeh" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;opacity:${o};filter:blur(${b}px)"></div>`).join("");
}
// Lichterkette: unscharfe Lichter in einem flachen Bogen
export function lichterkette({ w, y, n = 14, bogen = 40, seed = 3, o = 0.55, groesse = [26, 60] }) {
  let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const l = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n; const x = t * w + (r() - 0.5) * (w / n) * 0.6;
    const yy = y + Math.sin(t * Math.PI) * bogen + (r() - 0.5) * 30;
    const d = groesse[0] + r() * (groesse[1] - groesse[0]);
    l.push([x, yy, d, o * (0.55 + r() * 0.45), 4 + r() * 10]);
  }
  return bokeh(l);
}

// Echte Lichterkette: dünner Draht im Bogen, daran kleine warme Birnen mit weichem Schein (kein Funkel-Stern).
// x0/x1 = Aufhängepunkte, y = Höhe der Aufhängung, durchhang = wie tief der Bogen in der Mitte hängt
export function girlande({ x0 = -30, x1 = 1110, y = 10, durchhang = 60, n = 15, seed = 5, hell = 1 }) {
  let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const yAt = (x) => { const m = (x0 + x1) / 2, h = (x1 - x0) / 2; return y + durchhang * (1 - ((x - m) / h) ** 2); };
  const pts = []; for (let i = 0; i <= 60; i++) { const x = x0 + ((x1 - x0) * i) / 60; pts.push(`${x.toFixed(1)},${yAt(x).toFixed(1)}`); }
  let birnen = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n + (r() - 0.5) * 14, yy = yAt(x) + 9;
    const k = (0.75 + r() * 0.25) * hell; // Helligkeit je Birne leicht verschieden
    const g = 54 + r() * 18;
    birnen += `<div class="birne" style="left:${(x - g / 2).toFixed(1)}px;top:${(yy - g / 2).toFixed(1)}px;width:${g.toFixed(0)}px;height:${g.toFixed(0)}px;background:radial-gradient(circle,rgba(255,226,160,${(0.55 * k).toFixed(2)}) 0%,rgba(255,200,120,${(0.22 * k).toFixed(2)}) 32%,rgba(255,190,110,0) 68%)"></div>`
      + `<div class="birne" style="left:${(x - 4.5).toFixed(1)}px;top:${(yy - 6).toFixed(1)}px;width:9px;height:12px;border-radius:45% 45% 50% 50%;background:radial-gradient(circle at 50% 40%,#FFFBEF 0%,#FFE7B0 55%,#E9B866 100%);box-shadow:0 0 6px 2px rgba(255,224,160,${(0.8 * k).toFixed(2)});opacity:${Math.min(1, 0.55 + 0.45 * k).toFixed(2)}"></div>`;
  }
  return `<div class="kette"><svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><polyline points="${pts.join(" ")}" fill="none" stroke="rgba(120,96,52,.75)" stroke-width="2"/></svg>${birnen}</div>`;
}

// Tannenzweig als goldene Linienzeichnung (wie ein Kupferstich). x/y = Ansatz des Zweigs, laenge in px, rot in Grad
export function tannenzweig({ x, y, laenge = 300, rot = 0, o = 0.85, seed = 3, spiegel = false, z = 1, breite = 1.7 }) {
  let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const wege = [];
  function ast(px, py, winkel, L, bogen, nadel, tiefe) {
    const N = Math.max(12, Math.round(L / 4.6));
    let d = "";
    const pt = (t) => { const a = winkel + bogen * (t - 0.5); return a; };
    let cx = px, cy = py, stamm = `M${px.toFixed(1)} ${py.toFixed(1)}`;
    const punkte = [];
    for (let i = 1; i <= N; i++) {
      const t = i / N, a = pt(t);
      cx += Math.cos(a) * (L / N); cy += Math.sin(a) * (L / N);
      stamm += ` L${cx.toFixed(1)} ${cy.toFixed(1)}`;
      punkte.push([cx, cy, a, t]);
    }
    for (const [qx, qy, a, t] of punkte) {
      if (t < 0.04) continue;
      // Tannennadeln: gerade, dicht, gleich lang, nur zur Spitze hin kürzer
      const ln = nadel * (t > 0.75 ? 1 - (t - 0.75) * 2.4 : 1) * (0.88 + r() * 0.24);
      for (const seite of [-1, 1]) {
        const na = a + seite * (0.95 + (r() - 0.5) * 0.18);
        const sx = qx + Math.cos(a) * seite * 1.2, sy = qy + Math.sin(a) * seite * 1.2;
        d += ` M${sx.toFixed(1)} ${sy.toFixed(1)} L${(sx + Math.cos(na) * ln).toFixed(1)} ${(sy + Math.sin(na) * ln).toFixed(1)}`;
      }
    }
    // Spitze: ein paar Nadeln nach vorn
    const [ex, ey, ea] = punkte[punkte.length - 1];
    for (const k of [-0.25, 0, 0.25]) d += ` M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex + Math.cos(ea + k) * nadel * 0.45).toFixed(1)} ${(ey + Math.sin(ea + k) * nadel * 0.45).toFixed(1)}`;
    wege.push({ d: stamm, w: breite * (tiefe ? 1.5 : 1.15) }, { d, w: breite * 0.75 });
    if (tiefe > 0) {
      for (const [tt, seite] of [[0.28, -1], [0.5, 1], [0.7, -1]]) {
        const [qx, qy, a] = punkte[Math.round(tt * (punkte.length - 1))];
        ast(qx, qy, a + seite * 0.62, L * (0.42 - tt * 0.18), bogen * 0.6 * -seite, nadel * 0.82, tiefe - 1);
      }
    }
  }
  ast(0, 0, 0, laenge, 0.3, laenge * 0.085, 1);
  const pad = laenge * 0.32;
  return `<svg class="zweig" style="left:${x - pad}px;top:${y - pad}px;transform:rotate(${rot}deg)${spiegel ? " scaleY(-1)" : ""};transform-origin:${pad}px ${pad}px;opacity:${o};z-index:${z}" width="${laenge + 2 * pad}" height="${2 * pad}" viewBox="${-pad} ${-pad} ${laenge + 2 * pad} ${2 * pad}">
    ${wege.map((w) => `<path d="${w.d}" fill="none" stroke="url(#gs)" stroke-width="${w.w.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</svg>`;
}

// Frist-Kasten oben rechts: Zeile 1 klein (z. B. „Weihnachtsaktion“), Zeile 2 groß (z. B. „Nur bis 24.12., 16 Uhr“)
export function frist(z1 = "Weihnachtsaktion", z2 = "Nur bis 24.12., 16&nbsp;Uhr", icon = "uhr") {
  const ic = icon === "uhr" ? uhr(36) : icon === "mail" ? mail(36) : "";
  return `<div class="frist"><div class="f1"><span style="width:9px;height:9px;border-radius:50%;background:#C8A35A;box-shadow:0 0 0 4px rgba(200,163,90,.22)"></span>${z1}</div><div class="f2">${ic}<span>${z2}</span></div></div>`;
}

// Schleife (Satin rot, Goldkante) – Mittelpunkt (cx, cy), Breite w
export function schleife(cx, cy, w, rot = 0) {
  const h = w * 0.78;
  return `<svg class="schleife" style="left:${cx - w / 2}px;top:${cy - h * 0.42}px;transform:rotate(${rot}deg)" width="${w}" height="${h}" viewBox="-150 -100 300 234">
  <g stroke="#E8CD92" stroke-opacity=".55" stroke-width="2">
    <path d="M-10 10 L-78 118 L-58 108 L-50 132 L6 18 Z" fill="url(#rs2)"/>
    <path d="M10 10 L70 124 L52 112 L40 134 L-6 18 Z" fill="url(#rs2)"/>
    <path d="M-6-6 C-44-78 -142-96 -144-34 C-146 14 -66 24 -8 8 Z" fill="url(#rs)"/>
    <path d="M6-6 C44-78 142-96 144-34 C146 14 66 24 8 8 Z" fill="url(#rs)"/>
  </g>
  <path d="M-22-10 C-52-52 -116-66 -120-34 C-122-8 -72 0 -24 -2 Z" fill="#3E060B" opacity=".55"/>
  <path d="M22-10 C52-52 116-66 120-34 C122-8 72 0 24 -2 Z" fill="#3E060B" opacity=".55"/>
  <path d="M-60-60 C-90-66 -120-58 -128-40" fill="none" stroke="#F08A92" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>
  <path d="M60-60 C90-66 120-58 128-40" fill="none" stroke="#F08A92" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
  <rect x="-22" y="-24" width="44" height="42" rx="11" fill="url(#rk)" stroke="#E8CD92" stroke-opacity=".7" stroke-width="2"/>
  </svg>`;
}

// Gutschein-Karte. x/y = linke obere Ecke, w = Breite, rot = Drehung
// Korrektur-Runde 1 (24.11.2026): Aufbau wie das echte PDF (siehe CSS .karte). Muss für den Spot eigenständig bleiben (wird per
// toString() in den Browser kopiert): nutzt nur STUFEN; die Farbverläufe der Schleife stehen in DEFS (pbv, psl, psr).
// wert = eigener Text statt Betrag (z. B. „Wunschbetrag“), gs = Zeile unter dem Betrag (Standard „Weihnachts-Gutschein“ wie im PDF;
// keine Aktions-Nummer, damit der Beschenkte nicht sieht, dass es ein günstigerer Gutschein war). band bleibt nur für alte Aufrufe:
// Band und Schleife sind Teil des PDFs und immer da.
export function karte({ nr, x, y, w, rot = -6, z = 10, band = true, extra = "", wertHtml = null, gs = null, wert = null }) {
  const st = STUFEN[nr] || { wert: "" };
  const h = Math.round(w / 1.62);
  const zeile = gs ?? (nr ? "Weihnachts-Gutschein" : "Gutschein");
  // Betrag in Gold (Oswald 700) so groß wie möglich (höchstens 0,13 × Breite), aber nie bis an Logo und Code-Kasten (ab 0,652)
  const text = wert ?? st.wert.replace(" ", "&nbsp;");
  const roh = text.replace(/&nbsp;/g, " ");
  // Breiten von Oswald 700 in em (gemessen: Ziffer 0,5 · Punkt/Komma/Leerzeichen 0,25 · € 0,744 · „Wunschbetrag“ 6,26)
  const em = [...roh].reduce((a, c) => a + (/[0-9]/.test(c) ? 0.5 : /[.,]/.test(c) ? 0.25 : c === " " ? 0.25 : c === "€" ? 0.745 : c === "W" ? 1 : /[A-ZÄÖÜ]/.test(c) ? 0.58 : 0.52), 0);
  const fs = Math.min(0.13, 0.355 / em);
  const top = 0.318 - 0.952 * fs; // Grundlinie immer auf 0,318 × Breite (Oswald: Grundlinie bei 0,952 em)
  // Gültigkeit wie im PDF (Aktions-Gutschein: voller Wert bis 31.03.2027, danach bezahlter Betrag; Wertgutschein: 3 Jahre)
  const gz = nr ? [`Voller Wert ${roh.replace(/\s+/g, " ")} bis 31.03.2027`, "Danach gilt der bezahlte Betrag bis 31.12.2029.", "In Teilen einlösbar. Bedingungen über den QR-Code."]
    : ["Gültig bis 31.12.2029", "", "In Teilen einlösbar. Bedingungen über den QR-Code."];
  const gzEm = [...gz[0]].reduce((a, c) => a + (c === " " ? 0.25 : /[.,]/.test(c) ? 0.25 : c === "€" ? 0.74 : c === "W" ? 0.9 : 0.5) + 0.03, 0);
  const gzFs = Math.min(0.021, 0.355 / gzEm);
  const gTop = nr ? 0.448 : 0.47;
  // QR-Code angedeutet: 21 × 21 Felder, drei Suchmuster und Taktlinien wie ein echter QR-Code, Muster fest je Nummer
  const N = 21; let s = 7 + (nr || 0) * 131; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const ecken = [[0, 0], [0, N - 7], [N - 7, 0]];
  const frei = (i, j) => !ecken.some(([a, b]) => i >= a - 1 && i <= a + 7 && j >= b - 1 && j <= b + 7) && i !== 6 && j !== 6;
  let d = "";
  for (const [a, b] of ecken) d += `M${b} ${a}h7v7h-7zM${b + 1} ${a + 1}v5h5v-5zM${b + 2} ${a + 2}h3v3h-3z`;
  for (let k = 8; k < N - 8; k += 2) d += `M${k} 6h1v1h-1zM6 ${k}h1v1h-1z`;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (frei(i, j) && r() < 0.48) d += `M${j} ${i}h1v1h-1z`;
  const qr = `<svg viewBox="-1.5 -1.5 24 24" preserveAspectRatio="xMidYMid meet"><rect x="-1.5" y="-1.5" width="24" height="24" fill="#fff"/><path d="${d}" fill="#0B0B0B" fill-rule="evenodd" shape-rendering="crispEdges"/></svg>`;
  // Schleife wie im PDF (dev/gutschein/pdf-grund.html), Mitte auf der Kreuzung der Bänder; Knoten bei 50 % / 41 % (Drehpunkt im Spot)
  const schl = `<svg class="schleife kschl" viewBox="-140 -90 280 220">
      <path d="M-4 6C-14 40-30 74-50 112L-30 104-18 124C-8 88 0 50 6 10Z" fill="url(#psl)" stroke="#d9b46e" stroke-width="1.6"/>
      <path d="M4 6C16 38 34 70 60 104L68 86 84 92C60 62 34 32 12 4Z" fill="url(#psr)" stroke="#d9b46e" stroke-width="1.6"/>
      <path d="M-6-2C-34-52-118-78-128-34-136 4-84 22-6 6Z" fill="url(#psl)" stroke="#d9b46e" stroke-width="1.8"/>
      <path d="M-14-2C-44-30-92-44-104-28-96-14-58-2-14 2Z" fill="#3a060c" opacity=".55"/>
      <path d="M6-2C34-52 118-78 128-34 136 4 84 22 6 6Z" fill="url(#psr)" stroke="#d9b46e" stroke-width="1.8"/>
      <path d="M14-2C44-30 92-44 104-28 96-14 58-2 14 2Z" fill="#3a060c" opacity=".55"/>
      <path d="M-110-40C-90-60-50-56-20-20" fill="none" stroke="#e46a79" stroke-width="2.4" opacity=".5" stroke-linecap="round"/>
      <path d="M110-40C90-60 50-56 20-20" fill="none" stroke="#e46a79" stroke-width="2.4" opacity=".35" stroke-linecap="round"/>
      <rect x="-19" y="-17" width="38" height="34" rx="11" fill="url(#pbv)" stroke="#d9b46e" stroke-width="1.8"/>
    </svg>`;
  const kw = (v) => `calc(var(--kw) * ${v})`;
  return `<div class="kwrap" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${rot}deg);z-index:${z};--kw:${w}px;--kr:${Math.max(4, Math.round(w * 0.032))}px;${extra}">
    <div class="karte">
      <div class="krahmen"></div>
      <div class="kgs">Gutschein</div>
      <div class="kbs"></div><div class="kbw"></div>
      <div style="position:absolute;left:${kw(0.13)};top:${kw(0.105)};width:${kw(0.046)};height:${kw(0.046)};background:#7a1420;opacity:.55"></div>
      ${schl}
      ${wertHtml ?? `<div class="kwert g" style="top:${kw(top.toFixed(4))};font-size:${kw(fs.toFixed(4))}">${text}</div>`}
      <div class="kart">${zeile}</div>
      <div class="kart2">für alle Leistungen</div>
      <div class="kgz" style="top:${kw(gTop)};font-size:${kw(gzFs.toFixed(4))}">${gz[0]}</div>
      ${gz[1] ? `<div class="kgz2" style="top:${kw(gTop + 0.031)}">${gz[1]}</div>` : ""}
      <div class="kgz3" style="top:${kw(gTop + (gz[1] ? 0.056 : 0.031))}">${gz[2]}</div>
      <div class="kfuss">Einlösbar bei Tattoo Fashion Landshut</div>
      <div class="klogo"></div>
      <div class="kcode"><div class="kcl">Gutschein-Code</div><div class="kcc">GS-••••-••••</div><div class="kch">Beim Termin den Code<br>oder QR-Code zeigen.</div>${qr}</div>
      <div class="kglanz"></div>
    </div>
  </div>`;
}

// Gezacktes Preis-Siegel
// Botschaft „kaufen, bekommen“ (24.11.2026): Siegel „+100 € / GESCHENKT“ statt „Du zahlst 200 €“ (oben = "", preis = "+100 €",
// unten = "Geschenkt"); f2/f3 = Schriftgröße als Anteil des Durchmessers (ohne Angabe wie bisher, der Spot bleibt gleich)
export function siegel({ x, y, d, rot = 8, oben = "Du zahlst", preis, unten = "", z = 30, f2 = null, f3 = null }) {
  const n = 28, r1 = 50, r2 = 46;
  let p = "";
  for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n - Math.PI / 2; const r = i % 2 ? r2 : r1; p += `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)} `; }
  return `<div class="siegel" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;transform:rotate(${rot}deg);z-index:${z};--s1:${d * 0.085}px;--s2:${d * (f2 ?? (preis.length > 7 ? 0.2 : 0.25))}px;--s3:${d * (f3 ?? 0.072)}px">
    <svg width="${d}" height="${d}" viewBox="-50 -50 100 100"><polygon points="${p}" fill="url(#gs)"/><circle r="40.5" fill="none" stroke="rgba(18,14,8,.28)" stroke-width=".8"/><circle r="45" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".5"/></svg>
    <div class="in">${oben ? `<div class="o">${oben}</div>` : ""}<div class="p"${oben ? "" : ' style="margin-top:0"'}>${preis}</div>${unten ? `<div class="u">${unten}</div>` : ""}</div>
  </div>`;
}

export function lockup(w, extra = "") {
  const h = Math.round((w * 608) / 1401);
  return `<div style="position:relative;width:${w}px;height:${h + Math.round(w * 0.13)}px;${extra}"><div class="logo" style="width:${w}px;height:${h}px"></div><div class="hf" style="position:absolute;left:0;right:0;bottom:0;text-align:center;font:500 ${Math.round(w * 0.085)}px/1 Oswald,sans-serif;letter-spacing:.62em;padding-left:.62em;color:var(--gold2)">Landshut</div></div>`;
}

export function seite({ w, h, inhalt }) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${CSS}</style></head><body>
  ${DEFS}<div class="bühne" style="width:${w}px;height:${h}px">${inhalt}<div class="korn"></div></div></body></html>`;
}
