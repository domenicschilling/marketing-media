// Demo-Studio für die App-Prüfung bei Apple (App Review) und für Vorführungen. Kennzeichen: studio.demo = true.
// Demo-Studios bekommen nie Mails (notify, gutscheinSenden), laufen nicht durch tägliche Jobs/Monatsabrechnung, zählen nicht in den Admin-Kennzahlen
// und können nicht bezahlt werden (pay.mjs → 409). Zahlungslinks lassen sich anlegen (darfKassieren gilt auch ohne Stripe);
// eine Testzahlung ohne Geld löst POST /api/app/demo-zahlung/:id aus (Prüfer sieht „bezahlt“ und die Mitteilung).
// Stripe zeigt die App als fertig eingerichtet an (studio-ansicht.mjs), eine Stripe-Einrichtung gibt es nicht (connect.mjs).
// Anmeldung in der App nur über den Review-Zugang: APP_REVIEW_EMAIL + APP_REVIEW_CODE (6 Ziffern) + APP_REVIEW_STUDIO_ID (siehe app.mjs).
// Anlegen: lokal `node dev/app-demo.mjs`, live POST /api/admin/app-demo (Bearer Admin; erst nach Deploy mit Domenics OK).
// Alle Beträge, Namen und Codes hier sind Beispieldaten.
import crypto from "node:crypto";
import { CFG, appleCfg } from "./config.mjs";
import { store, getStudio, saveStudio, saveZahlung, normEmail, log } from "./store.mjs";
import { neuerCode, gueltigBis } from "./gutschein.mjs";
import { id, now } from "./util.mjs";

const tageZurueck = (t, stunde = 11) => { const d = new Date(Date.now() - t * 864e5); d.setUTCHours(stunde, 12, 0, 0); return d.toISOString(); };

