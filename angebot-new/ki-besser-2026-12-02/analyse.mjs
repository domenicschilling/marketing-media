// Fehleranalyse: je nicht voll richtigem Fall still falsch (Betrag falsch, nichts markiert) oder sichtbar (Rückfrage, Menge/Preis 0, preisQuelle fehlt/pruefen).
import { readFileSync } from "node:fs";
import { ARBEITSZEIT_FAELLE, EIGENE_FAELLE, HARTE_FAELLE, PAUSE_FAELLE, WEITERE_FAELLE } from "../../../apps/angebot-new/scripts/ki-live-faelle.mjs";
import { FAELLE } from "../../../apps/angebot-new/scripts/ki-vergleich-faelle.mjs";
const alle = new Map([...FAELLE, ...EIGENE_FAELLE, ...HARTE_FAELLE, ...WEITERE_FAELLE, ...ARBEITSZEIT_FAELLE, ...PAUSE_FAELLE].map((f) => [f.id, f]));
for (const datei of process.argv.slice(2)) {
  const d = JSON.parse(readFileSync(datei, "utf8"));
  console.log(`## ${datei.split("/").slice(-2).join("/")}`);
  for (const r of d) {
    if (!r.bewertung || r.bewertung.voll) continue;
    const f = alle.get(r.id);
    const e = r.entwurf;
    const posten = e.positionen.filter((p) => p.art === "posten");
    const markiert = posten.filter((p) => !p.menge || !p.preis || ["fehlt", "pruefen", "richtwert"].includes(p.preisQuelle));
    const netto = r.bewertung.summen?.netto;
    const betragOk = f?.soll?.netto !== undefined && Math.abs(netto - f.soll.netto) < 0.011;
    const sichtbar = markiert.length > 0 || (e.rueckfragen ?? []).length > 0;
    const klasse = betragOk ? "Betrag richtig" : sichtbar ? "sichtbar offen" : "STILL FALSCH";
    console.log(`${r.id} | ${klasse} | netto ${netto} soll ${f?.soll?.netto} | ${posten.map((p) => `${p.titel}: ${p.menge} ${p.einheit} × ${p.preis} (${p.preisQuelle ?? ""}${p.typ ? "/" + p.typ : ""})`).join("; ")} | RF: ${(e.rueckfragen ?? []).join(" / ")}`);
  }
}
