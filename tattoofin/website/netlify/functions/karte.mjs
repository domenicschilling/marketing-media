// Testwoche ohne Karte (25.12.2026): Knopf „Karte hinterlegen“ aus der Erinnerungs-Mail bzw. „Mit Karte weitermachen“ nach dem Testende.
//   GET /api/karte?id=<studioId>&t=<token>  → Stripe-Checkout „setup“ (Karte fürs laufende Abo) bzw. neues Abo Paket Monatlich (nach dem Testende)
// Sicherheit wie /api/weiter: nur mit Sitzung GENAU dieses Studios (Inhaber) oder mit signiertem Link (Zweck „karte“, 30 Tage, an die Studio-ID
// gebunden, kommt nur per Mail an die hinterlegte Adresse). Ohne beides → Login-Seite. Abschluss im Webhook (checkout.session.completed).
// Nichts offen (Karte schon da, Testwoche vorbei und weitergemacht, kein Testwochen-Studio) → Dashboard. Admin-Ansicht startet nichts.
import { handler } from "./_lib/util.mjs";
import { getStudio, log } from "./_lib/store.mjs";
import { karteOderWeiterCheckout, testOhneKarte, testEndeOhneKarte, inTestwoche } from "./_lib/domain.mjs";
import { currentStudio, zweckOk, webRolle } from "./_lib/auth.mjs";

const redirect = (to) => new Response(null, { status: 302, headers: { Location: to, "cache-control": "no-store" } });

export default handler(async (req) => {
  const u = new URL(req.url);
  const sitzung = await currentStudio(req);
  const s = await getStudio(u.searchParams.get("id") || sitzung?.id);
  const token = u.searchParams.get("t");
  const mitSitzung = Boolean(s && sitzung && sitzung.id === s.id && !sitzung._ansicht);
  if (mitSitzung && webRolle(sitzung) !== "inhaber" && !zweckOk(token, "karte", s.id)) return redirect("/app.html#start");
  if (!(mitSitzung || (s && zweckOk(token, "karte", s.id)))) return redirect("/login.html");
  // In der Testwoche auch dann, wenn die Karte beim Start unbekannt war (s.testKarte undefined): Stripe-Checkout „setup“ schadet nicht
  // Nach dem Testende ohne Karte (gesperrt, 26.12.2026) immer „Karte hinterlegen und weitermachen“ (neues Abo)
  if (s.demo || (!testEndeOhneKarte(s) && (s.karteHinterlegtAm || !(testOhneKarte(s) || (inTestwoche(s) && s.testKarte !== true))))) return redirect("/app.html#start");
  try {
    return redirect(await karteOderWeiterCheckout(s));
  } catch (e) {
    await log("karte-checkout-fehler", { studioId: s.id, fehler: e.message });
    return redirect("/app.html?karte=fehler#start");
  }
});

export const config = { path: "/api/karte" };
