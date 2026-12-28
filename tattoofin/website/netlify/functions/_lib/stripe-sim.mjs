// Stripe-Nachbau (Simulation) für lokale Tests UND die Vorschau-Site ohne Stripe-Testschlüssel.
// Bildet nur die Endpunkte nach, die Tattoofin nutzt. Es fließt nie echtes Geld.
//   lokal (dev/stripe-mock.mjs):  Speicher im Arbeitsspeicher, Webhooks per HTTP an den Dev-Server
//   Vorschau (Netlify):           Speicher in Netlify Blobs (Store „tattoofin-vorschau“), Webhooks an die eigene Site
// Seiten (Bezahlseite, Onboarding, Express-Dashboard) liegen unter pageBase (lokal :12111, Vorschau /api/sim).
import crypto from "node:crypto";

export const leereDb = () => ({ payouts: {}, balances: {}, subscriptions: {}, customers: {}, sessions: {}, invoices: {}, items: [], setupIntents: {}, refunds: [], taxRates: {}, accounts: {}, paymentIntents: {}, feeRefunds: [], transfers: [], reversals: [], accountSessions: [], idem: {}, invoiceNr: 1000 });

// Stripe-Gebühren im Nachbau: Karte EWR 1,5 % + 0,25 €, Klarna 2,99 % + 0,35 €
const gebuehr = (betrag, pm) => (pm === "klarna" ? Math.round(betrag * 0.0299) + 35 : Math.round(betrag * 0.015) + 25);
const rid = (p) => p + "_" + crypto.randomBytes(6).toString("hex");
// Länge einer Abo-Periode in Sekunden: week = 7 Tage (seit 28.12.2026), sonst (month) 30 Tage
const periodeS = (intervall) => (intervall === "week" ? 7 : 30) * 86400;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const seite = (titel, inhalt) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>${titel}</title>
<body style="font:16px system-ui;max-width:440px;margin:40px auto;padding:0 16px;color:#1f3d5c">
<p style="background:#1f3d5c;color:#fbb316;border-radius:10px;padding:8px 12px;font-weight:700">Simulation – keine echte Zahlung, kein echtes Konto</p>${inhalt}</body>`;

// Einfache Anmeldung (16.11.2026): Was Stripe nach dem Checkout bzw. der Konto-Einrichtung mitliefert.
//   customer_details: wie bei Stripe immer mit E-Mail; „als Unternehmen“ (Knopf #pay-firma oder Schalter /mock/checkout-firma) zusätzlich
//   Firmenname, Rechnungsadresse und USt-IdNr. Konto: Adresse nach der Einrichtung, siehe simKontoAdresse.
export const SIM_ADRESSE = { line1: "Musterstr. 1", line2: null, postal_code: "96047", city: "Bamberg", country: "DE" };
export function simKundendaten(db, s, alsFirma) {
  const c = db.customers?.[s.customer] || {};
  const firma = alsFirma || db.sim_checkout_firma;
  return { email: c.email || s.customer_email || null, name: firma ? "Alex Muster" : c.name || null, business_name: firma ? (c.name || "Muster Ink") + " GmbH" : null,
    address: firma ? { ...SIM_ADRESSE, line1: "Rechnungsweg 7" } : null, tax_ids: firma ? [{ type: "eu_vat", value: "DE123456789" }] : [], tax_exempt: "none", phone: null };
}
// Konto-Adresse nach der Einrichtung, möglichst wie bei Stripe: Standard-Konten (Paket Monatlich, ensureConnectedAccount type standard) geben
// der Plattform company/individual in der Regel nicht heraus, sichtbar ist business_profile (support_address, falls das Studio sie angibt).
// Express/Custom: company.address. Schalter: /mock/konto-ohne-adresse (nichts), /mock/konto-privat-adresse (nur individual.address, Wohnadresse).
function simKontoAdresse(db, a) {
  if (db.sim_konto_ohne_adresse) return;
  if (db.sim_konto_privat_adresse) { a.individual = { ...(a.individual || {}), address: { ...SIM_ADRESSE, line1: "Wohnweg 9" } }; return; }
  if (a.type === "standard") { if (!a.business_profile?.support_address) a.business_profile = { ...(a.business_profile || {}), support_address: { ...SIM_ADRESSE } }; return; }
  if (!a.company?.address) a.company = { ...(a.company || {}), name: a.business_profile?.name || null, address: { ...SIM_ADRESSE } };
}
export class SimFehler extends Error { constructor(status, message) { super(message); this.status = status; this.stripe = { message }; } }

// Formular-Parameter (a[b][0][c]=…) in ein Objekt umwandeln
export function nest(params) {
  const out = {};
  for (const [k, v] of params) {
    const parts = k.replace(/\]/g, "").split("[");
    let o = out;
    parts.forEach((p, i) => {
      if (i === parts.length - 1) o[p] = v;
      else o = o[p] = o[p] || (/^\d+$/.test(parts[i + 1]) ? [] : {});
    });
  }
  return out;
}

export function createSim({ load, save, pageBase, webhook }) {
  // Jede Operation: laden → ändern → speichern → Webhooks der Reihe nach senden (erst nach dem Speichern,
  // weil der Webhook-Empfänger wieder auf die Simulation zugreift)
  async function tx(fn) {
    const db = await load();
    const queue = [];
    const emit = (type, object, account) => queue.push([type, JSON.parse(JSON.stringify(object)), account]);
    const out = await fn(db, emit);
    await save(db);
    if (!db.sim_webhooks_aus) for (const [type, object, account] of queue) await webhook(type, object, account);
    return out;
  }

  // pm: card | klarna | apple_pay | google_pay (Karte mit Wallet, wie bei Stripe) | card_present (Tap to Pay / Stripe Terminal)
  const pmDetails = (pm) => (["apple_pay", "google_pay"].includes(pm) ? { type: "card", card: { brand: "visa", last4: "4242", wallet: { type: pm } } }
    : pm === "card_present" ? { type: "card_present", card_present: { brand: "visa", last4: "4242", read_method: "contactless_emv" } } : { type: pm });
  function charge(db, { amount, pm, fee, ziel }) {
    return {
      id: rid("ch"), payment_method_details: pmDetails(pm), application_fee: fee ? rid("fee") : null, amount,
      transfer: ziel ? rid("tr") : null, balance_transaction: { id: rid("txn"), fee: gebuehr(amount, pm) },
    };
  }

  // ---------- REST-API (/v1/…) ----------
  async function call(method, path, p = {}, { account, idempotencyKey } = {}) {
    return tx(async (db, emit) => {
      if (idempotencyKey && db.idem[idempotencyKey]) return db.idem[idempotencyKey];
      const done = (obj) => { if (idempotencyKey) db.idem[idempotencyKey] = obj; return obj; };
      const [, res1, id1, act] = path.split("/");

      if (res1 === "accounts") {
        if (method === "POST" && !id1) { const a = { id: rid("acct"), object: "account", ...p, charges_enabled: false, payouts_enabled: false, details_submitted: false }; db.accounts[a.id] = a; return done(a); }
        if (method === "POST" && act === "login_links") return done({ object: "login_link", url: `${pageBase}/express/${id1}` });
        if (!db.accounts[id1]) throw new SimFehler(404, "Konto nicht gefunden");
        if (method === "POST" && !act && p.settings) {
          const a = db.accounts[id1];
          a.settings = a.settings || {};
          for (const [k, v] of Object.entries(p.settings)) a.settings[k] = { ...(a.settings[k] || {}), ...v };
          return done(a);
        }
        return db.accounts[id1];
      }
      if (res1 === "account_links") return done({ object: "account_link", url: `${pageBase}/onboard/${p.account}?return=${encodeURIComponent(p.return_url)}` });
      if (res1 === "account_sessions") {
        if (!db.accounts[p.account]) throw new SimFehler(404, "Konto nicht gefunden");
        // Test-Schalter /mock/session-fehler/<acct>?stufe=voll|alle: Stripe lehnt Bausteine ab (voll = nur die volle Liste, alle = auch die kleine)
        const sf = db.accounts[p.account].sim_session_fehler;
        if (sf && (sf === "alle" || Object.keys(p.components || {}).some((k) => !["account_onboarding", "notification_banner"].includes(k)))) throw new SimFehler(400, "Simulation: Baustein für dieses Konto nicht erlaubt");
        const as = { object: "account_session", account: p.account, client_secret: rid("simas") + "_secret", components: p.components || {}, expires_at: Math.floor(Date.now() / 1000) + 1800, livemode: false };
        db.accountSessions.push({ account: p.account, components: p.components || {} });
        return as;
      }
      // Stripe Terminal (Tap to Pay, App 1.2): Location und Connection Token je Konto (Stripe-Account-Header bzw. Plattform)
      if (res1 === "terminal" && id1 === "locations" && method === "POST") {
        db.terminalLocations = db.terminalLocations || {};
        const l = { id: rid("tml"), object: "terminal.location", display_name: p.display_name, address: p.address || {}, metadata: p.metadata || {}, account: account || null };
        db.terminalLocations[l.id] = l;
        return done(l);
      }
      if (res1 === "terminal" && id1 === "connection_tokens" && method === "POST") {
        if (p.location && db.terminalLocations?.[p.location]?.account !== (account || null)) throw new SimFehler(400, "No such location: " + p.location);
        return { object: "terminal.connection_token", secret: rid("pst_test"), location: p.location || null, account: account || null };
      }
      if (res1 === "payment_intents") {
        if (method === "POST" && !id1) {
          const ziel0 = account || p.on_behalf_of || p.transfer_data?.destination;
          if (ziel0 && db.accounts[ziel0]?.sim_ohne_klarna && [].concat(p.payment_method_types || []).includes("klarna")) throw new SimFehler(400, "The payment method type provided: klarna is invalid. Please ensure the provided type is activated in your dashboard.");
          const pi = {
            id: rid("pi"), object: "payment_intent", amount: Number(p.amount), currency: p.currency || "eur", status: "requires_payment_method",
            payment_method_types: p.payment_method_types || ["card"], description: p.description, metadata: p.metadata || {}, receipt_email: p.receipt_email,
            application_fee_amount: p.application_fee_amount ? Number(p.application_fee_amount) : null, on_behalf_of: p.on_behalf_of || null,
            transfer_data: p.transfer_data || null, transfer_group: p.transfer_group || null, account: account || null, refunded: 0,
            capture_method: p.capture_method || "automatic",
          };
          pi.client_secret = pi.id + "_secret_" + crypto.randomBytes(6).toString("hex");
          db.paymentIntents[pi.id] = pi;
          return done(pi);
        }
        const pi = db.paymentIntents[id1];
        if (!pi) throw new SimFehler(404, "PaymentIntent fehlt");
        if (method === "POST" && act === "cancel") { pi.status = "canceled"; return pi; }
        if (method === "POST") { Object.assign(pi, p, p.amount ? { amount: Number(p.amount) } : {}); return pi; }
        return pi;
      }
      // Lesezugriffe für das Nachtragen von Stripe-Daten: Transfer → Zahlung auf dem Studio-Konto → Verfügbar-ab-Datum; Plattformgebühr je Charge
      if (res1 === "transfers" && id1 && !act && method === "GET") return { id: id1, object: "transfer", destination_payment: "py_" + id1.slice(3) };
      if (res1 === "charges" && id1 && method === "GET") return { id: id1, object: "charge", balance_transaction: { id: rid("txn"), available_on: Math.floor(Date.now() / 1000) + 7 * 86400 } };
      if (res1 === "application_fees" && !id1 && method === "GET") {
        const pi = Object.values(db.paymentIntents).find((x) => x.latest_charge?.id === p.charge);
        const fee = pi?.latest_charge?.application_fee;
        return { object: "list", data: fee ? [{ id: fee, object: "application_fee", charge: p.charge }] : [] };
      }
      if (res1 === "transfers" && act === "reversals") { const r = { id: rid("trr"), transfer: id1, amount: Number(p.amount), metadata: p.metadata || {} }; db.reversals.push(r); return done(r); }
      if (res1 === "transfers" && !id1) { const t = { id: rid("tr"), ...p, amount: Number(p.amount) }; db.transfers.push(t); return done(t); }
      if (res1 === "application_fees" && act === "refunds") { const r = { id: rid("fr"), fee: id1, amount: Number(p.amount) }; db.feeRefunds.push(r); return done(r); }
      if (res1 === "customers") {
        if (method === "POST" && !id1) { const c = { id: rid("cus"), object: "customer", ...p }; db.customers[c.id] = c; return done(c); }
        if (method === "POST" && act === "tax_ids") return done({ id: rid("txi"), ...p });
        if (method === "POST") { Object.assign(db.customers[id1], p); return done(db.customers[id1]); }
        return db.customers[id1];
      }
      if (res1 === "tax_rates") { const t = { id: rid("txr"), ...p }; db.taxRates[t.id] = t; return done(t); }
      if (res1 === "checkout" && id1 === "sessions") {
        const csId = act;
        if (csId) {
          const s = db.sessions[csId];
          if (!s) throw new SimFehler(404, "Sitzung fehlt");
          // Wie Stripe: eine bezahlte Sitzung lässt sich nicht mehr beenden
          if (path.endsWith("/expire") && s.status === "complete") throw new SimFehler(400, "Only Checkout Sessions with a status in [\"open\"] can be expired.");
          if (path.endsWith("/expire")) { s.status = "expired"; emit("checkout.session.expired", s, s.account || undefined); }
          return s;
        }
        // Wie bei Stripe: Zahlart, die das Konto (noch) nicht aktiviert hat, lehnt die ganze Sitzung ab (Test-Schalter: /mock/ohne-klarna/<acct>)
        const ziel0 = account || p.payment_intent_data?.on_behalf_of || p.payment_intent_data?.transfer_data?.destination;
        if (ziel0 && db.accounts[ziel0]?.sim_ohne_klarna && [].concat(p.payment_method_types || []).includes("klarna")) throw new SimFehler(400, "The payment method type provided: klarna is invalid. Please ensure the provided type is activated in your dashboard (https://dashboard.stripe.com/account/payments/settings) and your account is enabled for any preview features that you are trying to use.");
        const s = { id: rid("cs"), object: "checkout.session", ...p, status: "open", account: account || null };
        s.url = `${pageBase}/pay/${s.id}`;
        if (s.mode === "payment" || s.mode === "subscription") {
          const li = p.line_items[0];
          // Mehrere Posten (z. B. Trinkgeld als zweiter Posten, App 1.2): Summe aller Posten
          const net = [].concat(p.line_items).reduce((a, x) => a + Number(x.price_data.unit_amount) * (Number(x.quantity) || 1), 0);
          s.amount_total = li.tax_rates ? Math.round(net * 1.19) : net;
          // Testwoche (wie Stripe): Abo mit trial_period_days → heute 0 €
          if (s.mode === "subscription" && (Number(s.subscription_data?.trial_period_days) > 0 || Number(s.subscription_data?.trial_end) > Date.now() / 1000)) s.amount_total = 0;
          if (s.payment_intent_data?.application_fee_amount) s.payment_intent_data.application_fee_amount = Number(s.payment_intent_data.application_fee_amount);
        }
        db.sessions[s.id] = s;
        return done(s);
      }
      // Paket Monatlich: Abo lesen bzw. Kündigung zum Periodenende setzen/zurücknehmen
      if (res1 === "subscriptions") {
        const sub = (db.subscriptions || {})[id1];
        if (!sub) throw new SimFehler(404, "Abo fehlt");
        // Wie Stripe: ein beendetes Abo lässt sich nicht mehr ändern (nur cancellation_details/metadata)
        if (method === "POST" && ["canceled", "incomplete_expired"].includes(sub.status) && p.default_payment_method !== undefined)
          throw new SimFehler(400, "A canceled subscription can only update its cancellation_details and metadata.");
        // Test-Schalter /mock/kuendigen-fehler?an=1: Stripe lehnt das Kündigen ab (Ersatzdatum der Kündigung prüfen)
        if (method === "POST" && p.cancel_at_period_end !== undefined && db.sim_kuendigen_fehler) throw new SimFehler(500, "Simulation: Kündigen fehlgeschlagen");
        if (method === "POST" && p.cancel_at_period_end !== undefined) sub.cancel_at_period_end = String(p.cancel_at_period_end) === "true";
        if (method === "POST" && p.default_payment_method !== undefined) sub.default_payment_method = p.default_payment_method || null;
        if (method === "DELETE") { sub.status = "canceled"; sub.canceled_at = Math.floor(Date.now() / 1000); }
        return sub;
      }
      if (res1 === "setup_intents") return db.setupIntents[id1];
      if (res1 === "invoiceitems") { const it = { id: rid("ii"), ...p, amount: Number(p.amount) }; db.items.push(it); return done(it); }
      if (res1 === "invoices") {
        // Liste (Admin-Übersicht „unsere Einnahmen“): Filter status und created[gte/lt], ohne Seiten (alles auf einmal)
        if (method === "GET" && !id1) {
          const ab = Number(p.created?.gte) || 0, bis = Number(p.created?.lt) || Infinity;
          const data = Object.values(db.invoices).filter((i) => (!p.status || i.status === p.status) && (i.created || 0) >= ab && (i.created || 0) < bis
              && (!p.subscription || i.subscription === p.subscription || i.parent?.subscription_details?.subscription === p.subscription))
            .map((i) => ({ ...i, status_transitions: i.status_transitions || { paid_at: i.status === "paid" ? (i.created || Math.floor(Date.now() / 1000)) : null } }));
          return { object: "list", data, has_more: false };
        }
        if (method === "GET") return db.invoices[id1];
        if (!id1) {
          const items = db.items.filter((i) => i.customer === p.customer && !i.invoice);
          const net = items.reduce((s, i) => s + i.amount, 0);
          const inv = { id: rid("in"), object: "invoice", status: "draft", created: Math.floor(Date.now() / 1000), ...p, lines: items, amount_due: Math.round(net * 1.19), metadata: p.metadata || {} };
          items.forEach((i) => (i.invoice = inv.id));
          db.invoices[inv.id] = inv;
          return done(inv);
        }
        const inv = db.invoices[id1];
        if (act === "finalize") {
          inv.status = "open"; inv.number = "TEST-" + db.invoiceNr++; inv.hosted_invoice_url = `${pageBase}/invoice`;
          inv.due_date = Math.floor(Date.now() / 1000) + 14 * 86400;
          return done(inv);
        }
        if (act === "send") return done(inv);
        if (act === "pay") { inv.status = "paid"; inv.amount_paid = inv.amount_due; inv.paid_out_of_band = p.paid_out_of_band === "true" || p.paid_out_of_band === true; return done(inv); }
      }
      // Liste (Admin-Übersicht: Erstattungen im Monat): created[gte/lt], nur das angefragte Konto, charge mit customer (wie expand data.charge)
      if (res1 === "refunds" && method === "GET" && !id1) {
        const ab = Number(p.created?.gte) || 0, bis = Number(p.created?.lt) || Infinity;
        const data = db.refunds.filter((r) => (r.created || 0) >= ab && (r.created || 0) < bis && (db.paymentIntents[r.payment_intent]?.account || undefined) === (account || undefined))
          .map((r) => ({ ...r, charge: { id: db.paymentIntents[r.payment_intent]?.latest_charge?.id || "ch_sim", customer: db.paymentIntents[r.payment_intent]?.customer || r.customer || null } }));
        return { object: "list", data, has_more: false };
      }
      if (res1 === "refunds" && db.paymentIntents[p.payment_intent]) {
        const pi = db.paymentIntents[p.payment_intent];
        const amount = Number(p.amount || pi.amount - pi.refunded);
        if (pi.refunded + amount > pi.amount) throw new SimFehler(400, "Betrag zu hoch");
        pi.refunded += amount;
        const r = { id: rid("re"), created: Math.floor(Date.now() / 1000), payment_intent: pi.id, amount, reverse_transfer: String(p.reverse_transfer) === "true", refund_application_fee: String(p.refund_application_fee) === "true", status: "succeeded" };
        db.refunds.push(r);
        emit("charge.refunded", { id: pi.latest_charge.id, object: "charge", payment_intent: pi.id, amount: pi.amount, amount_refunded: pi.refunded, application_fee: pi.latest_charge.application_fee }, pi.account || undefined);
        return done(r);
      }
      if (res1 === "refunds") { const r = { id: rid("re"), created: Math.floor(Date.now() / 1000), payment_intent: p.payment_intent, amount: Number(p.amount || 0), status: "succeeded" }; db.refunds.push(r); return done(r); }
      if (res1 === "billing_portal") return done({ id: rid("bps"), url: `${pageBase}/invoice` });
      // Auszahlungen und Saldo je verbundenem Konto (Stripe-Account-Header), für die App (GET /api/app/auszahlungen)
      if ((res1 === "payouts" || res1 === "balance") && method === "GET" && account && !db.accounts[account]) throw new SimFehler(403, "Konto nicht gefunden oder keine Berechtigung");
      if (res1 === "payouts" && method === "GET" && !id1) {
        let liste = [...((db.payouts || {})[account] || [])].sort((a, b) => b.created - a.created || (a.id < b.id ? 1 : -1));
        if (p.created?.gte) liste = liste.filter((x) => x.created >= Number(p.created.gte));
        if (p.starting_after) { const i = liste.findIndex((x) => x.id === p.starting_after); liste = i >= 0 ? liste.slice(i + 1) : []; }
        const limit = Math.min(100, Math.max(1, Number(p.limit) || 10));
        const mitZiel = [].concat(p.expand || []).includes("data.destination");
        const data = liste.slice(0, limit).map((x) => (mitZiel ? { ...x, destination: { id: x.destination, object: "bank_account", bank_name: x._bank?.name || "Testbank", last4: x._bank?.last4 || "3000", currency: "eur" } } : x));
        return { object: "list", data, has_more: liste.length > limit, url: "/v1/payouts" };
      }
      if (res1 === "payouts" && method === "GET" && id1) { const x = ((db.payouts || {})[account] || []).find((y) => y.id === id1); if (!x) throw new SimFehler(404, "Auszahlung fehlt"); return x; }
      if (res1 === "balance" && method === "GET") {
        const b = (db.balances || {})[account] || { verfuegbar: 0, unterwegs: 0 };
        return { object: "balance", livemode: false, available: [{ amount: b.verfuegbar, currency: "eur" }], pending: [{ amount: b.unterwegs, currency: "eur" }] };
      }
      throw new SimFehler(404, "Simulation: " + path + " nicht nachgebildet");
    });
  }

  // Zahlung abschließen (Checkout-Testkasse oder eingebettetes Bezahlfeld)
  function bezahle(db, emit, pi, pm) {
    const ziel = pi.transfer_data?.destination;
    pi.status = "succeeded";
    pi.payment_method_types = [pmDetails(pm).type];
    pi.latest_charge = charge(db, { amount: pi.amount, pm, fee: pi.application_fee_amount, ziel });
    // Wie live bei Klarna: Transfer, Plattformgebühr und Gebühr hängt Stripe erst später an (Schalter /mock/klarna-verzoegert, danach /mock/nachtragen/<pi>)
    if (db.sim_klarna_verzoegert && pm === "klarna" && ziel) {
      const c = pi.latest_charge;
      c.verzoegert = { transfer: c.transfer, application_fee: c.application_fee, balance_transaction: c.balance_transaction };
      c.transfer = null; c.application_fee = null; c.balance_transaction = null;
    }
  }

  // ---------- Seiten / Aktionen ----------
  // parts: Pfad-Teile nach pageBase, form: Formular-/JSON-Daten, query: URLSearchParams
  // Rückgabe: { html } | { json } | { redirect } | { status, text }
  async function page(method, parts, form = {}, query = new URLSearchParams()) {
    const [art, id] = parts;
    if (art === "pay") {
      return tx(async (db, emit) => {
        const s = db.sessions[id];
        if (!s) return { status: 404, text: "unbekannt" };
        if (method === "GET") return { html: seite("Stripe (Test)", `
          <h2>Stripe Testkasse</h2><p>Modus: <b>${s.mode}</b>${s.amount_total ? " · Betrag: " + (s.amount_total / 100).toFixed(2) + " €" : ""}</p>
          <form method=post><input type=hidden name=pm value=card><button id=pay style="padding:12px 20px;font-size:16px">${s.mode === "setup" ? "Zahlungsmethode speichern" : "Mit Karte bezahlen"}</button></form>
          ${s.mode === "subscription" && !s.account ? '<form method=post><input type=hidden name=pm value=card><input type=hidden name=firma value=1><button id=pay-firma style="padding:8px 14px;margin-top:8px">Als Unternehmen bezahlen (mit Rechnungsadresse und USt-IdNr.)</button></form>' : ""}
          ${(s.account || s.payment_intent_data?.transfer_data) && [].concat(s.payment_method_types || ["card", "klarna"]).includes("klarna") ? '<form method=post><input type=hidden name=pm value=klarna><button id=pay-klarna style="padding:12px 20px;font-size:16px;margin-top:8px">Mit Klarna (Raten) bezahlen</button></form><form method=post><input type=hidden name=pm value=klarna-abgelehnt><button id=pay-klarna-abgelehnt style="padding:8px 14px;margin-top:8px">Klarna lehnt ab (Test)</button></form>' : ""}
          ${s.last_error ? `<p id=fehler style="color:#a00">${esc(s.last_error)}</p>` : ""}
          <p><a id=cancel href="${esc(s.cancel_url)}">Abbrechen</a></p>`) };
        // Klarna lehnt ab (wie live: Checkout bleibt offen, der PaymentIntent trägt den Fehler)
        if (form.pm === "klarna-abgelehnt") {
          const pi = { id: rid("pi"), object: "payment_intent", amount: s.amount_total, status: "requires_payment_method", payment_method_types: ["klarna"], metadata: s.payment_intent_data?.metadata || {}, account: s.account, refunded: 0,
            last_payment_error: { code: "payment_method_provider_decline", message: "The customer's payment was declined by Klarna (Simulation).", payment_method: { type: "klarna" } } };
          db.paymentIntents[pi.id] = pi; s.payment_intent = pi.id; s.last_error = "Klarna hat die Zahlung abgelehnt. Bitte wähle eine andere Zahlungsart.";
          return { redirect: `${pageBase}/pay/${s.id}` };
        }
        s.status = "complete";
        if (!s.account) s.customer_details = simKundendaten(db, s, form.firma === "1");
        const ziel = s.payment_intent_data?.transfer_data?.destination;
        if (s.mode === "payment" && (s.account || ziel)) {
          const pmType = form.pm || "card";
          const pi = { id: rid("pi"), object: "payment_intent", amount: s.amount_total, metadata: s.payment_intent_data?.metadata || {}, application_fee_amount: s.payment_intent_data?.application_fee_amount || null, transfer_data: s.payment_intent_data?.transfer_data || null, account: s.account, refunded: 0 };
          bezahle(db, emit, pi, pmType);
          db.paymentIntents[pi.id] = pi;
          s.payment_intent = pi.id; s.payment_status = "paid";
          emit("checkout.session.completed", s, s.account || undefined);
          return { redirect: s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id) };
        }
        if (s.mode === "subscription") {
          // Paket Monatlich: Abo + erste Monatsrechnung (bezahlt)
          const testTage = Number(s.subscription_data?.trial_period_days) || 0;
          const jetztS = Math.floor(Date.now() / 1000);
          // Fester Start (trial_end als Zeitpunkt, z. B. Gratismonat bis Monatsende) wie bei Stripe: „trialing“ bis dahin
          const trialEnde = testTage ? jetztS + testTage * 86400 : Number(s.subscription_data?.trial_end) > jetztS ? Number(s.subscription_data.trial_end) : 0;
          // Intervall und Betrag wie bei Stripe am Abo (items.data[0].price), Woche seit 28.12.2026: Periode 7 Tage, sonst 30 Tage
          const li0 = [].concat(s.line_items)[0] || {};
          const intervall = li0.price_data?.recurring?.interval === "week" ? "week" : "month";
          const preis = { unit_amount: Number(li0.price_data?.unit_amount) || 0, currency: "eur", recurring: { interval: intervall } };
          const sub = { id: rid("sub"), object: "subscription", customer: s.customer, status: trialEnde ? "trialing" : "active", cancel_at_period_end: false, metadata: s.subscription_data?.metadata || {},
            items: { data: [{ price: preis, quantity: 1 }] }, plan: { amount: preis.unit_amount, interval: intervall }, sim_brutto: li0.tax_rates ? Math.round(preis.unit_amount * 1.19) : preis.unit_amount,
            ...(trialEnde ? { trial_start: jetztS, trial_end: trialEnde } : {}), current_period_end: trialEnde || jetztS + periodeS(intervall),
            // Wie Stripe: mit payment_method_collection "if_required" und 0 € heute wird keine Zahlungsmethode abgefragt (Testwoche ohne Karte)
            default_payment_method: s.payment_method_collection === "if_required" && !(s.amount_total > 0) ? null : rid("pm") };
          db.subscriptions = db.subscriptions || {}; db.subscriptions[sub.id] = sub;
          const inv = { id: rid("in"), object: "invoice", created: Math.floor(Date.now() / 1000), customer: s.customer, subscription: sub.id, number: "TEST-" + db.invoiceNr++, status: "paid", amount_due: s.amount_total, amount_paid: s.amount_total, hosted_invoice_url: `${pageBase}/invoice`, metadata: {} };
          db.invoices[inv.id] = inv; sub.latest_invoice = inv.id; s.invoice = inv.id; s.subscription = sub.id; s.payment_status = "paid";
        } else if (s.mode === "payment") {
          s.payment_intent = rid("pi"); s.payment_status = "paid";
          if (String(s.invoice_creation?.enabled) === "true") {
            const inv = { id: rid("in"), object: "invoice", created: Math.floor(Date.now() / 1000), customer: s.customer, number: "TEST-" + db.invoiceNr++, status: "paid", amount_due: s.amount_total, amount_paid: s.amount_total, hosted_invoice_url: `${pageBase}/invoice`, metadata: s.invoice_creation.invoice_data?.metadata || {}, payment_intent: s.payment_intent };
            db.invoices[inv.id] = inv; s.invoice = inv.id;
          }
        } else {
          const si = { id: rid("seti"), payment_method: rid("pm"), metadata: s.setup_intent_data?.metadata || {} };
          db.setupIntents[si.id] = si; s.setup_intent = si.id;
        }
        emit("checkout.session.completed", s);
        return { redirect: s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id) };
      });
    }
    if (art === "invoice") return { html: seite("Rechnung (Test)", "<h1>Rechnung (Simulation)</h1>") };
    if (art === "express") return { html: seite("Express-Dashboard (Test)", `<h2>Stripe Express-Dashboard (Simulation)</h2><p>Konto ${esc(id)}</p>`) };
    if (art === "onboard") {
      return tx(async (db, emit) => {
        const a = db.accounts[id];
        if (!a) return { status: 404, text: "unbekannt" };
        if (method === "GET") return { html: seite("Stripe Onboarding (Test)", `<h2>Stripe Onboarding (Simulation)</h2><p>Konto ${esc(a.id)} für ${esc(a.email)}</p><form method=post><button id=onboard style="padding:12px 20px">Angaben absenden</button></form>`) };
        Object.assign(a, { charges_enabled: true, payouts_enabled: true, details_submitted: true });
        simKontoAdresse(db, a);
        emit("account.updated", a, a.id);
        return { redirect: query.get("return") || "/" };
      });
    }
    // Eingebettete Einrichtung (Simulation der Connect-Komponente „account-onboarding“)
    if (art === "onboarding-fertig" && method === "POST") {
      return tx(async (db, emit) => {
        const a = db.accounts[id];
        if (!a) return { status: 404, text: "unbekannt" };
        Object.assign(a, { charges_enabled: true, payouts_enabled: true, details_submitted: true, sim_angaben: { name: String(form.name || "").slice(0, 80), iban: String(form.iban || "").slice(-4) } });
        simKontoAdresse(db, a);
        emit("account.updated", a, a.id);
        return { json: { ok: true } };
      });
    }
    // Eingebettetes Bezahlfeld (Simulation des Payment Element): { pi, client_secret, pm }
    if (art === "bestaetigen" && method === "POST") {
      return tx(async (db, emit) => {
        const pi = db.paymentIntents[form.pi];
        if (!pi || pi.client_secret !== form.client_secret) return { status: 404, json: { error: "Zahlung nicht gefunden" } };
        if (pi.status === "succeeded") return { json: { status: pi.status } };
        if (form.pm === "abgelehnt") { emit("payment_intent.payment_failed", { ...pi, last_payment_error: { message: "Karte abgelehnt (Simulation)" } }, pi.account || undefined); return { status: 402, json: { error: "Deine Karte wurde abgelehnt (Simulation)." } }; }
        bezahle(db, emit, pi, ["klarna", "apple_pay", "google_pay"].includes(form.pm) ? form.pm : "card");
        emit("payment_intent.succeeded", pi, pi.account || undefined);
        return { json: { status: pi.status } };
      });
    }
    return { status: 404, text: "unbekannt" };
  }

  // ---------- Test-Hilfen (nur lokal über /mock/…) ----------
  async function mock(parts, query, daten = {}) {
    const [art, id] = parts;
    if (art === "state") return load();
    return tx(async (db, emit) => {
      // Checkout-Sitzung als bezahlt markieren, OHNE Webhook (Test: Zahlung durch, Webhook noch unterwegs)   POST /mock/sitzung-bezahlt/<cs>
      if (art === "sitzung-bezahlt") {
        const s = db.sessions[id];
        if (!s) return { error: "Sitzung unbekannt" };
        s.status = "complete"; s.payment_status = "paid";
        return { ok: true };
      }
      // Auszahlung an ein verbundenes Konto anlegen und payout.paid bzw. payout.failed als Connect-Webhook senden
      //   POST /mock/payout { account, amount, status: "paid"|"failed"|"in_transit"|"pending", arrival_date? }
      if (art === "payout") {
        const account = daten.account || query.get("account");
        if (!db.accounts[account]) return { error: "Konto unbekannt" };
        const status = ["paid", "failed", "in_transit", "pending", "canceled"].includes(daten.status) ? daten.status : "paid";
        const jetzt = Math.floor(Date.now() / 1000);
        const po = {
          id: rid("po"), object: "payout", amount: Number(daten.amount) || 10000, currency: "eur", status, method: "standard", type: "bank_account",
          created: Number(daten.created) || jetzt, arrival_date: Number(daten.arrival_date) || jetzt + 2 * 86400, destination: "ba_" + account.slice(5, 17),
          failure_code: status === "failed" ? daten.failure_code || "account_closed" : null, failure_message: status === "failed" ? "The bank account has been closed." : null,
          // Nur im Nachbau: Bankname/Endziffern fürs Ziel-Konto (Standard „Testbank ••3000“), z. B. für glaubwürdige Store-Bilder
          ...(daten.bank_name ? { _bank: { name: String(daten.bank_name).slice(0, 40), last4: String(daten.last4 || "3000").slice(-4) } } : {}),
        };
        db.payouts = db.payouts || {};
        (db.payouts[account] = db.payouts[account] || []).push(po);
        if (status === "paid" || status === "failed") emit("payout." + status, po, account);
        return po;
      }
      if (art === "saldo") {
        db.balances = db.balances || {};
        db.balances[id] = { verfuegbar: Number(query.get("verfuegbar")) || 0, unterwegs: Number(query.get("unterwegs")) || 0 };
        return { ok: true };
      }
      if (art === "dispute") {
        const pi = db.paymentIntents[id];
        const d = { id: rid("dp"), object: "dispute", payment_intent: pi.id, charge: pi.latest_charge.id, amount: pi.amount, reason: "product_not_received", status: "needs_response", evidence_details: { due_by: Math.floor(Date.now() / 1000) + 7 * 86400 } };
        const acc = pi.account || undefined;
        emit("charge.dispute.created", d, acc);
        if (!acc) emit("charge.dispute.funds_withdrawn", d, acc);
        const status = query.get("status") || "lost";
        if (!acc && status === "won") emit("charge.dispute.funds_reinstated", { ...d, status }, acc);
        emit("charge.dispute.closed", { ...d, status }, acc);
        return { ok: true };
      }
      // Tap to Pay: Karte am Handy des Studios vorgehalten → PaymentIntent (card_present) bezahlt + payment_intent.succeeded   POST /mock/terminal-zahlen/<pi>
      if (art === "terminal-zahlen") {
        const pi = db.paymentIntents[id];
        if (!pi || ![].concat(pi.payment_method_types || []).includes("card_present")) return { error: "Kein Terminal-PaymentIntent" };
        bezahle(db, emit, pi, "card_present");
        emit("payment_intent.succeeded", pi, pi.account || undefined);
        return { ok: true, status: pi.status };
      }
      if (art === "webhooks") { db.sim_webhooks_aus = query.get("an") !== "1"; return { ok: true, webhooksAus: db.sim_webhooks_aus }; }
      if (art === "session-fehler") { db.accounts[id].sim_session_fehler = query.get("stufe") || "voll"; return { ok: true }; }
      if (art === "kuendigen-fehler") { db.sim_kuendigen_fehler = query.get("an") !== "0"; return { ok: true, kuendigenFehler: db.sim_kuendigen_fehler }; }
      if (art === "klarna-verzoegert") { db.sim_klarna_verzoegert = query.get("an") !== "0"; return { ok: true, klarnaVerzoegert: db.sim_klarna_verzoegert }; }
      // Stripe hängt die verzögerten Daten an den Charge und meldet charge.updated
      if (art === "nachtragen") {
        const pi = db.paymentIntents[id];
        const c = pi?.latest_charge;
        if (!c?.verzoegert) return { ok: false };
        Object.assign(c, c.verzoegert); delete c.verzoegert;
        if (query.get("ereignis") !== "0") emit("charge.updated", { id: c.id, object: "charge", payment_intent: pi.id, amount: pi.amount, application_fee: c.application_fee, transfer: c.transfer }, pi.account || undefined);
        return { ok: true, transfer: c.transfer, application_fee: c.application_fee };
      }
      // Einfache Anmeldung: Checkout liefert Firmendaten (Rechnungsadresse + USt-IdNr.) bzw. Konto-Einrichtung ohne Adresse   POST /mock/checkout-firma?an=1|0, /mock/konto-ohne-adresse?an=1|0
      if (art === "checkout-firma") { db.sim_checkout_firma = query.get("an") !== "0"; return { ok: true, checkoutFirma: db.sim_checkout_firma }; }
      if (art === "konto-ohne-adresse") { db.sim_konto_ohne_adresse = query.get("an") !== "0"; return { ok: true, kontoOhneAdresse: db.sim_konto_ohne_adresse }; }
      if (art === "konto-privat-adresse") { db.sim_konto_privat_adresse = query.get("an") !== "0"; return { ok: true, kontoPrivatAdresse: db.sim_konto_privat_adresse }; }
      if (art === "ohne-klarna") { db.accounts[id].sim_ohne_klarna = true; return { ok: true }; }
      if (art === "refund") {
        const pi = db.paymentIntents[id];
        const amount = Number(query.get("amount") || pi.amount);
        pi.refunded = amount;
        emit("charge.refunded", { id: pi.latest_charge.id, object: "charge", payment_intent: pi.id, amount: pi.amount, amount_refunded: amount, application_fee: pi.latest_charge.application_fee }, pi.account || undefined);
        return { ok: true };
      }
      // Abo-Sperre (30.11.2026): Folgerechnung eines Abos   POST /mock/abo-rechnung/<sub>?ergebnis=fehlgeschlagen|bezahlt[&basil=1][&billing_reason=…]
      //   fehlgeschlagen: neue offene Rechnung (latest_invoice), Abo past_due, Ereignis invoice.payment_failed
      //   bezahlt: offene Rechnung des Abos (sonst neue) bezahlt, Abo active, Ereignis invoice.paid
      //   basil=1: Rechnung im Format ab API-Version 2025-03-31 (ohne invoice.subscription, Abo unter parent.subscription_details)
      if (art === "abo-rechnung") {
        const sub = (db.subscriptions || {})[id];
        if (!sub) return { error: "Abo unbekannt" };
        const basil = query.get("basil") === "1";
        const zuAbo = (i) => i.subscription === sub.id || i.parent?.subscription_details?.subscription === sub.id;
        let inv = query.get("ergebnis") === "bezahlt" ? Object.values(db.invoices).find((i) => zuAbo(i) && i.status === "open") : null;
        if (!inv) {
          inv = { id: rid("in"), object: "invoice", created: Math.floor(Date.now() / 1000), customer: sub.customer, number: "TEST-" + db.invoiceNr++, status: "open", amount_due: Number(query.get("betrag")) || sub.sim_brutto || 4990, amount_paid: 0,
            amount_remaining: Number(query.get("betrag")) || sub.sim_brutto || 4990, hosted_invoice_url: `${pageBase}/invoice/${db.invoiceNr}`, billing_reason: query.get("billing_reason") || "subscription_cycle", metadata: {},
            ...(basil ? { parent: { type: "subscription_details", subscription_details: { subscription: sub.id, metadata: sub.metadata || {} } } } : { subscription: sub.id }) };
          db.invoices[inv.id] = inv;
        }
        sub.latest_invoice = inv.id;
        if (query.get("ergebnis") === "bezahlt") {
          inv.status = "paid"; inv.amount_paid = inv.amount_due; inv.amount_remaining = 0; sub.status = "active";
          // Neue Periode (Woche: +7 Tage, Monat: +30 Tage), wie Stripe bei subscription_cycle
          if (inv.billing_reason === "subscription_cycle") sub.current_period_end = Math.max(Number(sub.current_period_end) || 0, Math.floor(Date.now() / 1000)) + periodeS(sub.plan?.interval);
          emit("invoice.paid", inv);
        } else { sub.status = "past_due"; emit("invoice.payment_failed", inv); }
        return { ok: true, invoice: inv.id, status: sub.status };
      }
      // Testwoche zu Ende (25.12.2026)   POST /mock/testende/<sub>
      //   ohne Zahlungsmittel: wie Stripe mit trial_settings missing_payment_method "cancel" → Abo beendet am trial_end, customer.subscription.deleted
      //   mit Zahlungsmittel: erste Rechnung bezahlt (invoice.paid), Abo aktiv
      if (art === "testende") {
        const sub = (db.subscriptions || {})[id];
        if (!sub) return { error: "Abo unbekannt" };
        const kunde = db.customers[sub.customer] || {};
        if (!sub.default_payment_method && !kunde.invoice_settings?.default_payment_method) {
          sub.status = "canceled"; sub.ended_at = sub.canceled_at = Number(sub.trial_end) || Math.floor(Date.now() / 1000);
          sub.cancellation_details = { reason: "cancellation_requested" };
          if (query.get("ereignis") !== "0") emit("customer.subscription.deleted", sub);
          return { ok: true, status: sub.status };
        }
        const betrag = sub.sim_brutto || 4990;
        sub.current_period_end = (Number(sub.trial_end) || Math.floor(Date.now() / 1000)) + periodeS(sub.plan?.interval);
        const inv = { id: rid("in"), object: "invoice", created: Math.floor(Date.now() / 1000), customer: sub.customer, subscription: sub.id, number: "TEST-" + db.invoiceNr++, status: "paid", amount_due: betrag, amount_paid: betrag, hosted_invoice_url: `${pageBase}/invoice`, billing_reason: "subscription_cycle", metadata: {} };
        db.invoices[inv.id] = inv; sub.latest_invoice = inv.id; sub.status = "active";
        emit("invoice.paid", inv);
        return { ok: true, status: sub.status, invoice: inv.id };
      }
      // Stripe meldet 3 Tage vor dem Ende der Testphase   POST /mock/trial-will-end/<sub>
      if (art === "trial-will-end") {
        const sub = (db.subscriptions || {})[id];
        if (!sub) return { error: "Abo unbekannt" };
        emit("customer.subscription.trial_will_end", sub);
        return { ok: true };
      }
      // Abo-Status setzen (ohne Rechnung)   POST /mock/abo-status/<sub>?status=past_due|unpaid|active|canceled[&grund=payment_failed][&ereignis=0]
      //   sendet customer.subscription.updated (bzw. .deleted bei canceled), außer ereignis=0 (Test: Ereignis fehlt → täglicher Abgleich)
      if (art === "abo-status") {
        const sub = (db.subscriptions || {})[id];
        if (!sub) return { error: "Abo unbekannt" };
        sub.status = query.get("status") || "active";
        if (sub.status === "canceled") { sub.canceled_at = Math.floor(Date.now() / 1000); sub.cancellation_details = { reason: query.get("grund") || "payment_failed" }; }
        if (query.get("ereignis") !== "0") emit(sub.status === "canceled" ? "customer.subscription.deleted" : "customer.subscription.updated", sub);
        return { ok: true, status: sub.status };
      }
      if (art === "pay-invoice" || art === "fail-invoice") {
        const inv = db.invoices[id];
        if (art === "pay-invoice") { inv.status = "paid"; inv.amount_paid = inv.amount_due; inv.payment_intent = rid("pi"); emit("invoice.paid", inv); }
        else emit("invoice.payment_failed", inv);
        return { ok: true };
      }
      return { error: "unbekannt" };
    });
  }

  return { call, page, mock };
}

// Signierter Webhook an die eigene Site (gleiches Format wie Stripe)
export function signiere(payload, secret) {
  const t = Math.floor(Date.now() / 1000);
  return `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;
}
export async function sendeWebhook(url, secret, type, object, account) {
  const payload = JSON.stringify({ id: rid("evt"), type, ...(account ? { account } : {}), data: { object } });
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": signiere(payload, secret) }, body: payload });
  return r.status;
}
