// Abo-Sperre (Domenic 30.11.2026): BESTANDSLISTE vor dem Live-Gang. Welche Studios würden heute gesperrt (Tattoofin-Abo bei Stripe unbezahlt)?
// NUR LESEN: schreibt nichts in den Datenspeicher, ändert nichts bei Stripe, verschickt keine Mails. Gesperrt wird erst nach Domenics OK über
// den Admin („Abos abgleichen und unbezahlte sperren“, POST /api/admin/abos-abgleichen { ausfuehren: true }) nach dem Deploy.
//
// Live-Daten (Netlify Blobs der Site „tattoofin“) + Stripe live, lokal auf dem Mac:
//   NETLIFY_SITE_ID=<Site-ID> NETLIFY_AUTH_TOKEN=<Netlify-Token> STRIPE_SECRET_KEY=rk_live_… node dev/abo-bestand.mjs [--csv datei.csv]
//   - STRIPE_SECRET_KEY: am besten ein EINGESCHRÄNKTER Schlüssel (rk_live_…) nur mit Leserechten für Subscriptions, Invoices, Customers.
//   - Der Netlify-Token kann technisch schreiben; das Skript sperrt alle Schreibwege des Datenspeichers (Fehler statt Schreiben).
//   - TF_VORSCHAU darf NICHT gesetzt sein (sonst würde der Live-Schlüssel verworfen).
// Lokal/Test (Dateispeicher + Stripe-Nachbau):
//   DATA_DIR=<ordner> STRIPE_API_BASE=http://localhost:12111 STRIPE_SECRET_KEY=sk_test_mock node dev/abo-bestand.mjs --json
// Ausgabe: Tabelle (sperren / zweifel / frei / Fehler) + „nicht betroffen, weil …“, dazu CSV (Standard: im Temp-Ordner) bzw. --json auf stdout.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const csvPfad = args.includes("--csv") ? args[args.indexOf("--csv") + 1] : path.join(os.tmpdir(), `tattoofin-abo-bestand-${new Date().toISOString().slice(0, 10)}.csv`);
const nurJson = args.includes("--json");

if (["1", "an", "true"].includes(String(process.env.TF_VORSCHAU || "").toLowerCase())) { console.error("TF_VORSCHAU ist gesetzt: bitte entfernen (Live-Schlüssel würde verworfen)."); process.exit(2); }
if (!process.env.STRIPE_SECRET_KEY) { console.error("STRIPE_SECRET_KEY fehlt (am besten rk_live_… nur mit Leserechten)."); process.exit(2); }
if (!process.env.DATA_DIR) {
  const siteID = process.env.NETLIFY_SITE_ID, token = process.env.NETLIFY_AUTH_TOKEN;
  if (!siteID || !token) { console.error("Für Live-Daten NETLIFY_SITE_ID und NETLIFY_AUTH_TOKEN setzen (oder DATA_DIR für lokale Daten)."); process.exit(2); }
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ siteID, token })).toString("base64");
}
// Keine Mails, egal was passiert
for (const k of ["RESEND_API_KEY", "SMTP_HOST", "SMTP_PASS"]) delete process.env[k];

const { store } = await import("../netlify/functions/_lib/store.mjs");
// Nur lesen: alle Schreibwege des Datenspeichers sperren
const nurLesen = async () => { throw new Error("abo-bestand: nur lesen, Schreiben ist gesperrt"); };
store.set = nurLesen; store.setNeu = nurLesen; store.del = nurLesen;
const { abosAbgleichen } = await import("../netlify/functions/_lib/abo-sperre.mjs");

const { zeilen, nichtBetroffen } = await abosAbgleichen({ sperren: false, entsperren: false, quelle: "bestand" });
const ORDNUNG = { sperren: 0, zweifel: 1, fehler: 2, frei: 3 };
zeilen.sort((a, b) => (ORDNUNG[a.urteil] ?? 9) - (ORDNUNG[b.urteil] ?? 9) || String(a.firma).localeCompare(String(b.firma)));
const eur = (c) => (c ? (c / 100).toFixed(2).replace(".", ",") + " €" : "");

if (nurJson) { console.log(JSON.stringify({ zeilen, nichtBetroffen }, null, 2)); process.exit(0); }

const SPALTEN = ["urteil", "firma", "email", "paket", "status", "aboStatus", "offen", "offenSeit", "grund", "schonGesperrt", "hinweis", "id", "subscriptionId", "rechnungUrl"];
const zeileWerte = (z) => [z.urteil, z.firma, z.email, z.paket, z.status, z.aboStatus || "", eur(z.offenCent), (z.offenSeit || "").slice(0, 10), z.grund || "", z.gesperrt ? "ja" : "", z.hinweis || "", z.id, z.subscriptionId || "", z.rechnungUrl || ""];
const csvWert = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = [SPALTEN.join(";"), ...zeilen.map((z) => zeileWerte(z).map(csvWert).join(";")), "", "nicht betroffen;firma;paket;status;grund",
  ...nichtBetroffen.map((n) => ["nicht_betroffen", n.firma, n.paket, n.status, n.grund].map(csvWert).join(";"))].join("\n");
fs.writeFileSync(csvPfad, csv);

const zahl = (u) => zeilen.filter((z) => z.urteil === u).length;
console.log(`Abo-Bestand ${new Date().toLocaleString("de-DE")} · ${zeilen.length} Studios mit Tattoofin-Abo bei Stripe geprüft`);
console.log(`  würden gesperrt: ${zahl("sperren")} · unklar (NICHT sperren, bitte ansehen): ${zahl("zweifel")} · Fehler beim Lesen: ${zahl("fehler")} · in Ordnung: ${zahl("frei")}`);
for (const u of ["sperren", "zweifel", "fehler"]) {
  const l = zeilen.filter((z) => z.urteil === u);
  if (!l.length) continue;
  console.log(`\n${u === "sperren" ? "WÜRDEN GESPERRT" : u === "zweifel" ? "UNKLAR (nicht sperren)" : "FEHLER"}:`);
  for (const z of l) console.log(`  - ${z.firma} <${z.email}> · ${z.status} · Stripe ${z.aboStatus || "?"}${z.offenCent ? " · offen " + eur(z.offenCent) + (z.offenSeit ? " seit " + z.offenSeit.slice(0, 10) : "") : ""} · ${z.grund}${z.hinweis ? " · " + z.hinweis : ""}`);
}
console.log(`\nNicht betroffen (laufende Studios ohne eigenes Stripe-Abo): ${nichtBetroffen.length}`);
const gruppen = {};
for (const n of nichtBetroffen) (gruppen[n.grund] = gruppen[n.grund] || []).push(n.firma);
for (const [g, l] of Object.entries(gruppen)) console.log(`  - ${g}: ${l.length} (${l.slice(0, 8).join(", ")}${l.length > 8 ? ", …" : ""})`);
console.log(`\nCSV: ${csvPfad}`);
