// Test der Nutzungsmessung der Tattoofin-App (POST /api/app/events, _lib/app-messung.mjs). Nur lokal, eigener Datenordner, keine Mails.
// Seit 18.12.2026 ohne Geräte-Nummer: `dev` wird ignoriert, Studio-Kennung nur aus gültiger App-Anmeldung.
//   NODE_PATH=… node dev/app-messung-test.mjs        (Port: MESSUNG_PORT, Standard 8997)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startDev } from "./server.mjs";

const PORT = Number(process.env.MESSUNG_PORT || 8997), BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-messung-"));
for (const k of ["RESEND_API_KEY", "SMTP_HOST"]) delete process.env[k];
await startDev({ port: PORT, mock: false, dataDir, quiet: true });
const { cleanMessEvent, cleanMessBatch, messungSpeichern, messungAufraeumen } = await import("../netlify/functions/_lib/app-messung.mjs");
const { store, saveStudio } = await import("../netlify/functions/_lib/store.mjs");
const { geraetAnlegen } = await import("../netlify/functions/_lib/app-geraete.mjs");

let ok = 0, fail = 0;
const check = (c, name, info) => { if (c) { ok++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info !== undefined ? "→ " + JSON.stringify(info).slice(0, 400) : ""); } };
const teil = (t) => console.log("\n" + t);
const post = async (b, raw, token) => { const r = await fetch(BASE + "/api/app/events", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: raw ?? JSON.stringify(b) }); let d = {}; try { d = await r.json(); } catch {} return { status: r.status, data: d }; };
const DEV = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const NOW = Date.parse("2026-12-18T12:00:00Z");
let zaehler = 0;
const uid = () => `00000000-0000-4000-8000-${String(++zaehler).padStart(12, "0")}`;
const ev = (o = {}) => ({ id: uid(), event: "app_start", at: new Date(NOW - 1000).toISOString(), app: "1.2 (10)", os: "26.1", dev: DEV, ...o });

teil("Prüfung eines Ereignisses (rein)");
check(cleanMessEvent(ev(), NOW)?.event === "app_start", "app_start gültig");
check(cleanMessEvent(ev({ event: "login" }), NOW) === null, "unbekanntes Ereignis wird verworfen");
check(cleanMessEvent(ev({ id: undefined }), NOW) === null && cleanMessEvent(ev({ id: "abc" }), NOW) === null, "ohne gültige id wird verworfen");
check(cleanMessEvent("x", NOW) === null && cleanMessEvent(null, NOW) === null && cleanMessEvent([], NOW) === null, "Nicht-Objekte werden verworfen");
check(!("dev" in cleanMessEvent(ev(), NOW)) && !("dev" in cleanMessEvent(ev({ dev: DEV }), NOW)), "altes Feld dev wird ignoriert (nicht übernommen)");
check(cleanMessEvent(ev({ dev: "kein-uuid" }), NOW)?.event === "app_start", "alter Client mit dev wird nicht abgelehnt");
const abo = cleanMessEvent(ev({ event: "abo_gestartet", props: { produkt: "de.dsx.tattoofin.abo.monat", email: "a@b.de", name: "Max", betrag: 49 } }), NOW);
check(abo.props.produkt === "de.dsx.tattoofin.abo.monat" && Object.keys(abo.props).length === 1, "abo_gestartet: nur props.produkt bleibt", abo);
check(Object.keys(cleanMessEvent(ev({ event: "erste_zahlung", props: { betrag: 5000, kunde: "Anna" } }), NOW).props).length === 0, "erste_zahlung: keine props");
check(Object.keys(cleanMessEvent(ev({ event: "abo_gestartet", props: { produkt: "a b <script>" } }), NOW).props).length === 0, "ungültiges Produkt wird verworfen");
const alt = cleanMessEvent(ev({ at: new Date(NOW - 8 * 864e5).toISOString() }), NOW);
check(alt.at === new Date(NOW).toISOString(), "Zeit älter als 7 Tage → jetzt");
check(cleanMessEvent(ev({ at: new Date(NOW + 3600e3).toISOString() }), NOW).at === new Date(NOW).toISOString(), "Zeit in der Zukunft → jetzt");
check(cleanMessEvent(ev({ app: "<x>".repeat(20) }), NOW).app === null, "ungültige App-Version → null");
const sauber = cleanMessEvent({ ...ev(), studioId: "st_1", email: "a@b.de", ip: "1.2.3.4", token: "tfa_x" }, NOW);
check(JSON.stringify(Object.keys(sauber).sort()) === JSON.stringify(["app", "at", "event", "id", "os", "props"]), "Ergebnis hat nur die erlaubten Felder", Object.keys(sauber));
check(cleanMessBatch({ events: Array.from({ length: 80 }, () => ev()) }, NOW).length === 50, "höchstens 50 je Aufruf");
check(cleanMessBatch({ events: [ev(), { event: "x" }, null] }, NOW).length === 1, "ungültige fallen weg, gültige bleiben");
check(cleanMessBatch(null, NOW).length === 0 && cleanMessBatch({ events: "x" }, NOW).length === 0, "kaputte Anfrage → leer");

