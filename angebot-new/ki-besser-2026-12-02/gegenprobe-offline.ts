// Gegenprobe (entwurf-normal.ts arbeitszeitGegenprobe) auf gespeicherte KI-Antworten, ohne KI-Aufruf: fängt sie stille Fehler, fragt sie bei richtigen?
// npx tsx ../../content/angebot-new/ki-besser-2026-12-02/gegenprobe-offline.ts <messung.json>…
import { readFileSync } from "node:fs";
import { arbeitszeitEinheit, arbeitszeitGegenprobe } from "@/lib/entwurf-normal";
// @ts-expect-error mjs ohne Typen
import { ARBEITSZEIT_FAELLE, EIGENE_FAELLE, HARTE_FAELLE, PAUSE_FAELLE, WEITERE_FAELLE } from "../../../apps/angebot-new/scripts/ki-live-faelle.mjs";
// @ts-expect-error mjs ohne Typen
import { FAELLE } from "../../../apps/angebot-new/scripts/ki-vergleich-faelle.mjs";
const alle = new Map<string, any>([...FAELLE, ...EIGENE_FAELLE, ...HARTE_FAELLE, ...WEITERE_FAELLE, ...ARBEITSZEIT_FAELLE, ...PAUSE_FAELLE].map((f: any) => [f.id, f]));
let gefangen = 0, still = 0, unnoetig = 0, voll = 0;
for (const datei of process.argv.slice(2)) {
  for (const r of JSON.parse(readFileSync(datei, "utf8"))) {
    const f = alle.get(r.id);
    if (!f || !r.bewertung) continue;
    if (typeof f.soll?.netto !== "number") continue;
    const a = { diktat: f.diktat, katalog: f.katalog ?? [], stundensatz: f.stundensatz, stundensaetze: f.stundensaetze, bestehend: f.bestehend ?? null };
    const einheit = arbeitszeitEinheit(r.entwurf.positionen, r.entwurf.positionen, a);
    const fragen = [...einheit.fragen, ...arbeitszeitGegenprobe(einheit.positionen, a)];
    const markiert = r.entwurf.positionen.some((p: any) => p.art === "posten" && (!p.menge || !p.preis || ["fehlt", "unklar", "pruefen"].includes(p.preisQuelle))) || (r.entwurf.rueckfragen ?? []).length > 0;
    const betragOk = Math.abs((r.bewertung.summen?.netto ?? -1) - f.soll.netto) < 0.011;
    if (betragOk) { voll++; if (fragen.length) { unnoetig++; console.log(`UNNÖTIG ${r.id}: ${fragen[0].frage}`); } }
    else { still++; if (fragen.length || markiert) gefangen++; else console.log(`STILL FALSCH ${datei.split("/").pop()} ${r.id}: ${r.entwurf.positionen.map((p: any) => `${p.titel} ${p.menge} ${p.einheit} × ${p.preis} ${p.preisQuelle}`).join("; ")}`); }
  }
}
console.log(`Betrag falsch: ${still}, davon sichtbar (KI-Frage, Markierung oder Programm-Frage): ${gefangen}. Betrag richtig: ${voll}, davon unnötige Frage: ${unnoetig}`);
