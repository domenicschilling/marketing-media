// Einzelnes Studio SOFORT sperren (ohne Ankündigungsfrist), nur auf ausdrückliche Anweisung von Domenic (30.11.2026: Jasmina).
// Prüft vorher bei Stripe, dass das Abo wirklich unbezahlt ist. Schickt dem Studio keine Mail; Admin-Mail nur, wenn Mail-Zugang gesetzt ist.
//   NETLIFY_SITE_ID=… NETLIFY_AUTH_TOKEN=… node dev/abo-sofort-sperren.mjs <studioId> <invoiceId> <rechnungUrl> <betragCent> [--ausfuehren]
const [studioId, invoiceId, rechnungUrl, betrag] = process.argv.slice(2);
const ausfuehren = process.argv.includes("--ausfuehren");
const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!studioId || !siteID || !token) { console.error("studioId, NETLIFY_SITE_ID, NETLIFY_AUTH_TOKEN nötig"); process.exit(2); }
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ siteID, token })).toString("base64");
for (const k of ["RESEND_API_KEY", "SMTP_HOST", "SMTP_PASS"]) delete process.env[k];
const { getStudio } = await import("../netlify/functions/_lib/store.mjs");
const { aboGesperrt, aboPflichtig } = await import("../netlify/functions/_lib/config.mjs");
const s = await getStudio(studioId);
if (!s) { console.error("Studio nicht gefunden"); process.exit(1); }
console.log("Vorher:", JSON.stringify({ firma: s.firma, status: s.status, paket: s.paket, sub: s.stripe?.subscriptionId, aboPflichtig: aboPflichtig(s), aboSperre: s.aboSperre || null }));
if (!ausfuehren) { console.log("Trockenlauf (mit --ausfuehren sperren)."); process.exit(0); }
process.env.STRIPE_SECRET_KEY ||= "sk_live_nicht_gesetzt"; // Kassen beenden braucht Stripe; Fehler werden nur geloggt
const { aboSperren } = await import("../netlify/functions/_lib/abo-sperre.mjs");
const neu = await aboSperren(s, { grund: "abo_unbezahlt", invoiceId, rechnungUrl, betragCent: Number(betrag) || null, quelle: "admin", mitStudioMail: false, sofort: true });
const nach = await getStudio(studioId);
console.log("Neu gesperrt:", neu, "· jetzt gesperrt:", aboGesperrt(nach), "·", JSON.stringify(nach.aboSperre));
