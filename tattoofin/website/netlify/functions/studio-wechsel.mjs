// Studio-Wechsel im Online-Studio-Bereich (10.12.2026, Domenic: „direkter Wechsel der Studios“, Knopf oben rechts).
//   GET  /api/studio-wechsel        → { studios: [{ id, firma, ort, aktiv }] } alle aktiven Studios der Anmelde-Adresse (Inhaber oder Team);
//                                      leer, wenn die Sitzung keine Adresse kennt (ältere Anmeldung, Admin-Link, Admin-Ansicht, App-Token)
//   POST /api/studio-wechsel { id } → setzt das Sitzungs-Cookie auf das gewählte Studio (gleiche Adresse bleibt drin)
// Sicherheit: Die Adresse kommt nur aus dem signierten Cookie (bewiesen per Login-Mail an genau diese Adresse). Ziel muss aktiv sein und
// die Adresse dort Inhaber- oder Team-Adresse sein, sonst 403. Demo-Studios sind nie dabei.
import { json, fail, body, clean, handler } from "./_lib/util.mjs";
import { studiosPerEmail, getStudio, AKTIV, log } from "./_lib/store.mjs";
import { sitzungsEmail, sessionCookie, currentStudio } from "./_lib/auth.mjs";
import { rolleFuer } from "./_lib/app-geraete.mjs";

const passt = (s, email) => AKTIV(s) && !s.demo && rolleFuer(s, email);

export default handler(async (req) => {
  const email = await sitzungsEmail(req);
  const aktuell = await currentStudio(req);
  if (!aktuell) return json({ error: "Bitte einloggen", code: "nicht_angemeldet" }, 401);
  if (req.method === "GET") {
    if (!email) return json({ studios: [] });
    const studios = (await studiosPerEmail(email)).filter((s) => passt(s, email))
      .sort((a, b) => String(a.firma || "").localeCompare(String(b.firma || ""), "de"))
      .map((s) => ({ id: s.id, firma: s.firma, ort: s.ort || "", aktiv: s.id === aktuell.id }));
    return json({ studios: studios.length > 1 ? studios : [] });
  }
  if (req.method !== "POST") return fail("Methode nicht erlaubt", 405);
  if (!email) return fail("Bitte melde dich einmal neu an, dann kannst du zwischen deinen Studios wechseln.", 403);
  const ziel = await getStudio(clean((await body(req)).id, 40));
  if (!ziel || !passt(ziel, email)) return fail("Dieses Studio gehört nicht zu deiner Anmeldung.", 403);
  await log("studio-wechsel", { von: aktuell.id, nach: ziel.id });
  return json({ ok: true, studio: { id: ziel.id, firma: ziel.firma } }, 200, { "Set-Cookie": sessionCookie(ziel, email) });
});

export const config = { path: "/api/studio-wechsel" };
