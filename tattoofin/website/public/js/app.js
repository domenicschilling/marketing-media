// Tattoofin Studio-App (Dashboard). Eine Seite, Ansichten über #hash. Daten: /api/portal (nur das eigene Studio).
(function () {
  var D = null, geladenAm = 0, sess = null, sessLaden = null, filter = "alle", installEvent = null;
  var $ = function (id) { return document.getElementById(id); };
  var e = TF.esc, euro = TF.euro, dat = TF.datum;
  var STATUS = { offen: "offen", in_pruefung: "in Prüfung", bezahlt: "bezahlt", storniert: "storniert", abgebrochen: "abgebrochen", fehlgeschlagen: "fehlgeschlagen", erstattet: "erstattet", rueckgebucht: "zurückgebucht" };
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var merke = { get: function (k) { try { return localStorage.getItem(k); } catch (x) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (x) {} } };

  function toast(t, fehler) {
    var b = $("toast"); b.textContent = t; b.className = "toast" + (fehler ? " err" : "");
    clearTimeout(toast.t); toast.t = setTimeout(function () { b.classList.add("hidden"); }, fehler ? 6000 : 3500);
  }
  function qr(el, text, size) { el.innerHTML = ""; if (window.QRCode) new QRCode(el, { text: text, width: size || 300, height: size || 300, colorDark: "#13243d", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M }); var im = el.querySelector("img"); if (im) im.alt = "QR-Code: " + text; }
  var prov = function () { return D.studio.modell === "provision"; };
  var an = function (z) { return z.status === "rueckgebucht" ? 0 : z.betragCent - (z.erstattetCent || 0) - Math.max(0, (z.gebuehrBruttoCent || 0) - (z.gebuehrErstattetCent || 0)); };

  async function laden() {
    try { D = await TF.api("/api/portal"); geladenAm = Date.now(); }
    catch (err) {
      if (err.status === 401) { location.href = "/login.html?app=1"; return; }
      // Abo-Sperre: nur der Hinweis mit Bezahl-Knopf (30.11.2026)
      if (err.code === "abo_gesperrt") { gesperrt(err.data); return; }
      $("laden").innerHTML = "<p>" + e(err.message) + "</p>"; return;
    }
    $("laden").classList.add("hidden"); $("app").setAttribute("aria-busy", "false");
    if ($("tabbar")) $("tabbar").classList.remove("hidden");
    rolleSetzen();
    if (D.adminAnsicht && !document.getElementById("admin-ansicht")) {
      document.body.insertAdjacentHTML("afterbegin", '<div id="admin-ansicht" role="status" style="position:sticky;top:0;z-index:200;background:#a8231a;color:#fff;font:700 14px/1.4 system-ui,sans-serif;padding:8px 12px;display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap"><span>Admin-Ansicht: ' + e(D.studio.firma) + ' · nur lesen' + (D.adminAnsicht.aboSperre ? ' · GESPERRT: Abo nicht bezahlt seit ' + e(TF.datum(D.adminAnsicht.aboSperre.seit)) : "") + '</span><a href="/api/admin-ansicht/ende" style="color:#fff;background:rgba(0,0,0,.25);padding:4px 10px;border-radius:99px;text-decoration:none">Zurück zum Admin</a></div>');
    }
    kopf(); route(); aufRueckkehr(); studiosLaden();
  }

  // ---------- Rolle (seit 10.12.2026, Entscheidung Domenic) ----------
  // Team-Adressen haben im Browser dieselben Grenzen wie in der App: kein Kündigen, kein Paket- oder Vertragswechsel, kein Auszahlungskonto,
  // keine Inhaber-Einstellungen. CSS blendet .nur-inhaber aus (html[data-rolle="team"]), der Server sperrt die Bereiche ohnehin (403).
  // "unklar" (ältere Sitzung ohne Adresse): alles sichtbar, Inhaber-Bereiche antworten mit „Bitte einmal neu einloggen“.
  function team() { return Boolean(D && D.rolle === "team"); }
  function inhaberBereich() { return Boolean(D && (D.rolle === "inhaber" || !D.rolle)); }
  function rolleSetzen() { document.documentElement.setAttribute("data-rolle", (D && D.rolle) || "inhaber"); }
  var NUR_INHABER_TEXT = "Das macht der Inhaber deines Studios. Mit deiner Team-Adresse kannst du Zahlungslinks erstellen, Zahlungen ansehen und Gutscheine verkaufen und einlösen.";
  function teamKarte(was) { return '<div class="card-a"><b>' + e(was) + '</b><p class="klein muted">' + e(NUR_INHABER_TEXT) + "</p></div>"; }

  // ---------- Studio-Wechsel (seit 23.11.2026) ----------
  // Nur mit Adress-Sitzung (Login-Link ab 23.11.2026) und mehr als einem Studio sichtbar. Der Server prüft beim Wechsel und bei jedem
  // weiteren Aufruf, ob die Adresse im Zielstudio Inhaber oder Team ist. Wechsel = neues Cookie, dann Seite neu laden (keine alten Daten).
  var studios = [];
  async function studiosLaden() {
    if (D.adminAnsicht) return;
    var r; try { r = await TF.api("/api/portal/studios"); } catch (err) { return; }
    studios = (r && r.studios) || [];
    var mehrere = studios.length > 1;
    $("studio-wechsel").classList.toggle("hidden", !mehrere);
    $("konto-knopf").classList.toggle("hidden", mehrere);  // ein Studio: Konto-Knopf führt zu „Mehr“; mehrere: öffnet den Wechsel
    $("studio-wechsel-2").classList.toggle("hidden", !mehrere);
    $("studio-dialog-email").textContent = r.email || "";
  }
  function studioDialog() {
    var dlg = $("studio-dialog"), liste = $("studio-liste");
    liste.innerHTML = studios.map(function (x) {
      var rolle = x.rolle === "inhaber" ? "Inhaber" : "Team";
      return '<li><button type="button" data-studio="' + e(x.id) + '"' + (x.aktuell ? ' aria-current="true"' : "") + '><span><b>' + e(x.firma) + "</b><small>" + e([x.ort, rolle].filter(Boolean).join(" · ")) + "</small></span>" + (x.aktuell ? '<span class="marke">Aktuell</span>' : "") + "</button></li>";
    }).join("");
    liste.querySelectorAll("button[data-studio]").forEach(function (b) {
      b.onclick = async function () {
        var id = b.getAttribute("data-studio");
        var x = studios.find(function (y) { return y.id === id; });
        if (!x || x.aktuell) { dlg.close(); return; }
        b.disabled = true;
        try {
          await TF.api("/api/portal/studio-wechseln", { body: { studioId: id } });
          try { sessionStorage.setItem("tf-gewechselt", x.firma); } catch (y) {}
          location.hash = "#start"; location.reload();
        } catch (err) {
          b.disabled = false; dlg.close();
          if (err.status === 401) { location.href = "/login.html?app=1"; return; }
          toast(err.message, true); studiosLaden();
        }
      };
    });
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    var aktiv = liste.querySelector('[aria-current="true"]') || liste.querySelector("button"); if (aktiv) aktiv.focus();
  }
  $("studio-wechsel").onclick = studioDialog;
  $("studio-wechsel-2").onclick = studioDialog;
  $("studio-dialog-zu").onclick = function () { $("studio-dialog").close(); };
  $("studio-dialog-konto").onclick = function () { $("studio-dialog").close(); };
  try { var gew = sessionStorage.getItem("tf-gewechselt"); if (gew) { sessionStorage.removeItem("tf-gewechselt"); setTimeout(function () { toast("Du bist jetzt in " + gew + "."); }, 300); } } catch (y) {}

  function kopf() {
    var s = D.studio;
    $("top-firma").textContent = s.firma;
    document.querySelectorAll(".b-avatar .kuerzel").forEach(function (k) { k.textContent = kuerzel(s.firma); });
    var st = $("top-status");
    var adrFehlt = adresseFehlt(s), gVorbei = Boolean(s.gratismonat && s.gratismonat.abgelaufen), bereit = s.stripe.freigegeben && !adrFehlt && !gVorbei;
    st.textContent = bereit ? "✓ Bereit" : gVorbei ? "Gratismonat vorbei" : s.stripe.freigegeben ? "Adresse fehlt noch" : s.stripe.angabenGemacht ? "Stripe prüft" : "Einrichtung offen";
    st.className = "app-top-r" + (bereit ? "" : " warn");
    $("sim-hinweis").classList.toggle("hidden", !s.simulation);
  }

  // Studio-Kürzel im Konto-Knopf, gleiche Regel wie die App (Design/B/BausteineB.swift, StudioAvatar.kuerzel)
  function kuerzel(name) {
    var teile = String(name || "").split(/[ -]+/).filter(Boolean);
    var w = teile.filter(function (x) { return ["tattoo", "studio", "ink", "the", "und", "&"].indexOf(x.toLowerCase()) < 0 || teile.length <= 2; });
    var q = w.length ? w : teile;
    var k = q.slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join("");
    return k || "TF";
  }
  // Kopf wie in der App: Start zeigt Wortmarke und Figur, alle anderen Ansichten ihren Titel (aus der h1 der Ansicht) und „Zurück“
  var KOPF_TITEL = { zahlung: "Zahlung", recht: "Deine rechtliche Lage" };
  function kopfAnsicht(v) {
    var sec = document.querySelector('[data-view="' + v + '"]'), h1 = sec && sec.querySelector(":scope > h1"), zr = sec && sec.querySelector(":scope > .zurueck");
    var start = v === "start", titel = KOPF_TITEL[v] || (h1 ? h1.textContent : "");
    $("kopf-marke").classList.toggle("hidden", !start);
    $("kopf-figur").classList.toggle("hidden", !start);
    $("kopf").classList.toggle("ist-start", start);
    $("kopf-titel").classList.toggle("hidden", start);
    $("kopf-titel").textContent = start ? "" : titel;
    var zb = $("kopf-zurueck");
    zb.classList.toggle("hidden", !zr);
    if (zr) { zb.href = zr.getAttribute("href"); zb.setAttribute("aria-label", zr.textContent.replace(/^←\s*/, "Zurück: ")); }
    document.title = (start ? "Tattoofin – Dein Studio" : titel + " – Tattoofin");
  }

  // Adresse deiner Zahlseite (einfache Anmeldung seit 16.11.2026: kommt aus dem Stripe-Konto oder aus der Karte unten). Demo/Testkasse: nie offen.
  function adresseFehlt(s) { return !s.demo && !s.testmodus && Boolean(s.zahlseiteAdresse && s.zahlseiteAdresse.fehlt); }
  function adresseOffen(s) { return !s.demo && !s.testmodus && Boolean(s.zahlseiteAdresse && (s.zahlseiteAdresse.fehlt || s.zahlseiteAdresse.vorschlag)); }

  // Daten auffrischen, wenn sie älter als maxAlter ms sind (z. B. neue Zahlung eingegangen)
  async function frisch(maxAlter) {
    if (Date.now() - geladenAm < maxAlter) return;
    try { D = await TF.api("/api/portal"); geladenAm = Date.now(); rolleSetzen(); kopf(); } catch (err) { if (err.status === 401) location.href = "/login.html?app=1"; else if (err.code === "abo_gesperrt") gesperrt(err.data); }
  }
  // Abo nicht bezahlt: Dashboard ausblenden, nur Hinweis (TF.sperrBox) zeigen
  var freischaltVersuche = 0;
  function gesperrt(d) {
    // #laden liegt IN #app: #app sichtbar lassen und nur die Bereiche und die Leiste unten ausblenden (vorher blieb die Seite leer, 26.12.2026)
    D = null; $("app").classList.remove("hidden"); $("app").setAttribute("aria-busy", "false");
    document.querySelectorAll("#app [data-view]").forEach(function (v) { v.classList.add("hidden"); });
    var tb = $("tabbar"); if (tb) tb.classList.add("hidden");
    var l = $("laden"); l.classList.remove("hidden"); l.innerHTML = TF.sperrBox(d); TF.sperrKnoepfe(l);
    // Gerade mit Karte weitergemacht (Rückkehr von Stripe, ?weiter=1): Stripes Meldung kann ein paar Sekunden brauchen → kurz neu laden
    if (/[?&]weiter=1/.test(location.search) && d && d.sperre && d.sperre.grund === "testende_ohne_karte" && freischaltVersuche < 10) {
      freischaltVersuche++;
      var m = l.querySelector('[data-sperre="meldung"]'); if (m) m.textContent = "Danke! Deine Zahlung ist bei Stripe. Wir schalten dich gerade frei …";
      setTimeout(laden, 2000);
    }
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && D) frisch(10000).then(route); });

  // Klarna-Elemente nur zeigen, wenn das Studio Klarna anbietet (Paket Risikofrei: ab dem Stichtag nicht mehr, siehe domain.klarnaFuer).
  // data-klarna = nur mit Klarna, data-ohne-klarna = nur ohne Klarna. Werbung und Druckvorlagen richten sich nach klarnaDauerhaft (halten länger).
  function klarnaSicht() {
    var an = !D || !D.studio || D.studio.klarna !== false, dauer = !D || !D.studio || D.studio.klarnaDauerhaft !== false;
    document.querySelectorAll("[data-klarna]").forEach(function (el) { el.classList.toggle("hidden", !an); });
    document.querySelectorAll("[data-klarna-dauer]").forEach(function (el) { el.classList.toggle("hidden", !dauer); });
    document.querySelectorAll("[data-ohne-klarna]").forEach(function (el) { el.classList.toggle("hidden", an); });
    document.querySelectorAll("[data-ohne-klarna-dauer]").forEach(function (el) { el.classList.toggle("hidden", dauer); });
  }

  // ---------- Router ----------
  async function route() {
    if (!D) return;
    var teil = (location.hash || "#start").slice(1).split("/");
    if (["start", "zahlungen", "geld", ""].indexOf(teil[0]) >= 0) await frisch(15000);
    if (teil[0] === "gutscheine") await frisch(0);
    if (teil[0] === "zahlung") await frisch(D.zahlungen.some(function (z) { return z.id === teil[1]; }) ? 3000 : 0);
    var h = (location.hash || "#start").slice(1).split("/"), v = h[0] || "start", par = h[1];
    if (!document.querySelector('[data-view="' + v + '"]')) v = "start";
    document.querySelectorAll("[data-view]").forEach(function (s) { s.classList.toggle("hidden", s.dataset.view !== v); });
    klarnaSicht();
    kopfAnsicht(v);
    var tab = { zahlung: "zahlungen", raten: "mehr", gutschein: "start", gutscheine: "start", einrichtung: "start", recht: "mehr", extras: "mehr", konto: "mehr", einstellungen: "mehr", werbung: "mehr", video: "mehr" }[v] || v;
    // Am Computer stehen Gutscheine und Werbung als eigene Reiter in der Leiste links (wie in der App)
    var breit = window.matchMedia && window.matchMedia("(min-width:1000px)").matches, fein = { gutscheine: "gutscheine", gutschein: "gutscheine", werbung: "werbung" }[v];
    if (breit && fein) tab = fein;
    document.querySelectorAll("#tabbar a").forEach(function (a) { a.classList.toggle("on", a.dataset.tab === tab); });
    window.scrollTo(0, 0);
    (ANSICHT[v] || function () {})(par);
  }
  window.addEventListener("hashchange", route);

  var ANSICHT = {
    start: start, link: linkForm, raten: ratenHilfe, gutschein: gutscheinForm, gutscheine: gutscheine, zahlungen: zahlungen, zahlung: zahlungDetail, geld: geld, werbung: werbung,
    mehr: mehr, einrichtung: einrichtung, recht: recht, extras: extras, konto: konto, einstellungen: einstellungen,
  };

  // ---------- Stripe-Bausteine ----------
  function stripeSitzung() {
    if (!sessLaden) sessLaden = TF.api("/api/portal/stripe-session", { body: {} }).then(function (s) { sess = s; return TFStripe.connectStart(s).then(function () { return s; }); })
      .catch(function (err) { sessLaden = null; throw err; });
    return sessLaden;
  }
  function banner() {
    if (!D.studio.eingebettet || !D.studio.stripe.verbunden || (!inhaberBereich() && !D.adminAnsicht)) return;
    stripeSitzung().then(function (s) { if (s.modus !== "weiterleitung" && s.modus !== "ansicht") TFStripe.zeige($("stripe-banner"), "notification-banner", { offen: !D.studio.stripe.freigegeben && D.studio.stripe.angabenGemacht }); }).catch(function () {});
  }

  // Einladung mit Gratismonat (03.12.2026): „gratis bis …“, ab 7 Tage vorher und nach dem Ende mit Knopf „Weiter für 11,50 € pro Woche“
  // (seit 28.12.2026 der Preis für neue Bestellungen vom Server: preisKurz/preisText/kuendbarText; ältere Antworten ohne Felder = Monatspreis)
  function gratisPreis() { var g = D.studio.gratismonat; return g && g.preisKurz ? g.preisKurz : TF.euro(Math.round(((g && g.monatNetto) || 4193) * 1.19), true) + " im Monat"; }
  function gratisPreisLang() { var g = D.studio.gratismonat; return (g && g.preisText ? g.preisText : gratisPreis() + " inkl. MwSt.") + ", " + (g && g.kuendbarText ? g.kuendbarText : "monatlich kündbar"); }
  function gratisTag(t) { return String(t || "").split("-").reverse().join("."); }
  function gratisKarte(s) {
    var g = s.gratismonat, k = $("gratis-karte");
    k.classList.toggle("hidden", !g);
    if (!g) return;
    $("gratis-titel").textContent = g.abgelaufen ? "Dein Gratismonat ist vorbei" : "Dein Gratismonat";
    $("gratis-text").textContent = g.abgelaufen
      ? "Er ging bis " + gratisTag(g.bisTag) + ". Neue Zahlungen kannst du gerade nicht annehmen (Zahlungslinks, Zahlseite, QR-Code und Gutschein-Verkauf). Einloggen, Auszahlungen, Erstattungen und das Einlösen schon verkaufter Gutscheine gehen weiter. Weitermachen kannst du zum normalen Preis von " + gratisPreisLang() + "."
      : "Tattoofin ist für dich kostenlos bis einschließlich " + gratisTag(g.bisTag) + ". Danach endet der Gratismonat automatisch, ohne Kündigung und ohne Kosten." +
        (g.bald ? " Willst du weitermachen? Dann bestell zum normalen Preis von " + gratisPreisLang() + ". Bezahlt wird erst nach dem Gratismonat." : " Eine Woche vorher erinnern wir dich per E-Mail.");
    var b = $("gratis-weiter");
    b.textContent = "Weiter für " + gratisPreis();
    b.classList.toggle("hidden", !(g.abgelaufen || g.bald) || Boolean(D.adminAnsicht));
  }
  // Testwoche ohne Karte (25.12.2026): Hinweis + Knopf „Karte hinterlegen“, solange keine Karte da ist; nach dem Testende „Mit Karte weitermachen“
  function testwocheKarte(s) {
    var t = s.testwoche, k = $("tw-karte");
    var zeigen = Boolean(t && (t.karteFehlt || t.karteHinterlegt || t.beendetOhneKarte));
    k.classList.toggle("hidden", !zeigen);
    if (!zeigen) return;
    // Preis DES STUDIOS vom Server (Wochen-Studios 11,50 € pro Woche, Bestand mit Monatspreis)
    var preis = t.preisText || TF.euro(Math.round((t.monatNetto || 4193) * 1.19), true) + " im Monat inkl. MwSt.";
    var kuendbar = t.kuendbarText || "monatlich kündbar", paketName = t.intervall === "woche" ? "Wöchentlich" : "Monatlich";
    var bis = TF.datum(t.bis);
    k.classList.toggle("warn", Boolean(t.karteFehlt));
    if (t.beendetOhneKarte) {
      $("tw-titel").textContent = "Deine Testwoche ist beendet";
      $("tw-text").textContent = "Es war keine Karte hinterlegt, darum endete sie automatisch. Es sind keine Kosten entstanden. Du kannst jederzeit mit Karte weitermachen: " + preis + ", " + kuendbar + ".";
    } else if (t.karteFehlt) {
      $("tw-titel").textContent = "Deine Testwoche läuft bis " + bis;
      $("tw-text").textContent = "Willst du danach weitermachen? Hinterlege vor dem Ende deine Karte. Abgebucht wird erst am " + bis + ": " + preis + ", " + kuendbar + ". Ohne Karte endet dein Test automatisch, es entstehen keine Kosten.";
    } else {
      $("tw-titel").textContent = "Karte hinterlegt ✓";
      $("tw-text").textContent = "Deine Testwoche läuft bis " + bis + ". Danach geht es mit Paket " + paketName + " weiter: " + preis + ", " + kuendbar + ".";
    }
    var b = $("tw-knopf");
    b.textContent = t.beendetOhneKarte ? "Mit Karte weitermachen" : "Karte hinterlegen";
    b.classList.toggle("hidden", !(t.karteFehlt || t.beendetOhneKarte) || Boolean(D.adminAnsicht));
  }
  function gratisVorbei(s) { return Boolean(s.gratismonat && s.gratismonat.abgelaufen); }
  function gratisSperrKarte(was) { return '<div class="card-a"><b>Dein Gratismonat ist vorbei.</b><p class="klein muted">' + TF.esc(was) + " wieder, sobald du weitermachst (" + gratisPreisLang() + ').</p><a class="btn gold small" href="#start">Zum Weitermachen</a></div>'; }
  // ---------- Start ----------
  function start() {
    var s = D.studio;
    var vorname = (s.inhaber || "").split(" ")[0];
    $("hallo").textContent = "Hey" + (vorname ? " " + vorname : "") + " 👋";
    $("klarna-eigen").classList.toggle("hidden", !(s.modell === "kauf" && s.stripe.freigegeben && s.stripe.klarnaAktiv === false));
    gratisKarte(s);
    testwocheKarte(s);
    var ua = s.umstellungAngebot;
    $("umst-karte").classList.toggle("hidden", !ua);
    if (ua) {
      $("umst-preis").textContent = TF.euro(ua.monatNetto); $("umst-brutto").textContent = TF.euro(Math.round(ua.monatNetto * 1.19));
      // Schon zugestimmt (z. B. Sonderpreis), nur noch nicht bezahlt: keine zweite Zustimmung, direkt zur ersten Monatszahlung
      var zu = Boolean(ua.zugestimmtAm);
      $("umst-zustimmen").classList.toggle("hidden", zu); $("umst-zugestimmt").classList.toggle("hidden", !zu);
      if (zu) $("umst-zugestimmt-am").textContent = new Date(ua.zugestimmtAm).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });
      $("umst-los").textContent = zu ? "Erste Monatszahlung bezahlen" : "Zahlungspflichtig umstellen";
    }
    checkliste();
    // Vor der Stripe-Freigabe: Einrichtung nach oben, Zahlungslink/Gutschein/Werbung grau („ab Freigabe“), statt auf eine gesperrte Seite zu führen
    var wc = $("werbung-cta"); if (wc && !s.kannKassieren) wc.classList.add("hidden"); // Werbung mit Klarna erst ab Freigabe
    var vorFreigabe = !s.kannKassieren, app = document.querySelector('[data-view="start"]');
    if (vorFreigabe) app.insertBefore($("checkliste"), document.querySelector('[data-view="start"] .big-cta'));
    else { var so = $("so-gehts"); if (so) app.insertBefore($("checkliste"), so); }
    document.querySelectorAll('[data-view="start"] .big-cta').forEach(function (a) {
      a.style.opacity = vorFreigabe ? ".55" : ""; a.setAttribute("aria-disabled", vorFreigabe ? "true" : "false");
      var sm = a.querySelector("small"); if (sm) { if (!sm.dataset.txt) sm.dataset.txt = sm.textContent; sm.textContent = vorFreigabe ? (gratisVorbei(s) ? "Erst wieder, wenn du weitermachst" : "Ab Freigabe deines Zahlungskontos") : sm.dataset.txt; }
    });
    var gesehen = false; try { gesehen = localStorage.getItem("tf-werbevideo-gesehen") === "1"; } catch (x) {}
    $("wv-neu").classList.toggle("hidden", gesehen);
    var l = D.zahlungen.slice(0, 5);
    $("letzte").innerHTML = l.length ? liste(l) : '<p class="leer">Noch keine Zahlungen. Erstelle oben deinen ersten Link – zum Testen gern an dich selbst.</p>';
    var k = D.kpis;
    $("geld-kurz").innerHTML = '<div class="card-h"><h2>Diesen Monat</h2><a href="#geld">Dein Geld</a></div><div class="geld-grid"><div><small>Kunden haben gezahlt</small><span class="geld-zahl">' + euro(k.umsatzMonatCent) + "</span></div><div><small>" + (prov() ? "an dich" : "Zahlungen") + '</small><span class="geld-zahl">' + (prov() ? euro(k.auszahlungMonatCent) : k.zahlungenMonat) + "</span></div></div>";
    installHinweis();
    banner();
  }

  function checkliste() {
    var s = D.studio, c = s.checkliste || {};
    var frei = s.stripe.freigegeben, ab = frei ? null : "ab Freigabe";
    var punkte = [
      { ok: true, t: "Vertrag abgeschlossen", s: "Paket " + s.paketName + (s.provisionProzent ? " · " + s.provisionProzent + " % pro Zahlung, alles inklusive" : s.paket === "monatlich" ? " · " + (s.preis && s.preis.preisText ? s.preis.preisText : TF.monatPreis(s.monatNetto || 4900)) + ", keine Provision" : " · keine Provision") },
      { ok: s.stripe.freigegeben, warte: s.stripe.angabenGemacht && !s.stripe.freigegeben, t: "Zahlungskonto einrichten",
        s: s.stripe.freigegeben ? "Freigegeben. Stripe zahlt das Geld deiner Kunden auf dein Bankkonto aus. Bei neuen Konten wird es erst 7 Tage nach der Zahlung freigegeben." : s.stripe.angabenGemacht ? "Stripe prüft deine Angaben, meist 1 bis 3 Werktage." : "Ca. 10 Minuten. Ausweis und IBAN bereithalten. Das ist der nächste Schritt, danach geht alles andere.",
        knopf: s.stripe.freigegeben || s.stripe.angabenGemacht ? null : ["#einrichtung", "Jetzt einrichten", "gold"], inhaber: true },
      // Nach dem Stripe-Konto: Adresse der Zahlseite bestätigen (vorbefüllt aus Stripe) bzw. eintragen. Vorher grau, damit niemand sie doppelt tippt.
      { ok: !adresseOffen(s), adresse: true, inhaber: true, t: "Adresse deiner Zahlseite",
        s: !adresseOffen(s) ? "So sehen deine Kunden, bei welchem Studio sie bezahlen." : s.stripe.angabenGemacht || s.stripe.freigegeben ? (s.zahlseiteAdresse.vorschlag ? (s.zahlseiteAdresse.privat ? "Aus deinem Stripe-Konto (deine private Adresse). Sie erscheint erst nach „Stimmt so“ auf deiner Zahlseite. Für die Studio-Adresse einfach überschreiben." : "Aus deinem Stripe-Konto übernommen. Passt das so?") : "Steht auf deiner Zahlseite und im Warenkorb deiner Kunden. Erst damit kannst du kassieren.") : "Kommt direkt nach dem Zahlungskonto.",
        grau: !adresseOffen(s) || s.stripe.angabenGemacht || s.stripe.freigegeben ? null : "nach dem Zahlungskonto" },
      { ok: Boolean(s.fragebogenAm), t: "Fragebogen ausfüllen", s: "Hilft uns bei der Einrichtung.", knopf: ["/onboarding.html", "Ausfüllen", "dark"], inhaber: true },
      { ok: s.recht && s.recht.aktuell, t: "Deine rechtliche Lage lesen", s: "Wer trägt welches Risiko?", knopf: ["#recht", "Lesen", "dark"], inhaber: true },
      { ok: D.zahlungen.length > 0, t: "Ersten Zahlungslink erstellen", s: frei ? "Zum Ausprobieren gern an dich selbst." : "Geht, sobald dein Zahlungskonto freigegeben ist.", grau: ab, knopf: frei ? ["#link", "Erstellen", "dark"] : null },
      { ok: c.app || standalone, t: "Tattoofin auf den Startbildschirm", s: "Dann hast du die App immer griffbereit.", manuell: "app" },
      { ok: c.theke, t: "QR-Code an die Theke", s: "Zum Ausdrucken unter Werbung.", knopf: ["#werbung", "Ansehen", "ghost"], manuell: "theke" },
      { ok: c.werbung, t: "Ersten Instagram-Beitrag posten", s: "Fertige Bilder unter Werbung.", knopf: ["#werbung", "Bilder", "ghost"], manuell: "werbung" },
    ];
    // Team: Inhaber-Punkte ohne Knopf und ohne Adress-Formular, mit Hinweis
    if (team()) punkte.forEach(function (p) { if (p.inhaber && !p.ok) { p.knopf = null; p.adresse = false; p.s = p.s + " Das macht der Inhaber."; } });
    var fertig = punkte.filter(function (p) { return p.ok; }).length;
    if (fertig === punkte.length) { $("checkliste").innerHTML = '<div class="card-a"><b>✓ Alles eingerichtet.</b> <span class="muted klein">Viel Erfolg mit Tattoofin!</span></div>'; return; }
    $("checkliste").innerHTML = '<div class="card-a" id="checkliste-karte"><div class="card-h"><h2>Einrichtung</h2><span class="muted klein">' + fertig + " von " + punkte.length + '</span></div><div class="fortschritt"><i style="width:' + Math.round(100 * fertig / punkte.length) + '%"></i></div><ul class="check-a">' +
      punkte.map(function (p) {
        return '<li class="' + (p.ok ? "ok" : p.warte ? "wait" : "") + (p.grau ? " grau" : "") + '"' + (p.grau ? ' style="opacity:.55"' : "") + '><span class="ic">' + (p.ok ? "✓" : p.warte ? "…" : "") + "</span><span><b>" + e(p.t) + (p.grau ? " (" + e(p.grau) + ")" : "") + "</b><small>" + e(p.s) + "</small>" +
          (!p.ok && p.knopf ? '<a class="btn ' + p.knopf[2] + ' small" href="' + p.knopf[0] + '">' + e(p.knopf[1]) + "</a> " : "") +
          (!p.ok && p.manuell ? '<button class="btn ghost small" data-check="' + p.manuell + '">Erledigt</button>' : "") +
          (!p.ok && p.adresse && !p.grau ? adressKarte(s) : "") + "</span></li>";
      }).join("") + "</ul></div>";
    var af = $("adr-form"); if (af) af.onsubmit = adresseSpeichern;
  }

  // Karte „Adresse deiner Zahlseite“: vorbefüllt (Stripe-Konto), Autofill-Tokens + passende Handy-Tastatur, ein Knopf „Stimmt so“
  function adressKarte(s) {
    var de = (s.land || "DE") === "DE";
    return '<form id="adr-form" class="adr-form" novalidate><div class="adr-z"><label class="lbl" for="adr-strasse">Straße und Hausnummer</label><input type="text" id="adr-strasse" name="strasse" required autocomplete="address-line1" autocapitalize="words" value="' + e(s.strasse || "") + '"></div>' +
      '<div class="adr-2"><div><label class="lbl" for="adr-plz">PLZ</label><input type="text" id="adr-plz" name="plz" ' + (de ? 'required inputmode="numeric" pattern="[0-9]{5}" maxlength="5"' : 'maxlength="10"') + ' autocomplete="postal-code" value="' + e(s.plz || "") + '"></div>' +
      '<div><label class="lbl" for="adr-ort">Ort</label><input type="text" id="adr-ort" name="ort" required autocomplete="address-level2" autocapitalize="words" value="' + e(s.ort || "") + '"></div></div>' +
      '<button type="submit" class="btn gold small" id="adr-ok">' + (s.strasse && s.ort ? "Stimmt so" : "Speichern") + "</button></form>";
  }
  async function adresseSpeichern(ev) {
    ev.preventDefault();
    var f = ev.target, b = $("adr-ok"); b.disabled = true;
    try {
      D.studio = await TF.api("/api/portal/adresse", { body: { strasse: f.strasse.value, plz: f.plz.value, ort: f.ort.value } });
      toast(D.studio.kannKassieren ? "Gespeichert. Deine Zahlseite ist bereit." : "Gespeichert.");
      kopf(); start();
    } catch (err) { b.disabled = false; toast(err.message, true); }
  }

  function installHinweis() {
    var box = $("install");
    if (standalone || merke.get("tf-install") || (D.studio.checkliste || {}).app) { box.classList.add("hidden"); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    box.innerHTML = "<h2>📲 Tattoofin als App</h2>" +
      (ios ? "<p>Tippe unten im Browser auf <b>Teilen</b> (Viereck mit Pfeil) und dann auf <b>„Zum Home-Bildschirm“</b>. Fertig: Tattoofin liegt wie eine App auf deinem Handy.</p>"
        : installEvent ? "<p>Leg Tattoofin auf deinen Startbildschirm. Dann bist du mit einem Tipp drin.</p>"
          : "<p>Im Browser-Menü (⋮) auf <b>„Zum Startbildschirm hinzufügen“</b> tippen. Dann bist du mit einem Tipp drin.</p>") +
      '<div class="row-a">' + (installEvent ? '<button class="btn gold small" id="inst-ja">App installieren</button>' : "") + '<button class="btn ghost small" id="inst-nein">Später</button></div>';
    box.classList.remove("hidden");
    var ja = $("inst-ja"); if (ja) ja.onclick = async function () { installEvent.prompt(); var r = await installEvent.userChoice; if (r.outcome === "accepted") abhaken("app", true); installEvent = null; box.classList.add("hidden"); };
    $("inst-nein").onclick = function () { merke.set("tf-install", "spaeter"); box.classList.add("hidden"); };
  }
  window.addEventListener("beforeinstallprompt", function (ev) { ev.preventDefault(); installEvent = ev; if (D && (location.hash || "#start") === "#start") installHinweis(); });
  window.addEventListener("appinstalled", function () { abhaken("app", true); });

  async function abhaken(punkt, erledigt) {
    try { D.studio = await TF.api("/api/portal/checkliste", { body: { punkt: punkt, erledigt: erledigt } }); if ((location.hash || "#start") === "#start") start(); } catch (err) { toast(err.message, true); }
  }

  // ---------- Listen ----------
  function liste(l) {
    return '<ul class="zl">' + l.map(function (z) {
      var nachweis = z.leistung ? " · ✍️" : "";
      if (z.art === "gutschein") nachweis += z.gutschein && z.gutschein.code ? " · 🎁 " + e(z.gutschein.code) : " · 🎁";
      return '<li><a href="#zahlung/' + e(z.id) + '"><span class="wer"><b>' + e(z.kunde || "Kunde") + "</b><small>" + e(z.beschreibung || "") + " · " + dat(z.bezahltAm || z.createdAt) + nachweis + '</small></span><span class="betrag">' + euro(z.betragCent, true) +
        '<small><span class="chip ' + e(z.status) + '">' + e(STATUS[z.status] || z.status) + "</span></small></span></a></li>";
    }).join("") + "</ul>";
  }
  function zahlungen() {
    var l = D.zahlungen.filter(function (z) { return filter === "alle" || z.status === filter; });
    $("z-liste").innerHTML = '<div class="card-a">' + (l.length ? liste(l) : '<p class="leer">Hier ist noch nichts.</p>') + "</div>";
  }
  $("filter").addEventListener("change", function (ev) { filter = ev.target.value; zahlungen(); });

  // ---------- Zahlungslink ----------
  function linkForm() {
    var s = D.studio, g = $("link-gesperrt");
    g.innerHTML = s.kannKassieren ? "" : gratisVorbei(s) ? gratisSperrKarte("Neue Zahlungslinks gehen") : s.stripe.freigegeben && adresseFehlt(s) ? '<div class="card-a"><b>Adresse fehlt noch.</b><p class="klein muted">Trag kurz die Adresse deiner Zahlseite ein, dann kannst du Zahlungslinks erstellen.</p><a class="btn gold small" href="#start">Adresse eintragen</a></div>'
      : '<div class="card-a"><b>Erst noch das Zahlungskonto.</b><p class="klein muted">Sobald Stripe dein Konto freigegeben hat, kannst du Zahlungslinks erstellen.</p>' + (s.stripe.angabenGemacht ? "" : '<a class="btn gold small" href="#einrichtung">Jetzt einrichten</a>') + "</div>";
    $("l-btn").disabled = !s.kannKassieren;
    feeHinweis(); artHinweis();
    setTimeout(function () { if (s.kannKassieren && !$("l-out").innerHTML) $("l-betrag").focus(); }, 50);
  }
  function betragCent(v) { var n = parseFloat(String(v || "").replace(/\s|€/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(n) ? Math.round(n * 100) : 0; }
  function feeHinweis() {
    var c = betragCent($("l-betrag").value);
    if (!c) { $("l-fee").textContent = ""; return; }
    if (prov()) { var fee = Math.round(c * D.studio.provisionProzent / 100); $("l-fee").innerHTML = "Du bekommst <b>" + euro(c - fee, true) + "</b> · Tattoofin " + D.studio.provisionProzent + " % (" + euro(fee, true) + ", alles inklusive)"; }
    else $("l-fee").textContent = "Die Gebühr des Zahlungsanbieters (z. B. Karte ab 1,5 % + 0,25 €) zahlst du direkt an Stripe.";
  }
  $("l-betrag").addEventListener("input", feeHinweis);
  $("f-link").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var f = ev.target, b = $("l-btn"); b.disabled = true; b.textContent = "Einen Moment …";
    try {
      var r = await TF.api("/api/portal/zahlung", { body: { betrag: f.betrag.value, art: f.art.value, kunde: f.kunde.value, email: f.email.value, beschreibung: f.beschreibung.value, sitzungen: f.sitzungen.value, heute: Boolean(f.heute && f.heute.checked && f.art.value === "gesamt") } });
      if (r.hinweis) toast(r.hinweis);
      var wa = "https://wa.me/?text=" + encodeURIComponent(r.whatsappText);
      $("l-out").innerHTML = '<div class="link-ok"><h2>✓ Link für ' + e(r.zahlung.kunde || "deinen Kunden") + " über " + euro(r.zahlung.betragCent, true) + '</h2><div class="qr" id="l-qr"></div>' +
        '<p class="klein muted">Kunde ist da? QR-Code scannen lassen. Sonst per WhatsApp schicken.' + (r.zahlung.art === "gesamt" && D.studio.klarna !== false ? " Welche Zahlarten dein Kunde bekommt, sieht er beim Bezahlen." : "") + '</p><a class="btn wa big w100" target="_blank" rel="noopener" href="' + e(wa) + '">Per WhatsApp schicken</a>' +
        '<div class="row-a" style="justify-content:center"><button class="btn dark small" data-copytext="' + e(r.link) + '">Link kopieren</button><button class="btn ghost small" id="l-neu">Noch einen Link</button></div></div>';
      qr($("l-qr"), r.link);
      f.classList.add("hidden");
      $("l-neu").onclick = function () { f.reset(); f.classList.remove("hidden"); $("l-out").innerHTML = ""; feeHinweis(); $("l-betrag").focus(); };
      D = await TF.api("/api/portal"); geladenAm = Date.now();
    } catch (err) { toast(err.message, true); }
    b.disabled = !D.studio.kannKassieren; b.textContent = "Link erstellen";
  });

  // ---------- Zahlung im Detail ----------
  function zahlungDetail(id) {
    var z = D.zahlungen.find(function (x) { return x.id === id; });
    var box = $("z-detail");
    if (!z) { box.innerHTML = '<p class="leer">Zahlung nicht gefunden.</p>'; return; }
    var bez = ["bezahlt", "erstattet", "rueckgebucht"].indexOf(z.status) >= 0;
    var tf = z.status === "rueckgebucht" ? 0 : Math.max(0, (z.gebuehrBruttoCent || 0) - (z.gebuehrErstattetCent || 0));
    var rest = z.betragCent - (z.erstattetCent || 0);
    var zl = location.origin + "/z/" + z.id;
    var anz = z.art === "anzahlung" || z.anzahlung;
    var zeilen = [["Projekt", e(z.beschreibung || "")], z.sitzungen ? ["Sitzungen", e(z.sitzungen)] : null, ["Art", anz ? "Anzahlung" : z.art === "zahlseite" ? "über deine Zahlseite" : "Projektpreis"],
      ["Erstellt", dat(z.createdAt)], bez ? ["Bezahlt am", dat(z.bezahltAm)] : null, z.zahlartText ? ["Zahlart", e(z.zahlartText)] : null,
      prov() && bez ? ["Tattoofin " + D.studio.provisionProzent + " %", euro(tf, true)] : null, prov() && bez ? ["An dich", euro(an(z), true)] : null,
      z.erstattetCent ? ["Erstattet", euro(z.erstattetCent, true)] : null, z.email ? ["E-Mail", e(z.email)] : null].filter(Boolean);
    if (z.art === "gutschein") return gutscheinDetail(z, box, zeilen, bez, zl);
    if (z.klarnaAbgelehnt) zeilen.push(["Klarna", "hat am " + dat(z.klarnaAbgelehnt.am) + " nicht zugestimmt" + (z.ausweich && z.ausweich.anzahlungId ? " · Kunde hat stattdessen eine Anzahlung gewählt" + (z.ausweich.bezahltAm ? " (" + euro(z.ausweich.betragCent, true) + " bezahlt)" : "") : "")]);
    if (z.hinweis) zeilen.push(["Hinweis", e(z.hinweis)]);
    var nachweise = '<div class="card-a"><h2>Nachweise</h2>' +
      zeile(Boolean(z.kundeBestaetigt), "Beim Bezahlen bestätigt", z.kundeBestaetigt ? "Betrag und Projekt, am " + dat(z.kundeBestaetigt.am) : "Passiert automatisch, wenn dein Kunde bezahlt.") +
      (anz ? zeile(Boolean(z.bedingungen), "Anzahlungsbedingungen bestätigt", z.bedingungen ? "am " + dat(z.bedingungen.akzeptiertAm) : "Passiert automatisch beim Bezahlen.") : "") +
      zeile(Boolean(z.leistung), "Leistungsbestätigung nach dem Termin", z.leistung ? e(z.leistung.name) + " · Termin " + dat(z.leistung.datum + "T12:00:00Z") + (z.leistung.hatFoto ? " · mit Foto" : "") : bez ? "Nach dem Termin: Kunde bestätigt mit Unterschrift, dass die Sitzung stattgefunden hat." : "Möglich, sobald bezahlt ist.") +
      (bez && !z.leistung ? '<button class="btn gold w100" id="lb-btn" style="margin-top:10px">Bestätigung vom Kunden holen</button><div id="lb-out"></div>' : "") +
      (bez ? '<a class="btn dark small" style="margin-top:12px" target="_blank" href="/nachweis.html?z=' + e(z.id) + '">Nachweis als PDF</a>' : "") +
      '<p class="muted klein" style="margin:10px 0 0">Hilft dir, falls jemand die Zahlung später zurückbucht. Eine Garantie, dass du einen Streitfall gewinnst, gibt es nicht.</p></div>';
    var aktionen = "";
    if (z.status === "offen") aktionen = '<div class="row-a"><a class="btn wa small" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent("Hier ist dein Zahlungslink: " + zl) + '">WhatsApp</a><button class="btn dark small" data-copytext="' + e(zl) + '">Link kopieren</button><button class="btn ghost small" id="z-storno">Stornieren</button></div>';
    var erstattbar = prov() && (z.abwicklung === "plattform" || z.abwicklung === "direkt") && z.status === "bezahlt" && rest > 0 && !(z.rueckbuchung && !z.rueckbuchung.abgeschlossenAm);
    if (erstattbar && !team()) aktionen += '<div class="row-a"><button class="btn ghost small" id="z-erstatten">Geld zurückgeben (Erstattung)</button></div>';
    if (z.rueckbuchung && !z.rueckbuchung.abgeschlossenAm) aktionen += '<div class="card-a" style="border-color:var(--red)"><b>⚠️ Rückbuchung läuft.</b><p class="klein">Schick uns bitte schnell deine Nachweise (PDF oben) per WhatsApp. Wir reichen sie bei Stripe ein.</p></div>';
    box.innerHTML = '<div class="detail-kopf"><span class="chip ' + e(z.status) + '">' + e(STATUS[z.status] || z.status) + '</span><div class="amt">' + euro(z.betragCent, true) + "</div><b>" + e(z.kunde || "Kunde") + "</b></div>" +
      '<div class="card-a"><table class="tbl-a">' + zeilen.map(function (r) { return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</table>" + aktionen + "</div>" + nachweise;
    var lb = $("lb-btn"); if (lb) lb.onclick = async function () {
      lb.disabled = true;
      try {
        var r = await TF.api("/api/portal/bestaetigung/" + encodeURIComponent(z.id), { body: {} });
        $("lb-out").innerHTML = '<div class="link-ok"><p class="klein"><b>Kunde ist im Studio?</b> QR-Code mit dem Handy scannen lassen.</p><div class="qr" id="lb-qr"></div><a class="btn wa w100" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(r.whatsappText) + '">Per WhatsApp schicken</a><div class="row-a" style="justify-content:center"><button class="btn ghost small" data-copytext="' + e(r.link) + '">Link kopieren</button></div></div>';
        qr($("lb-qr"), r.link); lb.classList.add("hidden");
      } catch (err) { toast(err.message, true); lb.disabled = false; }
    };
    var st = $("z-storno"); if (st) st.onclick = async function () { if (!confirm("Zahlungslink stornieren? Dein Kunde kann dann nicht mehr bezahlen.")) return; try { await TF.api("/api/portal/zahlung/" + z.id, { method: "DELETE" }); D = await TF.api("/api/portal"); toast("Storniert."); zahlungDetail(id); } catch (err) { toast(err.message, true); } };
    var er = $("z-erstatten"); if (er) er.onclick = async function () {
      var ein = prompt("Wie viel möchtest du zurückgeben? (höchstens " + euro(rest, true) + ")", (rest / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 }));
      if (!ein) return;
      try { await TF.api("/api/portal/erstattung/" + z.id, { body: { betrag: ein } }); toast("Erledigt. Dein Kunde bekommt das Geld über seine Zahlart zurück."); setTimeout(async function () { D = await TF.api("/api/portal"); zahlungDetail(id); }, 900); }
      catch (err) { toast(err.message, true); }
    };
  }
  // ---------- Gutscheine ----------
  var GS_STATUS = { offen: "noch nicht bezahlt", gueltig: "gültig", eingeloest: "eingelöst", abgelaufen: "abgelaufen", erstattet: "erstattet", storniert: "storniert" };
  function gsChip(z) { var st = (z.gutschein && z.gutschein.status) || "offen"; return '<span class="chip ' + e(st) + '">' + e(GS_STATUS[st] || st) + "</span>"; }
  function gutscheinDetail(z, box, zeilen, bez, zl) {
    var g = z.gutschein || {}, st = g.status || "offen";
    // Aktions-Gutschein aus dem Shop: Wert > bezahlt; der Bonus gilt bis bonusBis, danach zählt der bezahlte Betrag
    var wert = g.wertCent || z.betragCent, mitBonus = Boolean(g.bonusCent);
    var reihen = [["Wert", euro(wert, true) + (mitBonus ? "<br><small>bis " + dat(g.bonusBis) + ", danach " + euro(z.betragCent, true) + "</small>" : "")], mitBonus ? ["Bezahlt", euro(z.betragCent, true)] : null,
      (g.teile && g.teile.length) || (mitBonus && g.aktuellerWertCent !== wert) ? ["Noch einlösbar", "<b>" + euro(g.aktuellerWertCent, true) + "</b>" + (mitBonus && g.bonusBis && new Date(g.bonusBis) < new Date() ? " (Bonus-Frist vorbei)" : "")] : null,
      g.teile && g.teile.length ? ["Eingelöst", g.teile.map(function (x) { return euro(x.cent, true) + " am " + dat(x.am) + (x.notiz ? " · " + e(x.notiz) : ""); }).join("<br>")] : null,
      g.aktion ? ["Aktion", "Nr. " + e(g.aktion.nr) + " aus dem Gutschein-Shop"] : g.shop ? ["Verkauft", "im Gutschein-Shop"] : null, ["Käufer", e(z.kunde || "") + (z.email ? "<br><small>" + e(z.email) + "</small>" : "")], g.empfaenger ? ["Für", e(g.empfaenger)] : null, g.nachricht ? ["Nachricht", e(g.nachricht)] : null,
      ["Erstellt", dat(z.createdAt)], g.ausgestelltAm ? ["Ausgestellt", dat(g.ausgestelltAm)] : null, g.gueltigBis ? ["Gültig bis", dat(g.gueltigBis)] : null,
      g.eingeloestAm ? ["Eingelöst", dat(g.eingeloestAm) + (g.einloeseNotiz ? " · " + e(g.einloeseNotiz) : "")] : null, g.gesendetAm ? ["Per E-Mail", "gesendet am " + dat(g.gesendetAm)] : null,
      prov() && bez ? ["Tattoofin " + D.studio.provisionProzent + " %", euro(Math.max(0, (z.gebuehrBruttoCent || 0) - (z.gebuehrErstattetCent || 0)), true)] : null].filter(Boolean);
    var akt = "";
    if (z.status === "offen") akt = '<div class="row-a"><a class="btn wa small" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent("Hier ist dein Link für den Gutschein: " + zl) + '">WhatsApp</a><button class="btn dark small" data-copytext="' + e(zl) + '">Link kopieren</button><button class="btn ghost small" id="z-storno">Stornieren</button></div>';
    // Teil-Einlösung (23.11.2026): Betrag eintragen, Rest bleibt auf dem Gutschein. Leer lassen = ganz einlösen.
    if (st === "gueltig" || st === "abgelaufen") akt += '<label class="lbl" for="gs-teil" style="margin-top:12px">Betrag einlösen (leer = ganz, noch ' + euro(g.aktuellerWertCent || z.betragCent, true) + ')</label><div class="betrag-feld"><input type="text" inputmode="decimal" id="gs-teil" placeholder="' + ((g.aktuellerWertCent || z.betragCent) / 100) + '"><span>€</span></div><button class="btn gold big w100" id="gs-einloesen" style="margin-top:10px">Einlösen</button>';
    if (st !== "eingeloest" && g.teile && g.teile.length) akt += '<button class="btn ghost small" id="gs-zurueck" style="margin-top:10px">Letzte Einlösung zurücknehmen</button>';
    if (st === "eingeloest") akt += '<button class="btn ghost small" id="gs-zurueck" style="margin-top:10px">Einlösung zurücknehmen</button>';
    if (g.code) akt += '<div class="row-a" style="margin-top:10px"><a class="btn dark small" target="_blank" href="/api/portal/gutschein/' + e(z.id) + '/pdf">Gutschein als PDF</a><button class="btn ghost small" id="gs-senden">Nochmal per E-Mail senden</button></div>';
    box.innerHTML = '<div class="detail-kopf">' + gsChip(z) + '<div class="amt">' + euro(wert, true) + "</div><b>🎁 Gutschein" + (g.code ? ' · <span class="gs-code-a">' + e(g.code) + "</span>" : "") + "</b></div>" +
      '<div class="card-a"><table class="tbl-a">' + reihen.map(function (r) { return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</table>" + akt + "</div>" +
      '<p class="muted klein">Du bist Aussteller des Gutscheins. Er gilt für alle Leistungen in deinem Studio bis zum angegebenen Datum. Beim Termin Code prüfen und als eingelöst markieren.</p>';
    var nachladen = async function () { D = await TF.api("/api/portal"); geladenAm = Date.now(); zahlungDetail(z.id); };
    var st0 = $("z-storno"); if (st0) st0.onclick = async function () { if (!confirm("Gutschein-Link stornieren?")) return; try { await TF.api("/api/portal/zahlung/" + z.id, { method: "DELETE" }); toast("Storniert."); nachladen(); } catch (err) { toast(err.message, true); } };
    var ei = $("gs-einloesen"); if (ei) ei.onclick = async function () {
      var teil = ($("gs-teil") || {}).value || "", rest = g.aktuellerWertCent || z.betragCent;
      if (!confirm((teil ? euro(Math.round(parseFloat(teil.replace(",", ".")) * 100), true) + " von Gutschein " + g.code + " einlösen?" : "Gutschein " + g.code + " über " + euro(rest, true) + " ganz einlösen?") + (st === "abgelaufen" ? " Achtung: Das Gültigkeitsdatum ist schon vorbei." : ""))) return;
      ei.disabled = true;
      try { var r = await TF.api("/api/portal/gutschein/" + z.id + "/einloesen", { body: teil ? { betrag: teil } : {} }); toast(r.gutschein && r.gutschein.status === "eingeloest" ? "Ganz eingelöst ✓" : "Eingelöst ✓ Rest: " + euro(r.gutschein.aktuellerWertCent, true)); nachladen(); } catch (err) { ei.disabled = false; toast(err.message, true); }
    };
    var zu = $("gs-zurueck"); if (zu) zu.onclick = async function () { if (!confirm("Einlösung zurücknehmen? Der Gutschein ist dann wieder gültig.")) return; try { await TF.api("/api/portal/gutschein/" + z.id + "/einloesen", { method: "DELETE" }); toast("Zurückgenommen."); nachladen(); } catch (err) { toast(err.message, true); } };
    var se = $("gs-senden"); if (se) se.onclick = async function () { se.disabled = true; try { var r = await TF.api("/api/portal/gutschein/" + z.id + "/senden", { body: {} }); toast(r.gesendet ? "Gutschein erneut gesendet an " + z.email : "Versand verzögert, wir versuchen es automatisch weiter.", !r.gesendet); } catch (err) { toast(err.message, true); } se.disabled = false; };
  }
  function ratenHilfe() { $("raten-text").textContent = D.ratenText || ""; }
  $("raten-kopieren").onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(D.ratenText || "") : Promise.reject()).then(function () { toast("Text kopiert"); }).catch(function () { toast("Bitte Text markieren und kopieren"); }); };
  function artHinweis() {
    // Studio ohne Anzahlungen (Tattoo Fashion München/Landshut): Auswahl ausblenden, immer Projektpreis
    var seg = document.querySelector("#f-link .seg");
    if (seg) seg.classList.toggle("hidden", Boolean(D.studio.anzahlungAus));
    if (D.studio.anzahlungAus) document.querySelector('#f-link input[name=art][value=gesamt]').checked = true;
    var anz = document.querySelector('#f-link input[name=art]:checked').value === "anzahlung";
    $("l-heute-box").classList.toggle("hidden", anz);
    if (D.studio.klarna === false) { $("l-art-hinweis").textContent = "Dein Kunde zahlt per Karte, Apple Pay oder Google Pay."; return; }
    $("l-art-hinweis").textContent = anz ? "Anzahlung: Dein Kunde zahlt sie am einfachsten ganz normal per Karte, Apple Pay oder Google Pay."
      : "Projektpreis: Dein Kunde kann per Karte, Apple Pay oder Google Pay zahlen. " + TF_KLARNA.NAME.verfuegbar + ".";
  }
  document.querySelectorAll("#f-link input[name=art]").forEach(function (r) { r.addEventListener("change", artHinweis); });
  function gutscheinWortHinweis() {
    var ja = $("l-beschreibung").value + " " + $("l-sitzungen").value;
    $("l-gutschein-hinweis").textContent = TF_KLARNA.gutscheinWort(ja) ? TF_KLARNA.GUTSCHEIN_HINWEIS : "";
  }
  ["l-beschreibung", "l-sitzungen"].forEach(function (id) { $(id).addEventListener("input", gutscheinWortHinweis); });
  function gutscheinForm() {
    var s = D.studio, g = $("gs-gesperrt");
    g.innerHTML = s.kannKassieren ? "" : gratisVorbei(s) ? gratisSperrKarte("Gutscheine verkaufen geht") : '<div class="card-a"><b>Erst noch das Zahlungskonto.</b><p class="klein muted">Sobald Stripe dein Konto freigegeben hat, kannst du Gutscheine verkaufen.</p></div>';
    $("g-btn").disabled = !s.kannKassieren;
    gsFee();
  }
  function gsFee() {
    var c = betragCent($("g-betrag").value);
    $("g-fee").innerHTML = !c ? "" : prov() ? "Du bekommst <b>" + euro(c - Math.round(c * D.studio.provisionProzent / 100), true) + "</b> · Tattoofin " + D.studio.provisionProzent + " % (alles inklusive)" : "Die Kartengebühr zahlst du direkt an Stripe.";
  }
  $("g-betrag").addEventListener("input", gsFee);
  $("f-gs").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var f = ev.target, b = $("g-btn"); b.disabled = true; b.textContent = "Einen Moment …";
    try {
      var r = await TF.api("/api/portal/zahlung", { body: { art: "gutschein", betrag: f.betrag.value, kunde: f.kunde.value, email: f.email.value, empfaenger: f.empfaenger.value, nachricht: f.nachricht.value } });
      var wa = "https://wa.me/?text=" + encodeURIComponent(r.whatsappText);
      $("g-out").innerHTML = '<div class="link-ok"><h2>✓ Gutschein-Link über ' + euro(r.zahlung.betragCent, true) + '</h2><div class="qr" id="g-qr"></div>' +
        '<p class="klein muted">Käufer ist da? QR-Code scannen lassen. Sonst per WhatsApp schicken. Nach dem Bezahlen bekommt er den Gutschein mit Code per E-Mail.</p><a class="btn wa big w100" target="_blank" rel="noopener" href="' + e(wa) + '">Per WhatsApp schicken</a>' +
        '<div class="row-a" style="justify-content:center"><button class="btn dark small" data-copytext="' + e(r.link) + '">Link kopieren</button><button class="btn ghost small" id="g-neu">Noch einen Gutschein</button></div></div>';
      qr($("g-qr"), r.link);
      f.classList.add("hidden");
      $("g-neu").onclick = function () { f.reset(); f.classList.remove("hidden"); $("g-out").innerHTML = ""; gsFee(); };
      D = await TF.api("/api/portal"); geladenAm = Date.now();
    } catch (err) { toast(err.message, true); }
    b.disabled = !D.studio.kannKassieren; b.textContent = "Gutschein-Link erstellen";
  });
  function gutscheine() {
    // Shop-Bestellungen erst zeigen, wenn bezahlt (abgebrochene Kassen sind keine Gutscheine)
    var l = D.zahlungen.filter(function (z) { return z.art === "gutschein" && z.status !== "storniert" && !(z.gutschein && z.gutschein.shop && !z.gutschein.code); });
    $("gs-liste").innerHTML = '<div class="card-a">' + (l.length ? '<ul class="zl">' + l.map(function (z) {
      var g = z.gutschein || {};
      return '<li><a href="#zahlung/' + e(z.id) + '"><span class="wer"><b>' + e(g.empfaenger || z.kunde || "Gutschein") + "</b><small>" + (g.code ? '<span class="gs-code-a">' + e(g.code) + "</span> · " : "") + "von " + e(z.kunde || "") + " · " + dat(g.ausgestelltAm || z.createdAt) + '</small></span><span class="betrag">' + euro(g.wertCent || z.betragCent, true) + "<small>" + (g.bonusCent ? "bezahlt " + euro(z.betragCent, true) + " · " : "") + gsChip(z) + "</small></span></a></li>";
    }).join("") + "</ul>" : '<p class="leer">Noch keine Gutscheine. Perfekt für Geburtstage und Weihnachten.</p>') + "</div>";
  }
  $("gs-suche-btn").onclick = async function () {
    var c = $("gs-suche").value.trim(); if (!c) return;
    try { var z = await TF.api("/api/portal/gutschein-code?code=" + encodeURIComponent(c)); location.hash = "#zahlung/" + z.id; }
    catch (err) { $("gs-treffer").innerHTML = '<p class="klein" style="color:var(--red)">' + e(err.message) + "</p>"; }
  };

  function zeile(ok, titel, text) { return '<div class="nachweis-ok"><span class="ic">' + (ok ? "✅" : "⬜") + "</span><span><b>" + e(titel) + '</b><br><span class="muted">' + text + "</span></span></div>"; }

  // ---------- Geld ----------
  function geld() {
    var s = D.studio;
    $("geld-text").textContent = prov()
      ? "Stripe zahlt dir " + (100 - s.provisionProzent) + " % jeder Zahlung automatisch auf dein Bankkonto aus. Bei neuen Konten wird das Geld 7 Tage nach der Zahlung freigegeben, danach läuft die Auszahlung täglich. Auf deinem Konto ist es meist 1–2 Bankarbeitstage später. Die " + s.provisionProzent + " % für Tattoofin sind schon abgezogen, weitere Gebühren gibt es nicht."
      : "Das Geld landet auf deinem eigenen Stripe-Konto und wird automatisch auf dein Bankkonto ausgezahlt. Bei neuen Konten wird das Geld 7 Tage nach der Zahlung freigegeben, danach läuft die Auszahlung täglich. Auf deinem Konto ist es meist 1–2 Bankarbeitstage später. Die Gebühren des Zahlungsanbieters zieht Stripe direkt ab.";
    var box = $("geld-box");
    if (team()) { box.innerHTML = teamKarte("Auszahlungen und Bankkonto sieht der Inhaber."); return; }
    if (!s.stripe.freigegeben) { box.innerHTML = '<div class="card-a"><b>Noch kein Zahlungskonto freigegeben.</b><p class="klein muted">Sobald es eingerichtet ist, siehst du hier deine Auszahlungen.</p>' + (s.stripe.angabenGemacht ? "" : '<a class="btn gold small" href="#einrichtung">Jetzt einrichten</a>') + "</div>"; return; }
    if (!s.eingebettet) { box.innerHTML = '<div class="card-a"><p class="klein">Deine Auszahlungen zeigt Stripe auf einer eigenen Seite.</p><button class="btn dark" id="dash">Auszahlungen ansehen</button></div>'; $("dash").onclick = dashboard; return; }
    box.innerHTML = "";
    stripeSitzung().then(function (r) { if (r.modus === "ansicht") { box.innerHTML = '<p class="leer">' + e(r.hinweis) + "</p>"; return; } TFStripe.zeige(box, "payouts", { zahlungen: D.zahlungen }); }).catch(function (err) { box.innerHTML = '<p class="leer">' + e(err.message) + "</p>"; });
  }
  async function dashboard() { try { window.open((await TF.api("/api/portal/stripe-dashboard", { body: {} })).url, "_blank"); } catch (err) { toast(err.message, true); } }

  // ---------- Einrichtung (eingebettet) ----------
  function einrichtung() {
    var s = D.studio, box = $("einr-box"), st = $("einr-status");
    if (team()) { st.innerHTML = teamKarte("Das Zahlungskonto richtet der Inhaber ein."); box.innerHTML = ""; return; }
    if (s.stripe.freigegeben) { st.innerHTML = '<div class="card-a"><b>✓ Dein Zahlungskonto ist freigegeben.</b><p class="klein muted">Du kannst Zahlungslinks erstellen. Bankdaten änderst du unter Mehr → Bankkonto &amp; Daten.</p><a class="btn gold small" href="#link">Ersten Zahlungslink erstellen</a></div>'; box.innerHTML = ""; return; }
    st.innerHTML = s.stripe.angabenGemacht ? '<div class="card-a"><b>Danke! Stripe prüft deine Angaben.</b><p class="klein muted">Meist dauert das 1 bis 3 Werktage. Du bekommst eine E-Mail. Falls Stripe noch etwas braucht, steht es unten.</p></div>' : "";
    box.innerHTML = "";
    stripeSitzung().then(function (r) {
      if (r.modus === "ansicht") { box.innerHTML = '<div class="card-a"><p class="klein">' + e(r.hinweis) + "</p></div>"; return; }
      if (r.modus === "weiterleitung") { box.innerHTML = '<div class="card-a"><p class="klein">Die Einrichtung läuft auf einer sicheren Seite unseres Zahlungspartners Stripe. Danach kommst du automatisch zurück.</p><a class="btn gold big w100" href="' + e(r.url) + '">Weiter zur Einrichtung</a></div>'; return; }
      // Immer ein Ausweg unter dem Baustein: Geht in der eingebetteten Einrichtung etwas nicht (Stripe-Fehler im Baustein, Browser), bleibt das Studio nie hängen
      if (s.connectUrl && !$("einr-hilfe")) {
        var hilfe = document.createElement("p"); hilfe.id = "einr-hilfe"; hilfe.className = "klein muted"; hilfe.style.marginTop = "12px";
        hilfe.innerHTML = 'Geht hier etwas nicht? <a href="' + e(s.connectUrl + "&gehostet=1") + '">Einrichtung auf der Seite von Stripe öffnen</a>';
        box.parentNode.insertBefore(hilfe, box.nextSibling);
      }
      TFStripe.zeige(box, "account-onboarding", { firma: s.firma, inhaber: s.inhaber, fertig: async function () {
        try { D.studio = await TF.api("/api/portal/konto-status", { body: {} }); } catch (x) {}
        kopf();
        toast(D.studio.stripe.freigegeben ? (adresseFehlt(D.studio) ? "Konto freigegeben. Jetzt noch die Adresse deiner Zahlseite eintragen." : "Geschafft! Dein Zahlungskonto ist bereit.") : "Danke! Stripe prüft jetzt deine Angaben.");
        if (D.studio.stripe.freigegeben) setTimeout(function () { location.hash = "#start"; }, 1200); else einrichtung();
      } });
    }).catch(function (err) {
      // Stripe-Baustein nicht ladbar (Werbeblocker, Netz, Browser): nie in einer Sackgasse enden, Weg über die Stripe-Seite anbieten
      box.innerHTML = '<div class="card-a"><p class="klein">' + e(err.message) + '</p><p class="klein muted">Kein Problem: Du kannst die Einrichtung auch direkt auf der Seite von Stripe machen. Danach kommst du automatisch zurück.</p>' +
        (s.connectUrl ? '<a class="btn gold big w100" href="' + e(s.connectUrl + "&gehostet=1") + '">Einrichtung bei Stripe öffnen</a>' : "") + "</div>";
    });
  }

  // ---------- Werbung ----------
  function werbung() {
    var s = D.studio;
    $("zs-url").value = s.zahlseite; $("zs-open").href = s.zahlseite; qr($("zs-qr"), s.zahlseite, 220);
    // Druckvorlagen: seit 10.12.2026 für jedes Studio (Creatives immer, Pflichtsatz steht drauf); leere Liste → Karte aus
    var mat = D.materialLinks || [];
    $("mat").innerHTML = mat.map(function (m) { return '<a target="_blank" rel="noopener" href="' + e(m.url) + '">' + e(m.titel) + "<small>Mit " + e(s.firma) + " und deinem QR-Code · Öffnen → Drucken/PDF</small></a>"; }).join("");
    $("mat-karte").classList.toggle("hidden", !mat.length);
    if (window.TFKit) TFKit.zeige($("kit"), { firma: s.firma, ort: s.ort, zahlseite: s.zahlseite, onPost: function () { abhaken("werbung", true); } });
    $("zs-png").onclick = function () { if (window.TFQr) datei(TFQr.qrBild(s.zahlseite, 1200), "tattoofin-qr-zahlseite.png"); };
    werbevideo();
  }

  // ---------- Werbevideo für alle Studios (Reel 9:16 + Beitrag 4:5, Quelle spots/tfin-studio-universal-v2 in der Marketing-Maschine, Fassung 2) ----------
  // Klarna-Regeln ab 20.11.2026: im Text nur der Name. Das Video selbst sagt „in Raten“ → nur für Studios mit Klarna dauerhaft (#wv hat data-klarna-dauer).
  // OFFEN (Entscheidung Domenic bis 20.11.2026): Die Raten-Aussage im Video ist nicht der freigegebene Wortlaut (klarna-texte.js AUSSAGE)
  // → neu schneiden, ab dem Stichtag ausblenden oder ausdrücklich so lassen. Gilt gleich für die iPhone-App (GET /api/app/werbung).
  // der Posting-Text trägt Zusatz + Warnsatz. Text aus /js/werbung-texte.js (gleiche Quelle wie die iPhone-App, GET /api/app/werbung).
  var WV_TEXT = TF_WERBUNG.videoText(TF_KLARNA);
  var WV_GESEHEN = "tf-werbevideo-gesehen";
  function werbevideo() {
    try { localStorage.setItem(WV_GESEHEN, "1"); } catch (x) {}
    var box = $("wv");
    if (!box || box.dataset.fertig) return;
    box.dataset.fertig = "1";
    var format = "reel";
    $("wv-caption").textContent = WV_TEXT;
    box.querySelectorAll("[data-wv]").forEach(function (b) {
      b.onclick = function () {
        format = b.dataset.wv;
        box.querySelectorAll("[data-wv]").forEach(function (x) { var an = x === b; x.className = "btn small " + (an ? "dark" : "ghost"); x.setAttribute("aria-selected", an); });
        var film = $("wv-film"), v = film.querySelector("video");
        film.className = "sg-film " + (format === "reel" ? "hoch" : "wv-feed");
        v.poster = "/media/studio-video/" + (format === "reel" ? "cover.webp" : "cover-feed.webp");
        v.querySelector("source").src = "/media/studio-video/" + format + ".mp4";
        v.load();
      };
    });
    $("wv-text-an").onclick = function () { $("wv-text").classList.toggle("hidden"); };
    $("wv-kopieren").onclick = function () {
      var b = this;
      (navigator.clipboard ? navigator.clipboard.writeText(WV_TEXT) : Promise.reject()).then(function () { toast("Text kopiert"); }).catch(function () { toast("Bitte Text markieren und kopieren"); });
      b.blur();
    };
    $("wv-speichern").onclick = async function () {
      var b = this, alt = b.textContent; b.disabled = true; b.textContent = "Wird geladen …";
      try {
        var blob = await (await fetch("/media/studio-video/" + format + ".mp4")).blob();
        var name = "tattoofin-raten-" + format + ".mp4", f = new File([blob], name, { type: "video/mp4" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (x) {} }
        else datei(blob, name);
        abhaken("werbung", true);
      } catch (x) { toast("Speichern hat nicht geklappt. Bitte versuch es noch einmal.", true); }
      b.disabled = false; b.textContent = alt;
    };
  }

  // Datei speichern (Canvas → PNG oder Blob), z. B. „QR als PNG“
  function datei(inhalt, name) {
    var fertig = function (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); };
    if (inhalt instanceof HTMLCanvasElement) inhalt.toBlob(fertig, "image/png"); else fertig(inhalt);
  }
  // Den QR-Aufsteller gibt es seit 15.11.2026 nicht mehr. Nur noch: Rückkehr aus einem Stripe-Checkout, der vorher begonnen
  // wurde (?aufsteller=bezahlt&cs=…) → Zahlung prüfen, damit sie nicht verloren geht; Adresse aufräumen.
  async function aufRueckkehr() {
    var q = new URLSearchParams(location.search);
    // Rückkehr aus „Karte hinterlegen“ (Testwoche ohne Karte, 25.12.2026): Der Webhook trägt die Karte ein, Hinweis nur zur Bestätigung
    if (q.get("karte")) {
      try { history.replaceState(null, "", "/app.html" + location.hash); } catch (x) {}
      setTimeout(function () { toast(q.get("karte") === "1" ? "Danke, deine Karte ist hinterlegt." : "Das hat gerade nicht geklappt. Bitte versuch es noch einmal oder schreib uns.", q.get("karte") !== "1"); }, 300);
      return;
    }
    if (!q.get("aufsteller")) return;
    try { history.replaceState(null, "", "/app.html" + location.hash); } catch (x) {}
    if (q.get("aufsteller") !== "bezahlt" || !q.get("cs")) return;
    try {
      var r = await TF.api("/api/portal/aufsteller-pruefen", { body: { cs: q.get("cs") } });
      D.studio = r;
      toast(r.bezahlt ? "Danke, deine Zahlung ist da. Wir melden uns bei dir." : "Die Zahlung ist noch nicht bestätigt. Wir melden uns, sobald sie da ist.", !r.bezahlt);
    } catch (err) { /* entfallen (410) oder schon erledigt: nichts anzeigen */ }
  }

  // ---------- Mehr ----------
  function mehr() {
    var s = D.studio;
    $("mehr-recht").textContent = s.recht && s.recht.aktuell ? "Gelesen am " + dat(s.recht.am) + " ✓" : "Wer trägt welches Risiko? Einfach erklärt.";
    $("mehr-fb").textContent = s.fragebogenAm ? "Ausgefüllt am " + dat(s.fragebogenAm) : "Hilft uns bei der Einrichtung";
    $("mehr-paket").textContent = "Dein Paket: " + s.paketName + (s.provisionProzent ? " · " + s.provisionProzent + " % pro Zahlung, alles inklusive" : s.paket === "monatlich" ? " · " + (s.preis && s.preis.preisText ? s.preis.preisText : TF.monatPreis(s.monatNetto || 4900)) + ", keine Provision" : " · keine Provision") + " · Angemeldet als " + s.email;
  }

  // ---------- Recht ----------
  var rechtGeladen = false;
  async function recht() {
    if (!rechtGeladen) {
      try {
        var t = await (await fetch("/recht.html")).text();
        var m = t.match(/<main[^>]*id="recht"[^>]*>([\s\S]*?)<\/main>/);
        $("recht-inhalt").innerHTML = m ? m[1] : "<p>Konnte nicht geladen werden.</p>";
        TF.config().then(TF.fill);
        rechtGeladen = true;
      } catch (err) { $("recht-inhalt").innerHTML = '<p class="leer">' + e(err.message) + "</p>"; }
    }
    var s = D.studio, box = $("recht-ok");
    if (team() && !(s.recht && s.recht.aktuell)) { box.innerHTML = '<p class="klein muted">Bestätigen kann nur der Inhaber.</p>'; return; }
    if (s.recht && s.recht.aktuell) { box.innerHTML = "<b>✓ Gelesen und bestätigt</b><p class=\"klein muted\">am " + dat(s.recht.am) + " · Version " + e(s.recht.version) + '</p><div class="row-a"><a class="btn dark small" href="/recht.html?druck=1" target="_blank">Als PDF speichern</a></div>'; return; }
    box.innerHTML = '<h2>Bestätigen</h2><label class="haken"><input type="checkbox" id="r-ok"> <span>Ich habe das Blatt gelesen und verstanden. Mir ist klar, dass es keine Rechtsberatung ist.</span></label>' +
      '<label class="lbl" for="r-name">Dein Name</label><input type="text" id="r-name" autocomplete="name" value="' + e(s.inhaber || "") + '">' +
      '<div class="row-a"><button class="btn gold" id="r-btn">Bestätigen</button><a class="btn ghost small" href="/recht.html?druck=1" target="_blank">Als PDF speichern</a></div>';
    $("r-btn").onclick = async function () {
      if (!$("r-ok").checked) return toast("Bitte setze erst das Häkchen.", true);
      try { D.studio = await TF.api("/api/portal/recht", { body: { gelesen: true, version: D.config.rechtVersion, name: $("r-name").value } }); toast("Danke! Gespeichert mit Datum und Version."); recht(); }
      catch (err) { toast(err.message, true); }
    };
  }

  // ---------- Extras ----------
  function extras() {
    var angefragt = D.studio.extrasAngefragt || [];
    if (team()) { $("extras-liste").innerHTML = teamKarte("Extras bucht der Inhaber."); return; }
    $("extras-liste").innerHTML = (D.extras || []).map(function (x) {
      var ok = angefragt.indexOf(x.id) >= 0;
      return '<div class="card-a extra"><span class="em">' + e(x.icon) + "</span><div><h2>" + e(x.titel) + "</h2><p class=\"klein\">" + e(x.text) + '</p><div class="preis">' + e(x.preis) + "</div>" +
        (ok ? '<span class="chip ok">✓ Angefragt – wir melden uns</span>' : '<button class="btn gold small" data-extra="' + e(x.id) + '">Interesse</button>') + "</div></div>";
    }).join("");
  }

  function konto() {
    var s = D.studio, box = $("konto-box");
    if (team()) { box.innerHTML = teamKarte("Bankkonto und Firmendaten verwaltet der Inhaber."); return; }
    if (!s.stripe.verbunden || !s.eingebettet) { box.innerHTML = '<div class="card-a"><p class="klein">' + (s.stripe.verbunden ? "Deine Bank- und Firmendaten verwaltet Stripe auf einer eigenen Seite." : "Noch kein Zahlungskonto.") + "</p>" + (s.stripe.verbunden ? '<button class="btn dark" id="dash2">Bei Stripe ansehen</button>' : '<a class="btn gold small" href="#einrichtung">Jetzt einrichten</a>') + "</div>"; var d2 = $("dash2"); if (d2) d2.onclick = dashboard; return; }
    box.innerHTML = "";
    stripeSitzung().then(function (r) { if (r.modus === "ansicht") { box.innerHTML = '<p class="leer">' + e(r.hinweis) + "</p>"; return; } TFStripe.zeige(box, "account-management", { firma: s.firma, adresse: [s.strasse, [s.plz, s.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ") }); }).catch(function (err) { box.innerHTML = '<p class="leer">' + e(err.message) + "</p>"; });
  }

  function einstellungen() {
    $("k-email").value = D.studio.benachrichtigung.email || ""; $("k-anz").value = D.studio.anzahlungsbedingungen || "";
    var aw = D.studio.ausweichAnzahlung || {}; $("k-aw-an").checked = Boolean(aw.an); $("k-aw-pr").value = aw.prozent || 30;
    var awKarte = $("k-aw-an").closest(".card-a"); if (awKarte) awKarte.classList.toggle("hidden", Boolean(D.studio.anzahlungAus));
    var anzKarte = $("k-anz").closest(".card-a"); if (anzKarte) anzKarte.classList.toggle("hidden", Boolean(D.studio.anzahlungAus));
    $("k-zh-an").checked = Boolean(D.studio.zahlartenHinweis);
  }
  $("k-aw-save").onclick = async function () { try { D.studio = await TF.api("/api/portal/kontakt", { method: "PATCH", body: { ausweichAnzahlung: { an: $("k-aw-an").checked, prozent: $("k-aw-pr").value } } }); einstellungen(); toast("Gespeichert."); } catch (err) { toast(err.message, true); } };
  $("tw-knopf").onclick = async function () {
    var b = this; b.disabled = true;
    try { var r = await TF.api("/api/portal/karte", { body: {} }); location.href = r.url; } catch (err) { b.disabled = false; toast(err.message, true); }
  };
  $("gratis-weiter").onclick = async function () {
    var b = this; b.disabled = true;
    try { var r = await TF.api("/api/portal/weiter", { body: {} }); location.href = r.url; } catch (err) { b.disabled = false; toast(err.message, true); }
  };
  $("umst-los").onclick = async function () {
    var ua = D && D.studio && D.studio.umstellungAngebot;
    if (ua && ua.zugestimmtAm) {
      var b0 = this; b0.disabled = true;
      try { var r0 = await TF.api("/api/portal/umstellung", { body: { nurZahlen: true } }); location.href = r0.url; } catch (err) { b0.disabled = false; toast(err.message, true); }
      return;
    }
    if (!$("umst-vertrag").checked || !$("umst-kmu").checked) return toast("Bitte bestätige beide Häkchen.", true);
    var btn = this; btn.disabled = true;
    try {
      var r = await TF.api("/api/portal/umstellung", { body: { unterzeichner: $("umst-name").value, akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true } } });
      location.href = r.url;
    } catch (err) { btn.disabled = false; toast(err.message, true); }
  };
  $("k-zh-save").onclick = async function () { try { D.studio = await TF.api("/api/portal/kontakt", { method: "PATCH", body: { zahlartenHinweis: $("k-zh-an").checked } }); einstellungen(); toast("Gespeichert."); } catch (err) { toast(err.message, true); } };
  $("k-anz-save").onclick = async function () { try { D.studio = await TF.api("/api/portal/kontakt", { method: "PATCH", body: { anzahlungsbedingungen: $("k-anz").value } }); einstellungen(); toast("Anzahlungsbedingungen gespeichert."); } catch (err) { toast(err.message, true); } };
  $("k-save").onclick = async function () { try { D.studio = await TF.api("/api/portal/kontakt", { method: "PATCH", body: { email: $("k-email").value } }); toast("Gespeichert."); } catch (err) { toast(err.message, true); } };
  $("logout").onclick = async function () { await TF.api("/api/logout", { method: "POST" }); location.href = "/login.html"; };
  $("logout-alle").onclick = async function () { if (!confirm("Auf allen Handys und Computern abmelden?")) return; await TF.api("/api/portal/abmelden", { body: {} }); location.href = "/login.html"; };

  document.addEventListener("click", async function (ev) {
    var t = ev.target.closest("[data-copy],[data-copytext],[data-check],[data-extra]");
    if (!t) return;
    if (t.dataset.copy || t.dataset.copytext) {
      var text = t.dataset.copytext || $(t.dataset.copy).value;
      try { await navigator.clipboard.writeText(text); } catch (x) { prompt("Link kopieren:", text); }
      t.textContent = "Kopiert ✓"; return;
    }
    if (t.dataset.check) return abhaken(t.dataset.check, true);
    if (t.dataset.extra) {
      t.disabled = true;
      try { await TF.api("/api/portal/extra", { body: { extra: t.dataset.extra } }); D.studio.extrasAngefragt = (D.studio.extrasAngefragt || []).concat(t.dataset.extra); toast("Danke! Wir melden uns persönlich bei dir."); extras(); }
      catch (err) { toast(err.message, true); t.disabled = false; }
    }
  });

  // Offline-Hinweis + Service Worker (Web-App)
  function netz() { $("offline").classList.toggle("hidden", navigator.onLine !== false); }
  window.addEventListener("online", netz); window.addEventListener("offline", netz); netz();
  // App auf dem Homebildschirm immer aktuell: sw.js nie aus dem HTTP-Cache, beim Zurückkehren in die App nach Updates
  // schauen und nach einem Update einmal neu laden (nur wenn gerade kein Formular offen ist).
  if ("serviceWorker" in navigator) {
    var hatteSW = !!navigator.serviceWorker.controller, neuGeladen = false;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(function (reg) {
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
    }).catch(function () {});
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hatteSW || neuGeladen) { hatteSW = true; return; }
      var tippt = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (tippt) return;
      neuGeladen = true; location.reload();
    });
  }
  laden();
})();
