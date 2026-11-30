// Test: Demo-Studio zurücksetzen bei der Review-Anmeldung (Domenic 30.11.2026). Lokal, eigener Datenordner.
//   node dev/demo-reset-test.mjs
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tf-demo-reset-"));
const { demoStudioAnlegen, demoZuruecksetzen, DEMO_FRISCH_MS } = await import("../netlify/functions/_lib/app-demo.mjs");
const { store, getStudio, saveStudio } = await import("../netlify/functions/_lib/store.mjs");
let ok = 0, fehler = 0;
const pruef = (name, bed) => { console.log((bed ? "  ok      " : "  FEHLER  ") + name); bed ? ok++ : fehler++; };
const zahl = async (id) => (await store.list(`zahlung/${id}/`)).length;

const { studio } = await demoStudioAnlegen();
const id = studio.id, anzahl = await zahl(id);
pruef("Demo-Studio mit Klarna-Beispielzahlung angelegt", anzahl === 7);

// 1) Frisch und unbeschädigt: nichts passiert, eigene Testdaten des Prüfers bleiben
await store.set(`zahlung/${id}/zl_pruefer`, { studioId: id, id: "zl_pruefer", betragCent: 100 });
let s = await demoZuruecksetzen(await getStudio(id));
pruef("frisch: Prüfer-Daten bleiben", (await zahl(id)) === anzahl + 1 && s.status === "live");

// 2) Gekündigt: sofort zurück auf live, ohne Kündigung, Beispieldaten neu
s = await getStudio(id); s.kuendigung = { am: new Date().toISOString() }; s.status = "gekuendigt"; s.loeschAnfrage = { am: "x" }; await saveStudio(s);
s = await demoZuruecksetzen(await getStudio(id));
const neu = await getStudio(id);
pruef("gekündigt: wieder live, Kündigung und Lösch-Anfrage weg", neu.status === "live" && !neu.kuendigung && !neu.loeschAnfrage);
pruef("gekündigt: Beispieldaten frisch (Prüfer-Daten weg)", (await zahl(id)) === anzahl);

// 3) Älter als 2 Stunden: frisch anlegen
await store.set(`zahlung/${id}/zl_pruefer2`, { studioId: id, id: "zl_pruefer2", betragCent: 100 });
const meta = await store.get("meta/app-demo"); await store.set("meta/app-demo", { ...meta, am: new Date(Date.now() - DEMO_FRISCH_MS - 60e3).toISOString() });
await demoZuruecksetzen(await getStudio(id));
pruef("älter als 2 Std.: Beispieldaten frisch", (await zahl(id)) === anzahl);

// 4) Kein Demo-Studio bzw. Prüfkonto „abgelaufen“: unberührt
const fremd = { id: "st_fremd", status: "gekuendigt", kuendigung: {} };
pruef("normales Studio bleibt unberührt", (await demoZuruecksetzen(fremd)) === fremd);
const abg = { id: "st_abg", demo: true, reviewAbgelaufen: true, status: "beendet" };
pruef("Prüfkonto „abgelaufen“ bleibt unberührt", (await demoZuruecksetzen(abg)) === abg);

fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
console.log(`\n${ok} ok, ${fehler} Fehler`); process.exit(fehler ? 1 : 0);
