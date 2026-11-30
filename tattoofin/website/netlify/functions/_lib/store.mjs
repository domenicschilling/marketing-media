// Datenspeicher: auf Netlify „Netlify Blobs“, lokal Dateien in website/.data/
// Schlüssel:
//   studio/<id>                      Studio-Datensatz
//   zahlung/<studioId>/<id>          Zahlungslink bzw. Kundenzahlung über Tattoofin
//   abrechnung/<studioId>/<YYYY-MM>  Monatsabrechnung Provision
//   idx/email/<email>, idx/slug/<slug>, idx/acct/<stripeAccountId>, idx/cus/<stripeCustomerId> -> studioId
//   idx/zahlung/<id>, idx/cs/<checkoutSessionId>, idx/pi/<paymentIntentId> -> "studioId/zahlungId"
//   meta/<name>                      z. B. Steuersatz-ID, Aktionszähler
//   log/<zeit>-<id>                  Ereignis-Protokoll
import fs from "node:fs/promises";
import path from "node:path";
import { CFG } from "./config.mjs";

let backend;

async function netlify() {
  const { getStore } = await import("@netlify/blobs");
  // Vorschau-Site: eigener Speicher, damit nie echte Daten berührt werden
  // Store bei JEDEM Zugriff neu holen: Der Zugangs-Token der Blobs kommt pro Aufruf; ein im Modul gemerkter Store
  // behielt in lange laufenden Funktions-Exemplaren den abgelaufenen Token („Failed to decode token: Token expired“, 18.10.2026).
  const st = () => getStore({ name: CFG.vorschau ? "tattoofin-vorschau" : "tattoofin", consistency: "strong" });
  return {
    get: (k) => st().get(k, { type: "json" }),
    set: (k, v) => st().setJSON(k, v),
    // Nur schreiben, wenn der Schlüssel noch nicht existiert (atomar, Netlify Blobs „onlyIfNew“) → true = angelegt
    setNeu: async (k, v) => (await st().setJSON(k, v, { onlyIfNew: true })).modified !== false,
    del: (k) => st().delete(k),
    list: async (prefix) => {
      const out = [];
      let cursor;
      const s = st();
      do {
        const r = await s.list({ prefix, paginate: false, cursor });
        out.push(...r.blobs.map((b) => b.key));
        cursor = r.cursor;
      } while (cursor);
      return out;
    },
  };
}

function files() {
  const dir = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");
  const f = (k) => path.join(dir, encodeURIComponent(k) + ".json");
  return {
    get: async (k) => { try { return JSON.parse(await fs.readFile(f(k), "utf8")); } catch { return null; } },
    set: async (k, v) => { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(f(k), JSON.stringify(v, null, 2)); },
    // Nur schreiben, wenn die Datei noch nicht existiert (Flag „wx“ ist atomar) → true = angelegt
    setNeu: async (k, v) => {
      await fs.mkdir(dir, { recursive: true });
      try { await fs.writeFile(f(k), JSON.stringify(v, null, 2), { flag: "wx" }); return true; }
      catch (e) { if (e.code === "EEXIST") return false; throw e; }
    },
    del: async (k) => { await fs.rm(f(k), { force: true }); },
    list: async (prefix) => {
      try {
        return (await fs.readdir(dir)).filter((n) => n.endsWith(".json")).map((n) => decodeURIComponent(n.slice(0, -5))).filter((k) => k.startsWith(prefix)).sort();
      } catch { return []; }
    },
  };
}

async function db() {
  if (backend) return backend;
  const onNetlify = process.env.NETLIFY_BLOBS_CONTEXT || process.env.NETLIFY || process.env.CONTEXT || globalThis.Netlify;
  backend = onNetlify && !process.env.DATA_DIR ? await netlify() : files();
  return backend;
}

export const store = {
  get: async (k) => (await db()).get(k),
  set: async (k, v) => (await db()).set(k, v),
  setNeu: async (k, v) => (await db()).setNeu(k, v),
  del: async (k) => (await db()).del(k),
  list: async (prefix) => (await db()).list(prefix),
  async all(prefix) {
    const keys = await this.list(prefix);
    const out = [];
    for (const k of keys) { const v = await this.get(k); if (v) out.push(v); }
    return out;
  },
};

// ---- Studios ----
export const getStudio = (id) => (id ? store.get("studio/" + id) : null);

