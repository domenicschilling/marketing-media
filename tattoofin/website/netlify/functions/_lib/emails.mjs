// Alle automatischen E-Mails (an Studios, Endkunden und intern). Jede Funktion liefert { subject, html, text }.
import { CFG, provisionSatz, paketVon, aboSperrLetzterTag, sondervereinbarungText, aboIntervall, aboPreisText, aboPreisKurz, aboKuendbar, aboZahlungWort, aboPaketName, aboBrutto, neuStudio, gratisStudio, vertragUrlVon } from "./config.mjs";
import { PFLICHTSATZ_HTML } from "./klarna-texte.mjs";
// Zyklischer Import (domain.mjs importiert emails.mjs): klarnaDauerhaft wird nur beim Aufruf benutzt, nicht beim Laden
import { klarnaDauerhaft } from "./domain.mjs";
import { esc, euro, brutto, datum, monatName } from "./util.mjs";

// „Voraussichtlich verfügbar ab …“ nur, wenn Stripe das Datum (available_on) schon geliefert hat; sonst weglassen
const verfuegbarSatz = (z) => (z.verfuegbarAb ? " Voraussichtlich verfügbar ab " + datum(z.verfuegbarAb) + "." : "");

// Monatspreis: Hauptzahl inkl. MwSt., netto klein dahinter (Entscheidung 15.11.2026: 49,90 € inkl. MwSt. = 41,93 € netto).
// Immer mit dem Preis des Studios (s.monatNetto), Bestandskunden behalten so ihren vereinbarten Preis.
// Testwoche (17.11.2026): „1 Woche“ bei 7 Tagen, sonst „N Tage“
const testDauer = (tage) => (Number(tage) === 7 ? "1 Woche" : `${tage} Tage`);
const monatPreisText = (nettoCent) => `${euro(brutto(nettoCent))} im Monat inkl. MwSt. (${euro(nettoCent)} netto)`;
// Seit 28.12.2026 je Studio: Wochen-Studios (s.intervall "woche") „11,50 € pro Woche inkl. MwSt. (9,66 € netto), rund 50 € im Monat, wöchentlich
// abgebucht“, alle anderen wie bisher mit ihrem Monatspreis (fb = Ersatz für Altdatensätze ohne s.monatNetto). NEU() = Preis für neue Bestellungen.
const preisText = (s, fb = CFG.monatNetto) => (aboIntervall(s) === "woche" ? aboPreisText(s) : monatPreisText(s?.monatNetto || fb));
const NEU = () => neuStudio();
// Gratismonat: Preis aus der angenommenen Sondervereinbarung (v2 = Monat, v3 = Woche)
const GRATIS = (s) => gratisStudio(s);
const istWoche = (s) => aboIntervall(s) === "woche";
// „monatlich kündbar“ bzw. „zum Ende jeder Woche kündbar“
const kuendbar = (s) => (istWoche(s) ? "zum Ende jeder Woche kündbar" : "monatlich kündbar");

const gelb = "#ffbd16", navy = "#13243d";
// Kalendertag „JJJJ-MM-TT“ → „TT.MM.JJJJ“ (Gratismonat: bisTag)
const tagDatum = (tag) => (/^\d{4}-\d{2}-\d{2}$/.test(String(tag || "")) ? datum(tag + "T12:00:00Z") : "");
const tagDanach = (tag) => (/^\d{4}-\d{2}-\d{2}$/.test(String(tag || "")) ? datum(new Date(Date.parse(tag + "T12:00:00Z") + 864e5).toISOString()) : "");
// Was nach dem Gratismonat gesperrt ist und was bleibt (gleicher Wortlaut wie config.sondervereinbarungText und Dashboard)
const GRATIS_ZU = "Zahlungslinks, Zahlseite, QR-Code und Gutschein-Verkauf";
const GRATIS_BLEIBT = "Einloggen, Auszahlungen, Erstattungen und das Einlösen schon verkaufter Gutscheine";
const gruss = () => p("Viele Grüße<br>Dein Tattoofin-Team");

// marke (optional, Gutschein-Shop): Kopf, Logo und Knopf im Look des Studios statt Tattoofin
// kunde (Mails an Endkunden: Zahlungsbeleg, Gutschein): bleiben im bisherigen Rahmen. Alle Mails an Studios und Admin: Gestaltung B (rahmenB).
function layout({ preheader = "", title, body, cta, ctaUrl, footerNote = "", marke = null, kunde = false }) {
  if (!marke && !kunde) return rahmenB({ preheader, title, body, cta, ctaUrl, footerNote });
  const button = cta && ctaUrl
    ? `<p style="margin:26px 0"><a href="${esc(ctaUrl)}" style="background:${marke?.knopf || gelb};color:${marke?.knopfText || navy};text-decoration:none;font-weight:700;padding:13px 22px;border-radius:99px;display:inline-block">${esc(cta)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f7f7f4;font:15px/1.6 -apple-system,Segoe UI,'DM Sans',Arial,sans-serif;color:#14161a">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#fff;border-radius:14px;overflow:hidden">
${marke ? `<tr><td style="background:${marke.kopf};padding:16px 26px"><img src="${esc(marke.logo)}" alt="${esc(marke.alt)}" height="44" style="height:44px"></td></tr>`
    : `<tr><td style="background:${navy};padding:16px 26px"><img src="${CFG.siteUrl}/assets/wortmarke.png" alt="Tattoofin" height="30" style="height:30px;background:#fff;border-radius:8px;padding:5px 8px"></td></tr>`}
<tr><td style="padding:26px 26px 8px"><h1 style="font-size:21px;line-height:1.25;margin:0 0 14px;color:${marke?.titel || navy}">${title}</h1>${body}${button}</td></tr>
<tr><td style="padding:8px 26px 24px;color:#5b6370;font-size:13px">${footerNote}
<p style="margin:14px 0 0">${marke?.fragen || `Fragen? Antworte einfach auf diese E-Mail oder schreib uns per WhatsApp: ${esc(CFG.telefon)}.`}<br>
${esc(CFG.firma)} · ${esc(CFG.adresse)}<br>Tattoofin ist kein Kreditgeber. Zahlungen werden über externe Zahlungsanbieter abgewickelt.</p></td></tr></table></td></tr></table></body></html>`;
  const text = (title + "\n\n" + body + (cta ? `\n\n${cta}: ${ctaUrl}` : ""))
    .replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|div)>/g, "\n\n").replace(/<\/(li|tr|h\d)>/g, "\n").replace(/<\/td>\s*<td/g, ": </td><td").replace(/<\/(p|li|tr|h\d|div)>\s*</g, "\n<").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
  return { html, text };
}

const p = (s) => `<p style="margin:0 0 12px">${s}</p>`;
const box = (s) => `<div class="b-box" style="background:#FFF4D9;border-radius:14px;padding:13px 16px;margin:0 0 14px;color:#1F3D5C">${s}</div>`;
const rows = (pairs) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14.5px;margin:0 0 16px;border-collapse:collapse">${pairs
  .filter(([, v]) => v !== undefined && v !== null && v !== "")
  .map(([k, v]) => `<tr><td class="b-leise b-linie" style="padding:9px 10px 9px 0;color:#55677A;width:44%;vertical-align:top;border-bottom:1px solid #E4E9EE">${esc(k)}</td><td class="b-linie" style="padding:9px 0;font-weight:600;vertical-align:top;border-bottom:1px solid #E4E9EE">${v}</td></tr>`).join("")}</table>`;
// Gut lesbarer Code (Login-Codes): groß, Ziffern-Abstand, graue Fläche
const codeBlock = (code) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td class="b-flaeche" style="background:#F3F5F8;border-radius:16px;padding:14px 22px;font:800 36px/1.1 'SF Mono',ui-monospace,Menlo,Consolas,monospace;letter-spacing:8px;color:#1F3D5C">${esc(code)}</td></tr></table>`;

