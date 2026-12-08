// Kasse der Tattoofin-App 1.2 (seit 08.12.2026): Heute-Übersicht, Erinnern, Monatsbericht, Gutschein bar verkauft, Tap to Pay (Stripe Terminal).
// Alle Wege nur mit App-Token (app.mjs prüft die Anmeldung), Inhaber und Team.
//   GET  /api/app/heute                    → { heuteCent, heuteAnzahl, letzte, woche[7], wocheCent, naechsteAuszahlung, offen[], offenCent, offenAnzahl }
//   POST /api/app/zahlung/:id/erinnert     → Zahlung (erinnertAm gesetzt). Der Server sendet NICHTS, das Studio erinnert selbst (WhatsApp …).
//   GET  /api/app/bericht?monat=YYYY-MM[&format=csv]
//   POST /api/app/gutschein-bar            { betragCent, fuer?, schluessel? } → { code, gutschein }
//   POST /api/app/terminal/token           → { secret, locationId }
//   POST /api/app/terminal/zahlung         { betragCent, art, kunde, beschreibung?, gesamtpreisCent?, trinkgeldCent? } → { id, clientSecret, paymentIntentId }
// Summenregeln (Heute und Bericht gleich): zählt nur Status „bezahlt“, je Zahlung Betrag + Trinkgeld − Erstattetes. Voll erstattete Zahlungen
// haben Status „erstattet“ und zählen 0. Zeitzone Europe/Berlin.
import { CFG, testKasse, gratisAbgelaufen, aboGesperrt } from "./config.mjs";
import { json, clean, id, now, HttpError } from "./util.mjs";
import { zahlungenVon, getZahlung, saveZahlung, store, log } from "./store.mjs";
import { stripe } from "./stripe.mjs";
import { darfKassieren, gesamtCent, anzahlungAus, ANZAHLUNG_AUS_TEXT, terminalOpts, terminalLocation, terminalZahlungAnlegen, ZAHLART } from "./domain.mjs";
import { fuerStudio } from "./studio-ansicht.mjs";
import { gutscheinAusstellen } from "./gutschein.mjs";
import { demoAuszahlungen } from "./app-demo.mjs";

const aj = (d, status = 200) => json(d, status);
const fehler = (error, status = 400, code) => json({ error, ...(code ? { code } : {}) }, status);

