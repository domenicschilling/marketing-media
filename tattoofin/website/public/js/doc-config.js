// Füllt die data-cfg-Platzhalter in Vertrag/AVV: Standardwerte aus doc-defaults.js,
// verbindliche Preise und Firmendaten aus /api/config (Server-Konfiguration).
(function () {
  function load(src) {
    return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  }
  var komma = function (n) { return String(n).replace(".", ","); };
  load("/js/doc-defaults.js").then(function () {
    return fetch("/api/config").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  }).then(function (api) {
    var C = window.CFG || {};
    if (api.kaufNetto) {
      Object.assign(C, {
        firma: api.firma, adresse: api.adresse, registergericht: api.registergericht, ustid: api.ustid,
        geschaeftsfuehrer: api.geschaeftsfuehrer, ansprechpartner: api.geschaeftsfuehrer, telefon: api.telefon, email: api.email,
        gerichtsstand: api.gerichtsstand, kaufPreis: api.kaufNetto / 100, monatPreis: api.monatNetto / 100,
        monatPreisBrutto: Math.round(api.monatNetto * (100 + (api.ustProzent || 19)) / 100) / 100, nutzungJahre: api.nutzungJahre,
        // Wochenpreis für neue Verträge (seit 28.12.2026, Vertrag 2026-12i § 5 Abs. 1)
        ...(api.wocheNetto ? { wochePreis: api.wocheNetto / 100, wochePreisBrutto: Math.round(api.wocheNetto * (100 + (api.ustProzent || 19)) / 100) / 100 } : {}),
        provisionSatz: api.provisionProzent + " %", garantieTage: api.garantieTage, setupSupportTage: api.setupSupportTage,
        kuendigungProvision: "jederzeit zum Monatsende",
        vertragVersion: api.vertragVersion,
      });
    }
    C.websiteUrl = location.origin;
    document.querySelectorAll("[data-cfg]").forEach(function (el) {
      var k = el.dataset.cfg, v = C[k];
      if (v === undefined) return;
      if (/^(kaufPreis|monatPreis|wochePreis|aufstellerPreis)$/.test(k)) v = Number(v).toLocaleString("de-DE") + " €";
      // Brutto immer mit zwei Nachkommastellen (49,90 €, nicht 49,9 €)
      if (k === "monatPreisBrutto" || k === "wochePreisBrutto") v = Number(v).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
      el.textContent = v;
    });
  });
})();