// ---------------------------------------------------------------------------------------------------------------------
// Rahmen „Gestaltung B“ (10.12.2026, wie die iPhone-App 1.2): gelber Kopf mit Wortmarke und Figur, Titel im Kopf, weißes Blatt
// mit runder Oberkante, großer gelber Knopf mit blauem Rand. Dunkelmodus: Apple Mail/iOS über prefers-color-scheme (Kopf Markenblau,
// Titel Gelb wie in der App), Outlook.com über [data-ogsc]; Gmail färbt selbst um, darum keine Schrift in Bildern und alle
// Flächen mit eigener Farbe. Auch für Mails außerhalb dieser Datei (Admin-Login, interne Meldungen): export rahmenB.
const B = { gelb: "#FBB316", blau: "#1F3D5C", leise: "#55677A", linie: "#E4E9EE", flaeche: "#F3F5F8", grund: "#EEF1F5" };
const B_STIL = `<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
a{color:${B.blau}}
@media (prefers-color-scheme:dark){
.b-grund{background:#0B1724!important}.b-karte,.b-blatt{background:#0F1E2E!important}.b-kopf,.b-kopf-rand{background:${B.blau}!important}
.b-titel{color:${B.gelb}!important}.b-text,.b-text p,.b-text td,.b-text b{color:#EEF3F8!important}.b-leise,.b-fuss,.b-fuss p{color:#A9BBCE!important}
.b-linie{border-color:#253B52!important}.b-flaeche{background:#182C41!important;color:#EEF3F8!important}.b-box{background:#3A3115!important;color:#FFE3A3!important}
.b-text a,.b-fuss a{color:${B.gelb}!important}.b-text a.b-knopf-a,.b-knopf a{color:${B.blau}!important}.b-knopf{background:${B.gelb}!important;border-color:${B.gelb}!important}
}
[data-ogsc] .b-grund{background:#0B1724!important}[data-ogsc] .b-karte,[data-ogsc] .b-blatt{background:#0F1E2E!important}[data-ogsc] .b-kopf,[data-ogsc] .b-kopf-rand{background:${B.blau}!important}
[data-ogsc] .b-titel{color:${B.gelb}!important}[data-ogsc] .b-text,[data-ogsc] .b-text p{color:#EEF3F8!important}[data-ogsc] .b-leise,[data-ogsc] .b-fuss{color:#A9BBCE!important}
@media (max-width:480px){.b-innen{padding-left:20px!important;padding-right:20px!important}.b-titel{font-size:24px!important}}
</style>`;
const knopfB = (text, url) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;width:100%"><tr><td align="center" class="b-knopf" style="background:${B.gelb};border:2px solid ${B.blau};border-radius:18px;box-shadow:0 3px 0 ${B.blau}">
<a href="${esc(url)}" class="b-knopf-a" style="display:block;padding:16px 22px;font:700 17px/1.2 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:${B.blau};text-decoration:none;border-radius:18px">${esc(text)}</a></td></tr></table>`;
export function rahmenB({ preheader = "", title, body, cta, ctaUrl, footerNote = "", fuss = true }) {
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">${B_STIL}</head>
<body class="b-grund" style="margin:0;padding:0;background:${B.grund};font:16px/1.55 -apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:${B.blau};-webkit-text-size-adjust:100%">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="b-grund" style="background:${B.grund}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="b-karte" style="max-width:580px;background:#ffffff;border-radius:24px;overflow:hidden">
<tr><td class="b-kopf" style="background:${B.gelb};padding:22px 26px 6px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:top"><img src="${CFG.siteUrl}/assets/wortmarke.png" alt="Tattoofin" height="28" style="display:block;height:28px;width:auto;border:0">
<h1 class="b-titel" style="margin:18px 0 0;font:800 26px/1.2 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;letter-spacing:-.3px;color:${B.blau}">${String(title).replace(/ (€|%)/g, "&nbsp;$1")}</h1></td>
<td width="84" style="vertical-align:bottom;text-align:right"><img src="${CFG.siteUrl}/assets/figur.png" alt="" width="76" height="76" style="display:block;width:76px;height:76px;border:0;margin-left:auto"></td>
</tr></table></td></tr>
<tr><td class="b-kopf-rand" style="background:${B.gelb};padding:0;font-size:0;line-height:0"><div class="b-blatt" style="background:#ffffff;border-radius:24px 24px 0 0;height:24px;font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td class="b-text b-innen b-blatt" style="background:#ffffff;padding:4px 28px 8px;color:${B.blau};font-size:16px;line-height:1.55">${body}${cta && ctaUrl ? knopfB(cta, ctaUrl) : ""}</td></tr>
${fuss ? `<tr><td class="b-fuss b-innen" style="padding:12px 28px 26px;color:${B.leise};font-size:13px;line-height:1.5">${footerNote}
<p class="b-linie" style="margin:14px 0 0;padding-top:14px;border-top:1px solid ${B.linie}">Fragen? Antworte einfach auf diese E-Mail oder schreib uns per WhatsApp: ${esc(CFG.telefon)}.<br>
${esc(CFG.firma)} · ${esc(CFG.adresse)}<br>Tattoofin ist kein Kreditgeber. Zahlungen werden über externe Zahlungsanbieter abgewickelt.</p></td></tr>` : `<tr><td style="padding:0 0 18px"></td></tr>`}
</table></td></tr></table></body></html>`;
  const text = (title + "\n\n" + body + (cta ? `\n\n${cta}: ${ctaUrl}` : ""))
    .replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|div)>/g, "\n\n").replace(/<\/(li|tr|h\d)>/g, "\n").replace(/<\/td>\s*<td/g, ": </td><td").replace(/<\/(p|li|tr|h\d|div)>\s*</g, "\n<").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
  return { html, text };
}
export const bausteineB = { p, box, rows, codeBlock };
const gross = (t) => (t ? t.charAt(0).toLocaleUpperCase("de-DE") + t.slice(1) : t);
const hallo = (s) => p(`Hey ${esc(gross(s.inhaber?.trim().split(/\s+/)[0] || s.firma))},`);
// Abo über Apple (Anmeldung in der App): nie Web-Preis, nie Link zur Web-Anmeldung, nie „Paket wechseln“ (Apple 3.1.3)
const istAppAbo = (s) => s?.abrechnung === "apple" || s?.paket === "app";
// Vertragstext: App-Studios bekommen die App-Fassung (?app=1: ohne Web-Preis und Stripe-Einzug), die sie akzeptiert haben
const vertragLinks = (s) => { const q = istAppAbo(s) ? "?app=1" : ""; return `<a href="${CFG.siteUrl}${istAppAbo(s) ? "/vertrag.html" : vertragUrlVon(s)}${q}">Vertrag</a> · <a href="${CFG.siteUrl}/avv.html${q}">AVV</a>`; };
const APPLE_KUENDIGEN = "Wichtig: Dein Abo läuft über Apple. Kündige es zusätzlich in den Einstellungen deines Apple-Accounts unter Abos, sonst bucht Apple weiter ab. Erstattungen beantragst du direkt bei Apple.";
const modellText = (s) => {
  const p = paketVon(s);
  if (istAppAbo(s)) return "Tattoofin über die App: Abo über deinen Apple-Account zum Preis aus dem App Store. Verkäufer des Abos ist Apple, den Beleg mit ausgewiesener Umsatzsteuer bekommst du von Apple (Kaufhistorie deines Apple-Accounts), von Tattoofin kommt dafür keine eigene Rechnung. Keine Tattoofin-Provision. Die Gebühren für Kundenzahlungen zahlst du direkt an Stripe. Kündigen kannst du in den Einstellungen deines Apple-Accounts.";
  if (p.id === "gratismonat") return `Einladung mit Gratismonat: kostenlos bis einschließlich ${tagDatum(s.gratismonat?.bisTag)}, endet automatisch, ohne Kündigung (Sondervereinbarung). Weiter nur, wenn du selbst bestellst: Paket ${aboPaketName(GRATIS(s))} zu ${preisText(GRATIS(s))}. Die Gebühren von Stripe für Kundenzahlungen zahlst du immer selbst, direkt an Stripe.`;
  if (p.id === "geschenk" && s.sonderkondition) return `${s.sonderkondition}: keine Einrichtungsgebühr, keine Grundgebühr, keine Provision. Du zahlst nur die normalen Zahlungsgebühren von Stripe (bzw. Klarna) direkt an Stripe, Tattoofin verdient nichts daran.`;
  if (p.id === "geschenk") return "Geschenk: keine Einrichtungsgebühr, keine Grundgebühr, keine Provision. Du zahlst nur die normalen Gebühren von Stripe (bzw. Klarna) direkt an Stripe, Tattoofin verdient nichts daran.";
  // Seit 15.11.2026 ohne QR-Aufsteller aus Holz (eingestellt): in allen Paketen nur noch der digitale QR-Code
  const inkl = "Digitaler QR-Code inklusive.";
  if (p.id === "monatlich") return `Paket ${aboPaketName(s)}: ${preisText(s, CFG.monatNettoAlt)}, danach nur die Zahlungsgebühren, die du direkt an Stripe zahlst. Keine Tattoofin-Provision, ${kuendbar(s)}. ${inkl}`;
  if (p.id === "einmal" && s.paket === "einmal") return `Paket Einmalzahlung: ${euro(s.preisNetto)} netto einmalig (${euro(brutto(s.preisNetto))} inkl. USt.), danach keine Tattoofin-Gebühr mehr, nur die Zahlungsgebühren, die du direkt an Stripe zahlst. ${inkl}`;
  if (s.modell === "kauf") return `Kauf: Einrichtung ${euro(s.preisNetto)} netto einmalig (${euro(brutto(s.preisNetto))} brutto), keine monatliche Grundgebühr, keine Provision`;
  return `Paket Risikofrei: ${CFG.provisionProzent} % vom Zahlbetrag jeder Zahlung über Tattoofin, alles inklusive (Zahlungsgebühren und USt.), keine Einrichtungs- und keine Grundgebühr, monatlich kündbar. Digitaler QR-Code inklusive.`;
};
// Pflichthinweis bei Werbung mit Raten (UWG-Anhang Nr. 23e): deutlich lesbar, fett, volle Textfarbe, mindestens Fließtextgröße
const RATEN_HINWEIS_HTML = PFLICHTSATZ_HTML;
const istProv = (z) => z.abwicklung === "plattform" || z.abwicklung === "direkt";
const wert = (v) => (typeof v === "string" && /^https?:\/\/\S+$/.test(v) ? `<a href="${esc(v)}">${esc(v)}</a>` : esc(typeof v === "object" ? JSON.stringify(v) : v));
const mk = (subject, l) => ({ subject, ...layout(l) });
// Abo-Sperre: was gesperrt wird und dass Auszahlungen weiterlaufen (gleicher Wortlaut in Mail und Dashboard, public/js/common.js)
const SPERR_UMFANG = "dein Studio-Bereich, deine Zahlungslinks, deine Zahlseite und dein Gutschein-Verkauf";
const SPERR_AUSZAHLUNG = "Geld, das deine Kunden schon bezahlt haben, wird dir wie gewohnt ausgezahlt.";