// ---------------------------------------------------------------- Datum (Europe/Berlin)
const berlinTag = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const berlinZeit = (ms) => new Date(ms).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
const tagPlus = (tag, n) => new Date(Date.parse(tag + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
// Montag der Woche zu einem Berliner Tag (YYYY-MM-DD)
const montagVon = (tag) => tagPlus(tag, -((new Date(tag + "T12:00:00Z").getUTCDay() + 6) % 7));

// ---------------------------------------------------------------- Summenregeln
export const zaehlt = (z) => z.status === "bezahlt";
export const nettoCent = (z) => (zaehlt(z) ? Math.max(0, gesamtCent(z) - (z.erstattetCent || 0)) : 0);
const bezahltMs = (z) => Date.parse(z.bezahltAm || z.createdAt);

// Zahlarten zusammengefasst für Bericht und CSV
const GRUPPEN = { karte: "Karte", tap_to_pay: "Tap to Pay", apple_pay: "Apple Pay", google_pay: "Google Pay", klarna: "Klarna", andere: "Andere" };
export const zahlartGruppe = (za) => (za === "card" ? "karte" : ["tap_to_pay", "apple_pay", "google_pay", "klarna"].includes(za) ? za : "andere");
const ART_TEXT = { gesamt: "Tattoo", anzahlung: "Anzahlung", gutschein: "Gutschein", zahlseite: "Zahlseite" };

// Offene, vom Studio erstellte Zahlungslinks (nicht: Zahlseite der Kunden, Gutschein-Shop, Ausweg-Anzahlungen, abgebrochene Tap-to-Pay-Versuche)
export const offenerLink = (z) => ["offen", "abgebrochen"].includes(z.status) && ["gesamt", "anzahlung", "gutschein"].includes(z.art) &&
  !z.gutschein?.shop && !z.ausweichVon && z.quelle !== "tap_to_pay";

// ---------------------------------------------------------------- Heute
async function naechsteAuszahlung(s) {
  const offen = (liste) => liste.filter((p) => ["pending", "in_transit"].includes(p.status))
    .sort((a, b) => String(a.ankunftAm || "").localeCompare(String(b.ankunftAm || "")))[0] || null;
  if (s.demo) { const p = offen(demoAuszahlungen({ limit: 50 }).auszahlungen); return p ? { betragCent: p.betragCent, ankunftAm: p.ankunftAm } : null; }
  if (!s.stripe?.accountId) return null;
  try {
    const liste = await stripe("GET", "/payouts", { limit: 20 }, { account: s.stripe.accountId });
    const p = offen((liste.data || []).map((po) => ({ betragCent: po.amount, status: po.status, ankunftAm: po.arrival_date ? berlinTag(po.arrival_date * 1000) : null })));
    return p ? { betragCent: p.betragCent, ankunftAm: p.ankunftAm } : null;
  } catch (e) {
    await log("app-heute-auszahlung-fehler", { studioId: s.id, fehler: String(e.message).slice(0, 160) });
    return null;
  }
}

export async function heute(s) {
  const alle = await zahlungenVon(s.id);
  const jetzt = Date.now(), tag = berlinTag(jetzt), montag = montagVon(tag);
  const tage = Array.from({ length: 7 }, (_, i) => tagPlus(montag, i));
  const woche = tage.map(() => 0);
  let heuteCent = 0, heuteAnzahl = 0, letzte = null;
  for (const z of alle) {
    if (!zaehlt(z)) continue;
    const t = berlinTag(bezahltMs(z)), n = nettoCent(z);
    const i = tage.indexOf(t);
    if (i >= 0) woche[i] += n;
    if (t === tag) { heuteCent += n; heuteAnzahl++; }
    if (!letzte || bezahltMs(z) > bezahltMs(letzte)) letzte = z;
  }
  const offen = alle.filter(offenerLink).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((z) => ({ id: z.id, kunde: z.kunde || "", art: z.art, beschreibung: z.beschreibung || "", betragCent: z.betragCent, gesamtpreisCent: z.gesamtpreisCent || null, createdAt: z.createdAt, erinnertAm: z.erinnertAm || null }));
  return {
    heuteCent, heuteAnzahl,
    letzte: letzte ? { kunde: letzte.kunde || "", betragCent: nettoCent(letzte), bezahltAm: letzte.bezahltAm || null } : null,
    woche, wocheCent: woche.reduce((a, x) => a + x, 0),
    naechsteAuszahlung: await naechsteAuszahlung(s),
    offen, offenCent: offen.reduce((a, x) => a + x.betragCent, 0), offenAnzahl: offen.length,
  };
}

// ---------------------------------------------------------------- Erinnern (nur vermerken)
export async function erinnert(s, zid) {
  const z = await getZahlung(s.id, zid);
  if (!z) return fehler("Nicht gefunden", 404);
  if (!offenerLink(z)) return fehler("Dieser Link ist nicht mehr offen.", 409, "nicht_offen");
  z.erinnertAm = now();
  z.erinnertAnzahl = (z.erinnertAnzahl || 0) + 1;
  await saveZahlung(z);
  await log("app-erinnert", { studioId: s.id, zahlungId: z.id, geraetId: s._app?.geraetId });
  return aj(fuerStudio(z));
}

// ---------------------------------------------------------------- Monatsbericht
const csvFeld = (v) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // keine Formeln in Excel/Numbers
  return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};
const euroCsv = (c) => ((c || 0) / 100).toFixed(2).replace(".", ",");

export function berichtDaten(alle, monat) {
  const imMonat = alle.filter((z) => ["bezahlt", "erstattet"].includes(z.status) && berlinTag(bezahltMs(z)).slice(0, 7) === monat)
    .sort((a, b) => bezahltMs(a) - bezahltMs(b));
  const gruppen = {};
  let summeCent = 0, anzahl = 0, trinkgeldCent = 0, zurueckCent = 0, zurueckAnzahl = 0;
  const zahlungen = imMonat.map((z) => {
    const za = z.zahlart || "";
    if (zaehlt(z)) {
      const n = nettoCent(z), g = zahlartGruppe(za);
      summeCent += n; anzahl++; trinkgeldCent += z.trinkgeldCent || 0;
      gruppen[g] = gruppen[g] || { zahlart: g, text: GRUPPEN[g], anzahl: 0, summeCent: 0 };
      gruppen[g].anzahl++; gruppen[g].summeCent += n;
    }
    if (z.erstattetCent > 0) { zurueckCent += z.erstattetCent; zurueckAnzahl++; }
    return {
      id: z.id, bezahltAm: z.bezahltAm || null, kunde: z.kunde || "", art: z.art, beschreibung: z.beschreibung || "", status: z.status,
      zahlart: za, zahlartText: z.zahlartText || ZAHLART[za] || za || "", betragCent: z.betragCent, trinkgeldCent: z.trinkgeldCent || 0, erstattetCent: z.erstattetCent || 0,
    };
  });
  return { monat, summeCent, anzahl, nachZahlart: Object.values(gruppen).sort((a, b) => b.summeCent - a.summeCent), trinkgeldCent, zurueckCent, zurueckAnzahl, zahlungen };
}

export async function bericht(s, url) {
  const roh = url.searchParams.get("monat") || berlinTag(Date.now()).slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(roh)) return fehler("Bitte den Monat als JJJJ-MM angeben.", 400, "monat");
  const d = berichtDaten(await zahlungenVon(s.id), roh);
  if (url.searchParams.get("format") !== "csv") return aj(d);
  const kopf = ["Datum", "Uhrzeit", "Kunde", "Art", "Zahlart", "Betrag", "Trinkgeld", "Zurückgegeben"];
  const zeilen = d.zahlungen.map((z) => {
    const ms = Date.parse(z.bezahltAm), g = zahlartGruppe(z.zahlart);
    return [new Date(ms).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }), berlinZeit(ms),
      z.kunde, ART_TEXT[z.art] || z.art, g === "andere" ? z.zahlartText || "Andere" : GRUPPEN[g],
      euroCsv(z.betragCent), euroCsv(z.trinkgeldCent), euroCsv(z.erstattetCent)].map(csvFeld).join(";");
  });
  const csv = "\uFEFF" + [kopf.join(";"), ...zeilen].join("\r\n") + "\r\n";
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="tattoofin-${d.monat}.csv"`, "cache-control": "no-store" } });
}

// ---------------------------------------------------------------- Gutschein bar verkauft
const MIN_VOR_ORT_CENT = 100; // 1 € (vor Ort: kleine Beträge erlaubt; Zahlungslinks bleiben bei CFG.minBetragCent)
const centAus = (v) => { const n = Number(v); return Number.isInteger(n) ? n : NaN; };
const vorOrtAktiv = (s) => ["einrichtung", "live", "gekuendigt"].includes(s.status) && !aboGesperrt(s) && !gratisAbgelaufen(s);

export async function gutscheinBar(s, b) {
  if (!vorOrtAktiv(s)) return fehler("Dein Zugang kann gerade keine Gutscheine verkaufen.", 409, "nicht_aktiv");
  const betragCent = centAus(b.betragCent);
  if (!(betragCent >= MIN_VOR_ORT_CENT && betragCent <= CFG.maxBetragCent)) return fehler(`Bitte einen Betrag zwischen 1 € und ${CFG.maxBetragCent / 100} € eingeben.`, 400, "betrag");
  // Doppeltippen: gleicher Schlüssel → derselbe Gutschein
  const schluessel = /^[A-Za-z0-9_-]{8,64}$/.test(String(b.schluessel || "")) ? String(b.schluessel) : null;
  const idemKey = schluessel ? `appbar/${s.id}/${schluessel}` : null;
  if (idemKey) {
    const alt = await store.get(idemKey);
    const z = alt && (await getZahlung(s.id, alt));
    if (z) return aj({ code: z.gutschein.code, gutschein: fuerStudio(z), doppelt: true });
  }
  const fuer = clean(b.fuer, 80);
  const z = {
    id: id("zl_"), studioId: s.id, createdAt: now(), art: "gutschein", status: "bezahlt", bezahltAm: now(), betragCent,
    kunde: fuer, email: "", beschreibung: "Wertgutschein", sitzungen: "", gebuehrNettoCent: 0, gebuehrBruttoCent: 0,
    zahlart: "bar", zahlartText: "Bar", quelle: "bar", trinkgeld: false, erstelltVon: s._app?.geraetId || null,
    gutschein: { empfaenger: fuer, nachricht: "", bar: true },
  };
  await saveZahlung(z);
  await gutscheinAusstellen(s, z); // ohne E-Mail: kein Versand
  if (idemKey) await store.set(idemKey, z.id);
  await log("app-gutschein-bar", { studioId: s.id, zahlungId: z.id, betragCent, geraetId: s._app?.geraetId });
  return aj({ code: z.gutschein.code, gutschein: fuerStudio(z) }, 201);
}

// ---------------------------------------------------------------- Tap to Pay (Stripe Terminal)
function terminalBereit(s) {
  if (testKasse(s)) return fehler("Tap to Pay geht im Testmodus nicht. Nutze dafür einen Zahlungslink.", 409, "testmodus");
  if (!darfKassieren(s)) return fehler("Dein Zahlungskonto ist noch nicht bereit für Zahlungen.", 409, "nicht_kassieren");
  return null;
}
const stripeFehler = async (s, art, e) => {
  if (e instanceof HttpError) throw e;
  await log("app-terminal-fehler", { studioId: s.id, art, fehler: String(e.message).slice(0, 160) });
  return fehler("Stripe antwortet gerade nicht. Bitte gleich nochmal versuchen.", 502, "stripe");
};

export async function terminalToken(s) {
  const nein = terminalBereit(s);
  if (nein) return nein;
  try {
    const locationId = await terminalLocation(s);
    const ct = await stripe("POST", "/terminal/connection_tokens", { location: locationId }, terminalOpts(s));
    return aj({ secret: ct.secret, locationId });
  } catch (e) { return stripeFehler(s, "token", e); }
}

export async function terminalZahlung(s, b) {
  const nein = terminalBereit(s);
  if (nein) return nein;
  const betragCent = centAus(b.betragCent);
  if (!(betragCent >= MIN_VOR_ORT_CENT && betragCent <= CFG.maxBetragCent)) return fehler(`Bitte einen Betrag zwischen 1 € und ${CFG.maxBetragCent / 100} € eingeben.`, 400, "betrag");
  const art = b.art === "anzahlung" ? "anzahlung" : "gesamt";
  if (art === "anzahlung" && anzahlungAus(s)) return fehler(ANZAHLUNG_AUS_TEXT, 409, "anzahlung_aus");
  const tg = b.trinkgeldCent === undefined || b.trinkgeldCent === null ? 0 : centAus(b.trinkgeldCent);
  if (!(tg >= 0 && tg <= betragCent && betragCent + tg <= CFG.maxBetragCent)) return fehler("Das Trinkgeld darf nicht höher sein als der Betrag.", 400, "trinkgeld");
  let gesamtpreisCent = null;
  if (b.gesamtpreisCent !== undefined && b.gesamtpreisCent !== null) {
    gesamtpreisCent = centAus(b.gesamtpreisCent);
    if (!(gesamtpreisCent >= betragCent && gesamtpreisCent <= 100 * CFG.maxBetragCent)) return fehler("Der Gesamtpreis muss mindestens so hoch sein wie der Betrag.", 400, "gesamtpreis");
  }
  const z = {
    id: id("zl_"), studioId: s.id, createdAt: now(), art, status: "offen", quelle: "tap_to_pay", betragCent,
    kunde: clean(b.kunde, 80), email: "", beschreibung: clean(b.beschreibung, 120) || (art === "anzahlung" ? "Anzahlung" : "Tattoo-Projekt"), sitzungen: "",
    trinkgeld: tg > 0, ...(tg > 0 ? { trinkgeldCent: tg } : {}),
    ...(gesamtpreisCent ? { gesamtpreisCent } : {}), ...(art === "anzahlung" && gesamtpreisCent > betragCent ? { restCent: gesamtpreisCent - betragCent } : {}),
    erstelltVon: s._app?.geraetId || null,
  };
  await saveZahlung(z);
  let pi;
  try { pi = await terminalZahlungAnlegen(s, z); }
  catch (e) {
    z.status = "abgebrochen"; z.letzterFehler = { am: now(), typ: "fehler", text: String(e.message).slice(0, 200) };
    await saveZahlung(z);
    return stripeFehler(s, "zahlung", e);
  }
  await log("app-terminal-zahlung", { studioId: s.id, zahlungId: z.id, betragCent, trinkgeldCent: tg, geraetId: s._app?.geraetId });
  return aj({ id: z.id, clientSecret: pi.client_secret, paymentIntentId: pi.id, betragCent: gesamtCent(z) }, 201);
}
