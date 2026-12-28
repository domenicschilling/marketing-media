// Vorher/nachher-Tabelle aus den Messläufen: je Lauf voll richtig, Betrag richtig / sichtbar offen / still falsch, unnötige Rückfragen, Tempo.
// node tabelle.mjs <name>=<datei.json>[+<datei2.json>] …   (mehrere Dateien mit + werden zu einem Lauf zusammengelegt, z. B. live aus-1 + live-neu-1)
import { readFileSync } from "node:fs";
import { betragKlasse } from "../../../apps/angebot-new/scripts/ki-live-pruefung.mjs";
import { ARBEITSZEIT_FAELLE, EIGENE_FAELLE, HARTE_FAELLE, NEU_FAELLE, PAUSE_FAELLE, WEITERE_FAELLE } from "../../../apps/angebot-new/scripts/ki-live-faelle.mjs";
import { FAELLE } from "../../../apps/angebot-new/scripts/ki-vergleich-faelle.mjs";
const alle = new Map([...FAELLE, ...EIGENE_FAELLE, ...HARTE_FAELLE, ...WEITERE_FAELLE, ...ARBEITSZEIT_FAELLE, ...PAUSE_FAELLE, ...NEU_FAELLE].map((f) => [f.id, f]));
const nur = process.env.NUR ? new Set(process.env.NUR.split(",")) : null;
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[Math.min(s.length - 1, Math.floor(s.length * p))] / 1000).toFixed(1) : "–"; };
console.log("| Lauf | Fälle | voll richtig | Betrag richtig | sichtbar offen | still falsch | unnötige Rückfrage | 1. Zeile Median / 90 % | fertig Median |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const arg of process.argv.slice(2)) {
  const [name, dateien] = arg.split("=");
  const d = dateien.split("+").flatMap((x) => JSON.parse(readFileSync(x, "utf8"))).filter((r) => r.bewertung && (!nur || nur.has(r.id)));
  const k = { richtig: 0, sichtbar: 0, still: 0 };
  const still = [];
  let unnoetig = 0;
  for (const r of d) {
    const c = betragKlasse(alle.get(r.id), r.entwurf, r.bewertung.summen.netto);
    if (!c) continue;
    k[c]++;
    if (c === "still") still.push(r.id);
    if (c === "richtig" && r.entwurf.rueckfragen?.length) unnoetig++;
  }
  const z = d.map((r) => r.zeiten?.ersteZeileMs).filter(Number.isFinite);
  const g = d.map((r) => r.zeiten?.gesamtMs).filter(Number.isFinite);
  console.log(`| ${name} | ${d.length} | ${d.filter((r) => r.bewertung.voll).length} | ${k.richtig} | ${k.sichtbar} | ${k.still}${still.length ? ` (${still.join(", ")})` : ""} | ${unnoetig} | ${q(z, 0.5)} / ${q(z, 0.9)} s | ${q(g, 0.5)} s |`);
}