export const mails = {
  // Einrichtungs-Anleitung (PDF auf tattoofin.de) für neue Studios
  anleitung: ({ firma }) => mk(`So richtest du Tattoofin ein – Anleitung für ${firma}`, {
    preheader: "Schritt für Schritt: Einladung annehmen, Zahlungskonto verbinden, erste Zahlung anfordern.",
    title: "Deine Anleitung 📋",
    body: p("Hey,") + p(`damit der Start für <b>${esc(firma)}</b> ganz einfach wird, hier die Anleitung Schritt für Schritt – in ca. 20 Minuten bist du startklar:`) +
      `<ol style="margin:0 0 14px;padding-left:20px"><li><b>Einladung annehmen</b> (Link aus der Einladungs-Mail, mit genau dieser E-Mail-Adresse)</li><li><b>Zahlungskonto bei Stripe verbinden</b> – Ausweis, IBAN und Steuernummer bereitlegen</li><li><b>Fragebogen</b> im Studio-Portal ausfüllen</li><li><b>Erste Zahlung anfordern</b> und den Link per WhatsApp schicken</li><li><b>QR-Code</b> für die Theke ausdrucken</li></ol>` +
      p("Alle Details mit Bildschirm-Erklärungen stehen in der Anleitung (PDF). Bei Fragen schreib uns einfach per WhatsApp an 0162 4502375."),
    cta: "Anleitung öffnen (PDF)", ctaUrl: `${CFG.siteUrl}/einrichtung-anleitung.pdf`,
  }),

  // Persönliche Einladung (Geschenk): Link zur Anmeldung ohne Einrichtung und ohne Provision
  // Mit bezeichnung (Sonderkondition, z. B. „Partner – nur Zahlungsgebühren“): gleiche Abwicklung, Text ohne „Geschenk“
  geschenkEinladung: ({ firma, link, bezeichnung }) => bezeichnung ? mk(`Deine Einladung zu Tattoofin – keine Provision, nur Zahlungsgebühren`, {
    preheader: "Tattoofin für dein Studio: keine Provision, du zahlst nur die Zahlungsgebühren.",
    title: "Du bist eingeladen",
    body: p("Hey,") + p(`für <b>${esc(firma)}</b> haben wir bei Tattoofin eine eigene Kondition eingerichtet: <b>${esc(bezeichnung)}</b>.`) +
      p("Das heißt ganz einfach: Tattoofin nimmt <b>keine Provision</b>. Du zahlst <b>nur die Zahlungsgebühren</b>, die Stripe bzw. Klarna für jede Zahlung verlangt. Die gehen direkt an Stripe, Tattoofin verdient daran nichts.") + rows([
      ["Einrichtung", "0 €"], ["Grundgebühr", "0 €"], ["Provision", "keine (0 %)"],
      ["Du zahlst nur", "die normalen Zahlungsgebühren von Stripe bzw. Klarna, direkt an Stripe"], ["Dein Geld", "landet direkt auf dem Konto deines Studios"],
    ]) + p("Damit bekommst du: Zahlungslinks per WhatsApp, eine QR-Zahlseite für die Theke, Anzahlungen mit deinen Bedingungen und Ratenzahlung über Klarna* für deine Kunden.") +
      p("<b>So geht's:</b> Knopf unten drücken, Studio-Daten eintragen, Vertrag bestätigen. Danach legst du das Zahlungskonto deines Studios bei Stripe an (ca. 10 Minuten, Ausweis und Bankverbindung bereithalten). Bitte nutze dafür genau diese E-Mail-Adresse. Den Rest richten wir mit dir ein.") +
      p(RATEN_HINWEIS_HTML),
    cta: "Einladung annehmen", ctaUrl: link,
  }) : mk(`Deine Einladung zu Tattoofin – für ${firma} geschenkt`, {
    preheader: "Tattoofin für dein Studio: ohne Einrichtungsgebühr und ohne Provision.",
    title: "Du bist eingeladen 🎁",
    body: p("Hey,") + p(`wir schenken <b>${esc(firma)}</b> Tattoofin: Zahlungslinks per WhatsApp, QR-Zahlseite an der Theke, Anzahlungen mit deinen Bedingungen und Ratenzahlung über Klarna* für deine Kunden.`) + rows([
      ["Einrichtung", "0 €"], ["Grundgebühr", "0 €"], ["Provision", "0 % – Tattoofin verdient nichts daran"],
      ["Du zahlst nur", "die normalen Gebühren von Stripe bzw. Klarna, direkt an Stripe"], ["Dein Geld", "landet direkt auf dem Konto deines Studios"],
    ]) + p("So geht's: Link öffnen, Studio-Daten eintragen, Vertrag bestätigen, dann das Zahlungskonto deines Studios verbinden (ca. 10 Minuten, Ausweis und Bankverbindung bereithalten). Wir richten den Rest mit dir ein.") +
      p(RATEN_HINWEIS_HTML),
    cta: "Einladung annehmen", ctaUrl: link,
  }),

  // Einladung mit Gratismonat (03.12.2026, POST /api/admin/einladen { art: "gratismonat" }). Geht an das Studio, Kopie (Bcc) an den Admin.
  // Domenic 03.12.: kurz, alle Funktionen je eine Zeile, Sondervereinbarung vollständig (Fassung ohne Datum, das steht erst bei der Annahme fest).
  gratismonatEinladung: ({ firma, link, email }) => mk(`Einladung zu Tattoofin: 1 Monat kostenlos für ${firma}`, {
    preheader: "Den ersten Monat zahlst du nichts. Danach endet er automatisch, ohne Kündigung.",
    title: "Du bist eingeladen",
    body: p("Hey,") + p(`wir laden <b>${esc(firma)}</b> zu Tattoofin ein. Den ersten Monat bekommst du kostenlos. Das ist alles dabei:`) +
      `<ul style="margin:0 0 14px;padding-left:20px">${["Ratenzahlung mit Klarna* für deine Kunden", "Anzahlungen mit deinen Bedingungen", "Zahlungslinks per WhatsApp",
        "Zahlseite mit QR-Code für die Theke", "Gutscheine und eigener Gutschein-Shop", "iPhone-App für dein Studio"].map((x) => `<li>${x}</li>`).join("")}</ul>` +
      p("Das Geld deiner Kunden landet direkt auf dem Konto deines Studios.") +
      box(esc(sondervereinbarungText(null)).replace(/^(Sondervereinbarung zu deiner Einladung \(gilt vor § 5 des Vertrags\):)/, "<b>$1</b><br>")) +
      p(`<b>So geht's:</b> Knopf drücken, Studio-Daten eintragen. Danach verbindest du das Zahlungskonto deines Studios bei Stripe (ca. 10 Minuten, Ausweis und Bankverbindung bereithalten). Bitte nimm genau diese E-Mail-Adresse: <b>${esc(email)}</b>.`) +
      gruss() + p(RATEN_HINWEIS_HTML),
    cta: "Einladung annehmen", ctaUrl: link,
  }),

  // Gratismonat: 7 Tage vor dem Ende (täglicher Job, einmal je Studio). Kopie (Bcc) an den Admin.
  gratismonatEndetBald: (s, { weiterUrl }) => mk(`Dein Gratismonat bei Tattoofin endet am ${tagDatum(s.gratismonat?.bisTag)}`, {
    preheader: `Danach endet er automatisch. Weitermachen geht zum normalen Preis von ${aboPreisKurz(GRATIS(s))}.`,
    title: "Dein Gratismonat endet bald",
    body: hallo(s) + p(`dein Gratismonat bei Tattoofin geht bis einschließlich <b>${tagDatum(s.gratismonat?.bisTag)}</b>. Danach endet er automatisch. Du musst nichts kündigen.`) +
      box(`<b>Du willst weitermachen?</b><br>Dann bestell Tattoofin zum normalen Preis: ${preisText(GRATIS(s))}, ${kuendbar(GRATIS(s))}. Du hinterlegst deine Karte bei Stripe. Bezahlt wird erst nach dem Gratismonat, ab dem ${tagDanach(s.gratismonat?.bisTag)}. Alles, was du eingerichtet hast, bleibt.`) +
      p(`Wenn du nicht weitermachst, kannst du ab dem ${tagDanach(s.gratismonat?.bisTag)} keine neuen Zahlungen mehr annehmen (${GRATIS_ZU}). ${GRATIS_BLEIBT} gehen weiter.`) +
      gruss(),
    cta: `Weiter für ${aboPreisKurz(GRATIS(s))}`, ctaUrl: weiterUrl,
  }),

  // 1) direkt nach dem Online-Abschluss
  anmeldung: (s, { loginUrl, connectUrl }) => mk(`Willkommen bei Tattoofin, ${s.firma}`, {
    preheader: "Dein Vertrag ist abgeschlossen. Jetzt das Stripe-Konto deines Studios verbinden.",
    title: "Willkommen bei Tattoofin! 🎉",
    body: hallo(s) + p("schön, dass du dabei bist. Hier ist die Zusammenfassung deines Vertrags:") + rows([
      ["Studio", esc(s.firma)], ["Paket", esc(modellText(s))],
      ["Vertrag / AVV", `Version ${esc(s.vertrag.version)}, akzeptiert am ${datum(s.vertrag.akzeptiertAm)} von ${esc(s.vertrag.name)}`],
      ["Vertragstext", vertragLinks(s)],
    ]) + p("<b>So geht's weiter:</b>") +
      `<ol style="margin:0 0 14px;padding-left:20px">
      <li><b>Stripe-Konto verbinden</b> (ca. 10 Minuten): ${s.modell === "provision" ? "Über dieses Konto zahlt Stripe dir automatisch " + (100 - provisionSatz(s)) + " % jeder Kundenzahlung auf das Bankkonto deines Studios aus." : "Das Konto gehört deinem Studio."} Stripe prüft Identität und Bankverbindung, das dauert meist 1 bis 3 Werktage.</li>
      <li><b>Fragebogen ausfüllen</b>, damit wir Branding und Zahlungsarten passend einrichten.</li>
      <li>Wir richten alles ein, testen den Ablauf und schulen dein Team. Dein Studio Kit (QR-Code, Fensteraufkleber, Flyer und Social-Vorlagen) findest du digital im Portal, zum Selbstdrucken.</li></ol>` +
      p(`Über dein Studio-Portal kommst du jederzeit an alles ran: <a href="${esc(loginUrl)}">zum Portal</a>.`),
    cta: "Stripe-Konto jetzt verbinden", ctaUrl: connectUrl,
  }),

  kaufBezahlt: (s, { betragCent, rechnungUrl }) => mk("Zahlung erhalten. Danke!", {
    preheader: s.paket === "einmal" ? "Deine Einmalzahlung für Tattoofin ist eingegangen." : "Deine Zahlung für das Tattoofin Setup ist eingegangen.",
    title: "Zahlung erhalten ✅",
    body: hallo(s) + p(`wir haben deine Zahlung über <b>${euro(betragCent)}</b> erhalten. ${s.paket === "einmal" ? "Ab jetzt gibt es keine Tattoofin-Gebühr mehr, du zahlst nur noch die Zahlungsgebühren direkt an Stripe." : "Es gibt keine monatliche Grundgebühr und keine Provision."} Die Betreuung bleibt kostenlos.`) +
      (rechnungUrl ? p(`Deine Rechnung: <a href="${esc(rechnungUrl)}">ansehen / herunterladen</a>`) : "") +
      box(`<b>Zufriedenheitsgarantie:</b> ${CFG.garantieTage} Tage ab Go-live. Passt es nicht, bekommst du dein Geld zurück.`),
  }),

  aboGestartet: (s, { betragCent, rechnungUrl }) => mk(`Dein Paket ${aboPaketName(s)} läuft. Danke!`, {
    preheader: `Deine erste ${aboZahlungWort(s)} ist eingegangen.`,
    title: `Paket ${aboPaketName(s)} gestartet ✅`,
    body: hallo(s) + p(`danke! Deine erste ${aboZahlungWort(s)} über <b>${euro(betragCent)}</b> (inkl. USt.) ist da. Ab jetzt zahlst du ${preisText(s, CFG.monatNettoAlt)} und sonst nur die Zahlungsgebühren deiner Kunden-Zahlungen, direkt an Stripe. Tattoofin nimmt keine Provision.`) +
      (rechnungUrl ? p(`Deine Rechnung: <a href="${esc(rechnungUrl)}">ansehen / herunterladen</a>. ${istWoche(s) ? "Jede Woche" : "Jeden Monat"} bekommst du automatisch eine neue Rechnung per E-Mail.`) : "") +
      box("<b>Dein QR-Code</b> ist dabei: im Portal unter Werbung als Bild speichern und ausdrucken, zum Beispiel als Aufkleber für die Theke.") +
      p(`Kündigen kannst du jederzeit zum Ende ${istWoche(s) ? "der laufenden Woche" : "des laufenden Monats"}, mit einem Klick im Studio-Portal.`),
  }),

  // Testwoche gestartet (Paket Monatlich, 17.11.2026): heute 0 €. Seit 25.12.2026 ohne Karte (ohneKarte): Karte erst vor dem Ende, sonst endet
  // der Test automatisch. Mit Karte (Start vor dem 25.12.2026): erste Abbuchung am Ende der Testwoche.
  testwocheGestartet: (s, { testBis, ohneKarte = false }) => mk(`Deine Testwoche läuft bis ${datum(testBis)}`, {
    preheader: ohneKarte ? "Heute 0 €, keine Karte nötig. Richte jetzt dein Auszahlungskonto ein." : "Heute zahlst du nichts. Richte jetzt dein Auszahlungskonto ein.",
    title: "Deine Testwoche läuft ✅",
    body: hallo(s) + p(`schön, dass du Tattoofin testest! Deine Testwoche läuft bis <b>${datum(testBis)}</b>. Bis dahin zahlst du nichts.`) +
      p("Am besten richtest du jetzt gleich dein Auszahlungskonto bei Stripe ein. Dann kannst du in der Testwoche schon echte Anzahlungen per Link annehmen.") +
      (ohneKarte
        ? box(`<b>Nach der Testwoche:</b><br>Willst du weitermachen, hinterlegst du vor dem ${datum(testBis)} deine Karte, mit einem Klick im Studio-Bereich. Dann kostet Tattoofin ${preisText(s)}. Ohne Provision, ${kuendbar(s)}.<br>Ohne Karte endet dein Test am ${datum(testBis)} automatisch. Es entstehen keine Kosten.`)
        : box(`<b>Nach der Testwoche:</b><br>${preisText(s)}, abgebucht von deiner hinterlegten Karte. Ohne Provision, ${kuendbar(s)}.<br>Wenn es nicht passt: Kündige vor dem ${datum(testBis)} mit einem Klick im Studio-Bereich. Dann zahlst du nichts.`)) +
      p("Zwei Tage vor dem Ende erinnern wir dich noch einmal per E-Mail.") +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Zum Studio-Bereich", ctaUrl: `${CFG.siteUrl}/app.html`,
  }),

  // Erinnerung kurz vor dem Ende der Testwoche (täglicher Job, einmal je Studio)
  testwocheEndetBald: (s, { testBis }) => mk(`Deine Testwoche endet am ${datum(testBis)}`, {
    preheader: `Danach kostet Tattoofin ${aboPreisKurz(s)} inkl. MwSt.`,
    title: "Deine Testwoche endet bald",
    body: hallo(s) + p(`deine Testwoche endet am <b>${datum(testBis)}</b>.`) +
      p(`Wenn du nichts tust, läuft Tattoofin einfach weiter. Dann buchen wir am ${datum(testBis)} ${istWoche(s) ? "die erste Woche" : "den ersten Monat"} ab: ${preisText(s)}. Danach ${istWoche(s) ? "jede Woche" : "jeden Monat"}, ${kuendbar(s)}.`) +
      box(`<b>Passt es nicht?</b><br>Kündige vor dem ${datum(testBis)} im Studio-Bereich unter „Vertrag“. Dann zahlst du nichts.`) +
      p(`Fragen oder hakt etwas beim Einrichten? Schreib uns per WhatsApp an <a href="https://wa.me/${CFG.whatsapp}" style="color:${navy};font-weight:700">0162 4502375</a>. Wir helfen dir gern.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Zum Studio-Bereich", ctaUrl: `${CFG.siteUrl}/portal.html#vertrag`,
  }),

  // Testwoche ohne Karte (25.12.2026): Erinnerung vor dem Ende (einmal je Studio, Webhook trial_will_end oder täglicher Job)
  testwocheKarteFehlt: (s, { testBis, karteUrl }) => mk(`Karte hinterlegen, sonst endet dein Test am ${datum(testBis)}`, {
    preheader: `Willst du weitermachen? Hinterlege vor dem ${datum(testBis)} deine Karte. Sonst endet der Test ohne Kosten.`,
    title: "Deine Testwoche endet bald",
    body: hallo(s) + p(`deine Testwoche endet am <b>${datum(testBis)}</b>.`) +
      p(`Willst du mit Tattoofin weitermachen? Dann hinterlege jetzt deine Karte. Abgebucht wird erst am ${datum(testBis)}: ${preisText(s)}. Ohne Provision, ${kuendbar(s)}.`) +
      box(`<b>Ohne Karte</b> endet dein Test am ${datum(testBis)} automatisch und dein Zugang wird pausiert. Es entstehen keine Kosten, du musst nichts kündigen.`) +
      p(`Fragen oder hakt etwas beim Einrichten? Schreib uns per WhatsApp an <a href="https://wa.me/${CFG.whatsapp}" style="color:${navy};font-weight:700">0162 4502375</a>. Wir helfen dir gern.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Karte hinterlegen", ctaUrl: karteUrl,
  }),

  // Karte in der Testwoche hinterlegt (25.12.2026)
  karteHinterlegt: (s, { testBis }) => mk("Deine Karte ist hinterlegt", {
    preheader: `Tattoofin läuft nach deiner Testwoche weiter. Erste Abbuchung am ${datum(testBis)}.`,
    title: "Karte hinterlegt ✅",
    body: hallo(s) + p(`danke! Deine Karte ist hinterlegt. Deine Testwoche läuft weiter bis <b>${datum(testBis)}</b>.`) +
      p(`Danach geht es mit Paket ${aboPaketName(s)} weiter: ${preisText(s)}, die erste Abbuchung am ${datum(testBis)}. Ohne Provision, ${kuendbar(s)} im Studio-Bereich.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Zum Studio-Bereich", ctaUrl: `${CFG.siteUrl}/app.html`,
  }),

  // Testwoche ohne Karte zu Ende (26.12.2026): Stripe hat das Abo beendet, keine Kosten, Zugang gesperrt (Abo-Sperre „Test beendet ohne Karte“).
  // Mit Karte geht es sofort weiter (neues Abo, Sperre endet mit der Zahlung).
  testwocheOhneKarteBeendet: (s, { weiterUrl }) => mk("Deine Testwoche ist vorbei: Zugang pausiert", {
    preheader: "Es entstehen keine Kosten. Mit Karte geht es sofort weiter.",
    title: "Zugang pausiert, mit Karte sofort weiter",
    body: hallo(s) + p("deine Testwoche bei Tattoofin ist vorbei. Weil keine Karte hinterlegt war, ist dein Zugang jetzt pausiert: Zahlungslinks, Zahlseite, Theken-QR-Code und Gutschein-Verkauf sind gesperrt. Es entstehen keine Kosten.") +
      p(`Mit Karte geht es sofort weiter, alles ist noch da: ${preisText(s)}, die erste ${aboZahlungWort(s)} gleich beim Weitermachen. Ohne Provision, ${kuendbar(s)}.`) +
      box("Geld, das deine Kunden schon bezahlt haben, wird dir wie gewohnt ausgezahlt. Erstattungen an Kunden machst du weiter in deinem Stripe-Konto.") +
      p(`Fragen? Schreib uns per WhatsApp an <a href="https://wa.me/${CFG.whatsapp}" style="color:${navy};font-weight:700">0162 4502375</a>.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Karte hinterlegen und weitermachen", ctaUrl: weiterUrl,
  }),

  rechnungVersendet: (s, { betragCent, rechnungUrl, faellig }) => mk("Deine Rechnung für das Tattoofin Setup", {
    preheader: `Rechnung über ${euro(betragCent)}, fällig am ${datum(faellig)}.`,
    title: "Deine Rechnung ist da",
    body: hallo(s) + p(`hier ist deine Rechnung über <b>${euro(betragCent)}</b> (inkl. USt.), zahlbar bis <b>${datum(faellig)}</b>. Du kannst per Überweisung oder direkt online bezahlen.`) +
      p("Sobald die Zahlung eingegangen ist, starten wir mit der Einrichtung und melden uns bei dir."),
    cta: "Rechnung ansehen & bezahlen", ctaUrl: rechnungUrl,
  }),

  connectErinnerung: (s, { connectUrl }) => mk("Noch ein Schritt: Stripe-Konto verbinden", {
    preheader: "Ohne verbundenes Konto können wir Tattoofin nicht für dich freischalten.",
    title: "Fast startklar: Stripe-Konto verbinden",
    body: hallo(s) + p("dein Tattoofin-Vertrag steht, aber das Stripe-Konto deines Studios ist noch nicht fertig eingerichtet. Ohne Konto können noch keine Zahlungen laufen.") +
      p("Das dauert ca. 10 Minuten. Halte Ausweis, Steuernummer bzw. USt-IdNr. und die Bankverbindung des Studios bereit. Wenn du Hilfe brauchst, machen wir es gern gemeinsam am Telefon."),
    cta: "Stripe-Konto verbinden", ctaUrl: connectUrl,
  }),

  kontoFreigegeben: (s) => mk("Stripe hat dein Konto freigegeben ✅", {
    preheader: "Jetzt richten wir Zahlungsarten und Branding ein.",
    title: "Dein Stripe-Konto ist freigegeben",
    body: hallo(s) + p("gute Nachrichten: Stripe hat das Konto deines Studios geprüft und freigegeben. Wir richten jetzt Zahlungsarten, Branding und den Ablauf ein und melden uns für Test und Teamschulung.")
      + (!(String(s.strasse || "").trim() && String(s.ort || "").trim()) ? p("Eins fehlt noch: Trag in deinem Studio-Bereich unter „Einrichtung“ die Adresse deiner Zahlseite ein. Erst dann sehen deine Kunden, bei welchem Studio sie bezahlen, und du kannst Zahlungslinks erstellen.") : ""),
  }),

  // studios (seit 23.11.2026): gehört die Adresse zu mehreren Studios, gilt der eine Link für alle (Wechsel oben im Dashboard)
  login: (s, { url, stunden = 24, studios = [] }) => {
    const mehrere = (studios || []).length > 1;
    const namen = mehrere ? studios.map((x) => x.firma + (x.ort ? ` (${x.ort})` : "")) : [];
    return mk(mehrere ? "Dein Login-Link für das Tattoofin-Portal (alle deine Studios)" : `Dein Login-Link für das Tattoofin-Portal (${s.firma})`, {
      preheader: "Einfach klicken, kein Passwort nötig.",
      title: "Dein Login-Link",
      body: hallo(s) + p(`hier ist dein persönlicher Link zum Studio-Portal. Er ist ${stunden} Stunden gültig, funktioniert einmal und nur für dich. Danach bleibst du 30 Tage angemeldet. Ist er abgelaufen, kannst du auf der Seite mit einem Klick einen neuen anfordern. Wenn du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren.`)
        + (mehrere ? p(`Der Link gilt für alle deine Studios: ${namen.map(esc).join(", ")}. Oben im Studio-Bereich wechselst du zwischen ihnen.`) : ""),
      cta: "Jetzt einloggen", ctaUrl: url,
    });
  },

  // ---- Tattoofin-App für Studios ----
  // Anmelde-Code (6 Ziffern) für die App. Betreff mit Code, damit er in der Mitteilung des Mail-Programms schon zu sehen ist.
  appCode: (s, { code, minuten = 10 }) => mk(`${code} ist dein Tattoofin-Code`, {
    preheader: `Gib den Code in der Tattoofin-App ein. Er gilt ${minuten} Minuten.`,
    title: "Dein Code für die Tattoofin-App",
    body: hallo(s) + p("gib diesen Code in der Tattoofin-App ein:") +
      codeBlock(code) +
      p(`Der Code gilt ${minuten} Minuten und funktioniert nur einmal.`) +
      p("Nicht angefordert? Ignoriere diese Mail. Ohne den Code kann sich niemand anmelden."),
  }),

  // Hinweis an die Hauptadresse: ein neues Gerät hat sich in der App angemeldet
  appNeuesGeraet: (s, { name, email, modell }) => mk(`Neues Gerät angemeldet: ${name}`, {
    preheader: "In der Tattoofin-App hat sich ein neues Gerät angemeldet.",
    title: "Neues Gerät in der Tattoofin-App",
    body: hallo(s) + p(`in der Tattoofin-App hat sich gerade ein neues Gerät für <b>${esc(s.firma)}</b> angemeldet:`) +
      rows([["Gerät", esc(name)], ["Modell", esc(modell)], ["Angemeldet mit", esc(email)]]) +
      p("Warst du das oder jemand aus deinem Team? Dann ist alles gut.") +
      box("Kennst du das Gerät nicht? Öffne die App oder das Dashboard und tippe auf „Auf allen Geräten abmelden“. Schreib uns danach kurz, wir helfen dir."),
    cta: "Dashboard öffnen", ctaUrl: `${CFG.siteUrl}/app.html`,
  }),

  // Code für ein NEUES Studio-Konto in der App (Adresse hat noch kein Studio). Kein Studio-Datensatz → „Hey,“ ohne Namen.
  appRegistrierCode: ({ code, minuten = 10 }) => mk(`${code} ist dein Tattoofin-Code`, {
    preheader: `Gib den Code in der Tattoofin-App ein. Er gilt ${minuten} Minuten.`,
    title: "Dein Code für die Tattoofin-App",
    body: p("Hey,") + p("gib diesen Code in der Tattoofin-App ein, um dein Studio anzulegen:") +
      codeBlock(code) +
      p(`Der Code gilt ${minuten} Minuten und funktioniert nur einmal.`) +
      p("Nicht angefordert? Ignoriere diese Mail. Ohne den Code kann niemand ein Studio mit deiner Adresse anlegen."),
  }),

  // Apple-Abo beendet (abgelaufen, erstattet, widerrufen): Zahlungslinks und Zahlseite gesperrt, Daten bleiben. Kein Web-Preis, kein Web-Link (Apple 3.1.3).
  appleAboAbgelaufen: (s, { grund }) => mk("Dein Tattoofin-Abo ist beendet", {
    preheader: "Zahlungslinks und Zahlseite sind gesperrt. Deine Daten bleiben erhalten.",
    title: grund === "erstattet" ? "Dein Abo wurde erstattet" : grund === "widerrufen" ? "Dein Abo wurde von Apple beendet" : "Dein Abo ist abgelaufen",
    body: hallo(s) + p(`Apple hat uns gemeldet, dass das Tattoofin-Abo für <b>${esc(s.firma)}</b> ${grund === "erstattet" ? "erstattet wurde" : grund === "widerrufen" ? "beendet wurde" : "abgelaufen ist"}. Deshalb sind Zahlungslinks und Zahlseite jetzt gesperrt. Bereits bezahlte Zahlungen und deine Daten bleiben erhalten.`) +
      p("Du möchtest Tattoofin weiter nutzen? Öffne die Tattoofin-App und tippe auf „Abo wieder abschließen“. Danach geht alles sofort wieder.") +
      box("Dein Stripe-Konto gehört deinem Studio und bleibt bestehen. Wenn du Tattoofin nicht mehr nutzt, entferne bitte Aufkleber und QR-Codes, die auf die Tattoofin-Zahlseite zeigen."),
  }),

  // Apple hat das Abo verlängert, obwohl das Studio bei Tattoofin gekündigt hat: Vertrag läuft bis zum Ende des bezahlten Zeitraums weiter
  appleVerlaengertTrotzKuendigung: (s, { zum }) => mk("Apple hat dein Abo verlängert", {
    preheader: `Tattoofin läuft jetzt bis ${datum(zum)}.`,
    title: "Dein Abo wurde verlängert",
    body: hallo(s) + p(`du hast Tattoofin gekündigt, aber Apple hat dein Abo trotzdem verlängert. Den bezahlten Zeitraum kannst du nutzen: Dein Vertrag läuft jetzt bis <b>${datum(zum)}</b>. Bis dahin funktionieren Zahlungslinks und Zahlseite ganz normal.`) +
      box(`<b>${APPLE_KUENDIGEN}</b>`),
  }),

  // Apple hat verlängert, obwohl das Studio „Konto kündigen und löschen“ gewählt hat: Kündigung und Löschung bleiben wie beantragt
  appleVerlaengertTrotzLoeschung: (s, { zum, loeschungAb }) => mk("Apple hat dein Abo verlängert – bitte bei Apple kündigen", {
    preheader: "Deine Kündigung und Löschung bleiben wie beantragt.",
    title: "Apple bucht noch ab",
    body: hallo(s) + p(`du hast Tattoofin gekündigt und die Löschung deines Kontos beantragt. Apple hat dein Abo trotzdem verlängert, weil es in deinem Apple-Account noch läuft.`) +
      p(`Deine Kündigung und die Löschung bleiben wie beantragt: Tattoofin läuft bis <b>${datum(zum)}</b>${loeschungAb ? `, gelöscht wird ab <b>${datum(loeschungAb)}</b>` : ""}.`) +
      box(`<b>Kündige das Abo jetzt in den Einstellungen deines Apple-Accounts unter Abos, sonst bucht Apple jeden Monat weiter ab. Die Erstattung des neuen Zeitraums beantragst du direkt bei Apple.</b>`) +
      p("Du willst Tattoofin doch behalten? Antworte einfach auf diese Mail, dann nehmen wir die Kündigung zurück."),
  }),

  // Löschanfrage aus der App: Kündigung zum Datum, danach werden die Daten gelöscht (soweit keine Aufbewahrungspflicht)
  loeschAnfrage: (s, { zum, loeschungAb }) => mk("Deine Kündigung und Löschanfrage sind eingegangen", {
    preheader: `Tattoofin läuft noch bis ${datum(zum)}.`,
    title: "Kündigung und Löschanfrage bestätigt",
    body: hallo(s) + p(`du hast in der Tattoofin-App dein Konto gekündigt und die Löschung deiner Daten angefordert. Dein Vertrag endet zum <b>${datum(zum)}</b>. Bis dahin funktionieren Zahlungslinks und Zahlseite ganz normal.`) +
      p(`Ab dem <b>${datum(loeschungAb)}</b> löschen wir deine Daten bei Tattoofin. Rechnungen und Zahlungsbelege müssen wir nach Handels- und Steuerrecht aufbewahren; die löschen wir erst nach Ablauf dieser Fristen.`) +
      (istAppAbo(s) ? box(`<b>${APPLE_KUENDIGEN}</b>`) : s.paket === "monatlich" ? p(istWoche(s) ? "Dein Wochenbetrag wird ab dem Vertragsende nicht mehr abgebucht. Bereits gezahlte Wochen werden nicht anteilig erstattet." : "Dein Monatsbetrag wird ab dem Vertragsende nicht mehr abgebucht. Bereits gezahlte Monate werden nicht anteilig erstattet.") : "") +
      box("Dein Stripe-Konto gehört deinem Studio und bleibt bestehen. Das löschst du bei Bedarf selbst bei Stripe. Bitte entferne nach dem Vertragsende Aufkleber und QR-Codes, die auf die Tattoofin-Zahlseite zeigen.") +
      p("Falls du es dir anders überlegst: Im Dashboard kannst du die Kündigung bis zum Stichtag mit einem Klick zurücknehmen. Damit ist auch die Löschanfrage zurückgenommen."),
    cta: "Kündigung zurücknehmen", ctaUrl: `${CFG.siteUrl}/portal.html#vertrag`,
  }),

  fragebogen: (s) => mk("Fragebogen erhalten. Wir legen los!", {
    preheader: "Danke! Jetzt richten wir Tattoofin für dein Studio ein.",
    title: "Fragebogen erhalten 👍",
    body: hallo(s) + p("danke für deine Angaben! Wir richten jetzt Zahlungsarten, Branding und deinen QR-Code ein. Danach machen wir eine Testzahlung mit dir und eine kurze Schulung fürs Team (ca. 30 Minuten)."),
  }),

  live: (s) => mk("🚀 Tattoofin ist live!", {
    preheader: "Ab jetzt können deine Kunden flexibel bezahlen.",
    title: "Tattoofin ist live in deinem Studio 🚀",
    body: hallo(s) + p("ab sofort kannst du im Portal Zahlungslinks erstellen und deinen Kunden zusätzliche Zahlungsoptionen anbieten, je nach Freigabe durch den Anbieter auch Ratenzahlung*.") + rows([
      ["Zahlungslink erstellen", `<a href="${CFG.siteUrl}/app.html#link">in deiner Tattoofin-App</a> (Betrag, Kunde, Projekt, fertig)`],
      ["Deine Zahlseite mit QR", `<a href="${CFG.siteUrl}/zahlen/${esc(s.slug)}">${CFG.siteUrl}/zahlen/${esc(s.slug)}</a>`],
      // Druckvorlagen haben eine Raten-Aussage: nur bei Klarna dauerhaft sichtbar (wie portal.mjs materialLinks)
      ["Studio Kit", klarnaDauerhaft(s) ? "Fensteraufkleber, Flyer und Social-Vorlagen im Portal unter „Werbung“" : null],
      s.zahlart === "geschenk" ? ["Abrechnung", "Keine Tattoofin-Gebühr. Zahlungsgebühren zahlst du direkt an Stripe."] :
      s.zahlart === "gratismonat" ? ["Abrechnung", `Gratismonat bis einschließlich ${tagDatum(s.gratismonat?.bisTag)}, danach endet er automatisch. Zahlungsgebühren zahlst du direkt an Stripe.`] :
      istAppAbo(s) ? ["Abrechnung", "Abo über deinen Apple-Account, kündbar in den Einstellungen deines Apple-Accounts. Zahlungsgebühren zahlst du direkt an Stripe."] :
      s.paket === "monatlich" ? ["Abrechnung", `${preisText(s, CFG.monatNettoAlt)}, die Rechnung kommt automatisch per E-Mail. Zahlungsgebühren zahlst du direkt an Stripe.`] :
      [s.modell === "kauf" && s.zahlart !== "geschenk" && s.paket !== "monatlich" ? "Geld-zurück-Garantie" : "Abrechnung", s.modell === "kauf" && s.zahlart !== "geschenk" && s.paket !== "monatlich" ? `bis ${datum(new Date(Date.now() + CFG.garantieTage * 864e5).toISOString())}` : `Stripe zahlt dir automatisch ${100 - provisionSatz(s)} % jeder Zahlung aus, die Rechnung über die ${provisionSatz(s)} % kommt einmal im Monat`],
    ]) + box("Wichtig fürs Team: keine Raten oder Zinsen versprechen. Einfach sagen: „Du kannst beim Bezahlen schauen, welche Zahlungsoptionen dir angeboten werden.“"),
    cta: "Zur Tattoofin-App", ctaUrl: `${CFG.siteUrl}/app.html`,
  }),

  zahlungEingegangen: (s, z) => mk(z.art === "gutschein" ? `🎁 Gutschein verkauft: ${z.gutschein?.wertCent ? "Wert " + euro(z.gutschein.wertCent) + ", bezahlt " + euro(z.betragCent) : euro(z.betragCent)} an ${z.kunde || "Kunde"}` : `💸 Zahlung eingegangen: ${euro(z.betragCent)} von ${z.kunde || "Kunde"}`, {
    preheader: `${z.beschreibung || "Tattoo-Projekt"} · ${z.zahlartText || ""}`,
    title: `Zahlung eingegangen: ${euro(z.betragCent)}`,
    body: rows([
      ["Kunde", esc(z.kunde)], ["Projekt", esc(z.beschreibung)], ["Betrag", euro(z.betragCent) + (z.gutschein?.wertCent ? " (bezahlt)" : "")],
      // Trinkgeld (App 1.2): geht ganz an das Studio, keine Provision darauf
      ["Trinkgeld", z.trinkgeldCent > 0 ? euro(z.trinkgeldCent) + " (geht ganz an dich)" : ""],
      ["Gutscheinwert", z.gutschein?.wertCent ? euro(z.gutschein.wertCent) + " bis " + datum(z.gutschein.bonusBis) + ", danach " + euro(z.betragCent) : ""],
      ["Gutschein-Code", z.gutschein?.code ? esc(z.gutschein.code) + (z.gutschein.empfaenger ? " (für " + esc(z.gutschein.empfaenger) + ")" : "") + ", gültig bis " + datum(z.gutschein.gueltigBis) : ""],
      ["Zahlungsart", esc(z.zahlartText || z.zahlart || "")],
      ["Tattoofin " + provisionSatz(s) + " % (alles inklusive)", istProv(z) ? euro(z.gebuehrBruttoCent) : ""],
      ["Auszahlung an dich", istProv(z) ? "<b>" + euro(z.betragCent + (z.trinkgeldCent || 0) - z.gebuehrBruttoCent) + "</b>" : ""],
    ]) + p(istProv(z)
      ? "Stripe zahlt den Betrag auf dein Bankkonto aus. Bei neuen Konten dauert das 7 Tage ab der Zahlung, danach in der Regel wenige Werktage." + verfuegbarSatz(z) + " Weitere Gebühren fallen für dich nicht an: Die Kosten des Zahlungsanbieters sind in den " + provisionSatz(s) + " % enthalten."
      : "Die Auszahlung auf dein Konto übernimmt Stripe nach deinem Auszahlungsplan. Bei neuen Konten dauert das 7 Tage ab der Zahlung, danach in der Regel wenige Werktage." + verfuegbarSatz(z) + " Gebühren des Zahlungsanbieters siehst du im Stripe-Dashboard."),
    cta: "In der App ansehen", ctaUrl: `${CFG.siteUrl}/app.html#zahlungen`,
  }),

  leistungBestaetigt: (s, z) => mk(`✍️ Leistungsbestätigung von ${z.leistung?.name || z.kunde || "Kunde"}`, {
    preheader: `${z.beschreibung || "Tattoo-Projekt"} · ${euro(z.betragCent)}`,
    title: "Dein Kunde hat die Sitzung bestätigt",
    body: hallo(s) + p(`<b>${esc(z.leistung?.name || z.kunde || "Dein Kunde")}</b> hat bestätigt, dass die Sitzung (${esc(z.beschreibung || "Tattoo-Projekt")}) am ${datum((z.leistung?.datum || "") + "T12:00:00Z")} stattgefunden hat${z.leistung?.hatFoto ? ", mit Foto" : ""}.`) +
      p("Die Bestätigung liegt in deiner Tattoofin-App bei der Zahlung. Dort kannst du sie jederzeit als PDF speichern, zum Beispiel falls es später eine Rückbuchung gibt."),
    cta: "In der App ansehen", ctaUrl: `${CFG.siteUrl}/app.html#zahlungen`,
  }),

  zahlungKunde: (s, z) => mk(`Danke für deine Zahlung bei ${s.firma}`, {
    preheader: `${euro(z.betragCent)} für ${z.beschreibung || "dein Tattoo-Projekt"}`,
    title: `Danke, ${esc(z.kunde || "")}! Deine Zahlung ist da.`,
    body: p(`${esc(s.firma)} hat deine ${z.art === "anzahlung" ? "Anzahlung" : "Zahlung"} über <b>${euro(z.betragCent)}</b> für <b>${esc(z.beschreibung || "dein Tattoo-Projekt")}</b> erhalten.`) +
      (z.art === "anzahlung" ? p(z.restCent ? `Die Anzahlung wird mit dem Preis deines Tattoos verrechnet. Den Rest von <b>${euro(z.restCent)}</b> zahlst du direkt im Studio.` : "Die Anzahlung wird mit dem Preis deines Tattoos verrechnet. Den Rest zahlst du direkt im Studio.") : "") +
      p("Den Beleg des Zahlungsanbieters bekommst du separat. Bei Fragen zu Termin oder Projekt meld dich direkt beim Studio.") +
      // Klarna-Satz nur, wenn wirklich mit Klarna bezahlt wurde; nur der Name, ohne Raten-Aussage (dann braucht er keinen Warnsatz)
      (z.zahlart === "klarna" ? p("Du hast mit Klarna bezahlt. Fragen zu deiner Klarna-Zahlung klärst du direkt mit Klarna.") : p("Fragen zur Zahlung klärst du mit dem Studio.")),
    footerNote: `Diese E-Mail wurde im Auftrag von ${esc(s.firma)} über Tattoofin versendet.`,
    kunde: true,
  }),

  // Gutschein an den Käufer (PDF hängt an, Link zur Online-Ansicht als Rückfall)
  gutscheinKaeufer: (s, z, { url, bonus = "", shop = null }) => {
    const g = z.gutschein || {};
    const wert = Number(g.wertCent) || z.betragCent;
    const adr = [s.strasse, [s.plz, s.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const art = g.aktion ? `Aktions-Gutschein Nr. ${g.aktion.nr}` : "Tattoo-Gutschein";
    const verkaeufer = shop?.anbieter?.name || s.firma;
    return mk(`Dein Gutschein von ${s.firma} über ${euro(wert)}`, {
      preheader: `Code ${g.code} · ${bonus ? "voller Wert bis " + datum(g.bonusBis) : "gültig bis " + datum(g.gueltigBis)}`,
      title: `Dein Gutschein ist da 🎁`,
      body: p(`Hi ${esc((z.kunde || "").split(" ")[0])}, danke für deinen Einkauf! Hier ist dein Tattoo-Gutschein von <b>${esc(s.firma)}</b>${g.empfaenger ? ` für <b>${esc(g.empfaenger)}</b>` : ""}.`) +
        `<div style="border:2px dashed ${shop?.marke ? "#C8A35A" : "#f5d77a"};background:${shop?.marke ? "#0B0B0B" : "#fff5d6"};border-radius:12px;padding:16px 18px;margin:0 0 16px;text-align:center">
<div style="font-size:30px;font-weight:800;color:${shop?.marke ? "#E8CD92" : navy}">${euro(wert)}</div>
<div style="color:${shop?.marke ? "#B3AB9C" : "#5b6370"};font-size:13px;margin:4px 0 10px">${art}</div>
<div style="font:700 20px/1.3 'Courier New',monospace;letter-spacing:1px;color:${shop?.marke ? "#F4EFE6" : navy}">${esc(g.code)}</div>
${g.nachricht ? `<div style="font-style:italic;color:#5b6370;margin-top:10px">„${esc(g.nachricht)}“</div>` : ""}</div>` +
        (bonus ? `<div style="background:${shop?.marke ? "#f6efe0" : "#fff5d6"};border:1px solid ${shop?.marke ? "#C8A35A" : "#f5d77a"};border-radius:10px;padding:12px 14px;margin:0 0 14px"><b>So lange gilt dein Gutschein:</b> ${esc(bonus)}</div>` : "") +
        rows([["Ausgestellt am", datum(g.ausgestelltAm)],
          ...(bonus ? [["Gutscheinwert", euro(wert) + " bis " + datum(g.bonusBis)], ["Bezahlt", euro(g.bezahltCent || z.betragCent)], ["Danach einlösbar", euro(g.bezahltCent || z.betragCent) + " bis " + datum(g.gueltigBis)]]
            : [["Gültig bis", datum(g.gueltigBis)]]),
          ["Einlösbar bei", esc(s.firma) + (adr ? "<br>" + esc(adr) : "")]]) +
        p("Den Gutschein zum Ausdrucken oder Weiterschicken findest du als PDF im Anhang. Bitte den Code beim Termin angeben.") +
        (shop ? `<div style="border-top:1px solid #e6e3dc;margin:18px 0 0;padding-top:12px;font-size:12px;color:#5b6370">
<p style="margin:0 0 8px"><b>Gutscheinbedingungen</b></p>${shop.bedingungen.map((x) => `<p style="margin:0 0 6px">${esc(x)}</p>`).join("")}
<p style="margin:12px 0 8px"><b>${esc(shop.widerruf.titel)}</b></p>${shop.widerruf.text.map((x) => `<p style="margin:0 0 6px">${esc(x)}</p>`).join("")}
<p style="margin:0 0 6px">${esc(shop.widerruf.formular)}</p>
${shop.anbieter ? `<p style="margin:12px 0 0"><b>Verkäufer:</b> ${esc([shop.anbieter.name, shop.anbieter.rechtsform, shop.anbieter.vertreten, shop.anbieter.strasse, [shop.anbieter.plz, shop.anbieter.ort].filter(Boolean).join(" "), shop.anbieter.email, shop.anbieter.telefon, shop.anbieter.register, shop.anbieter.ustid].filter(Boolean).join(" · "))}</p>` : ""}</div>` : ""),
      cta: "Gutschein online ansehen", ctaUrl: url,
      footerNote: `Der Gutschein wurde von ${esc(verkaeufer)} ausgestellt und über Tattoofin verkauft. Fragen zum Termin klärst du direkt mit dem Studio.`,
      kunde: true,
      ...(shop?.marke ? { marke: shop.marke } : {}),
    });
  },

  // Info ans Studio: Kunde hat es mit Klarna versucht, Klarna hat (diesmal) nicht zugestimmt
  klarnaAbgelehnt: (s, z) => mk(`Klarna hat bei ${z.kunde || "deinem Kunden"} nicht zugestimmt`, {
    preheader: `${euro(z.betragCent)} · ${z.beschreibung || "Tattoo-Projekt"}`,
    title: "Klarna hat nicht zugestimmt",
    body: hallo(s) + p(`<b>${esc(z.kunde || "Dein Kunde")}</b> wollte ${euro(z.betragCent)} (${esc(z.beschreibung || "Tattoo-Projekt")}) mit Klarna bezahlen. Klarna hat die Zahlung nicht bestätigt. Das entscheidet allein Klarna, die Gründe nennt Klarna weder uns noch dir.`) +
      p("Dein Kunde sieht auf der Zahlseite jetzt diese Möglichkeit: mit Karte zahlen" + (s.ausweichAnzahlung?.an ? ` oder eine Anzahlung von ${s.ausweichAnzahlung.prozent} % per Karte und den Rest direkt bei dir im Studio` : "") + ".") +
      p("Tipp: Frag kurz nach, ob alles geklappt hat. Es ist noch nichts bezahlt."),
    cta: "Zahlung in der App ansehen", ctaUrl: `${CFG.siteUrl}/app.html#zahlung/${z.id}`,
  }),

  rueckbuchung: (s, z) => {
    const plattform = istProv(z);
    const direkt = z.abwicklung === "direkt";
    const bis = z.rueckbuchung?.faelligBis ? `, spätestens bis <b>${datum(z.rueckbuchung.faelligBis)}</b>` : "";
    const belege = "unterschriebene Einverständniserklärung, Terminbestätigung bzw. akzeptierte Anzahlungsbedingungen, Chatverlauf, Foto vom fertigen Tattoo (ohne Gesicht), Rechnung";
    return mk(`⚠️ Rückbuchung: ${euro(z.betragCent)} von ${z.kunde || "Kunde"}`, {
      preheader: plattform ? "Bitte schick uns die Belege." : "Bitte Belege bei Stripe einreichen.",
      title: z.rueckbuchung?.anfrage ? "Ein Kunde hat eine Zahlung reklamiert" : "Ein Kunde hat eine Zahlung zurückgebucht",
      body: hallo(s) + p(`für die Zahlung von <b>${esc(z.kunde || "Kunde")}</b> über <b>${euro(z.betragCent)}</b> (${esc(z.beschreibung || "Tattoo-Projekt")}${z.art === "anzahlung" ? ", Anzahlung" : ""}) wurde eine Rückbuchung bzw. Reklamation eröffnet. Grund laut Bank/Anbieter: <b>${esc(z.rueckbuchung?.grund || "nicht angegeben")}</b>.`) +
        (plattform
          ? box(`<b>Was du jetzt tun solltest:</b> Antworte auf diese E-Mail oder schick uns per WhatsApp die Belege${bis}: ${belege}. Wir reichen sie für dich bei Stripe ein.`) +
            p(direkt
              ? "Solange der Fall offen ist, bucht Stripe den streitigen Betrag von deinem Studio-Konto ab. Wird zu deinen Gunsten entschieden, bekommst du ihn zurück. Geht der Fall verloren, verlangen wir für diese Zahlung keine Provision."
              : `Solange der Fall offen ist, holt Stripe den Betrag abzüglich der Tattoofin-Provision plus ${euro(CFG.ruecklastGebuehrCent)} Rückbuchungsgebühr von deinem Studio-Konto zurück. Wird zu deinen Gunsten entschieden, bekommst du alles zurück. Geht der Fall verloren, verlangen wir für diese Zahlung keine Provision.`)
          : box(`<b>Was du jetzt tun solltest:</b> Im Stripe-Dashboard unter „Zahlungen → Angefochten“ Belege einreichen${bis}: ${belege}.`)),
      cta: plattform ? "Belege per WhatsApp schicken" : "Zum Stripe-Dashboard",
      ctaUrl: plattform ? `https://wa.me/${CFG.whatsapp}` : "https://dashboard.stripe.com/disputes",
    });
  },

  rueckbuchungEntschieden: (s, z) => {
    const st = z.rueckbuchung?.status;
    const gewonnen = st === "won" || st === "warning_closed";
    return mk(gewonnen ? `✅ Rückbuchung erledigt: ${euro(z.betragCent)} von ${z.kunde || "Kunde"}` : `Rückbuchung entschieden: ${euro(z.betragCent)} von ${z.kunde || "Kunde"}`, {
      title: gewonnen ? "Der Fall ist zu deinen Gunsten erledigt" : st === "lost" ? "Die Rückbuchung ging leider verloren" : "Der Rückbuchungsfall ist abgeschlossen",
      body: hallo(s) + (gewonnen
        ? p(`die Reklamation zur Zahlung von <b>${esc(z.kunde || "Kunde")}</b> über <b>${euro(z.betragCent)}</b> ist erledigt. ${z.rueckbuchung?.zurueckgeholtCent ? `Die zurückgeholten <b>${euro(z.rueckbuchung.zurueckgeholtCent)}</b> überweist Stripe wieder auf dein Studio-Konto.` : "Das Geld bleibt bei dir."}`)
        : st === "lost"
          ? p(`die Bank bzw. der Zahlungsanbieter hat die Rückbuchung zur Zahlung von <b>${esc(z.kunde || "Kunde")}</b> über <b>${euro(z.betragCent)}</b> zugunsten des Kunden entschieden. Der Betrag geht an den Kunden zurück.`) +
            (istProv(z) ? p("Für diese Zahlung verlangen wir keine Provision. Tipp für die Zukunft: Anzahlungsbedingungen und Einverständniserklärung immer unterschreiben bzw. bestätigen lassen, das sind die stärksten Belege.") : "")
          : p(`der Rückbuchungsfall zur Zahlung von <b>${esc(z.kunde || "Kunde")}</b> ist abgeschlossen (Status: ${esc(st || "")}).`)),
      cta: "In der App ansehen", ctaUrl: `${CFG.siteUrl}/app.html#zahlungen`,
    });
  },

  erstattung: (s, z, { betragCent, provisionZurueckCent }) => mk(`Erstattung an ${z.kunde || "Kunde"}: ${euro(betragCent)}`, {
    title: "Erstattung ausgelöst",
    body: hallo(s) + p(`du hast <b>${euro(betragCent)}</b> an <b>${esc(z.kunde || "Kunde")}</b> erstattet (${esc(z.beschreibung || "Tattoo-Projekt")}). Der Kunde bekommt das Geld über die ursprüngliche Zahlungsart zurück, meist innerhalb von 5 bis 10 Werktagen.`) +
      p(`Der Betrag wird von deinem Studio-Konto bei Stripe zurückgeholt. Die Tattoofin-Provision bekommst du anteilig zurück (${provisionZurueckCent != null ? euro(provisionZurueckCent) : "wird gleich verrechnet"}), abzüglich der Gebühr des Zahlungsanbieters, die bei Erstattungen nicht zurückkommt.`),
    cta: "In der App ansehen", ctaUrl: `${CFG.siteUrl}/app.html#zahlungen`,
  }),

  monatsabrechnung: (s, ab, { rechnungUrl }) => mk(`Deine Tattoofin-Abrechnung ${monatName(ab.monat)}`, {
    preheader: ab.provisionBruttoCent ? `${ab.positionen.length} Zahlungen · ${euro(ab.umsatzCent)} · Auszahlung ${euro(ab.auszahlungCent ?? ab.umsatzCent - ab.provisionBruttoCent)}` : "Diesen Monat fällt keine Provision an.",
    title: `Abrechnung ${monatName(ab.monat)}`,
    body: hallo(s) + (ab.provisionBruttoCent
      ? p(`im ${monatName(ab.monat)} haben deine Kunden <b>${ab.positionen.length} Zahlung${ab.positionen.length === 1 ? "" : "en"}</b> über Tattoofin geleistet, zusammen <b>${euro(ab.umsatzCent)}</b>. 🖤`) +
        rows([
          ["Zahlungen deiner Kunden", euro(ab.umsatzCent)],
          ["Tattoofin " + provisionSatz(s) + " % (alles inklusive)", euro(ab.provisionBruttoCent)],
          ["davon netto", euro(ab.provisionNettoCent)],
          ["davon USt. " + CFG.ustProzent + " %", euro(ab.provisionBruttoCent - ab.provisionNettoCent)],
          ["An dich ausgezahlt", "<b>" + euro(ab.auszahlungCent ?? ab.umsatzCent - ab.provisionBruttoCent) + "</b>"],
        ]) + p(`Die Provision wurde bei jeder Zahlung automatisch einbehalten, Stripe hat dir den Rest ausgezahlt. Du musst nichts überweisen. In den ${provisionSatz(s)} % sind die Gebühren der Zahlungsanbieter schon enthalten. Die Rechnung ist für deine Buchhaltung (Vorsteuer).`)
      : p(`im ${monatName(ab.monat)} liefen keine Zahlungen über Tattoofin. Es fällt keine Provision an.`)),
    cta: ab.provisionBruttoCent && rechnungUrl ? "Rechnung ansehen" : "Zum Portal", ctaUrl: ab.provisionBruttoCent && rechnungUrl ? rechnungUrl : `${CFG.siteUrl}/portal.html#abrechnungen`,
  }),

  // gesperrt: Abo-Sperre ist aktiv (30.11.2026) → ein Satz dazu, was gesperrt ist und dass es nach dem Bezahlen von selbst wieder angeht
  // sperrAb: Sperre nur angekündigt (Ankündigungsfrist, config.aboSperrFristTage) → Datum, ab dem gesperrt wird, falls bis dahin nicht bezahlt
  zahlungFehlgeschlagen: (s, { betragCent, rechnungUrl, gesperrt = false, sperrAb = null }) => mk("Zahlung fehlgeschlagen: bitte kurz prüfen", {
    preheader: "Wir konnten den Betrag nicht einziehen.",
    title: "Die Zahlung hat nicht geklappt",
    body: hallo(s) + p(`leider konnten wir <b>${euro(betragCent)}</b> nicht einziehen. Bitte bezahl die Rechnung über den Button. Bei Fragen melde dich gern.`) +
      (gesperrt ? p(`Bis die Zahlung da ist, sind ${SPERR_UMFANG} gesperrt. Sobald bezahlt ist, geht alles von selbst wieder an. In der Tattoofin-App meldest du dich danach einmal neu an. ${SPERR_AUSZAHLUNG}`)
        : sperrAb ? p(`Wichtig: Ist die Zahlung bis einschließlich <b>${datum(aboSperrLetzterTag(sperrAb))}</b> nicht da, sperren wir ab dem <b>${datum(sperrAb)}</b> ${SPERR_UMFANG}. Sobald bezahlt ist, geht alles von selbst wieder an. ${SPERR_AUSZAHLUNG}`) : ""),
    cta: "Jetzt bezahlen", ctaUrl: rechnungUrl || `${CFG.siteUrl}/portal.html`,
  }),

  // Abo-Sperre angekündigt (Ankündigungsfrist, z. B. Bestand oder Abo überfällig ohne eigene Fehlschlag-Mail). beendet: Abo ist schon beendet.
  sperreAngekuendigt: (s, { ab, rechnungUrl = "", betragCent = null, beendet = false }) => mk(`Wichtig: Dein Tattoofin-Zugang wird am ${datum(ab)} gesperrt`, {
    preheader: "Dein Tattoofin-Abo ist nicht bezahlt.",
    title: "Dein Abo ist nicht bezahlt",
    body: hallo(s) + p(beendet
      ? "dein Tattoofin-Abo wurde beendet, weil die Zahlung nicht geklappt hat."
      : `für dein Tattoofin-Abo ist eine Zahlung offen${Number.isFinite(betragCent) && betragCent > 0 ? ` (<b>${euro(betragCent)}</b>)` : ""}.`) +
      p(`Ist das bis einschließlich <b>${datum(aboSperrLetzterTag(ab))}</b> nicht geklärt, sperren wir ab dem <b>${datum(ab)}</b> ${SPERR_UMFANG}. ${SPERR_AUSZAHLUNG}`) +
      p(beendet ? `Schreib uns einfach an ${esc(CFG.email)}, dann klären wir das zusammen.` : "Sobald bezahlt ist, ist alles erledigt."),
    cta: beendet ? "Uns schreiben" : "Jetzt bezahlen", ctaUrl: beendet ? `mailto:${CFG.email}` : rechnungUrl || `${CFG.siteUrl}/portal.html`,
  }),

  // Abo-Sperre sofort aktiv (Vertrag ab 2026-12g § 5 Abs. 3: Information in Textform), wenn keine Mail „Zahlung fehlgeschlagen“ dazu kommt
  // (z. B. Abo überfällig, Abo unbezahlt beendet, täglicher Abgleich). Gleicher Wortlaut wie im Dashboard (public/js/common.js).
  sperreAktiv: (s, { rechnungUrl = "", betragCent = null, beendet = false }) => mk("Wichtig: Dein Tattoofin-Zugang ist gesperrt", {
    preheader: "Dein Tattoofin-Abo ist nicht bezahlt.",
    title: "Dein Abo ist nicht bezahlt",
    body: hallo(s) + (beendet
      ? p(`dein Tattoofin-Abo wurde beendet, weil die Zahlung nicht geklappt hat. Darum sind ${SPERR_UMFANG} gesperrt. ${SPERR_AUSZAHLUNG}`) +
        p(`Schreib uns einfach an ${esc(CFG.email)}, dann klären wir das zusammen und schalten dich wieder frei.`)
      : p(`für dein Tattoofin-Abo ist eine Zahlung offen${Number.isFinite(betragCent) && betragCent > 0 ? ` (<b>${euro(betragCent)}</b>)` : ""}.`) +
        p(`Bis die Zahlung da ist, sind ${SPERR_UMFANG} gesperrt. Sobald bezahlt ist, geht alles von selbst wieder an. In der Tattoofin-App meldest du dich danach einmal neu an. ${SPERR_AUSZAHLUNG}`)),
    cta: beendet ? "Uns schreiben" : "Jetzt bezahlen", ctaUrl: beendet ? `mailto:${CFG.email}` : rechnungUrl || `${CFG.siteUrl}/portal.html`,
  }),

  // Altstudios: Angebot fester Monatspreis. Geht nur nach Freigabe raus (Admin: senden:true).
  umstellungAngebot: (s, { monatNetto, antwortBis, loginUrl }) => mk("Eine Änderung bei Klarna ab 20.11. und ein Angebot für dich", {
    preheader: `Danke, dass du von Anfang an dabei bist. Dein Preis: ${euro(monatNetto)} netto im Monat, keine Provision mehr.`,
    title: "Danke, dass du dabei bist",
    body: hallo(s) + p("schön, dass du Tattoofin nutzt. Heute melden wir uns wegen einer Änderung, die dein Studio betrifft, und weil wir dir dafür ein gutes Angebot machen möchten.") +
      p("<b>Was sich ändert:</b> Am 20.11.2026 tritt ein neues Gesetz in Kraft. Ratenzahlung und späteres Bezahlen über Klarna gelten dann als Kredit. In deinem jetzigen Paket läuft das Geld deiner Kunden über unser Konto bei Stripe, und wir bekommen 10 % von jeder Zahlung. Deshalb bieten wir Klarna in diesem Modell ab dem 20.11. nicht mehr an. Karte, Apple Pay und Google Pay laufen weiter.") +
      p(`<b>Unser Angebot an dich:</b> Du wechselst auf dein eigenes Stripe-Konto. Dann bleibt Klarna möglich, soweit Klarna es freigibt, und das Geld läuft auf dein eigenes Konto. Statt 10 % zahlst du <b>${euro(monatNetto)} netto im Monat</b>. Neue Studios zahlen ${aboPreisText(NEU(), { netto: false, rund: false })}, du als Bestandskunde bekommst deinen eigenen festen Monatspreis. Dazu kommen die Zahlungsgebühren, die du direkt an Stripe zahlst (je nach Zahlart ca. 1,5–3 %). Du kannst monatlich kündigen.`) +
      p("<b>So geht's:</b> Im Studio-Bereich das Angebot bestätigen, den ersten Monat zahlen und dein neues Stripe-Konto einrichten, das dauert etwa 10 Minuten. Klarna schaltest du danach selbst in deinem Stripe-Konto ein. Stripe prüft das neue Konto meist in 1 bis 3 Werktagen. Bis zur Freigabe kannst du keine neuen Zahlungslinks nutzen, nimm dir dafür also am besten einen ruhigen Tag.") +
      box(`Wenn es für dich passt, entscheide dich bitte bis zum ${antwortBis.split("-").reverse().join(".")}, damit dein neues Konto zum 20.11. fertig ist. Wenn du nicht wechseln möchtest, ist das völlig in Ordnung. Dein Vertrag läuft dann erst einmal ohne Klarna weiter, und wir beenden ihn später mit der vertraglichen Frist, weil wir das alte Modell nicht fortführen. Dazu bekommst du vorher noch eine eigene Nachricht.`) +
      p("<b>Noch ein Hinweis zu deiner Werbung:</b> Wenn du nach dem Wechsel mit Raten wirbst, muss ab dem 20.11. direkt daneben stehen: <b>Achtung! Kreditaufnahme kostet Geld.</b> Das gilt auch für Instagram, Flyer und alles, was du ausdruckst. Wenn du nicht wechselst, nimm die Raten-Werbung bitte bis dahin heraus.") +
      p("Wenn du Fragen hast, antworte einfach auf diese Mail, wir helfen dir gern.<br><br>Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Angebot ansehen", ctaUrl: loginUrl,
  }),

  // Zweite Mail an die Altstudios (Domenic 17.11.2026): kurz, ehrlich, mit Knopf direkt zum Upgrade (Login-Link → Portal-Start mit Angebot).
  // Grund wie in der Rechtsprüfung belegt (Gesetz zur Umsetzung der Richtlinie (EU) 2023/2225, BGBl. 2026 I Nr. 139, ab 20.11.2026).
  // zugestimmtAm: Studio hat dem Angebot schon zugestimmt (z. B. Sonderpreis Antisocial), nur die erste Zahlung fehlt → eigene Fassung,
  // ohne Vergleich mit dem Preis für neue Studios, Knopf führt direkt zur Zahlung (Portal: nurZahlen).
  umstellungUpgrade: (s, { monatNetto, loginUrl, zugestimmtAm = null }) => {
    const knopf = `<p style="margin:4px 0 22px"><a href="${esc(loginUrl)}" style="background:${gelb};color:${navy};text-decoration:none;font-weight:700;padding:13px 22px;border-radius:99px;display:inline-block">Jetzt upgraden</a></p>`;
    const grund = p("<b>Warum sich etwas ändert:</b> Am 20.11.2026 tritt ein neues Gesetz zu Verbraucherkrediten in Kraft. Ratenzahlung und späteres Bezahlen über Klarna gelten dann als Kredit. In deinem jetzigen Paket läuft das Geld deiner Kunden über unser Konto bei Stripe, und wir bekommen 10 % von jeder Zahlung. Damit könnten wir ab dann als Vermittler von Krediten gelten, und dafür bräuchten wir eine eigene Erlaubnis. Deshalb führen wir das Modell mit Provision nicht weiter.");
    const preis = [[zugestimmtAm ? "Dein Sonderpreis" : "Dein Bestandskunden-Preis", `<b>${euro(brutto(monatNetto))} im Monat</b> inkl. 19 % USt. (${euro(monatNetto)} netto)`]];
    if (!zugestimmtAm) preis.push(["Neue Studios zahlen", aboPreisText(NEU(), { netto: false, rund: false })]);
    preis.push(["Provision", "keine mehr"], ["Dazu", "nur die Gebühren von Stripe je Zahlung, direkt an Stripe"], ["Laufzeit", "monatlich kündbar"]);
    const ohne = box("<b>Ohne Upgrade ab dem 20.11.:</b> Zahlungslinks und Zahlseite laufen erst einmal weiter, aber nur noch mit Karte, Apple Pay und Google Pay, ohne Klarna. Das alte Modell beenden wir später mit der vertraglichen Frist. Dazu bekommst du vorher eine eigene Nachricht.");
    const werbung = p("<b>Wichtig für deine Werbung:</b> Wenn du nach dem Upgrade mit Raten wirbst, muss ab dem 20.11. direkt daneben stehen: <b>Achtung! Kreditaufnahme kostet Geld.</b> Ohne Upgrade nimm die Raten-Werbung bitte bis dahin heraus.");
    // Domenic 17.11.2026: Hinweis auf die App, ohne Datum und ohne Versprechen (Apple hat 1.0 noch nicht freigegeben).
    // „im Preis enthalten“ ist belegt: Die App-Anmeldung nimmt jedes aktive Studio (app-code.mjs aktiveStudios), ein Apple-Abo braucht nur,
    // wer sich NEU in der App anmeldet; Website „Die App bekommst du nach der Anmeldung von uns“.
    const app = p("<b>Übrigens:</b> Wir arbeiten gerade an einer iPhone-App für Tattoofin, damit du Zahlungslinks noch schneller vom Handy aus verschickst. Sie ist in deinem Preis enthalten, du meldest dich dort mit deinem bisherigen Zugang an.");
    const gruss = app + p("Viele Grüße<br>Dein Tattoofin-Team");
    if (zugestimmtAm) return mk("Ab 20.11. ohne Provision: nur noch die erste Zahlung zu deinem Sonderpreis", {
      preheader: `Danke für deine Zustimmung. Dein Sonderpreis: ${euro(brutto(monatNetto))} im Monat inkl. USt., keine Provision. Es fehlt nur noch die erste Zahlung.`,
      title: "Dein Upgrade für den 20.11.",
      body: hallo(s) + p(`danke, dass du unserem Angebot am ${datum(zugestimmtAm)} schon zugestimmt hast. Damit dein Studio ab dem 20.11. ohne Provision läuft, fehlt nur noch die erste Monatszahlung.`) +
        grund + rows(preis) + knopf +
        p("<b>Was das Upgrade bringt:</b> Das Geld deiner Kunden läuft direkt auf dein eigenes Stripe-Konto, und Klarna bleibt möglich, soweit Klarna es für dein Studio freigibt.") +
        p(`<b>So geht's:</b> Knopf drücken, die erste Monatszahlung über ${euro(brutto(monatNetto))} bezahlen und dein eigenes Stripe-Konto einrichten. Bis Stripe dein neues Konto freigegeben hat, kannst du keine neuen Zahlungslinks verschicken. Mach es am besten an einem ruhigen Tag.`) +
        ohne + werbung + gruss,
      cta: "Jetzt upgraden", ctaUrl: loginUrl,
    });
    return mk("Ab 20.11. ohne Provision: dein Bestandskunden-Preis zum Upgraden", {
      preheader: `Dein Preis als Bestandskunde: ${euro(brutto(monatNetto))} im Monat inkl. USt., keine Provision. Upgrade mit einem Klick.`,
      title: "Dein Upgrade für den 20.11.",
      body: hallo(s) + p("wir haben dir am 2. November geschrieben, heute noch einmal kurz und mit einem direkten Knopf.") +
        grund + rows(preis) + knopf +
        p("<b>Was das Upgrade bringt:</b> Das Geld deiner Kunden läuft direkt auf dein eigenes Stripe-Konto, und Klarna bleibt möglich, soweit Klarna es für dein Studio freigibt.") +
        p("<b>So geht's:</b> Knopf drücken, im Studio-Bereich zustimmen, den ersten Monat bezahlen und dein eigenes Stripe-Konto einrichten. Bis Stripe dein neues Konto freigegeben hat, kannst du keine neuen Zahlungslinks verschicken. Mach es am besten an einem ruhigen Tag.") +
        ohne + werbung + gruss,
      cta: "Jetzt upgraden", ctaUrl: loginUrl,
    });
  },

  umstellungBestaetigt: (s, { loginUrl }) => mk("Dein Wechsel ist bestätigt: jetzt noch das Stripe-Konto", {
    preheader: "Noch ca. 10 Minuten, dann ist alles fertig.",
    title: "Danke! Noch ein Schritt.",
    body: hallo(s) + p(`dein neuer Preis gilt: ${euro(s.monatNetto)} netto im Monat, keine Provision. Richte jetzt dein eigenes Stripe-Konto ein. Sobald Stripe es freigegeben hat, funktionieren deine Zahlungslinks und deine Zahlseite wieder, mit derselben Adresse und demselben QR-Code.`) +
      p("Möchtest du deinen Kunden weiter Klarna anbieten? Dann schalte es danach selbst in deinem Stripe-Konto ein (Einstellungen → Zahlungsmethoden). Das entscheidest allein du.") +
      box("Dein altes Auszahlungskonto bleibt bestehen: Stripe zahlt noch offene Beträge von dort aus. Erstattungen und Rückbuchungen zu alten Zahlungen laufen weiter über Tattoofin."),
    cta: "Stripe-Konto einrichten", ctaUrl: loginUrl,
  }),

  anbieterKuendigung: (s, { zum }) => mk("Kündigung deines Tattoofin-Vertrags (Paket Risikofrei)", {
    preheader: `Dein Vertrag endet am ${datum(zum)}.`,
    title: "Kündigung zum " + datum(zum),
    body: hallo(s) + p(`hiermit kündigen wir deinen Tattoofin-Vertrag im Paket Risikofrei ordentlich zum <b>${datum(zum)}</b>. Der Grund ist das neue Verbraucherkreditrecht: Wir führen das Modell mit Provision und Zahlung über unser Konto nicht weiter.`) +
      p("Bis dahin funktionieren Zahlungslinks und Zahlseite wie bisher, aber ohne Klarna. Offene Auszahlungen bekommst du auch nach dem Ende von Stripe, abzüglich späterer Rückbuchungen.") +
      p(`Du möchtest Tattoofin weiter nutzen? Das geht jederzeit bis zum Vertragsende mit eigenem Stripe-Konto. Antworte einfach auf diese Mail.`),
  }),

  kuendigung: (s, { zum }) => mk("Deine Kündigung ist eingegangen", {
    preheader: `Tattoofin läuft noch bis ${datum(zum)}.`,
    title: "Schade, aber verstanden. Kündigung bestätigt.",
    body: hallo(s) + p(`wir bestätigen deine Kündigung zum <b>${datum(zum)}</b>. Bis dahin funktionieren Zahlungslinks und Zahlseite ganz normal.`) +
      (istAppAbo(s) ? box(`<b>${APPLE_KUENDIGEN}</b>`)
        : s.paket === "monatlich" && s.testBis && !s.bezahltAm && Date.parse(zum) <= Date.parse(s.testBis) + 3600e3 ? box("<b>Du hast in der Testwoche gekündigt.</b> Es wird nichts abgebucht.")
        : s.paket === "monatlich" ? p(istWoche(s) ? "Dein Wochenbetrag wird ab dann nicht mehr abgebucht. Bereits gezahlte Wochen werden nicht anteilig erstattet." : "Dein Monatsbetrag wird ab dann nicht mehr abgebucht. Bereits gezahlte Monate werden nicht anteilig erstattet.") : "") +
      box(s.modell === "provision" ? "Offene Auszahlungen bekommst du auch nach dem Ende, abzüglich späterer Rückbuchungen. Bitte entferne nach dem Vertragsende Aufkleber und QR-Codes, die auf die Tattoofin-Zahlseite zeigen." : "Dein Stripe-Konto gehört deinem Studio und bleibt bestehen. Nach Vertragsende trennen wir nur die Verbindung zu Tattoofin. Bitte entferne dann Aufkleber und QR-Codes, die auf die Tattoofin-Zahlseite zeigen.") +
      p("Falls du es dir anders überlegst: Im Portal kannst du die Kündigung bis zum Stichtag mit einem Klick zurücknehmen."),
    cta: "Kündigung zurücknehmen", ctaUrl: `${CFG.siteUrl}/portal.html#vertrag`,
  }),

  kuendigungZurueck: (s) => mk("Kündigung zurückgenommen: schön, dass du bleibst!", {
    title: "Tattoofin bleibt bei euch 🖤", preheader: "Alles läuft weiter wie bisher.",
    body: hallo(s) + p("deine Kündigung ist zurückgenommen. Es läuft alles weiter wie bisher, du musst nichts tun."),
  }),

  vertragsendeBald: (s, { zum }) => mk("In 7 Tagen endet Tattoofin", {
    title: "Dein Vertrag endet bald", preheader: `Vertragsende am ${datum(zum)}`,
    body: hallo(s) + p(`am <b>${datum(zum)}</b> endet dein Tattoofin-Vertrag. Danach funktionieren Zahlungslinks und die Tattoofin-Zahlseite nicht mehr. Bitte entferne bis dahin QR-Codes und Aufkleber, die darauf verweisen.`) +
      (istAppAbo(s) ? box(`<b>${APPLE_KUENDIGEN}</b>`) : "") +
      p("Dein Stripe-Konto bleibt dir erhalten. Danke, dass ihr Tattoofin genutzt habt. Die Tür bleibt offen. 🖤"),
  }),

  vertragsende: (s) => mk("Dein Tattoofin-Vertrag ist beendet", {
    title: "Tattoofin ist beendet", preheader: "Danke für die Zeit mit dir.",
    body: hallo(s) + p("dein Vertrag ist heute ausgelaufen. Die Verbindung zu deinem Stripe-Konto ist getrennt, das Konto selbst gehört weiter deinem Studio. Deine Daten löschen wir gemäß Auftragsverarbeitungsvertrag, soweit keine Aufbewahrungspflichten bestehen.") +
      (istAppAbo(s) ? box(`<b>${APPLE_KUENDIGEN}</b>`) : ""),
  }),

  garantieErstattung: (s, { betragCent }) => mk("Erstattung veranlasst (Zufriedenheitsgarantie)", {
    title: "Dein Geld ist auf dem Weg zurück", preheader: `${euro(betragCent)} werden erstattet.`,
    body: hallo(s) + p(`wie versprochen erstatten wir dir <b>${euro(betragCent)}</b> im Rahmen unserer Zufriedenheitsgarantie. Je nach Zahlungsart ist das Geld in 5 bis 10 Werktagen auf deinem Konto.`) +
      p("Danke, dass du Tattoofin ausprobiert hast. Wenn du magst, sag uns kurz, was wir besser machen können."),
  }),

  anmeldungAbgebrochen: (s, { resumeUrl }) => mk("Fast geschafft: dein Abschluss ist noch offen", {
    title: "Du warst fast fertig 🙂", preheader: "Mit einem Klick weitermachen.",
    body: hallo(s) + p("du hast gestern angefangen, Tattoofin für dein Studio abzuschließen, aber die Zahlung ist noch offen.") +
      p(`Falls etwas unklar war: Antworte einfach auf diese E-Mail, wir helfen dir gern weiter. ${CFG.testTage > 0 ? `Du kannst Tattoofin ${testDauer(CFG.testTage)} testen, danach kostet es` : "Tattoofin kostet"} ${preisText(NEU())}.`),
    cta: "Abschluss fortsetzen", ctaUrl: resumeUrl,
  }),

  // Persönliches Nachfassen bei abgebrochener Anmeldung (Domenic 17.11.2026: „schreib denen eine nette mail“, „meine nummer für fragen“).
  // Ton wie Erstkontakt: danke + Fragen?, kein Verkaufsdruck. Preis-Hinweis, weil an der Kasse bis 14.11. noch 58,31 € stand.
  anmeldungNachfassen: (s, { resumeUrl, jetzt = new Date() }) => mk("Kurze Frage zu deiner Tattoofin-Anmeldung", {
    title: "Hast du noch Fragen?", preheader: "Schreib uns einfach per WhatsApp an 0162 4502375.",
    body: hallo(s) + p(`danke für deine Anmeldung ${datum(s.createdAt) === datum(new Date(jetzt).toISOString()) ? "heute" : "am " + datum(s.createdAt)}.`) +
      p("Uns ist aufgefallen: Sie ist noch nicht ganz fertig.") +
      p("War etwas unklar oder hat nicht geklappt? Sag einfach Bescheid. Wir helfen dir gern, auch beim Einrichten.") +
      box(`<b>Fragen?</b><br>WhatsApp an <a href="https://wa.me/${CFG.whatsapp}" style="color:${navy};font-weight:700">0162 4502375</a><br>oder einfach auf diese Mail antworten.`) +
      p(CFG.testTage > 0
        ? `<b>Gut zu wissen:</b><br>Du kannst Tattoofin ${testDauer(CFG.testTage)} testen. Heute 0 €, keine Karte nötig. Willst du danach weitermachen, kostet es ${preisText(NEU())}.<br>Ohne Karte endet der Test automatisch, es entstehen keine Kosten. Ohne Provision, ${kuendbar(NEU())}.`
        : `<b>Gut zu wissen:</b><br>Tattoofin kostet ${preisText(NEU())}.<br>Ohne Provision, ${kuendbar(NEU())}.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: "Anmeldung fortsetzen", ctaUrl: resumeUrl,
  }),

  // Einmalige Info an abgebrochene Anmeldungen: es gibt jetzt die Testwoche (Domenic 18.11.2026: „die studios … anschreiben automatisch“)
  testwocheInfo: (s, { resumeUrl }) => mk(`Neu bei Tattoofin: ${testDauer(CFG.testTage || 7)} testen`, {
    title: `Jetzt ${testDauer(CFG.testTage || 7)} testen`, preheader: "Heute 0 €, keine Karte nötig. Ohne Karte endet der Test automatisch, ohne Kosten.",
    body: hallo(s) + p(`kurze Info: Du kannst Tattoofin jetzt ${testDauer(CFG.testTage || 7)} testen.`) +
      p("Heute 0 €, keine Karte nötig. Die Karte hinterlegst du erst, wenn du weitermachen willst. Ohne Karte endet der Test automatisch, es entstehen keine Kosten.") +
      box(`<b>Danach:</b><br>${preisText(NEU())}.<br>Ohne Provision, ${kuendbar(NEU())}.`) +
      p("Deine Angaben von der Anmeldung sind noch gespeichert. Mit dem Knopf geht es direkt weiter.") +
      p(`Fragen? WhatsApp an <a href="https://wa.me/${CFG.whatsapp}" style="color:${navy};font-weight:700">0162 4502375</a> oder einfach auf diese Mail antworten.`) +
      p("Viele Grüße<br>Dein Tattoofin-Team"),
    cta: `${testDauer(CFG.testTage || 7)} testen`, ctaUrl: resumeUrl,
  }),

  // ---- intern ----
  intern: (titel, s, details = {}) => mk(`[Tattoofin] ${titel}: ${s?.firma || ""}`, {
    title: esc(titel),
    body: rows([
      ["Studio", esc(s?.firma)], ["Inhaber", esc(s?.inhaber)], ["E-Mail", esc(s?.email)], ["Telefon", esc(s?.telefon)],
      ["Paket", s ? esc(paketVon(s).name) + (s.zahlart ? ` (${esc(s.zahlart)})` : "") : ""], ["Modell", esc(s?.modell)], ["Status", esc(s?.status)], ["Stripe-Konto", esc(s?.stripe?.accountId)],
      ...Object.entries(details).map(([k, v]) => [k, wert(v)]),
    ]),
    cta: "Admin öffnen", ctaUrl: `${CFG.siteUrl}/admin.html#${s?.id || ""}`,
  }),
};
