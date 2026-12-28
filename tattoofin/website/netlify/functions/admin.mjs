// Admin-API (Header: Authorization: Bearer <ADMIN_TOKEN>)
//   GET   /api/admin/studios
//   GET   /api/admin/studio/:id
//   PATCH /api/admin/studio/:id               { status, notiz, benachrichtigungEmail, strasse, plz, ort, website, keineAnzahlung, provisionFreiBis, risikofreiDirect }
//   POST  /api/admin/studio/:id/live          Go-live setzen + E-Mail
//   POST  /api/admin/studio/:id/erstattung    Garantie-Erstattung (Kauf) über Stripe
//   POST  /api/admin/studio/:id/login-link    Login-Link für Support
//   POST  /api/admin/studio/:id/konto         Stripe-Kontostatus neu abfragen
//   POST  /api/admin/abrechnung               { monat: "YYYY-MM", dryRun }
//   POST  /api/admin/jobs                     tägliche Jobs sofort ausführen
//   GET   /api/admin/mails[?an=<email>]       letzte E-Mails (mit an: nur an diese Adresse)
//   POST  /api/admin/anleitung                { email, firma } → Einrichtungs-Anleitung per E-Mail
//   POST  /api/admin/einladen                 { art: "gratismonat", email, firma, senden? } → Einladung mit Gratismonat (03.12.2026): 1 Monat kostenlos
//                                             ab Annahme, endet automatisch, Mail 7 Tage vorher „weiter für 49,90 €“. → { link, code, gesendet, mail }
//   GET   /api/admin/einladungen              ausgestellte Gratismonat-Einladungen (neueste zuerst)
//   POST  /api/admin/einladen ohne art (ABGESCHALTET, 410)  { email, firma, bezeichnung?, senden? } → Einladung mit Sonderkondition „eigenes Konto, 0 € Einrichtung,
//                                             0 % Provision, nur Zahlungsgebühren“ per E-Mail. bezeichnung (z. B. „Partner – nur Zahlungsgebühren“)
//                                             wird beim Studio als sonderkondition gespeichert und in Mails/Admin statt „Geschenk“ angezeigt.
//   GET   /api/admin/anfragen                 Kurz-Anfragen von /studios (neueste zuerst)
//   GET   /api/admin/studio-tipps             von Kunden auf /raten genannte Studios, gezählt (nur intern, nie anschreiben)
//   POST  /api/admin/studio/:id/einrichtungslink  signierter Stripe-Einrichtungslink (24 h) zum Weitergeben
//   POST  /api/admin/studio/:id/ansehen       Link für „Dashboard ansehen“ (nur lesend, protokolliert)
//   Anmeldung: ADMIN_TOKEN (Bearer) oder Admin-Sitzung per E-Mail-Link (/api/admin-login)
//   GET   /api/admin/mail-status              Warteschlange (hängende Mails), Versandwege, letzte Fehler
//   POST  /api/admin/mail-nachsenden          Warteschlange sofort erneut versuchen
//   POST  /api/admin/konten-abgleichen        Stripe-Status aller Studios mit Konto neu abfragen (ohne Webhook)
//   GET   /api/admin/gesundheit               letztes Ergebnis des stündlichen Gesundheits-Checks
//   GET   /api/admin/studio/:id/branding      hinterlegtes Branding (Logo/Icon/Farben/Kurzbezeichnung)
//   POST  /api/admin/studio/:id/branding      { logo?, icon? (data:image/png|jpeg;base64), farbe?, akzent? (#RRGGBB), kurzbezeichnung?, logoHell?, stripe? }
//                                             speichert fürs Studio (Zahlseite + Checkout) und setzt mit stripe:true auch das Branding des verbundenen Stripe-Kontos
//   GET   /api/admin/studio/:id/team          Team-Adressen (zusätzliche Login-Adressen, z. B. Mitarbeiter, die Zahlungslinks erstellen)
//   POST  /api/admin/studio/:id/team          { emails: ["a@b.de", …] } ersetzt die Liste (höchstens 5; leer = keine)
//   POST  /api/admin/app-demo                { email? } Demo-Studio für die App-Prüfung (Apple) anlegen bzw. Beispieldaten erneuern → { studioId, env }
//                                             (danach APP_REVIEW_EMAIL/APP_REVIEW_CODE/APP_REVIEW_STUDIO_ID setzen; nur mit Domenics OK nach Deploy)
//   POST  /api/admin/app-demo-abgelaufen     { email? } zweites Demo-Studio mit ABGELAUFENEM Apple-Abo (Apple 2.1, 16.11.2026) → danach
//                                             APP_REVIEW_ABGELAUFEN_EMAIL setzen (Code = APP_REVIEW_CODE)
//   GET   /api/admin/uebersicht?monat=YYYY-MM   Handy-Übersicht: Kennzahlen (ohne Demo- und Sandbox-Studios), abgebrochene Anmeldungen (14 Tage),
//                                             Studio-Karten, Mail-Status, Demo-Studios getrennt (siehe _lib/admin-uebersicht.mjs)
//   POST  /api/admin/studio/:id/aufsteller-logo  Logo eines früheren QR-Aufstellers (eingestellt) löschen, z. B. nach Lieferung oder Erstattung eines Altfalls
//   POST  /api/admin/checkout-test            unbezahlte Test-Sitzung (1 €) mit Tattoofin-Branding → { id, url }; { expire: "cs_…" } beendet sie
//   Abo-Sperre (30.11.2026, _lib/abo-sperre.mjs; nur Paket Monatlich über Stripe, nie Apple/Demo):
//   POST   /api/admin/abos-abgleichen             { ausfuehren? } Standard Trockenlauf: Liste aller Abo-Studios mit Stripe-Stand und Urteil
//                                                 (sperren / frei / zweifel) + „nicht betroffen, weil …“. ausfuehren:true sperrt nur „sperren“
//                                                 (nie „zweifel“) und entsperrt „frei“.
//   POST   /api/admin/studio/:id/abo-pruefen      { ausfuehren? } ein Studio bei Stripe prüfen (ausfuehren:true: sperren bzw. entsperren)
//   POST   /api/admin/studio/:id/abo-freischalten { grund } von Hand freischalten (gilt, bis sie aufgehoben wird); DELETE hebt sie auf
import { CFG, netto, paketVon, provisionSatz, aboGesperrt, GRATIS_MONATE, gratisAbgelaufen, aboPaketName, aboPreisKurz, neuStudio } from "./_lib/config.mjs";
import { aboUrteil, abosAbgleichen, aboSperren, aboEntsperren } from "./_lib/abo-sperre.mjs";
import { json, fail, body, clean, now, handler } from "./_lib/util.mjs";
import { allStudios, getStudio, saveStudio, zahlungenVon, abrechnungenVon, store, log, normEmail } from "./_lib/store.mjs";
import { isAdmin, loginLink, sign, adminName } from "./_lib/auth.mjs";
import { stripe, TATTOOFIN_BRANDING } from "./_lib/stripe.mjs";
import { anbieterKuendigungZum, hatUmstellungsangebot, resumeUrl, notify, monatsabrechnung, taeglicheJobs, kontoAbgleichen, provisionVerdient, aufstellerLogoLoeschen, STATUS, connectUrl, connectUrlGehostet } from "./_lib/domain.mjs";
import { mails } from "./_lib/emails.mjs";
import { sendMail, warteschlangeStatus, warteschlangeAbarbeiten } from "./_lib/mail.mjs";
import { randomBytes } from "node:crypto";
import { brandingSetzen, brandingOeffentlich } from "./_lib/branding.mjs";
import { demoStudioAnlegen, demoAbgelaufenAnlegen } from "./_lib/app-demo.mjs";
import { geraeteWiderrufen } from "./_lib/app-geraete.mjs";
import { adminUebersicht } from "./_lib/admin-uebersicht.mjs";