teil("Endpunkt POST /api/app/events (ohne Anmeldung)");
let r = await post({ events: [ev({ at: new Date().toISOString() }), ev({ event: "abo_gestartet", at: new Date().toISOString(), props: { produkt: "p.test", mail: "x@y.de" } })] });
check(r.status === 200 && r.data.angenommen === 2, "ohne Anmeldung angenommen", r);
const keys = await store.list("messung/");
check(keys.length === 2 && keys.every((k) => /^messung\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}$/.test(k)), "ein Blob je Ereignis unter messung/<Tag>/<id>", keys);
const gespeichert = JSON.stringify(await store.get(keys[0]));
check(!/@|studio|ip|token|mail/i.test(gespeichert.replace(/"produkt"|"events"/g, "").replace(/app_start|abo_gestartet/g, "")), "nichts Persönliches gespeichert", gespeichert);
r = await post({ events: [{ event: "unbekannt" }] });
check(r.status === 200 && r.data.angenommen === 0 && (await store.list("messung/")).length === 2, "nur Ungültiges: nichts gespeichert");
r = await post(null, "das ist kein json");
check(r.status === 200 && r.data.angenommen === 0, "kaputtes JSON → nichts gespeichert, kein Absturz", r);
r = await post(null, JSON.stringify({ events: [ev()], pad: "x".repeat(70000) }));
check(r.status === 413, "Körper über 64 KB → 413", r);
const g = await fetch(BASE + "/api/app/events");
check(g.status === 405, "GET → 405", g.status);

teil("Konto-Zuordnung nur über die Anmeldung");
const st = { id: "st_messung", firma: "Messung Test", slug: "messung-test", email: "m@example.test", inhaber: "Test", strasse: "Musterstr. 1", plz: "96047", ort: "Bamberg", land: "DE", modell: "kauf", paket: "monatlich", zahlart: "abo", status: "live", createdAt: new Date().toISOString(), teamEmails: [] };
await saveStudio(st);
const tok = (await geraetAnlegen(st, { email: st.email, rolle: "inhaber", platform: "ios", name: "iPhone" })).token;
const mitId = ev({ at: new Date().toISOString() });
r = await post({ events: [{ ...mitId, studioId: "st_fremd", dev: DEV }] }, null, tok);
check(r.status === 200 && r.data.neu === 1, "mit Anmeldung angenommen", r);
const gm = await store.get(`messung/${mitId.at.slice(0, 10)}/${mitId.id}`);
check(gm.studioId === "st_messung" && !("dev" in gm), "Studio-Kennung aus der Sitzung, nicht aus dem Inhalt; kein dev gespeichert", gm);
const ohneId = ev({ at: new Date().toISOString() });
r = await post({ events: [{ ...ohneId, studioId: "st_fremd" }] }, null, "tfa_ungueltig");
const g2 = await store.get(`messung/${ohneId.at.slice(0, 10)}/${ohneId.id}`);
check(r.status === 200 && g2 && !g2.studioId && !g2.dev, "ungültige Anmeldung: kein 401, Ereignis ohne Kennung", { r, g2 });
const g3 = await store.get(keys[0]);
check(!g3.studioId && !("dev" in g3), "ohne Anmeldung: keine Kennung", g3);

teil("Keine Doppelten (gleiche id)");
const dop = ev({ at: new Date().toISOString() });
r = await post({ events: [dop] });
check(r.data.neu === 1, "erstes Senden: einmal gespeichert", r);
const vorher = (await store.list("messung/")).length;
r = await post({ events: [dop, dop] });
check(r.status === 200 && r.data.neu === 0 && (await store.list("messung/")).length === vorher, "gleiches Ereignis erneut (und doppelt im Paket) → nicht nochmal gespeichert", r);
r = await post({ events: [dop, ev({ at: new Date().toISOString() })] });
check(r.data.neu === 1 && (await store.list("messung/")).length === vorher + 1, "Wiederholung + neues Ereignis → nur das neue kommt dazu", r);

teil("Aufräumen nach 13 Monaten");
await store.set("messung/2025-10-01/alt", {});
await store.set("messung/2025-12-01/knapp", {});
await store.set("messung/2026-12-17/neu", {});
const n = await messungAufraeumen(NOW);
const rest = await store.list("messung/");
check(n === 1 && !rest.includes("messung/2025-10-01/alt") && rest.includes("messung/2025-12-01/knapp") && rest.includes("messung/2026-12-17/neu"), "älter als 395 Tage gelöscht, jünger bleibt", { n, rest });

console.log(`\n${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