// E-Mail für den Vergleich normalisieren: Leerzeichen weg, Groß/Klein egal, googlemail.com = gmail.com,
// bei Gmail außerdem Punkte und „+Zusatz“ im lokalen Teil ignorieren (Gmail stellt diese Varianten gleich zu).
export function normEmail(e) {
  let [lokal, domain] = String(e || "").replace(/\s+/g, "").toLowerCase().split("@");
  if (!lokal || !domain) return String(e || "").replace(/\s+/g, "").toLowerCase();
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") lokal = lokal.split("+")[0].replace(/\./g, "");
  return lokal + "@" + domain;
}

// Abo-Sperre gegen veraltete Schreibvorgänge schützen (30.11.2026): saveStudio schreibt das ganze Objekt. Hat eine andere Anfrage das Studio
// geladen, BEVOR gesperrt bzw. entsperrt wurde, und speichert es danach, ginge die Sperre (bzw. die Entsperrung) still verloren.
// s.aboSperreNr zählt jede Entsperrung hoch (abo-sperre.mjs). Regel beim Speichern:
//   gespeicherte Nr. größer  → das zu speichernde Objekt ist veraltet: Sperr-Felder aus dem Speicher übernehmen
//   gleiche Nr.              → eine gespeicherte Sperre bleibt erhalten (wer sie aufheben will, erhöht die Nr.)
// Nur für Studios mit Stripe-Abo (alle anderen sind von der Sperre nie betroffen, kein zusätzlicher Lesezugriff).
export function sperreZusammenfuehren(s, alt) {
  if (!alt) return s;
  const nNeu = Number(s.aboSperreNr) || 0, nAlt = Number(alt.aboSperreNr) || 0;
  if (nAlt > nNeu) {
    for (const k of ["aboSperre", "aboSperreNr", "aboSperreHistorie"]) { if (alt[k] === undefined) delete s[k]; else s[k] = alt[k]; }
  } else if (nAlt === nNeu && alt.aboSperre?.seit) {
    s.aboSperre = s.aboSperre?.seit
      ? { ...alt.aboSperre, ...s.aboSperre, ...(alt.aboSperre.kassenBeendet && !s.aboSperre.kassenBeendet ? { kassenBeendet: alt.aboSperre.kassenBeendet } : {}) }
      : alt.aboSperre;
  }
  return s;
}

export async function saveStudio(s) {
  if (s.stripe?.subscriptionId || s.aboSperre || s.aboSperreNr) {
    try { sperreZusammenfuehren(s, await store.get("studio/" + s.id)); } catch (e) { console.error("[saveStudio] Sperre abgleichen:", e.message); }
  }
  s.updatedAt = new Date().toISOString();
  await store.set("studio/" + s.id, s);
  if (s.email) await store.set("idx/email/" + s.email.toLowerCase(), s.id);
  if (s.email) await store.set("idx/emailn/" + normEmail(s.email), s.id);
  if (s.slug) await store.set("idx/slug/" + s.slug, s.id);
  if (s.stripe?.accountId) await store.set("idx/acct/" + s.stripe.accountId, s.id);
  if (s.stripe?.customerId) await store.set("idx/cus/" + s.stripe.customerId, s.id);
  return s;
}

export async function studioBy(kind, value) {
  if (!value) return null;
  if (kind === "email") {
    const exakt = await store.get("idx/email/" + String(value).replace(/\s+/g, "").toLowerCase());
    if (exakt) return getStudio(exakt);
    const n = normEmail(value);
    const sid = await store.get("idx/emailn/" + n);
    if (sid) return getStudio(sid);
    // Ältere Datensätze ohne normalisierten Index: einmal durchsuchen (wenige Studios)
    const treffer = (await allStudios()).find((x) => x.email && normEmail(x.email) === n);
    if (treffer) await store.set("idx/emailn/" + n, treffer.id);
    return treffer || null;
  }
  const sid = await store.get(`idx/${kind}/${value}`);
  return sid ? getStudio(sid) : null;
}

export const allStudios = () => store.all("studio/");

// Einfache Begrenzung (Rate-Limit): zählt einen Versuch unter key; true = noch innerhalb von max pro Fenster
export async function zaehleVersuch(key, max, fensterMs) {
  const jetzt = Date.now();
  const alt = ((await store.get(key))?.t || []).filter((t) => jetzt - t < fensterMs);
  alt.push(jetzt);
  await store.set(key, { t: alt.slice(-100) });
  return alt.length <= max;
}