export default handler(async (req) => {
  if (!(await isAdmin(req))) return fail("Nicht berechtigt", 401);
  const teile = new URL(req.url).pathname.replace(/^\/api\/admin\/?/, "").split("/").filter(Boolean);
  const [bereich, sid, aktion] = teile;

  if (bereich === "anleitung" && req.method === "POST") {
    const b = await body(req);
    const email = clean(b.email, 160).toLowerCase(), firma = clean(b.firma, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !firma) return fail("E-Mail und Studio-Name angeben.");
    const m = mails.anleitung({ firma });
    await sendMail({ to: email, subject: m.subject, html: m.html, text: m.text });
    await log("anleitung", { email, firma });
    return json({ ok: true });
  }

  // Neue 0-€-Einladungen sind abgeschaltet (Entscheidung Domenic 02.11.2026). Nur Tattoo Fashion Munich (st_nqoyv1Q2wj7F) und Elite Tattoo
  // (st_fJZzFDQBg3hR) bleiben bei 0 Kosten; deren Abrechnung und bereits ausgegebene Codes (geschenk/<code>) laufen unverändert weiter.
  // Einladung mit Gratismonat (Domenic 03.12.2026, zuerst Tattoo Fashion Itzehoe): nur mit art "gratismonat". Code im Blob einladung/<code>,
  // an die E-Mail-Adresse gebunden, einmal nutzbar. Mail an das Studio mit Kopie (Bcc) an ADMIN_EMAIL. senden:false → nur Link + Mailtext
  // (zum Prüfen vor dem Versand). Die alte 0-€-Dauer-Einladung (ohne art) bleibt abgeschaltet (410, unten).
  if (bereich === "einladen" && req.method === "POST") {
    const b = await body(req);
    if (b.art === "gratismonat") {
      const email = clean(b.email, 160).toLowerCase(), firma = clean(b.firma, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !firma) return fail("E-Mail und Studio-Name angeben.");
      if ((await allStudios()).some((x) => normEmail(x.email) === normEmail(email) && !["entwurf", "abgebrochen"].includes(x.status))) return fail("Für diese E-Mail gibt es schon ein Studio bei Tattoofin.", 409);
      const code = randomBytes(9).toString("base64url");
      const link = `${CFG.siteUrl}/start.html?einladung=${code}`;
      const m = mails.gratismonatEinladung({ firma, link, email });
      const senden = b.senden !== false;
      await store.set(`einladung/${code}`, { code, art: "gratismonat", monate: GRATIS_MONATE, email, firma, erstellt: now(), durch: adminName(req) || "admin", gesendet: senden ? now() : null, benutzt: null });
      if (senden) await sendMail({ to: email, bcc: CFG.adminEmail || undefined, subject: m.subject, html: m.html, text: m.text });
      await log("einladung-gratismonat", { email, firma, code, gesendet: senden });
      return json({ ok: true, art: "gratismonat", code, link, gesendet: senden, mail: { betreff: m.subject, text: m.text } });
    }
    return fail(`Neue Einladungen mit 0 € Einrichtung und ohne Provision gibt es nicht mehr. Neue Studios melden sich im Paket ${aboPaketName(neuStudio())} an (${aboPreisKurz(neuStudio())} inkl. MwSt.). Bereits ausgestellte Einladungs-Codes funktionieren weiter.`, 410);
  }

  if (bereich === "einladungen" && req.method === "GET") {
    const liste = [];
    for (const k of await store.list("einladung/")) { const e = await store.get(k); if (e) liste.push({ email: e.email, firma: e.firma, art: e.art, erstellt: e.erstellt, gesendet: e.gesendet || null, benutzt: e.benutzt || null, studioId: e.studioId || null, link: e.benutzt ? null : `${CFG.siteUrl}/start.html?einladung=${e.code}` }); }
    return json(liste.sort((a, b) => (b.erstellt || "").localeCompare(a.erstellt || "")), 200, { "cache-control": "no-store" });
  }

  if (bereich === "uebersicht" && req.method === "GET") {
    return json(await adminUebersicht({ monat: new URL(req.url).searchParams.get("monat") || "" }), 200, { "cache-control": "no-store" });
  }

  if (bereich === "studios" && req.method === "GET") {
    // Demo-Studios (App-Prüfung) zählen nicht in den Kennzahlen
    const list = (await allStudios()).filter((s) => !s.demo);
    const out = [];
    for (const s of list) {
      const z = await zahlungenVon(s.id);
      const bezahlt = z.filter((x) => x.status === "bezahlt");
      const abgerechnet = z.filter((x) => ["bezahlt", "erstattet", "rueckgebucht"].includes(x.status));
      out.push({
        id: s.id, firma: s.firma, ort: s.ort, email: s.email, modell: s.modell, status: s.status, statusText: STATUS[s.status],
        createdAt: s.createdAt, goLiveAt: s.goLiveAt, zahlungen: bezahlt.length, offen: z.filter((x) => x.status === "offen").length,
        umsatzCent: bezahlt.reduce((a, x) => a + x.betragCent, 0), provisionNettoCent: abgerechnet.reduce((a, x) => a + netto(provisionVerdient(x)), 0),
        // Deckungsbeitrag Provision: Provision netto minus Stripe-Gebühren, die Tattoofin bei Provision trägt
        deckungsbeitragCent: abgerechnet.reduce((a, x) => a + netto(provisionVerdient(x)) - (x.stripeGebuehrCent || 0), 0),
        stripe: s.stripe?.chargesEnabled ? "freigegeben" : s.stripe?.accountId ? "in Prüfung" : "nicht verbunden",
        fragebogen: Boolean(s.fragebogen), slug: s.slug,
        paket: paketVon(s).name, provisionProzent: provisionSatz(s),
        recht: s.recht ? `${s.recht.version} (${s.recht.am.slice(0, 10)})` : "", extras: Object.keys(s.extras || {}).join(", "),
        quelle: s.quelle || null, testBis: s.testBis || null, nachgefasstAm: s.nachgefasstAm || null,
        aboGesperrt: aboGesperrt(s), aboSperre: s.aboSperre || null, aboAusnahme: s.aboAusnahme || null,
        gratismonat: s.gratismonat ? { bisTag: s.gratismonat.bisTag, ende: s.gratismonat.ende, abgelaufen: gratisAbgelaufen(s), erinnertAm: s.gratismonat.erinnertAm || null, weiterAm: s.gratismonat.weiterAm || null } : null,
      });
    }
    return json(out.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")));
  }

  if (bereich === "studio" && sid) {
    const s = await getStudio(sid);
    if (!s) return fail("Studio nicht gefunden", 404);
    if (!aktion && req.method === "GET") return json({ studio: s, zahlungen: await zahlungenVon(s.id), abrechnungen: await abrechnungenVon(s.id) });
    if (!aktion && req.method === "PATCH") {
      const b = await body(req);
      for (const k of ["notiz", "benachrichtigungEmail"]) if (b[k] !== undefined) s[k] = clean(b[k], 1000);
      // Anschrift korrigieren (z. B. Firmenname im Feld Straße) – wichtig für Monatsabrechnung und Vertrag
      for (const k of ["strasse", "plz", "ort", "website"]) if (b[k] !== undefined) s[k] = clean(b[k], 160);
      if (b.status && STATUS[b.status]) s.status = b.status;
      // Tattoofin gratis bis (Provision 0 %, nur Paket Risikofrei), z. B. { "provisionFreiBis": "2026-12-31" }; "" schaltet es ab
      const vorher = { provisionFreiBis: s.provisionFreiBis || null, risikofreiDirect: s.risikofreiDirect === true };
      if (b.provisionFreiBis !== undefined) {
        const t = clean(b.provisionFreiBis, 10);
        if (t && !/^\d{4}-\d{2}-\d{2}$/.test(t)) return fail("provisionFreiBis bitte als JJJJ-MM-TT angeben.");
        if (t) s.provisionFreiBis = t; else delete s.provisionFreiBis;
      }
      // „Risikofrei direkt“ nur für dieses Studio (Domenic 27.11.2026, Chic Tattoo Augsburg): Kundenzahlungen als Direct Charge auf dem
      // Stripe-Konto des Studios statt über das Plattformkonto → Klarna bleibt auch nach dem Stichtag. { "risikofreiDirect": true | false }
      if (b.risikofreiDirect !== undefined) {
        if (typeof b.risikofreiDirect !== "boolean") return fail("risikofreiDirect bitte als true oder false angeben.");
        if (b.risikofreiDirect && s.modell !== "provision") return fail("„Risikofrei direkt“ gibt es nur im Paket Risikofrei.");
        if (b.risikofreiDirect && !s.stripe?.accountId) return fail("Das Studio hat noch kein Stripe-Konto.");
        if (b.risikofreiDirect) s.risikofreiDirect = true; else delete s.risikofreiDirect;
      }
      const nachher = { provisionFreiBis: s.provisionFreiBis || null, risikofreiDirect: s.risikofreiDirect === true };
      // Anzahlungen für dieses Studio ausschalten (nur Finanzierung + Gutscheine), Domenic 23.11.2026
      if (b.keineAnzahlung !== undefined) { s.keineAnzahlung = Boolean(b.keineAnzahlung); if (s.keineAnzahlung && s.ausweichAnzahlung) s.ausweichAnzahlung.an = false; }
      await saveStudio(s);
      // Protokoll für Zahlungs-Sonderregeln (wer hat wann was umgestellt)
      for (const k of ["provisionFreiBis", "risikofreiDirect"]) if (vorher[k] !== nachher[k]) await log("admin-studio-" + k, { studioId: s.id, vorher: vorher[k], nachher: nachher[k] });
      return json(s);
    }
    // Abo-Sperre: von Hand freischalten (Notfall) bzw. Freischaltung aufheben. Die Sperre selbst bleibt zur Ansicht stehen.
    if (aktion === "abo-freischalten" && req.method === "POST") {
      const b = await body(req);
      s.aboAusnahme = { am: now(), durch: adminName(req), grund: clean(b.grund, 300) || "von Hand freigeschaltet" };
      await saveStudio(s);
      await log("admin-abo-freischalten", { admin: adminName(req), studioId: s.id, grund: s.aboAusnahme.grund, warGesperrt: Boolean(s.aboSperre) });
      return json({ ok: true, aboGesperrt: aboGesperrt(s), aboSperre: s.aboSperre || null, aboAusnahme: s.aboAusnahme });
    }
    if (aktion === "abo-freischalten" && req.method === "DELETE") {
      const war = s.aboAusnahme || null;
      delete s.aboAusnahme;
      await saveStudio(s);
      await log("admin-abo-freischaltung-aufgehoben", { admin: adminName(req), studioId: s.id, war });
      return json({ ok: true, aboGesperrt: aboGesperrt(s), aboSperre: s.aboSperre || null, aboAusnahme: null });
    }
    if (aktion === "abo-pruefen" && req.method === "POST") {
      const b = await body(req);
      const u = await aboUrteil(s);
      let ausgefuehrt = "";
      if (b.ausfuehren === true) {
        if (u.urteil === "sperren") ausgefuehrt = (await aboSperren(s, { grund: u.sperrGrund, invoiceId: u.invoiceId, rechnungUrl: u.rechnungUrl, betragCent: u.offenCent || null, quelle: "admin" })) ? (s.aboSperre?.ab ? "Sperre angekündigt (Mail ans Studio), gilt ab " + new Date(s.aboSperre.ab).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "gesperrt") : "";
        else if (u.urteil === "frei" && s.aboSperre) ausgefuehrt = (await aboEntsperren(s, "stripe_aktiv", "admin")) ? "entsperrt" : "";
        await log("admin-abo-pruefen", { admin: adminName(req), studioId: s.id, urteil: u.urteil, ausgefuehrt });
      }
      return json({ ...u, ausgefuehrt, aboGesperrt: aboGesperrt(s) });
    }
    if (aktion === "live" && req.method === "POST") {
      if (!s.stripe?.chargesEnabled) return fail("Das Stripe-Konto ist noch nicht freigegeben.");
      s.status = "live";
      s.goLiveAt = s.goLiveAt || now();
      await saveStudio(s);
      await notify(s, mails.live(s));
      await log("live", { studioId: s.id });
      return json(s);
    }
    if (aktion === "erstattung" && req.method === "POST") {
      if (s.modell !== "kauf" || !s.stripe?.paymentIntentId) return fail("Keine erstattbare Kaufzahlung gefunden");
      const r = await stripe("POST", "/refunds", { payment_intent: s.stripe.paymentIntentId, reason: "requested_by_customer", metadata: { studioId: s.id, grund: "Zufriedenheitsgarantie" } }, { idempotencyKey: "refund-" + s.id });
      s.status = "erstattet";
      s.erstattung = { am: now(), refundId: r.id, betrag: r.amount };
      s.vertragsende = now();
      await saveStudio(s);
      await notify(s, mails.garantieErstattung(s, { betragCent: r.amount }));
      return json(s);
    }
    // QR-Aufsteller aus Holz (eingestellt): gespeichertes Logo eines Altfalls löschen (Datenschutzerklärung Abschnitt 7)
    if (aktion === "aufsteller-logo" && req.method === "POST") { await aufstellerLogoLoeschen(s, "admin:" + adminName(req)); return json(s); }
    if (aktion === "login-link" && req.method === "POST") { await log("admin-link", { admin: adminName(req), studioId: s.id, art: "login" }); return json({ url: loginLink(s.id), gueltig: "24 Stunden, einmal verwendbar" }); }
    // Signierter Einrichtungslink (24 h, Zweck „connect“) zum Weitergeben per WhatsApp, z. B. wenn Mails nicht ankommen
    if (aktion === "einrichtungslink" && req.method === "POST") { await log("admin-link", { admin: adminName(req), studioId: s.id, art: "einrichtung" }); return json({ url: connectUrlGehostet(s), gueltig: "24 Stunden", hinweis: "führt direkt zur Stripe-Seite (auch wenn das Studio eingeloggt ist)" }); }
    // „Dashboard ansehen“: kurzlebiger Link (2 Min.) → /api/admin-ansicht setzt eine nur lesende Studio-Sitzung
    if (aktion === "ansehen" && req.method === "POST") {
      await log("admin-ansicht-angefordert", { admin: adminName(req), studioId: s.id });
      return json({ url: `/api/admin-ansicht?t=${sign({ t: "ansicht", sid: s.id, admin: adminName(req), exp: Date.now() + 2 * 60000 })}` });
    }
    if (aktion === "team" && req.method === "GET") return json({ email: s.email, teamEmails: s.teamEmails || [] });
    if (aktion === "team" && req.method === "POST") {
      const b = await body(req);
      const liste = [...new Set((Array.isArray(b.emails) ? b.emails : []).map((e) => clean(e, 160).replace(/\s+/g, "").toLowerCase()).filter(Boolean))];
      if (liste.length > 5) return fail("Höchstens 5 Team-Adressen");
      const falsch = liste.find((e) => !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e));
      if (falsch) return fail(`Keine gültige E-Mail: ${falsch}`);
      const bleibt = new Set(liste.map(normEmail));
      const entfernt = new Set((s.teamEmails || []).map(normEmail).filter((n) => !bleibt.has(n)));
      s.teamEmails = liste;
      await saveStudio(s);
      // App-Geräte entfernter Adressen sofort abmelden (wie PUT /api/app/team): kein Zugriff und keine Mitteilungen mehr
      const widerrufen = entfernt.size ? await geraeteWiderrufen(s.id, (g) => entfernt.has(g.email), "team-entfernt") : 0;
      await log("admin-team", { admin: adminName(req), studioId: s.id, anzahl: liste.length, entfernt: entfernt.size, widerrufen });
      return json({ email: s.email, teamEmails: s.teamEmails });
    }
    if (aktion === "branding" && req.method === "GET") return json({ branding: s.branding || null, oeffentlich: brandingOeffentlich(s) });
    if (aktion === "branding" && req.method === "POST") {
      const b = await body(req);
      let r;
      try { r = await brandingSetzen(s, b); }
      finally { if (s.branding) await saveStudio(s); } // Bilder/Farben bleiben gespeichert, auch wenn Stripe einen Fehler meldet
      await log("admin-branding", { admin: adminName(req), studioId: s.id, stripe: Boolean(b.stripe), felder: Object.keys(b).filter((k) => b[k] !== undefined && b[k] !== "") });
      return json({ ...r, oeffentlich: brandingOeffentlich(s) });
    }
    // Altstudio: Angebot fester Monatspreis (Sonderpreis) hinterlegen. Mail nur mit senden:true, sonst nur Vorschau.
    if (aktion === "umstellung" && req.method === "POST") {
      if (s.modell !== "provision") return fail("Nur für Studios im Paket Risikofrei.", 409);
      const b = await body(req);
      const monatNetto = Math.round(Number(b.monatNetto) || 2900);
      if (monatNetto < 100 || monatNetto >= CFG.monatNetto) return fail("Preis prüfen (Cent, muss unter dem normalen Monatspreis liegen, die Mail verspricht einen günstigeren Preis).");
      const antwortBis = clean(b.antwortBis, 10) || "2026-11-16";
      s.umstellung = { ...(s.umstellung || {}), monatNetto, antwortBis, angebotAm: now() };
      await saveStudio(s);
      const m = mails.umstellungAngebot(s, { monatNetto, antwortBis, loginUrl: loginLink(s.id) });
      if (b.senden === true) { await notify(s, m); s.umstellung.gesendetAm = now(); await saveStudio(s); }
      await log("admin-umstellung", { admin: adminName(req), studioId: s.id, monatNetto, gesendet: b.senden === true });
      return json({ ok: true, gesendet: b.senden === true, betreff: m.subject, html: m.html, text: m.text });
    }
    // Zweite Mail an Altstudios mit Knopf „Jetzt upgraden“ (Domenic 17.11.2026). Nur mit bestehendem Angebot und solange nicht umgestellt.
    // Der Knopf ist ein Login-Link (einmal verwendbar, 7 Tage gültig) direkt in den Studio-Bereich, wo das Angebot oben steht. Ohne senden:true nur Vorschau.
    if (aktion === "umstellung-upgrade" && req.method === "POST") {
      if (!hatUmstellungsangebot(s) || s.umstellung?.erledigtAm) return fail("Für dieses Studio gibt es kein offenes Angebot.", 409);
      const b = await body(req);
      const loginUrl = loginLink(s.id, 7 * 24 * 60) + "&next=" + encodeURIComponent("/app.html");
      const z = s.umstellung.zustimmung;
      const zugestimmtAm = z && z.monatNetto === s.umstellung.monatNetto ? z.am : null;
      const m = mails.umstellungUpgrade(s, { monatNetto: s.umstellung.monatNetto, loginUrl, zugestimmtAm });
      if (b.senden === true) { await notify(s, m); s.umstellung.upgradeMailAm = now(); await saveStudio(s); }
      await log("admin-umstellung-upgrade", { admin: adminName(req), studioId: s.id, gesendet: b.senden === true });
      return json({ ok: true, gesendet: b.senden === true, an: s.email, betreff: m.subject, html: m.html, text: m.text });
    }
    // Persönliches Nachfassen bei abgebrochener Anmeldung (Domenic 17.11.2026). Ohne senden:true nur Vorschau. Je Studio höchstens einmal.
    if (aktion === "nachfassen" && req.method === "POST") {
      if (!["entwurf", "abgebrochen"].includes(s.status)) return fail("Nur für nicht abgeschlossene Anmeldungen.", 409);
      const b = await body(req);
      if (b.senden === true && s.nachgefasstAm) return fail("Diesem Studio wurde schon nachgefasst.", 409);
      const m = mails.anmeldungNachfassen(s, { resumeUrl: resumeUrl(s) });
      if (b.senden === true) { await notify(s, m); s.nachgefasstAm = now(); await saveStudio(s); }
      await log("admin-nachfassen", { admin: adminName(req), studioId: s.id, gesendet: b.senden === true });
      return json({ ok: true, gesendet: b.senden === true, betreff: m.subject, html: m.html, text: m.text });
    }
    // Einmal-Info „jetzt mit Testwoche“ an eine offene Anmeldung (Domenic 18.11.2026). Ohne senden/am nur Vorschau.
    // { am: ISO } plant den Versand (stündlicher Job), { senden: true } schickt sofort, { abbrechen: true } nimmt die Planung zurück. Je Studio einmal.
    if (aktion === "testwoche-info" && req.method === "POST") {
      if (!["entwurf", "abgebrochen"].includes(s.status)) return fail("Nur für nicht abgeschlossene Anmeldungen.", 409);
      const b = await body(req);
      if ((b.senden === true || b.am) && s.testwocheInfoAm) return fail("Diesem Studio wurde die Testwochen-Info schon geschickt.", 409);
      const m = mails.testwocheInfo(s, { resumeUrl: resumeUrl(s) });
      if (b.abbrechen === true) { s.testwocheInfoGeplant = null; await saveStudio(s); }
      else if (b.senden === true) { await notify(s, m); s.testwocheInfoAm = now(); s.testwocheInfoGeplant = null; await saveStudio(s); }
      else if (b.am) {
        const am = new Date(b.am);
        if (isNaN(am)) return fail("Zeitpunkt ungültig (ISO, z. B. 2026-11-18T12:00:00+01:00).");
        s.testwocheInfoGeplant = am.toISOString(); await saveStudio(s);
      }
      await log("admin-testwoche-info", { admin: adminName(req), studioId: s.id, gesendet: b.senden === true, geplant: s.testwocheInfoGeplant || null });
      return json({ ok: true, gesendet: b.senden === true, geplant: s.testwocheInfoGeplant || null, betreff: m.subject, html: m.html, text: m.text });
    }
    // Kündigung durch den Anbieter (Altvertrag: ein Monat zum Monatsende). Ohne senden:true passiert nichts, nur Vorschau.
    if (aktion === "kuendigen" && req.method === "POST") {
      if (["gekuendigt", "beendet", "erstattet"].includes(s.status)) return fail("Der Vertrag ist bereits gekündigt.", 409);
      if (s.modell !== "provision") return fail("Nur für Studios im Paket Risikofrei.", 409);
      const b = await body(req);
      const zum = anbieterKuendigungZum(new Date());
      const m = mails.anbieterKuendigung(s, { zum });
      if (b.senden !== true) return json({ ok: true, gesendet: false, zum, betreff: m.subject, html: m.html, text: m.text });
      s.kuendigung = { eingegangenAm: now(), zum, grund: clean(b.grund, 500) || "Neues Verbraucherkreditrecht", durchAnbieter: true, vorherStatus: s.status };
      s.status = "gekuendigt";
      await saveStudio(s);
      await notify(s, m);
      await log("admin-kuendigung", { admin: adminName(req), studioId: s.id, zum });
      return json({ ok: true, gesendet: true, zum });
    }
    if (aktion === "konto" && req.method === "POST") {
      if (!s.stripe?.accountId) return fail("Kein Stripe-Konto verbunden");
      const vorher = { freigegeben: Boolean(s.stripe.chargesEnabled), auszahlungen: Boolean(s.stripe.payoutsEnabled), angaben: Boolean(s.stripe.detailsSubmitted) };
      const acct = await stripe("GET", "/accounts/" + s.stripe.accountId);
      await kontoAbgleichen(s, acct);
      await log("admin-konto-abgleich", { admin: adminName(req), studioId: s.id });
      // Nur lesen: Zahlungsfähigkeiten (Karte/Klarna) und Geschäftsprofil, wie Stripe/Klarna das Studio sehen
      const bp = acct.business_profile || {};
      return json({ vorher, nachher: { freigegeben: Boolean(s.stripe.chargesEnabled), auszahlungen: Boolean(s.stripe.payoutsEnabled), angaben: Boolean(s.stripe.detailsSubmitted) }, offen: s.stripe.offen, abgeglichenAm: s.stripe.abgeglichenAm, accountId: s.stripe.accountId,
        faehigkeiten: acct.capabilities || {}, profil: { name: bp.name || null, mcc: bp.mcc || null, beschreibung: bp.product_description || null, url: bp.url || null }, abrechnungstext: acct.settings?.payments?.statement_descriptor || null });
    }
  }

  if (bereich === "abrechnung" && req.method === "POST") {
    const b = await body(req);
    const monat = /^\d{4}-\d{2}$/.test(b.monat || "") ? b.monat : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    return json(await monatsabrechnung(monat, { dryRun: b.dryRun !== false }));
  }
  if (bereich === "jobs" && req.method === "POST") return json(await taeglicheJobs());
  if (bereich === "abos-abgleichen" && req.method === "POST") {
    const b = await body(req);
    const ausfuehren = b.ausfuehren === true;
    const r = await abosAbgleichen({ sperren: ausfuehren, entsperren: ausfuehren, quelle: "admin" });
    await log("admin-abos-abgleichen", { admin: adminName(req), ausfuehren, sperren: r.zeilen.filter((z) => z.urteil === "sperren").length, zweifel: r.zeilen.filter((z) => z.urteil === "zweifel").length });
    return json({ ausgefuehrt: ausfuehren, ...r });
  }
  if (bereich === "mail-status" && req.method === "GET") {
    const fehlerKeys = (await store.list("mail-fehler/")).slice(-5).reverse();
    const fehler = [];
    for (const k of fehlerKeys) { const f = await store.get(k); if (f) fehler.push({ am: k.slice(12), an: f.to, betreff: f.subject, fehler: String(f.error || "").slice(0, 200) }); }
    return json({ ...(await warteschlangeStatus()), fehler });
  }
  if (bereich === "mail-nachsenden" && req.method === "POST") return json({ ergebnis: await warteschlangeAbarbeiten(), status: await warteschlangeStatus() });
  if (bereich === "konten-abgleichen" && req.method === "POST") {
    const out = [];
    for (const s of await allStudios()) {
      if (!s.stripe?.accountId) continue;
      try { await kontoAbgleichen(s, await stripe("GET", "/accounts/" + s.stripe.accountId)); out.push({ id: s.id, firma: s.firma, freigegeben: Boolean(s.stripe.chargesEnabled), offen: s.stripe.offen?.faellig?.length || 0 }); }
      catch (e) { out.push({ id: s.id, firma: s.firma, fehler: e.message }); }
    }
    await log("admin-konten-abgleich", { admin: adminName(req), anzahl: out.length });
    return json(out);
  }
  if (bereich === "gesundheit" && req.method === "GET") return json((await store.get("meta/gesundheit")) || { hinweis: "Noch kein Check gelaufen." });
  if (bereich === "mails" && req.method === "GET") {
    // ?an=<E-Mail>: nur Mails an diese Adresse (aus den letzten 300), z. B. in der Studio-Ansicht
    const an = normEmail(new URL(req.url).searchParams.get("an") || "");
    const keys = (await store.list("mail/")).slice(an ? -300 : -50).reverse();
    const out = [];
    for (let i = 0; i < keys.length; i += 25) {
      const teil = await Promise.all(keys.slice(i, i + 25).map((k) => store.get(k)));
      for (const m of teil) if (m && (!an || String(m.to || "").split(",").some((x) => normEmail(x) === an))) out.push({ at: m.at, to: m.to, subject: m.subject });
    }
    return json(an ? out.slice(0, 30) : out);
  }
  if (bereich === "app-demo" && req.method === "POST") {
    const b = await body(req);
    const email = clean(b.email, 160).toLowerCase() || process.env.APP_REVIEW_EMAIL || "app-review@tattoofin.de";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Bitte eine gültige E-Mail angeben.");
    const r = await demoStudioAnlegen({ email });
    await log("admin-app-demo", { admin: adminName(req), studioId: r.studio.id });
    return json({ studioId: r.studio.id, email: r.studio.email, zahlungen: r.zahlungen, neu: r.neu,
      env: { APP_REVIEW_EMAIL: r.studio.email, APP_REVIEW_STUDIO_ID: r.studio.id, APP_REVIEW_CODE: "<6 Ziffern selbst wählen>" } });
  }
  if (bereich === "app-demo-abgelaufen" && req.method === "POST") {
    const b = await body(req);
    const email = clean(b.email, 160).toLowerCase() || process.env.APP_REVIEW_ABGELAUFEN_EMAIL || "app-review-abgelaufen@tattoofin.de";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Bitte eine gültige E-Mail angeben.");
    const r = await demoAbgelaufenAnlegen({ email });
    await log("admin-app-demo-abgelaufen", { admin: adminName(req), studioId: r.studio.id });
    return json({ studioId: r.studio.id, email: r.studio.email, zahlungen: r.zahlungen, neu: r.neu, aboStatus: r.studio.apple.status,
      env: { APP_REVIEW_ABGELAUFEN_EMAIL: r.studio.email, hinweis: "Code = APP_REVIEW_CODE (derselbe wie beim Haupt-Prüfzugang)" } });
  }
  if (bereich === "checkout-test" && req.method === "POST") {
    const b = await body(req);
    if (b.expire) return json(await stripe("POST", `/checkout/sessions/${clean(b.expire, 200)}/expire`));
    const cs = await stripe("POST", "/checkout/sessions", {
      mode: "payment", locale: "de", payment_method_types: ["card"],
      line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: 100, product_data: { name: "TEST – Branding-Prüfung, bitte nicht bezahlen" } } }],
      branding_settings: TATTOOFIN_BRANDING, metadata: { typ: "branding-test" },
      success_url: `${CFG.siteUrl}/`, cancel_url: `${CFG.siteUrl}/`,
    });
    await log("checkout-test", { id: cs.id });
    return json({ id: cs.id, url: cs.url, branding: cs.branding_settings || null });
  }
  if (bereich === "anfragen" && req.method === "GET") {
    const keys = (await store.list("anfrage/")).slice(-200).reverse();
    const out = [];
    for (const k of keys) { const a = await store.get(k); if (a) out.push(a); }
    return json(out);
  }
  // Von Kunden auf /raten genannte Studios, gezählt (nur intern; Studios werden deswegen NICHT angeschrieben, § 7 UWG)
  if (bereich === "studio-tipps" && req.method === "GET") {
    const zaehl = {};
    for (const k of await store.list("studio-tipp/")) {
      const t = await store.get(k); if (!t || t.test) continue;
      const key = `${t.studio} | ${t.stadt || "–"}`.toLowerCase();
      const z = (zaehl[key] ||= { studio: t.studio, stadt: t.stadt || "", anzahl: 0, zuletzt: t.am, kanaele: {} });
      z.anzahl++; z.kanaele[t.kanal] = (z.kanaele[t.kanal] || 0) + 1; if (t.am > z.zuletzt) z.zuletzt = t.am;
    }
    return json(Object.values(zaehl).sort((a, b) => b.anzahl - a.anzahl || (b.zuletzt > a.zuletzt ? 1 : -1)));
  }
  if (bereich === "info" && req.method === "GET") return json({ siteUrl: CFG.siteUrl, aktion: await store.get("meta/aktion-zaehler"), vorschau: CFG.vorschau });
  return fail("Nicht gefunden", 404);
});

export const config = { path: ["/api/admin", "/api/admin/*"] };
