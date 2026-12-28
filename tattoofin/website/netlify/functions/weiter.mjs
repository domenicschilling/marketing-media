// Einladung mit Gratismonat (03.12.2026): Knopf „Weiter für 11,50 € pro Woche“ (bis 28.12.2026: 49,90 € im Monat) aus den Mails (7 Tage vor dem Ende und nach dem Ende).
//   GET /api/weiter?id=<studioId>&t=<token>  → Stripe-Checkout Paket Monatlich (Abo, ohne Testwoche), danach zurück ins Dashboard
// Sicherheit wie /api/connect: nur mit Sitzung GENAU dieses Studios oder mit signiertem Link (Zweck „weiter“, 60 Tage, an die Studio-ID gebunden,
// kommt nur per Mail an die hinterlegte Adresse). Ohne beides → Login-Seite. Der Abschluss läuft im Webhook (domain.gratismonatWeiterAbschliessen).
// Schon weiter bestellt bzw. kein Gratismonat → Dashboard. Admin-Ansicht (nur lesend) startet keine Bestellung.
import { istGratismonat, LAUFENDE_STATUS } from "./_lib/config.mjs";
import { handler } from "./_lib/util.mjs";
import { getStudio, log } from "./_lib/store.mjs";
import { gratisWeiterCheckout } from "./_lib/domain.mjs";
import { currentStudio, zweckOk, webRolle } from "./_lib/auth.mjs";

const redirect = (to) => new Response(null, { status: 302, headers: { Location: to, "cache-control": "no-store" } });

export default handler(async (req) => {
  const u = new URL(req.url);
  const sitzung = await currentStudio(req);
  const s = await getStudio(u.searchParams.get("id") || sitzung?.id);
  const mitSitzung = Boolean(s && sitzung && sitzung.id === s.id && !sitzung._ansicht);
  // Abo abschließen nur der Inhaber (seit 10.12.2026, Entscheidung Domenic): Team bzw. unklare ältere Sitzung → Dashboard
  if (mitSitzung && webRolle(sitzung) !== "inhaber" && !zweckOk(u.searchParams.get("t"), "weiter", s.id)) return redirect("/app.html#start");
  if (!(mitSitzung || (s && zweckOk(u.searchParams.get("t"), "weiter", s.id)))) return redirect("/login.html");
  if (s.demo || !istGratismonat(s) || !LAUFENDE_STATUS.includes(s.status)) return redirect("/app.html#start");
  try {
    return redirect(await gratisWeiterCheckout(s));
  } catch (e) {
    await log("gratismonat-weiter-fehler", { studioId: s.id, fehler: e.message });
    return redirect("/app.html?weiter=fehler#start");
  }
});

export const config = { path: "/api/weiter" };
