// Login per Magic Link (kein Passwort) + signiertes Session-Cookie. Admin über ADMIN_TOKEN.
import crypto from "node:crypto";
import { SECRETS, CFG, aboGesperrt } from "./config.mjs";
import { getStudio, store, normEmail } from "./store.mjs";
import { randomBytes } from "node:crypto";
import { tokenZerlegen, geraetLaden, tokenPruefen, rolleFuer, zuLangeUngenutzt, nutzungVermerken, istWiderrufen } from "./app-geraete.mjs";

// Vorschau: Sitzungs-Geheimnis zufällig erzeugen und im (eigenen) Vorschau-Speicher ablegen, statt einen Schlüssel zu hinterlegen
export async function vorschauVorbereiten() {
  if (!CFG.vorschau || process.env.SESSION_SECRET) return;
  if (SECRETS.sessionSecret && SECRETS.sessionSecret.startsWith("vorschau-")) return;
  let m = await store.get("meta/session-secret");
  if (!m?.v) { m = { v: "vorschau-" + randomBytes(32).toString("hex") }; await store.set("meta/session-secret", m); }
  SECRETS.sessionSecret = m.v;
}

const COOKIE = "tf_session";

export function sign(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRETS.sessionSecret).update(data).digest("base64url");
  return data + "." + sig;
}

// abgelaufenOk: auch abgelaufene (aber echt signierte) Token zurückgeben – nur für „neuen Link anfordern“
export function verify(token, type, { abgelaufenOk = false } = {}) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRETS.sessionSecret).update(data).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(data, "base64url").toString());
    if (p.exp && p.exp < Date.now() && !abgelaufenOk) return null;
    if (type && p.t !== type) return null;
    return p;
  } catch { return null; }
}

// Zweck-gebundene, signierte Links (HMAC mit SESSION_SECRET), z. B. „connect“ (Stripe-Einrichtung) oder „resume“
// (Abschluss fortsetzen). Nur per Mail an die hinterlegte Studio-Adresse bzw. an den eigenen Browser ausgeben.
export const zweckToken = (studioId, zweck, stunden = 24) => sign({ t: zweck, sid: studioId, exp: Date.now() + stunden * 3600e3 });
export const zweckOk = (token, zweck, studioId) => { const p = verify(token, zweck); return Boolean(p && studioId && p.sid === studioId); };

// Login-Link: 24 Stunden gültig und nur einmal verwendbar („n“ = Einmal-Kennung). Seit 18.10.2026 (vorher 60 Min.):
// Mails kamen wegen des IONOS-Limits stundenlang verspätet an und waren dann schon abgelaufen.
export const LOGIN_STUNDEN = 24;
export const ADMIN_LOGIN_STUNDEN = 2;
const nonce = () => crypto.randomBytes(9).toString("base64url");
// email (seit 23.11.2026, Studio-Wechsel): Link aus /api/login gilt für die Adresse und damit für alle ihre Studios; sid = Start-Studio.
// Ohne email (Anmelde-Mails an die Hauptadresse, Admin-Link): ih = Inhaber-Link (seit 10.12.2026; ältere Links ohne ih/email konnten
// auch an Team-Adressen gehen, siehe webRolle).
export const loginLink = (studioId, minutes = LOGIN_STUNDEN * 60, email = null) =>
  `${CFG.siteUrl}/api/auth?token=${sign({ t: "login", sid: studioId, ...(email ? { email: normEmail(email) } : { ih: 1 }), n: nonce(), exp: Date.now() + minutes * 60000 })}`;

// Einmal-Links: verbrauchte Kennungen merken (Schlüssel einmal/<n>). Ältere Token ohne „n“ gelten bis zum Ablauf.
export const einmalBenutzt = async (p) => Boolean(p?.n) && Boolean(await store.get("einmal/" + p.n));
export const einmalVerbrauchen = async (p) => { if (p?.n) await store.set("einmal/" + p.n, { am: new Date().toISOString(), t: p.t, exp: p.exp }); };