export async function demoStudioAnlegen({ email = "app-review@tattoofin.de" } = {}) {
  const meta = await store.get("meta/app-demo");
  let s = meta?.studioId ? await getStudio(meta.studioId) : null;
  const neu = !s;
  if (!s) s = { id: id("st_"), createdAt: tageZurueck(60) };
  Object.assign(s, {
    demo: true, firma: "Tattoofin Demo-Studio", inhaber: "Demo Studio", email: normEmail(email), telefon: "", studioTelefon: "",
    strasse: "Musterstraße 1", plz: "96047", ort: "Bamberg", slug: "tattoofin-demo-studio", status: "live", goLiveAt: s.goLiveAt || tageZurueck(55),
    modell: "kauf", paket: "monatlich", zahlart: "abo", monatNetto: CFG.monatNetto, teamEmails: [],
    vertrag: s.vertrag || { version: CFG.vertragVersion, akzeptiertAm: tageZurueck(60), name: "Demo Studio" },
    stripe: {}, kuendigung: null,
    // QR-Aufsteller (eingestellt 15.11.2026): alte Testdaten des Demo-Studios bei jedem Anlegen entfernen. Bis Apple 1.0 freigegeben hat
    // (Entscheidung Domenic 16.11.2026) sieht der Prüfer danach wieder „Kostenlos bestellen“ (domain.mjs istAufstellerPruefStudio).
    aufsteller: null,
  });
  delete s.loeschAnfrage;
  await store.del("aufsteller-logo/" + s.id);
  await saveStudio(s);
  await store.set("meta/app-demo", { studioId: s.id, am: new Date().toISOString() });
  // Beispiel-Zahlungen neu anlegen
  for (const k of await store.list(`zahlung/${s.id}/`)) await store.del(k);
  const z = (x) => ({ studioId: s.id, id: id("zl_"), gebuehrNettoCent: 0, gebuehrBruttoCent: 0, sitzungen: "", email: "", ...x });
  const liste = [
    z({ createdAt: tageZurueck(0, 9), art: "gesamt", status: "offen", betragCent: 32000, kunde: "Jonas Beispiel", beschreibung: "Schriftzug Handgelenk" }),
    // Klarna-Beispiel (Domenic 30.11.2026): bezahlte Ratenzahlung wie auf Store-Bild 1, damit der Prüfer Klarna in der App sieht
    z({ createdAt: new Date(Date.now() - 2 * 3600e3).toISOString(), art: "gesamt", status: "bezahlt", bezahltAm: new Date(Date.now() - 1800e3).toISOString(), betragCent: 120000, kunde: "Nina Beispiel", beschreibung: "Rückenstück", zahlart: "klarna", zahlartText: "Klarna (Raten / später bezahlen)" }),
    z({ createdAt: tageZurueck(1, 8), art: "anzahlung", status: "bezahlt", bezahltAm: tageZurueck(1, 10), betragCent: 15000, kunde: "Lisa Beispiel", beschreibung: "Rose Unterarm", zahlart: "card", zahlartText: "Karte" }),
    z({ createdAt: tageZurueck(3, 9), art: "gesamt", status: "bezahlt", bezahltAm: tageZurueck(3, 12), betragCent: 48000, kunde: "Mara Beispiel", beschreibung: "Mandala Schulter", sitzungen: "Sitzung 2 von 3", zahlart: "apple_pay", zahlartText: "Apple Pay" }),
    z({ createdAt: tageZurueck(6, 9), art: "gesamt", status: "storniert", storniertAm: tageZurueck(5), betragCent: 9000, kunde: "Tim Beispiel", beschreibung: "Kleines Herz" }),
  ];
  // Gutscheine: einer gültig, einer eingelöst (mit Code und Token wie echte, damit Scannen und Suchen funktionieren)
  for (const [betragCent, empfaenger, tage, eingeloest] of [[10000, "Mia", 4, false], [5000, "", 20, true]]) {
    const code = neuerCode(), token = crypto.randomBytes(18).toString("base64url"), am = tageZurueck(tage, 15);
    // Käufer-Adresse aus der reservierten Beispiel-Domain; Demo-Studios verschicken ohnehin nie Mails (gutscheinSenden)
    const g = z({ createdAt: am, art: "gutschein", status: "bezahlt", bezahltAm: am, betragCent, kunde: "Sven Beispiel", email: "sven.beispiel@example.com", beschreibung: "Wertgutschein", zahlart: "card", zahlartText: "Karte",
      gutschein: { empfaenger, nachricht: empfaenger ? "Alles Gute zum Geburtstag!" : "", code, token, ausgestelltAm: am, gueltigBis: gueltigBis(am), ...(eingeloest ? { eingeloestAm: tageZurueck(2, 14) } : {}) } });
    liste.push(g);
    await store.set("idx/gutschein/" + code, `${s.id}/${g.id}`);
    await store.set("idx/gst/" + token, `${s.id}/${g.id}`);
  }
  for (const x of liste) await saveZahlung(x);
  await log("app-demo-angelegt", { studioId: s.id, neu });
  return { studio: s, zahlungen: liste.length, neu };
}

// Demo-Studio zurücksetzen (Domenic 30.11.2026): Bei jeder Review-Anmeldung prüft der Server das Demo-Studio. Hat ein Prüfer es
// gekündigt oder zum Löschen angemeldet, oder liegt das letzte Anlegen länger als 2 Stunden zurück, werden Studio und Beispieldaten
// neu angelegt (wie POST /api/admin/app-demo). Innerhalb von 2 Stunden bleibt, was der Prüfer selbst angelegt hat (Links, Testzahlungen).
export const DEMO_FRISCH_MS = 2 * 3600e3;
export async function demoZuruecksetzen(s, { jetzt = Date.now() } = {}) {
  if (!s?.demo || s.reviewAbgelaufen) return s;
  const meta = await store.get("meta/app-demo");
  if (meta?.studioId !== s.id) return s;
  const beschaedigt = s.status !== "live" || !!s.kuendigung || !!s.loeschAnfrage;
  const alt = !meta.am || jetzt - Date.parse(meta.am) > DEMO_FRISCH_MS;
  if (!beschaedigt && !alt) return s;
  const r = await demoStudioAnlegen({ email: s.email });
  await log("app-demo-zurueckgesetzt", { studioId: s.id, grund: beschaedigt ? "beschaedigt" : "alt" });
  return r.studio;
}

