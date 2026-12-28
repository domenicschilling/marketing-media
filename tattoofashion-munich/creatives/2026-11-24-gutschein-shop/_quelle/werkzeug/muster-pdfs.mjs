// Echtes Shop-PDF (gutscheinPdf) je Wert mit Muster-Code GS-MUST-ER01, rein lokal:
// fetch wird ersetzt – Assets aus public/, alles andere wird verweigert (kein Netzaufruf an tattoofin.de).
// Aufruf: SITE_URL=https://tattoofin.de node muster-pdfs.mjs <zielordner>
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const WEB = "/Users/domi/mm-tfm-design/tattoofin/website";
const ziel = process.argv[2];
fs.mkdirSync(ziel, { recursive: true });

globalThis.fetch = async (u) => {
  const m = /\/assets\/gs-shop\/.+$/.exec(String(u));
  if (!m) throw new Error("Netz gesperrt: " + u);
  return new Response(fs.readFileSync(path.join(WEB, "public", m[0])), { status: 200 });
};

const { SHOPS, bonusBisIso } = await import(WEB + "/netlify/functions/_lib/gutschein-shop.mjs");
const gs = await import(WEB + "/netlify/functions/_lib/gutschein.mjs");
const slug = "tattoo-fashion-munich", c = SHOPS[slug];
const s = { id: "st_muster", firma: c.seite.firma, slug, strasse: c.anbieter.strasse, plz: c.anbieter.plz, ort: c.anbieter.ort };

for (const id of ["nr1", "nr4", "nr5"]) {
  const a = c.aktionen.find((x) => x.id === id);
  const z = { id: "zl_muster", studioId: s.id, betragCent: a.preisCent, status: "bezahlt", gutschein: { shop: true, code: "GS-MUST-ER01", token: "muster", empfaenger: "Alex",
    nachricht: "Frohe Weihnachten! Such dir was Schönes aus.", aktion: { id: a.id, nr: a.nr, stueck: a.stueck }, wertCent: a.wertCent, bezahltCent: a.preisCent,
    bonusCent: a.wertCent - a.preisCent, bonusBis: bonusBisIso(c), ausgestelltAm: new Date().toISOString() } };
  const pdf = path.join(ziel, `muster-${id}.pdf`);
  fs.writeFileSync(pdf, Buffer.from(await gs.gutscheinPdf(s, z)));
  spawnSync("qlmanage", ["-t", "-s", "2400", "-o", ziel, pdf], { stdio: "ignore" });
  console.log(id, a.wertCent / 100, "€", fs.existsSync(pdf + ".png") ? "PNG ok" : "PNG fehlt");
}
