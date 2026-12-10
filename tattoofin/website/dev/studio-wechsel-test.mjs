// Test Studio-Wechsel im Online-Studio-Bereich (10.12.2026). Nur lokal, eigene Daten, keine echten Studios/Mails.
//   NODE_PATH=… node dev/studio-wechsel-test.mjs   (Ports: WECHSEL_PORT 8997, STRIPE_MOCK_PORT 12997)
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { startDev } from "./server.mjs";
const PORT = Number(process.env.WECHSEL_PORT || 8997), BASE = `http://localhost:${PORT}`, MOCK_PORT = Number(process.env.STRIPE_MOCK_PORT || 12997);
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-wechsel-"));
for (const k of ["RESEND_API_KEY", "SMTP_HOST", "ADMIN_EMAILS"]) delete process.env[k];
process.env.ADMIN_EMAIL = "chef@admin-studio.test";
await startDev({ port: PORT, mock: true, dataDir, quiet: true, mockPort: MOCK_PORT });
const { saveStudio, getStudio } = await import("../netlify/functions/_lib/store.mjs");
const { sessionCookie, loginLink, verify } = await import("../netlify/functions/_lib/auth.mjs");
const { geraetAnlegen } = await import("../netlify/functions/_lib/app-geraete.mjs");
let ok = 0, fail = 0;
const check = (c, n, i) => { if (c) { ok++; console.log("  ✓", n); } else { fail++; console.log("  ✗", n, i !== undefined ? "→ " + JSON.stringify(i).slice(0, 300) : ""); } };
const call = async (method, url, { cookie, body, token } = {}) => {
  const r = await fetch(BASE + url, { method, redirect: "manual", headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d = {}; try { d = JSON.parse(t); } catch { d = { _t: t }; }
  return { status: r.status, data: d, headers: r.headers };
};
const sid = (cookie) => verify(decodeURIComponent(cookie.split("=")[1].split(";")[0]), "session");
const studio = (id, firma, ort, extra = {}) => saveStudio({ id, firma, ort, slug: id, email: "chef@zwei-studios.test", inhaber: "Test", strasse: "Musterstr. 1", plz: "96047", land: "DE", modell: "kauf", paket: "monatlich", zahlart: "abo", status: "live", createdAt: new Date().toISOString(), teamEmails: [], stripe: { chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true }, ...extra });
await studio("st_testA", "TEST Studio A", "München");
await studio("st_testB", "TEST Studio B", "Landshut");
await studio("st_testC", "TEST Fremdes Studio", "Bamberg", { email: "andere@studio.test" });
await studio("st_testD", "TEST Studio D (Team)", "Passau", { email: "inhaber@d.test", teamEmails: ["chef@zwei-studios.test"] });
await studio("st_testE", "TEST Abgebrochen", "Hof", { status: "abgebrochen" });

console.log("Anmeldung per Mail-Link");
const r1 = await call("POST", "/api/login", { body: { email: "chef@zwei-studios.test" } });
check(r1.status === 200, "Login-Anfrage ok");
const link = loginLink("st_testA", undefined, "chef@zwei-studios.test");
const tok = new URL(link).searchParams.get("token");
const auth = await fetch(BASE + "/api/auth", { method: "POST", redirect: "manual", body: new URLSearchParams({ token: tok, next: "/app.html" }) });
const ck = (auth.headers.get("set-cookie") || "").split(";")[0];
check(auth.status === 302 || auth.status === 303, "Login-Link setzt Sitzung", auth.status);
check(sid(ck)?.em === "chef@zwei-studios.test", "Sitzung kennt die Anmelde-Adresse");

console.log("Liste");
const l = await call("GET", "/api/studio-wechsel", { cookie: ck });
const namen = (l.data.studios || []).map((s) => s.firma);
check(l.status === 200 && namen.length === 3, "3 Studios (Inhaber A, B + Team D)", l.data);
check(!namen.includes("TEST Fremdes Studio") && !namen.includes("TEST Abgebrochen"), "fremde/abgebrochene Studios fehlen");
check((l.data.studios || []).find((s) => s.aktiv)?.id === "st_testA", "aktives Studio markiert");

console.log("Wechsel");
const w = await call("POST", "/api/studio-wechsel", { cookie: ck, body: { id: "st_testB" } });
const ck2 = (w.headers.get("set-cookie") || "").split(";")[0];
check(w.status === 200 && sid(ck2)?.sid === "st_testB" && sid(ck2)?.em === "chef@zwei-studios.test", "Wechsel zu B setzt neues Cookie", w.data);
const p = await call("GET", "/api/portal", { cookie: ck2 });
check(p.status === 200 && p.data.studio?.firma === "TEST Studio B", "Portal zeigt danach Studio B", p.data.studio?.firma);
const wD = await call("POST", "/api/studio-wechsel", { cookie: ck2, body: { id: "st_testD" } });
check(wD.status === 200, "Wechsel zu Team-Studio D geht");
const zurueck = await call("POST", "/api/studio-wechsel", { cookie: (wD.headers.get("set-cookie") || "").split(";")[0], body: { id: "st_testA" } });
check(zurueck.status === 200, "und wieder zurück zu A");

console.log("Sperren");
check((await call("POST", "/api/studio-wechsel", { cookie: ck, body: { id: "st_testC" } })).status === 403, "fremdes Studio → 403");
check((await call("POST", "/api/studio-wechsel", { cookie: ck, body: { id: "st_testE" } })).status === 403, "abgebrochenes Studio → 403");
check((await call("POST", "/api/studio-wechsel", { cookie: ck, body: { id: "gibtsnicht" } })).status === 403, "unbekannte ID → 403");
check((await call("POST", "/api/studio-wechsel", { body: { id: "st_testB" } })).status === 401, "ohne Sitzung → 401");
const alt = sessionCookie(await getStudio("st_testA")).split(";")[0];
check((await call("GET", "/api/studio-wechsel", { cookie: alt })).data.studios?.length === 0, "alte Sitzung ohne Adresse: kein Wechsel");
check((await call("POST", "/api/studio-wechsel", { cookie: alt, body: { id: "st_testB" } })).status === 403, "alte Sitzung ohne Adresse → 403");
const adminLink = loginLink("st_testA");
check(!verify(new URL(adminLink).searchParams.get("token"), "login").em, "Admin-Link ohne Adresse");
const appTok = (await geraetAnlegen(await getStudio("st_testA"), { email: "chef@zwei-studios.test", rolle: "inhaber", platform: "ios", name: "iPhone" })).token;
check((await call("POST", "/api/studio-wechsel", { token: appTok, body: { id: "st_testB" } })).status === 403, "App-Token: Web-Wechsel gesperrt");
// Abmelden auf allen Geräten in A macht die Sitzung ungültig, auch für den Wechsel
const a = await getStudio("st_testA"); a.sessionVersion = (a.sessionVersion || 0) + 1; await saveStudio(a);
check((await call("POST", "/api/studio-wechsel", { cookie: ck, body: { id: "st_testB" } })).status === 401, "nach „überall abmelden“ → 401");
const nurEins = sessionCookie(await getStudio("st_testC"), "andere@studio.test").split(";")[0];
check((await call("GET", "/api/studio-wechsel", { cookie: nurEins })).data.studios?.length === 0, "nur ein Studio: kein Wechsel");

console.log(`\n${ok} ok, ${fail} Fehler`);
process.exit(fail ? 1 : 0);
