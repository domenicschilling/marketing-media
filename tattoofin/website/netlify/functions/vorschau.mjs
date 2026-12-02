// Nur auf der Vorschau-Site (TF_VORSCHAU=1): Steuerung für Domenic zum Durchklicken, ohne Admin-Schlüssel.
//   POST /api/vorschau/einladen { email, firma, art? }  → Einladungslink (es wird KEINE E-Mail verschickt). art "gratismonat" (03.12.2026):
//                                                     Einladung mit Gratismonat, sonst die alte Geschenk-Einladung
//   POST /api/vorschau/gratismonat { email, stufe }  → Zeit vorspulen für ein Gratismonat-Studio: stufe "bald" (Ende in 6 Tagen) oder "vorbei"
//                                                     (Ende gestern), dann die tägliche Aufgabe → Erinnerungs- bzw. Ablauf-Mail im Vorschau-Postfach
//   GET  /api/vorschau/mails                      → Vorschau-Postfach (alle E-Mails, die verschickt worden wären)
// Auf tattoofin.de immer 404.
import { CFG } from "./_lib/config.mjs";
import { json, fail, body, clean, now, handler, isEmail } from "./_lib/util.mjs";
import { store, studioBy, saveStudio } from "./_lib/store.mjs";
import { GRATIS_MONATE, istGratismonat, berlinTag, berlinMitternacht } from "./_lib/config.mjs";
import { gratismonatJobs } from "./_lib/domain.mjs";
import { randomBytes } from "node:crypto";

export default handler(async (req) => {
  if (!CFG.vorschau) return new Response("Nicht gefunden", { status: 404 });
  const teil = new URL(req.url).pathname.replace(/^\/api\/vorschau\/?/, "");
  if (teil === "einladen" && req.method === "POST") {
    const b = await body(req);
    const email = clean(b.email, 160).toLowerCase(), firma = clean(b.firma, 120);
    if (!isEmail(email) || !firma) return fail("E-Mail und Studio-Name angeben.");
    const code = randomBytes(9).toString("base64url");
    if (b.art === "gratismonat") {
      await store.set(`einladung/${code}`, { code, art: "gratismonat", monate: GRATIS_MONATE, email, firma, erstellt: now(), gesendet: null, benutzt: null, vorschau: true });
      return json({ link: `${CFG.siteUrl}/start.html?einladung=${code}` });
    }
    await store.set(`geschenk/${code}`, { code, email, firma, erstellt: now(), benutzt: null, vorschau: true });
    return json({ link: `${CFG.siteUrl}/start.html?modell=kauf&geschenk=${code}` });
  }
  if (teil === "gratismonat" && req.method === "POST") {
    const b = await body(req);
    const s = await studioBy("email", clean(b.email, 160).toLowerCase());
    if (!s || !istGratismonat(s) || !s.gratismonat) return fail("Kein Studio im Gratismonat mit dieser E-Mail. Erst die Einladung annehmen.", 404);
    const tag = (d) => berlinTag(new Date(Date.now() + d * 864e5));
    const bisTag = b.stufe === "vorbei" ? tag(-1) : tag(5);
    const danach = new Date(Date.parse(bisTag + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
    s.gratismonat = { ...s.gratismonat, bisTag, ende: new Date(berlinMitternacht(danach)).toISOString(), ...(b.stufe === "vorbei" ? {} : { erinnertAm: null, abgelaufenAm: null }) };
    await saveStudio(s);
    return json({ ok: true, bisTag, jobs: await gratismonatJobs() });
  }
  if (teil === "mails" && req.method === "GET") {
    const keys = (await store.list("mail/")).slice(-40).reverse();
    const out = [];
    for (const k of keys) { const m = await store.get(k); if (m) out.push({ at: m.at, to: m.to, subject: m.subject, html: m.html }); }
    return json(out);
  }
  return fail("Nicht gefunden", 404);
});

export const config = { path: ["/api/vorschau", "/api/vorschau/*"] };
