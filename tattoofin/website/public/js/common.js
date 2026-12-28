// Gemeinsame Helfer für alle Seiten (window.TF, Alias window.Ted)
window.Ted = window.TF = (function () {
  var cfgPromise;
  function config() {
    if (!cfgPromise) cfgPromise = fetch("/api/config").then(function (r) { return r.json(); });
    return cfgPromise;
  }
  // Ohne zweites Argument: ganze Euro ohne Nachkomma („49 €“), sonst automatisch mit Cent („49,90 €“, „41,93 €“), damit nie gerundet wird.
  function euro(cent, nachkomma) {
    if (nachkomma === undefined) nachkomma = Math.round(Number(cent) || 0) % 100 !== 0;
    return (cent / 100).toLocaleString("de-DE", { minimumFractionDigits: nachkomma ? 2 : 0, maximumFractionDigits: nachkomma ? 2 : 0 }) + " €";
  }
  // Monatspreis: Hauptzahl inkl. MwSt., netto klein dahinter („49,90 € im Monat inkl. MwSt. (41,93 € netto)“)
  function monatPreis(nettoCent, ustProzent) {
    var u = ustProzent == null ? 19 : ustProzent;
    return euro(Math.round(nettoCent * (100 + u) / 100), true) + " im Monat inkl. MwSt. (" + euro(nettoCent, true) + " netto)";
  }
  // Wochenpreis (seit 28.12.2026): „11,50 € pro Woche inkl. MwSt. (9,66 € netto), rund 50 € im Monat, wöchentlich abgebucht“
  function wochePreis(nettoCent, ustProzent) {
    var u = ustProzent == null ? 19 : ustProzent, b = Math.round(nettoCent * (100 + u) / 100);
    return euro(b, true) + " pro Woche inkl. MwSt. (" + euro(nettoCent, true) + " netto), rund " + Math.round(b * 52 / 12 / 100) + " € im Monat, wöchentlich abgebucht";
  }
  // Preis für NEUE Bestellungen aus /api/config (aboIntervall „woche“ → Wochenpreis, sonst Monatspreis)
  function neuPreis(c) {
    c = c || {};
    if (c.aboIntervall === "woche" && c.wocheNetto) return wochePreis(c.wocheNetto, c.ustProzent);
    return c.monatNetto ? monatPreis(c.monatNetto, c.ustProzent) : "49,90 € im Monat inkl. MwSt.";
  }
  // Preis eines Studios aus der Studio-Ansicht (preisText vom Server, sonst Wochen-/Monatsfelder)
  function studioPreis(d) {
    d = d || {};
    if (d.preisText) return d.preisText;
    if (d.intervall === "woche") return wochePreis(Number(d.wocheNetto) || 966);
    return monatPreis(Number(d.monatNetto) || 4193);
  }
  function datum(iso) {
    if (!iso) return "–";
    return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  async function api(path, opts) {
    opts = opts || {};
    var r;
    try {
      r = await fetch(path, {
        method: opts.method || (opts.body ? "POST" : "GET"),
        headers: Object.assign({ "content-type": "application/json" }, opts.headers || {}),
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        credentials: "same-origin",
      });
    } catch (e) {
      // Funkloch: der Browser meldet sonst nur „Failed to fetch“ (englisch)
      var ne = new Error("Keine Verbindung. Bitte prüfe dein Netz und versuch es nochmal."); ne.netz = true; throw ne;
    }
    var data = {};
    try { data = await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error(data.error || "Fehler " + r.status); err.status = r.status; err.code = data.code || ""; err.data = data; throw err; }
    return data;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  // data-c="kaufNetto|euro" → füllt Werte aus /api/config
  function fill(c) {
    document.querySelectorAll("[data-c]").forEach(function (el) {
      var parts = el.dataset.c.split("|"), v = c[parts[0]];
      if (v === undefined) return;
      if (parts[1] === "euro") v = euro(v);
      if (parts[1] === "brutto") v = euro(Math.round(v * (100 + c.ustProzent) / 100));
      if (parts[1] === "cent2") v = euro(v, true);
      if (parts[1] === "brutto2") v = euro(Math.round(v * (100 + c.ustProzent) / 100), true);
      if (parts[1] === "rest") v = 100 - v;
      el.textContent = v;
    });
  }
  // Abo-Sperre (30.11.2026): Hinweis im Studio-Bereich, wenn das Tattoofin-Abo nicht bezahlt ist (Antwort 403 code "abo_gesperrt").
  // Nur im Browser (nie in der App). Knöpfe: offene Rechnung bezahlen, Zahlungsmittel ändern (Stripe-Kundenportal), Stripe-Konto (Auszahlungen
  // und Erstattungen an Kunden), kündigen, abmelden. Abo beendet: kein Bezahl-Knopf (die alte Rechnung startet kein neues Abo), stattdessen „Uns schreiben“.
  var KONTAKT = "info@tattoofin.de";
  // Testwoche ohne Karte zu Ende (26.12.2026, Grund testende_ohne_karte): eigener Hinweis mit Knopf „Karte hinterlegen und weitermachen“
  // (POST /api/portal/karte → Stripe-Checkout neues Abo). Die Sperre endet sofort mit der Zahlung.
  function testendeBox(d) {
    var knopf = function (art, klasse, label) { return '<button type="button" class="btn ' + klasse + '" data-sperre="' + art + '">' + label + "</button>"; };
    return '<div style="padding:0 16px"><div class="sperre" role="alert" style="max-width:520px;margin:24px auto;padding:20px;border-radius:16px;background:#fff;color:#13243d;text-align:left;box-shadow:0 2px 12px rgba(0,0,0,.08)">' +
      '<h2 style="margin:0 0 10px;font-size:22px">Deine Testwoche ist vorbei. Karte hinterlegen und weitermachen</h2>' +
      '<p style="margin:0 0 10px">Weil keine Karte hinterlegt war, ist dein Zugang pausiert: Zahlungslinks, Zahlseite und Gutschein-Verkauf sind gesperrt. Es sind keine Kosten entstanden.</p>' +
      '<p style="margin:0 0 16px">Mit Karte geht es sofort weiter, alles ist noch da. Paket ' + (d.intervall === "woche" ? "Wöchentlich" : "Monatlich") + ': ' + esc(studioPreis(d)) + ', ohne Provision, ' + (d.intervall === "woche" ? "zum Ende jeder Woche kündbar. Die erste Wochenzahlung" : "monatlich kündbar. Die erste Monatszahlung") + ' ist gleich beim Weitermachen.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
        knopf("karte", "gold", "Karte hinterlegen und weitermachen") +
        knopf("stripe", "", "Stripe-Konto öffnen (Auszahlungen und Erstattungen)") +
        knopf("abmelden", "ghost", "Abmelden") +
      "</div>" +
      '<p class="klein" style="margin:14px 0 0">Geld, das deine Kunden schon bezahlt haben, wird dir wie gewohnt ausgezahlt.</p>' +
      '<p class="klein" data-sperre="meldung" role="status" style="margin:10px 0 0"></p></div></div>';
  }
  function sperrBox(d) {
    d = d || {}; var sp = d.sperre || {}, beendet = sp.grund === "abo_beendet";
    if (sp.grund === "testende_ohne_karte") return testendeBox(d);
    var umfang = "dein Studio-Bereich, deine Zahlungslinks, deine Zahlseite und dein Gutschein-Verkauf";
    var text = beendet
      ? "Dein Tattoofin-Abo wurde beendet, weil die Zahlung nicht geklappt hat. Darum sind " + umfang + " gesperrt. Schreib uns an " + KONTAKT + ", dann klären wir das zusammen und schalten dich wieder frei."
      : "Die letzte Zahlung für dein Tattoofin-Abo hat nicht geklappt. Bis sie da ist, sind " + umfang + " gesperrt. Sobald bezahlt ist, geht alles von selbst wieder an. In der Tattoofin-App meldest du dich danach einmal neu an.";
    var knopf = function (art, klasse, label) { return '<button type="button" class="btn ' + klasse + '" data-sperre="' + art + '">' + label + "</button>"; };
    return '<div style="padding:0 16px"><div class="sperre" role="alert" style="max-width:520px;margin:24px auto;padding:20px;border-radius:16px;background:#fff;color:#13243d;text-align:left;box-shadow:0 2px 12px rgba(0,0,0,.08)">' +
      '<h2 style="margin:0 0 10px;font-size:22px">' + esc(d.error || "Dein Abo ist nicht bezahlt") + "</h2>" +
      '<p style="margin:0 0 10px">' + esc(text) + "</p>" +
      '<p style="margin:0 0 16px">Geld, das deine Kunden schon bezahlt haben, wird dir wie gewohnt ausgezahlt. Erstattungen an Kunden machst du weiter in deinem Stripe-Konto.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
        (beendet
          ? '<a class="btn dark" data-sperre="schreiben" href="mailto:' + KONTAKT + '" style="text-align:center">Uns schreiben</a>'
          : (sp.rechnungUrl ? '<a class="btn dark" data-sperre="rechnung" href="' + esc(sp.rechnungUrl) + '" rel="noopener" style="text-align:center">Rechnung jetzt bezahlen</a>' : "") +
            knopf("portal", sp.rechnungUrl ? "" : "dark", sp.rechnungUrl ? "Zahlungsmittel ändern" : "Rechnung bezahlen oder Zahlungsmittel ändern")) +
        knopf("stripe", "", "Stripe-Konto öffnen (Auszahlungen und Erstattungen)") +
        knopf("abmelden", "ghost", "Abmelden") +
      "</div>" +
      (d.kuendigung ? '<p class="klein" style="margin:14px 0 0">Gekündigt zum ' + esc(datum(d.kuendigung.zum)) + ".</p>"
        : beendet ? "" : '<p class="klein" style="margin:14px 0 0"><button type="button" data-sperre="kuendigen" data-zeitraum="' + (d.intervall === "woche" ? "woche" : "monat") + '" style="background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit">Tattoofin kündigen</button></p>') +
      '<p class="klein" data-sperre="meldung" role="status" style="margin:10px 0 0"></p></div></div>';
  }
  function sperrKnoepfe(box) {
    var meld = function (t) { var m = box.querySelector('[data-sperre="meldung"]'); if (m) m.textContent = t; };
    box.addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-sperre]"); if (!b || b.tagName === "A") return;
      var art = b.getAttribute("data-sperre"), w = null;
      try {
        if (art === "karte") { b.disabled = true; meld("Einen Moment, die sichere Stripe-Seite öffnet sich …"); var kk = await api("/api/portal/karte", { body: {} }); location.href = kk.url; return; }
        if (art === "portal") { b.disabled = true; var r = await api("/api/portal/rechnungen", { body: {} }); location.href = r.url; }
        if (art === "stripe") { w = window.open("", "_blank"); var sd = await api("/api/portal/stripe-dashboard", { body: {} }); if (w) w.location.href = sd.url; else location.href = sd.url; }
        if (art === "abmelden") { await api("/api/logout", { method: "POST" }); location.href = "/login.html"; }
        if (art === "kuendigen") {
          // Wochen-Abo (seit 28.12.2026): zum Ende der laufenden Woche, Bestand: zum Ende des laufenden Monats
          if (!confirm("Tattoofin wirklich kündigen? Dein Abo endet dann zum Ende " + (b.getAttribute("data-zeitraum") === "woche" ? "der laufenden Woche." : "des laufenden Monats."))) return;
          var k = await api("/api/portal/kuendigung", { body: { grund: "" } });
          meld("Gekündigt" + (k.kuendigung && k.kuendigung.zum ? " zum " + datum(k.kuendigung.zum) : "") + ". Die Bestätigung kommt per E-Mail.");
        }
      } catch (err) { if (w) w.close(); b.disabled = false; meld(err.message); }
    });
  }
  return { config: config, euro: euro, monatPreis: monatPreis, wochePreis: wochePreis, neuPreis: neuPreis, studioPreis: studioPreis, datum: datum, api: api, esc: esc, fill: fill, sperrBox: sperrBox, sperrKnoepfe: sperrKnoepfe };
})();
