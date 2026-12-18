// Nutzungsmessung der Tattoofin-App (Mess-Protokoll der DSX-Apps, 18.12.2026).
//   POST /api/app/events   { events: [ { id, event, at, app, os, props } ] }   Anmeldung optional (App-Start kommt vor der Anmeldung)
// Streng geprüft: nur bekannte Ereignisse, nur erlaubte props je Ereignis, Zeit höchstens 7 Tage alt und nicht in
// der Zukunft, höchstens 50 Ereignisse je Aufruf, Körper höchstens 64 KB.
// KEINE Geräte-Nummer (§ 25 TDDDG): ein altes Feld `dev` wird ignoriert (nicht abgelehnt, nicht gespeichert).
// Gespeichert werden NUR: Ereignis-id, Ereignis, Zeit, App-/iOS-Version, props und, wenn der Aufruf eine gültige App-Anmeldung trägt, die
// Studio-Kennung aus der Sitzung (nie aus dem Inhalt der Anfrage). Keine IP, kein User-Agent. Die Adresse dient nur flüchtig dem Zähler gegen Flut.
// Speicher: ein Blob je Ereignis unter messung/<YYYY-MM-DD>/<id> (kein Lesen-Ändern-Schreiben, daher keine verlorenen Zeilen).
// Keine Doppelten (Pflicht seit 18.12.): jedes Ereignis trägt eine eigene id (UUID). Schreiben nur, wenn der Schlüssel neu ist (setNeu);
// dasselbe Paket ein zweites Mal gesendet (iOS friert die App ein, bevor die Antwort da ist) wird ignoriert. Ohne gültige id wird das Ereignis verworfen.
// Aufbewahrung 13 Monate: messungAufraeumen() läuft in den täglichen Jobs (domain.mjs taeglicheJobs).
import crypto from "node:crypto";
import { body, MAX_APP_BODY, json, clientIp } from "./util.mjs";
import { store, zaehleAtomar } from "./store.mjs";
import { SECRETS } from "./config.mjs";

// Bewusst ohne app-code.mjs (das importiert domain.mjs, domain.mjs importiert dieses Modul: sonst Importkreis)
const aj = (daten, status = 200) => json(daten, status, { "cache-control": "no-store" });
const fehler = (error, status, code) => aj({ error, ...(code ? { code } : {}) }, status);
const hash = (x) => crypto.createHmac("sha256", SECRETS.sessionSecret).update(String(x)).digest("hex").slice(0, 32);

export const MESS_EREIGNISSE = ["app_start", "konto_angelegt", "abo_gestartet", "erste_zahlung"];
/** Erlaubte props je Ereignis. Alles andere wird verworfen, damit nie personenbezogene Daten landen. */
const FELDER = {
  app_start: {},
  konto_angelegt: {},
  abo_gestartet: { produkt: "produkt" },
  erste_zahlung: {},
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VERSION = /^[0-9A-Za-z.() -]{1,24}$/;
const PRODUKT = /^[A-Za-z0-9._-]{3,80}$/;
export const AUFBEWAHRUNG_TAGE = 395; // 13 Monate
export const MAX_EREIGNISSE = 50;

/** Ein Ereignis prüfen und bereinigen. null = verwerfen. Rein (keine Seiteneffekte), darum direkt testbar. */
export function cleanMessEvent(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const event = raw.event;
  if (typeof event !== "string" || !MESS_EREIGNISSE.includes(event)) return null;
  if (typeof raw.id !== "string" || !UUID.test(raw.id)) return null;
  const props = {};
  const src = raw.props && typeof raw.props === "object" && !Array.isArray(raw.props) ? raw.props : {};
  for (const [k, art] of Object.entries(FELDER[event])) {
    const v = src[k];
    if (art === "produkt" && typeof v === "string" && PRODUKT.test(v)) props[k] = v;
  }
  const t = typeof raw.at === "string" ? Date.parse(raw.at) : NaN;
  const at = Number.isFinite(t) && t <= now + 60e3 && t >= now - 7 * 864e5 ? new Date(t).toISOString() : new Date(now).toISOString();
  const app = typeof raw.app === "string" && VERSION.test(raw.app) ? raw.app : null;
  const os = typeof raw.os === "string" && VERSION.test(raw.os) ? raw.os : null;
  return { id: raw.id, event, at, app, os, props };
}

/** Ganze Anfrage prüfen: höchstens 50 Ereignisse, ungültige fallen weg. Rein. */
export function cleanMessBatch(raw, now = Date.now()) {
  const liste = raw && typeof raw === "object" && Array.isArray(raw.events) ? raw.events : [];
  return liste.slice(0, MAX_EREIGNISSE).map((e) => cleanMessEvent(e, now)).filter(Boolean);
}

/** Speichern (ein Blob je Ereignis, nur wenn die id neu ist). Gibt die Anzahl NEU gespeicherter Ereignisse zurück. */
export async function messungSpeichern(events, studioId = null) {
  let neu = 0;
  for (const e of events) {
    const tag = e.at.slice(0, 10);
    const { id, ...rest } = e;
    if (await store.setNeu(`messung/${tag}/${id}`, { id, ...rest, ...(studioId ? { studioId } : {}) })) neu++;
  }
  return neu;
}

/** Messdaten älter als 13 Monate löschen. Schlüssel: messung/<YYYY-MM-DD>/<id>. */
export async function messungAufraeumen(now = Date.now()) {
  const grenze = new Date(now - AUFBEWAHRUNG_TAGE * 864e5).toISOString().slice(0, 10);
  let n = 0;
  for (const k of await store.list("messung/")) {
    const tag = k.split("/")[1] || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(tag) && tag < grenze) { await store.del(k); n++; }
  }
  return n;
}

/** Route POST /api/app/events (Anmeldung optional; studioId kommt von app.mjs aus der geprüften Sitzung, nie aus dem Körper) */
export async function messungRoute(req, context, studioId = null) {
  if (req.method !== "POST") return fehler("Methode nicht erlaubt", 405);
  // Grobe Obergrenze gegen Flut von außen: 120 Aufrufe je Stunde und Adresse (nur ein kurzlebiger Zähler mit Schlüssel-Hash, keine Speicherung beim Ereignis)
  if (!(await zaehleAtomar(`rl/appevents-ip/${hash(clientIp(req, context) || "?")}`, 120, 3600e3))) return fehler("Zu viele Versuche. Bitte warte kurz.", 429, "zu_viele");
  const b = await body(req, { max: MAX_APP_BODY });
  const events = cleanMessBatch(b);
  const neu = await messungSpeichern(events, studioId);
  return aj({ ok: true, angenommen: events.length, neu });
}