// ---------------------------------------------------------------- Zweites Demo-Studio: Apple-Abo ABGELAUFEN
// Apple App Review (16.11.2026, Guideline 2.1): „demo account with an expired subscription to review the entire purchase flow“.
// Apple-Studio (abrechnung apple, Sandbox) mit beendetem Abo: Login geht, Kasse ist gesperrt, im Konto „Abo wieder abschließen“
// (App → POST /api/app/abo/bestaetigen mit Bearer → aboErneuern). Anmeldung: APP_REVIEW_ABGELAUFEN_EMAIL + APP_REVIEW_CODE (app-code.mjs).
// Bei jeder Review-Anmeldung wieder auf „abgelaufen“ (abgelaufenZuruecksetzen), außer das Abo wurde in den letzten 2 Stunden neu abgeschlossen.
// Anlegen: lokal `node dev/app-demo.mjs --abgelaufen`, live POST /api/admin/app-demo-abgelaufen (Bearer Admin).
const ABGELAUFEN_META = "meta/app-demo-abgelaufen";
export const ABGELAUFEN_FRISCH_MS = 2 * 3600e3;

function abgelaufenSetzen(s) {
  const bis = tageZurueck(3, 10), alt = s.apple || {};
  s.status = "beendet";
  s.vertragsende = bis;
  s.sandbox = true;
  s.kuendigung = null;
  s.apple = {
    appAccountToken: alt.appAccountToken || crypto.randomUUID(), originalTransactionId: "review-abgelaufen", otxKey: "review-abgelaufen-" + s.id,
    letzteTransactionId: "", produktId: appleCfg().produktId, umgebung: "Sandbox", status: "abgelaufen", laeuftBis: bis, autoVerlaengerung: false,
    gekauftAm: tageZurueck(33), storefront: "DEU", preisMilli: 49900, waehrung: "EUR", probe: false,
    fruehere: alt.fruehere || [], aktualisiertAm: now(),
    ereignisse: [{ am: now(), typ: "review-abgelaufen", subtyp: null, uuid: null }, ...(alt.ereignisse || [])].slice(0, 20),
    gesperrt: { am: bis, grund: "abgelaufen", vorherStatus: "live" },
  };
}