// Atomare Begrenzung (seit 13.11.2026, App-Anmeldung): Jeder Versuch belegt einen eigenen Platz <key>/<fenster>/<n> (n = 1..max)
// mit setNeu. Parallele Anfragen können sich so nicht gegenseitig „überzählen“ (zaehleVersuch liest und schreibt ohne Sperre).
// Ergebnis: Nummer des belegten Platzes (1..max) oder 0 = Grenze erreicht.
// Der Merker <key>/<fenster>/h (nicht atomar) hält den höchsten vergebenen Platz, damit nicht jede Anfrage bei 1 anfängt;
// alle Plätze bis zu einem gemerkten Wert sind sicher belegt, ein veralteter Merker kostet nur ein paar Versuche mehr.
export async function belegePlatz(key, max, fenster) {
  const basis = `${key}/${fenster}`;
  const merker = Number((await store.get(basis + "/h"))?.n) || 0;
  for (let n = Math.max(1, merker + 1); n <= max; n++) {
    if (await store.setNeu(`${basis}/${n}`, { am: Date.now() })) {
      await store.set(basis + "/h", { n });
      return n;
    }
  }
  return 0;
}
// Feste Zeitfenster: Fenster-Kennung = Ende des Fensters in ms (für das Aufräumen lesbar). true = noch innerhalb der Grenze.
export const zaehleAtomar = async (key, max, fensterMs, jetzt = Date.now()) =>
  (await belegePlatz(key, max, (Math.floor(jetzt / fensterMs) + 1) * fensterMs)) > 0;
// Tägliches Aufräumen: Plätze, deren Fenster (Zahl am Anfang der Fenster-Kennung) seit einem Tag vorbei ist
export async function plaetzeAufraeumen(prefix = "rl/app", jetzt = Date.now()) {
  let n = 0;
  for (const k of await store.list(prefix)) {
    const teile = k.split("/");
    if (teile.length < 5) continue;
    const ende = parseInt(teile[teile.length - 2], 10);
    if (ende > 1e12 && ende < jetzt - 864e5) { await store.del(k); n++; }
  }
  return n;
}

// Alle Studios zu einer E-Mail-Adresse (normalisiert). Der Index idx/email zeigt nur auf den zuletzt gespeicherten
// Datensatz – bei mehreren Anmeldungen mit derselben Adresse (z. B. Test-Abschlüsse) kann das ein Entwurf sein.
export const AKTIV = (s) => s && !["entwurf", "abgebrochen"].includes(s.status);
export async function studiosPerEmail(email) {
  const n = normEmail(email);
  if (!n) return [];
  // Hauptadresse oder Team-Adresse (s.teamEmails, z. B. Mitarbeiterin, die Zahlungslinks erstellt – vom Admin hinterlegt)
  return (await allStudios()).filter((x) => (x.email && normEmail(x.email) === n) || (x.teamEmails || []).some((t) => normEmail(t) === n))
    .sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
}

// ---- Zahlungen & Abrechnungen ----
export const getZahlung = (studioId, id) => store.get(`zahlung/${studioId}/${id}`);
export async function saveZahlung(z) {
  await store.set(`zahlung/${z.studioId}/${z.id}`, z);
  await store.set("idx/zahlung/" + z.id, `${z.studioId}/${z.id}`);
  if (z.checkoutSessionId) await store.set("idx/cs/" + z.checkoutSessionId, `${z.studioId}/${z.id}`);
  if (z.paymentIntentId) await store.set("idx/pi/" + z.paymentIntentId, `${z.studioId}/${z.id}`);
  return z;
}
export async function zahlungBy(kind, value) {
  if (!value) return null;
  const ref = await store.get(`idx/${kind}/${value}`);
  if (!ref) return null;
  const [sid, zid] = ref.split("/");
  return getZahlung(sid, zid);
}
export const zahlungenVon = async (studioId) =>
  (await store.all(`zahlung/${studioId}/`)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const getAbrechnung = (studioId, monat) => store.get(`abrechnung/${studioId}/${monat}`);
export const saveAbrechnung = (a) => store.set(`abrechnung/${a.studioId}/${a.monat}`, a);
export const abrechnungenVon = async (studioId) =>
  (await store.all(`abrechnung/${studioId}/`)).sort((a, b) => b.monat.localeCompare(a.monat));

// ---- Nachweise (Leistungsbestätigung mit Unterschrift/Foto, getrennt vom Zahlungsdatensatz, weil groß) ----
export const getLeistung = (studioId, zahlungId) => store.get(`leistung/${studioId}/${zahlungId}`);
export const saveLeistung = (studioId, zahlungId, v) => store.set(`leistung/${studioId}/${zahlungId}`, v);

export async function log(type, data = {}) {
  const t = new Date().toISOString();
  await store.set(`log/${t}-${Math.random().toString(36).slice(2, 7)}`, { t, type, ...data });
}