// Sitzung 30 Tage. „sv“ = Sitzungsversion des Studios: „Auf allen Geräten abmelden“ zählt sie hoch, alte Cookies verfallen.
// Studio-Wechsel (seit 23.11.2026): Sitzungen aus einem Adress-Link tragen „email“ (gilt für alle Studios dieser Adresse, aktiv ist
// „sid“) und „svs“ = Sitzungsversionen aller Studios beim Anmelden. Wechsel behält Ablauf (exp), Adresse und svs.
// inhaber (seit 10.12.2026): Sitzung ohne Adresse, die sicher dem Inhaber gehört (Anmeldung, Inhaber-Link) → ih: 1
export function sessionCookie(studioOderId, { email = null, svs = null, exp = null, inhaber = false } = {}) {
  const s = typeof studioOderId === "object" ? studioOderId : { id: studioOderId };
  const bis = exp && exp > Date.now() ? exp : Date.now() + 30 * 864e5;
  const val = sign({ t: "session", sid: s.id, sv: s.sessionVersion || 0, ...(email ? { email: normEmail(email), svs: svs || {} } : inhaber ? { ih: 1 } : {}), exp: bis });
  const secure = CFG.siteUrl.startsWith("https") ? "; Secure" : "";
  return `${COOKIE}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(60, Math.round((bis - Date.now()) / 1000))}${secure}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

function readCookie(req, name = COOKIE) {
  const raw = req.headers.get("cookie") || "";
  const m = raw.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? m[1] : null;
}

// App-Token aus dem Header „Authorization: Bearer tfa_…“ (Tattoofin-App für Studios, siehe _lib/app-geraete.mjs)
const appToken = (req) => {
  const h = req.headers.get("authorization") || "";
  return h.startsWith("Bearer tfa_") ? h.slice(7) : null;
};

// Studio zum App-Token oder null. Prüft: Gerät vorhanden und nicht widerrufen, Geheimnis (sha256, zeitkonstant), Sitzungsversion,
// Adresse noch Haupt- oder Team-Adresse, höchstens 180 Tage ohne Nutzung. Das Studio bekommt die nicht aufzählbare Eigenschaft
// _app = { geraetId, email, rolle, platform } (wird nie gespeichert).
// trotzAboSperre: nur app.mjs für die wenigen Wege, die bei der Abo-Sperre offen bleiben (abmelden, Konto löschen, Team verlassen, Push aus).
export async function appStudio(req, { trotzAboSperre = false } = {}) {
  const t = tokenZerlegen(appToken(req));
  if (!t) return null;
  const g = await geraetLaden(t.geraetId);
  if (!g || g.widerrufenAm || !tokenPruefen(g, t.geheimnis)) return null;
  const s = await getStudio(g.studioId);
  if (!s) return null;
  if ((g.sv || 0) !== (s.sessionVersion || 0)) return null;
  const rolle = rolleFuer(s, g.email);
  if (!rolle || zuLangeUngenutzt(g)) return null;
  // Eigener Widerrufs-Schlüssel (appwiderruf/…): gilt auch, wenn ein paralleler Schreibvorgang das Gerät veraltet zurückgeschrieben hat
  if (await istWiderrufen(g)) return null;
  // Abo-Sperre (30.11.2026, nur Stripe-Abo, nie Apple/Demo): Token gilt als ungültig → die App (1.0/1.1) meldet sich selbst ab; die neue
  // Anmeldung antwortet mit 403 und dem neutralen Text (app-code.mjs geraetFertig). Kein Link, kein Bezahlknopf in der App (Apple 3.1.1).
  // Das Gerät selbst bleibt gespeichert. Die Web-Sitzung (Cookie) bleibt dagegen gültig: Dort zeigt portal.mjs den Hinweis mit Bezahl-Knopf.
  if (aboGesperrt(s) && !trotzAboSperre) return null;
  await nutzungVermerken(g);
  Object.defineProperty(s, "_app", { value: { geraetId: g.id, email: g.email, rolle, platform: g.platform }, enumerable: false });
  Object.defineProperty(s, "_geraet", { value: g, enumerable: false });
  return s;
}

// App 1.2+ (Kopfzeile „X-TF-Sperre: 403“): Ist das Token gültig, aber das Abo gesperrt, antwortet der Server mit 403 zugang_gesperrt
// statt 401. Dann zeigt die App den Hinweis „Zugang gesperrt“ und meldet sich nicht ab. Ältere Apps (1.0/1.1) senden die Kopfzeile
// nicht und bekommen weiter 401 (sie melden sich selbst ab). Wird nur auf dem Fehlerweg geprüft.
export async function appZugangGesperrt(req) {
  if (req.headers.get("x-tf-sperre") !== "403" || !appToken(req)) return false;
  const s = await appStudio(req, { trotzAboSperre: true });
  return !!(s && aboGesperrt(s));
}

// Studio aus dem Sitzungs-Cookie. Admin-Ansicht („Dashboard ansehen“): Cookie mit ro=true und admin=<E-Mail>;
// das Studio-Objekt bekommt dann die (nicht gespeicherte) Eigenschaft _ansicht = { admin }.
// Mit „Authorization: Bearer tfa_…“ gilt NUR das App-Token (kein Rückfall auf das Cookie).
export async function currentStudio(req, appOpts = {}) {
  if (appToken(req)) return appStudio(req, appOpts);
  const p = verify(readCookie(req), "session");
  if (!p) return null;
  const s = await getStudio(p.sid);
  if (!s) return null;
  if (p.ro) {
    if (!p.admin) return null;
    Object.defineProperty(s, "_ansicht", { value: { admin: p.admin, nurLesen: true }, enumerable: false });
    return s;
  }
  if ((p.sv || 0) !== (s.sessionVersion || 0)) return null;
  // Adress-Sitzung (Studio-Wechsel): Die Adresse muss im aktiven Studio noch Inhaber oder Team sein (Team-Adresse entfernt → abgemeldet)
  if (p.email) {
    const rolle = rolleFuer(s, p.email);
    if (!rolle) return null;
    Object.defineProperty(s, "_sitzung", { value: { email: p.email, rolle, svs: p.svs || {}, exp: p.exp }, enumerable: false });
  } else if (p.ih) Object.defineProperty(s, "_inhaberSitzung", { value: true, enumerable: false });
  return s;
}

// Rolle im Studio (seit 10.12.2026, Entscheidung Domenic: Team-Adressen haben im Browser dieselben Grenzen wie in der App).
//   "inhaber" | "team"  aus App-Token bzw. Adress-Sitzung (Login-Link über /api/login trägt seit 10.12.2026 die Adresse)
//   "ansicht"           Admin-Ansicht (nur lesen, portal.mjs sperrt alles außer GET)
//   "inhaber"           auch: Sitzung mit ih (Anmeldung, Inhaber-Link an die Hauptadresse, Admin-Link; seit 10.12.2026)
//   "unklar"            Web-Sitzung ohne Adresse und ohne ih (vor dem 10.12.2026 entstanden) in einem Studio MIT Team-Adressen: Bis
//                       10.12.2026 bekam auch das Team solche Links, darum gehen Inhaber-Bereiche erst nach einem neuen Login.
//                       Ohne Team-Adressen kann nur der Inhaber so eine Sitzung haben → "inhaber".
export function webRolle(s) {
  if (!s) return null;
  if (s._app) return s._app.rolle;
  if (s._ansicht) return "ansicht";
  if (s._sitzung) return s._sitzung.rolle;
  if (s._inhaberSitzung) return "inhaber";
  return (s.teamEmails || []).some((t) => normEmail(t)) ? "unklar" : "inhaber";
}
// Bereiche, die im Browser nur der Inhaber nutzen darf: NUR_INHABER der App (portal.mjs) plus die Bereiche, die die App gar nicht hat
// (NUR_WEB: Stripe-Bausteine = Auszahlungskonto, Tattoofin-Rechnungen, Paketwechsel, Erstattungen, Extras, Weiter nach dem Gratismonat).
export const WEB_NUR_INHABER = ["kuendigung", "stripe-dashboard", "kontakt", "abmelden", "recht", "fragebogen", "adresse",
  "stripe-session", "rechnungen", "umstellung", "erstattung", "extra", "weiter", "karte"];
// Antwort für das Team ("nur_inhaber") bzw. eine unklare ältere Sitzung ("neu_einloggen"); null = erlaubt
export function inhaberSperre(s) {
  const r = webRolle(s);
  if (r === "inhaber" || r === "ansicht") return null;
  if (r === "unklar") return { status: 403, body: { error: "Zur Sicherheit bitte einmal neu einloggen (Login-Link an deine E-Mail-Adresse). Danach geht das wieder.", code: "neu_einloggen" } };
  return { status: 403, body: { error: "Das kann nur der Inhaber.", code: "nur_inhaber" } };
}

// ---- Admin ----
// Admin-Adressen: ADMIN_EMAILS (Komma-getrennt) oder ADMIN_EMAIL, Standard domenicschilling@gmail.com (gmail = googlemail)
export const adminEmails = () => String(process.env.ADMIN_EMAILS || CFG.adminEmail || "").split(",").map((x) => normEmail(x)).filter(Boolean);
export const istAdminEmail = (email) => Boolean(email) && adminEmails().includes(normEmail(email));
const ADMIN_COOKIE = "tf_admin";
export const adminLoginLink = (email) => `${CFG.siteUrl}/api/admin-login?token=${sign({ t: "adminlogin", email: normEmail(email), n: nonce(), exp: Date.now() + ADMIN_LOGIN_STUNDEN * 3600e3 })}`;
// Admin-Sitzung 30 Tage (Domenic 15.12.2026, vorher 12 Stunden)
export const ADMIN_SITZUNG_TAGE = 30;
export function adminCookie(email) {
  const val = sign({ t: "admin", email: normEmail(email), exp: Date.now() + ADMIN_SITZUNG_TAGE * 86400e3 });
  const secure = CFG.siteUrl.startsWith("https") ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${ADMIN_SITZUNG_TAGE * 86400}${secure}`;
}
export const clearAdminCookie = () => `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
// E-Mail des eingeloggten Admins (Cookie) – nur, solange die Adresse noch in der Admin-Liste steht
export function adminVonCookie(req) {
  const p = verify(readCookie(req, ADMIN_COOKIE), "admin");
  return p && istAdminEmail(p.email) ? p.email : null;
}
// Admin-Ansicht eines Studios: nur lesend, 2 Stunden
export function ansichtCookie(studioId, adminEmail) {
  const val = sign({ t: "session", sid: studioId, ro: true, admin: adminEmail, exp: Date.now() + 2 * 3600e3 });
  const secure = CFG.siteUrl.startsWith("https") ? "; Secure" : "";
  return `${COOKIE}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${2 * 3600}${secure}`;
}

// Admin aus der App (App 1.2, 08.12.2026): gültiges App-Token eines Inhaber-Geräts, dessen Anmelde-Adresse (= Hauptadresse des Studios)
// in der Admin-Liste steht (ADMIN_EMAILS/ADMIN_EMAIL). Team-Geräte nie. Gibt die Admin-Adresse zurück oder null.
export const appAdminEmail = (s) => (s?._app?.rolle === "inhaber" && istAdminEmail(s._app.email) ? normEmail(s._app.email) : null);
// Admin-Adresse je Anfrage merken (für adminName, das synchron bleibt)
const appAdminJeAnfrage = new WeakMap();

// Admin: ADMIN_TOKEN (Bearer, Rückfall), Admin-Sitzung per E-Mail-Login oder App-Token eines Admin-Inhabers (siehe appAdminEmail)
export async function isAdmin(req) {
  const h = req.headers.get("authorization") || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  // App-Tokens (tfa_…) sind nie der Admin-Token
  const perToken = !t.startsWith("tfa_") && Boolean(SECRETS.adminToken) && t.length === SECRETS.adminToken.length &&
    crypto.timingSafeEqual(Buffer.from(t), Buffer.from(SECRETS.adminToken));
  if (perToken || adminVonCookie(req)) return true;
  if (!t.startsWith("tfa_")) return false;
  const email = appAdminEmail(await appStudio(req));
  if (email) appAdminJeAnfrage.set(req, email);
  return Boolean(email);
}
export const adminName = (req) => adminVonCookie(req) || appAdminJeAnfrage.get(req) || "admin-token";