export async function demoAbgelaufenAnlegen({ email = "app-review-abgelaufen@tattoofin.de" } = {}) {
  const meta = await store.get(ABGELAUFEN_META);
  let s = meta?.studioId ? await getStudio(meta.studioId) : null;
  const neu = !s;
  if (!s) s = { id: id("st_"), createdAt: tageZurueck(60) };
  Object.assign(s, {
    demo: true, reviewAbgelaufen: true, firma: "Tattoofin Demo-Studio", inhaber: "Demo Studio", email: normEmail(email), telefon: "", studioTelefon: "",
    strasse: "Musterstraße 1", plz: "96047", ort: "Bamberg", slug: "tattoofin-demo-abgelaufen", goLiveAt: s.goLiveAt || tageZurueck(55),
    modell: "kauf", paket: "app", zahlart: "apple", abrechnung: "apple", preisNetto: null, monatNetto: null, teamEmails: [],
    vertrag: s.vertrag || { version: CFG.vertragVersion, akzeptiertAm: tageZurueck(60), name: "Demo Studio", modell: "kauf", paket: "app", quelle: "app" },
    stripe: {}, aufsteller: null,
  });
  delete s.loeschAnfrage;
  abgelaufenSetzen(s);
  await saveStudio(s);
  await store.set(ABGELAUFEN_META, { studioId: s.id, am: now() });
  // Zwei bezahlte Beispiel-Zahlungen aus der Zeit vor dem Ablauf (Daten bleiben nach Abo-Ende sichtbar)
  for (const k of await store.list(`zahlung/${s.id}/`)) await store.del(k);
  const z = (x) => ({ studioId: s.id, id: id("zl_"), gebuehrNettoCent: 0, gebuehrBruttoCent: 0, sitzungen: "", email: "", ...x });
  const liste = [
    z({ createdAt: tageZurueck(5, 9), art: "anzahlung", status: "bezahlt", bezahltAm: tageZurueck(5, 10), betragCent: 15000, kunde: "Lisa Beispiel", beschreibung: "Rose Unterarm", zahlart: "card", zahlartText: "Karte" }),
    z({ createdAt: tageZurueck(9, 9), art: "gesamt", status: "bezahlt", bezahltAm: tageZurueck(9, 12), betragCent: 48000, kunde: "Mara Beispiel", beschreibung: "Mandala Schulter", zahlart: "apple_pay", zahlartText: "Apple Pay" }),
  ];
  for (const x of liste) await saveZahlung(x);
  await log("app-demo-abgelaufen-angelegt", { studioId: s.id, neu });
  return { studio: s, zahlungen: liste.length, neu };
}

// Bei der Review-Anmeldung: wieder „abgelaufen“, damit jeder Prüfer den Kauf sieht. Gerade neu abgeschlossen (< 2 Std.) → so lassen.
export async function abgelaufenZuruecksetzen(s, { jetzt = Date.now() } = {}) {
  if (!s?.demo || !s.reviewAbgelaufen) return s;
  const erneuert = (s.apple?.ereignisse || []).find((e) => e.typ === "app-erneuert");
  if (s.status !== "beendet" && erneuert && jetzt - Date.parse(erneuert.am) < ABGELAUFEN_FRISCH_MS) return s;
  if (s.status === "beendet" && s.apple?.status === "abgelaufen") return s;
  abgelaufenSetzen(s);
  await saveStudio(s);
  await log("app-demo-abgelaufen-zurueckgesetzt", { studioId: s.id });
  return s;
}

// Feste Beispiel-Auszahlungen (Format wie GET /api/app/auszahlungen)
const tag = (t) => new Date(Date.now() - t * 864e5).toISOString().slice(0, 10);
const zeit = (t) => new Date(Date.now() - t * 864e5).toISOString().replace(/\.\d{3}Z$/, "Z");
export function demoAuszahlungen({ limit = 20, nach = null } = {}) {
  const bank = { name: "Beispielbank", endet: "1234" };
  const alle = [
    { id: "po_demo_3", betragCent: 48000, waehrung: "eur", status: "in_transit", statusText: "Unterwegs", ankunftAm: tag(-2), erstelltAm: zeit(0), bank, fehler: null },
    { id: "po_demo_2", betragCent: 15000, waehrung: "eur", status: "paid", statusText: "Angekommen", ankunftAm: tag(1), erstelltAm: zeit(3), bank, fehler: null },
    { id: "po_demo_1", betragCent: 62000, waehrung: "eur", status: "paid", statusText: "Angekommen", ankunftAm: tag(8), erstelltAm: zeit(10), bank, fehler: null },
  ];
  const ab = nach ? alle.findIndex((p) => p.id === nach) + 1 : 0;
  const seite = alle.slice(ab, ab + limit);
  const weitere = ab + limit < alle.length;
  return {
    konto: { verbunden: true, auszahlungenAktiv: true, kontoTyp: "standard" },
    saldo: { verfuegbarCent: 0, unterwegsCent: 48000, waehrung: "eur" },
    auszahlungen: seite, weitere, nach: weitere ? seite[seite.length - 1]?.id || null : null,
  };
}
