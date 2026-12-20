# Tattoofin – App für iPhone und iPad

Native SwiftUI-App für Tattoo-Studios (iOS 18+, Swift 6, nur Apple-Frameworks, keine Fremdbibliotheken).

## Aufbau

| Ordner | Inhalt |
|---|---|
| `Tattoofin.xcodeproj` | Von Hand angelegt (objectVersion 77). Die Ordner `Tattoofin/`, `TattoofinTests/` und `TattoofinUITests/` sind dateisystem-synchronisiert: neue Swift-Dateien gehören automatisch dazu. |
| `StoreKit/Tattoofin.storekit` | StoreKit-Testdatei (Abo `de.tattoofin.app.abo.monatlich`, 49,90 € + Einführungsangebot 1 Woche kostenlos, de_DE, DEU). Liegt außerhalb des App-Ordners (kommt nicht in die App), ist im Schema (Ausführen) eingetragen und als Ressource in beiden Test-Zielen. |
| `Config/` | `Info.plist` (Release) und `Info-Debug.plist` (mit ATS-Ausnahme nur für localhost), `Tattoofin.entitlements` (aps-environment). Liegt bewusst außerhalb des synchronisierten Ordners. |
| `Tattoofin/App` | Einstieg, AppDelegate (Push), AppState (Anmeldung, Tabs, Sprungziele, Portal-Daten) |
| `Tattoofin/Core` | APIClient (actor), Schlüsselbund (`app-token`, `app-registrierung`), Einstellungen, App-Sperre (Face ID), Push, Zwischenspeicher, Formate, `AboManager` (StoreKit 2), `RegistrierungSpeicher` |
| `Tattoofin/Models` | Codable-Modelle wie der Server (Beträge in Cent) |
| `Tattoofin/Strings` | `Texte.swift` (alle Texte), `KlarnaTexte.swift` (Spiegel von `website/netlify/functions/_lib/klarna-texte.mjs`) |
| `Tattoofin/Design` | Farben, Schriften, Knöpfe, Karten, QR-Code (CoreImage) |
| `Tattoofin/Features` | Bildschirme: Sperre, Anmeldung, Registrierung (neues Studio), Abo (Apple), Einrichtung, Kasse, Zahlungslink, Zahlungen, Auszahlungen, Gutscheine (Scanner), Konto (Team, Geräte, Konto löschen) |
| `Tattoofin/Resources` | Schriften (TTF aus den woff2 der Website), Assets (App-Icon, Logo, Wortmarke, Figur), `PrivacyInfo.xcprivacy` |
| `TattoofinTests` | Swift Testing: Beträge, Gutschein-Codes, Token-Hex, Datum, API-Dekodierung, Klarna-Texte (Vergleich mit der .mjs-Datei), Registrierung (Feldprüfung wie `signup.mjs`, Texte nach Apple 3.1.2/3.1.3), Abo-Logik, StoreKit-Testkauf (`SKTestSession`) |
| `TattoofinUITests` | XCUITest Ende zu Ende: neues Studio → Abo (StoreKit-Testkauf) → Einrichtung → Kasse → Stripe im Simulator-Safari → Kasse offen → Löschen-Hinweis; hell und dunkel/große Schrift; „Käufe wiederherstellen“ |

## iPad (App 1.3, 20.12.2026)

- `TARGETED_DEVICE_FAMILY = "1,2"`. iPhone nur Hochformat (`UISupportedInterfaceOrientations_iPhone`), iPad alle vier Lagen
  (`…_iPad`). Kein `UIRequiresFullScreen`: Split View, Slide Over, Stage Manager und Fenster sind erlaubt.
- Regel: Bei **kompakter Breite** (iPhone, schmales iPad-Fenster) sieht alles aus wie 1.2. Alle iPad-Hilfen (`Design/B/BreiteB.swift`)
  geben die Ansicht dann unverändert zurück; geprüft per Pixelvergleich der iPhone-Bildschirme vorher/nachher.
- **Reguläre Breite:** `GelbSeite` stellt Kopf und Blatt-Inhalt mittig in Lesebreite (700 pt; Formulare, Anmelden, Kasse 520 pt über
  `.seitenBreite(Lesebreite.formular)`). Haupt- und Zweitknöpfe höchstens 520 pt, Reiterleiste 640 pt (Hintergrund jeweils über die
  ganze Breite).
- **Zahlungen und Gutscheine:** zwei Spalten, links die Liste wie am iPhone (390 pt, kompakte Größenklasse), rechts das Detail
  (`ReiterGeteilt` in `App/ReiterB.swift`). Eigene `HStack` statt `NavigationSplitView`: Deren Seitenleiste blieb trotz
  `navigationSplitViewColumnWidth` bei 320 pt, Titel wie „Monatsbericht“ brachen dort um. Die erste Ebene rechts kommt aus `AppState.auswahl[tab]` (ohne Zurück-Knopf, Umgebung `ohneZurueck`), alles
  Weitere aus `AppState.pfade`. Listenzeilen rufen `app.auswaehlen(…)` (iPhone: wie `oeffnen`), Sprünge aus Mitteilungen `app.ersetzen(…)`.
  Wird das Fenster schmal, wandert die Auswahl als erste Ebene in den Stapel (`breiteGewechselt`). Gewählte Zeile hat eine graue Fläche.
- Rückfragen (`confirmationDialog`) hängen auf dem iPad am auslösenden Knopf, damit das Popover dort ansetzt (Konto → Datenschutz,
  Gutschein bar); auf dem iPhone bleiben sie wie in 1.2 an der Seite (`$wert.nurIPad` / `$wert.nurIPhone`).
- **Teilen:** Das System-Teilen (`UIActivityViewController`) bleibt auf dem iPad in einem SwiftUI-Blatt leer. Darum zeigt
  `teilenBlatt(item:)` / `teilenAmIPad(…)` es dort als Popover am auslösenden Knopf (Monatsbericht, Gutschein-PDF, Nachweis,
  Werbebilder und -videos); am iPhone bleibt das Blatt wie bisher. `ShareLink` braucht nichts, SwiftUI setzt den Anker selbst.
- Texte mit „iPhone“ sagen auf dem iPad „iPad“ (`DiesesGeraet.name`, beim Start gemerkt). Zählungen „n iPhones angemeldet“ heißen auf dem
  iPad „n Geräte angemeldet“, „Überall abmelden“ nennt iPads und iPhones.
- Test: `IPadRundgangUITests` (Anmelden, alle Reiter, Zahlung, Gutschein, Konto mit `performAccessibilityAudit`; Fotos aller
  Hauptbildschirme und Blätter). Hell/dunkel auf jedem Gerät, Querformat und schmales Fenster nur am iPad. Das schmale Fenster stellt der
  Test mit dem Debug-Startargument `-TFFensterBreite 390` nach (390 pt, kompakte Größenklasse).
- Store-Bilder 13 Zoll (2064 × 2752): `IPadStoreBilderUITests` mit `TEST_RUNNER_TF_IPAD_STORE=1` gegen den lokalen Server
  (sam@nordlicht-tattoo.de, Statusleiste 9:41), Anhänge `ipad13-NN-…`.

## Bauen und testen

```sh
xcodebuild -project tattoofin/ios/Tattoofin.xcodeproj -scheme Tattoofin -sdk iphonesimulator \
  -destination "platform=iOS Simulator,name=iPhone 17" -derivedDataPath <scratch>/dd \
  CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build   # bzw. test
```

Für den Simulator **ad hoc signieren** (`CODE_SIGN_IDENTITY=-`, kein Team nötig) statt `CODE_SIGNING_ALLOWED=NO`: Nur dann gelten die
Entitlements. Ohne Signatur bleibt der Schlüsselbund-Eintrag nicht erhalten (Test 13.11.: nach jedem Neustart abgemeldet), und die App
bekommt keinen APNs-Token. Mit Ad-hoc-Signatur bleibt die Anmeldung erhalten und der Simulator liefert einen echten Geräte-Token,
sodass die ganze Kette Server → APNs-Nachbau (`dev/app-lokal.mjs`) → `xcrun simctl push` → Banner getestet werden kann.

DerivedData danach löschen (Speicher).

## Neues Studio in der App + Apple-Abo (StoreKit 2)

Ablauf (Spezifikation 14.11.2026): Anmelden → „Neues Studio? Konto anlegen“ → E-Mail-Code (`/api/app/registrieren/code`, `…/pruefen`) →
Studio-Angaben → Bestätigungen (Unternehmer, KMU, Vertrag, AVV; `/api/app/registrieren` legt den Entwurf an, Entwurf im Schlüsselbund) →
Abo-Bildschirm (`AboView`, Preis nur `product.displayPrice`, Kleingedrucktes nach 3.1.2, Vertrag/Datenschutz/EULA, „Käufe wiederherstellen“) →
`purchase(options: [.appAccountToken(uuid)])` → `/api/app/abo/bestaetigen` → Token → Einrichtung → Kasse „Letzter Schritt: Stripe verbinden“.

- Erst nach 200 vom Server `transaction.finish()`. Netz/5xx: Kauf bleibt offen, „Nochmal versuchen“ sendet denselben JWS. `abo_vergeben`/`produkt`/`familie`: abschließen.
- `AboManager.beobachten()` startet `Transaction.updates` in `AppDelegate` (vor der Anmeldung). Zuordnung: offener Entwurf mit gleicher UUID → bestätigen;
  angemeldetes Apple-Studio → `abo/aktualisieren` (beendetes Abo + Inhaber + gleiche UUID → neu abschließen); sonst nur abschließen.
  Eingeloggte Apple-Studios gleichen höchstens alle 6 Stunden ab.
- Kasse: beendetes Abo → „Abo wieder abschließen“ (Inhaber), Testkauf (Sandbox) ohne Stripe → Hinweis, Stripe nicht verbunden → `connectUrl` in Safari, beim Zurückkehren lädt die Kasse neu.
- Konto: Abschnitt „Abo“ nur bei `abrechnung == "apple"` (`manageSubscriptionsSheet`). Konto löschen: Hinweis + Knopf „Abo bei Apple kündigen“.
- In der App nie: Web-Preis, „netto“, Link zur Website zum Bezahlen, Klarna/Raten (Test `keinWebPreisKeinKlarna`).

### StoreKit testen (Ergebnis der Probe 14.11.2026, Xcode 27.2)

- `SKTestSession` **im UI-Test-Prozess wirkt**: Produkt lädt in der App, Kauf ohne Dialog (`disableDialogs`). Das ist der Hauptweg.
- Gehostete Unit-Tests: StoreKit darf im App-Prozess **vor** `SKTestSession` nicht benutzt werden, sonst fragt es den echten App Store
  (leere Produktliste). Deshalb startet `AppDelegate` den `Transaction.updates`-Beobachter nicht, wenn `XCTestConfigurationFilePath` gesetzt ist.
- `expireSubscription` ändert die Sitzung sofort, `Transaction.currentEntitlements` im selben Prozess bleibt aber zwischengespeichert → der Test prüft die Sitzung.
- `xcrun simctl launch` nutzt die StoreKit-Datei des Schemas nicht.
- Probe 20.12.2026 (Xcode 27.2, iPhone und iPad gleich): Der **erste** Testkauf nach `xcrun simctl erase` greift nicht auf die
  Testsitzung, sondern fragt „Bei Apple Account anmelden“ und hängt. Ab dem nächsten Testprozess klappt er. Für einen ganzen Lauf auf
  frisch gelöschtem Simulator darum vorher einmal `-only-testing:TattoofinTests/AboStoreKitTests` starten und abbrechen.
- Gehostete Kauf-Tests kaufen mit Szene (`purchase(confirmIn:options:)`) wie die App über `@Environment(\.purchase)`.

```sh
cd tattoofin/website && PORT=8899 STRIPE_MOCK_PORT=12199 NODE_PATH=$PWD/node_modules node dev/app-lokal.mjs   # eigener Port, stört 8888 nicht
cd tattoofin/ios
xcodebuild build-for-testing … -derivedDataPath <scratch>/dd CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM=
TEST_RUNNER_TF_LOKAL_SERVER=1 TEST_RUNNER_TF_API_BASE=http://localhost:8899 \
  xcodebuild test-without-building … -only-testing:TattoofinTests            # inkl. Kette Code → Entwurf → Kauf → Token
TEST_RUNNER_TF_UI_API=http://localhost:8899 \
  xcodebuild test-without-building … -resultBundlePath <scratch>/e2e.xcresult -only-testing:TattoofinUITests
xcrun xcresulttool export attachments --path <scratch>/e2e.xcresult --output-path <ordner>   # Bildschirmfotos 01-anmelden … 14-loeschen-apple-hinweis
```

Nur Debug: `-TFZuruecksetzen YES` startet ohne Anmeldung und ohne offene Registrierung (UI-Tests).

Abnahme-Lauf mit Fehlerfällen (`RegistrierungE2ETests`, Bildschirmfotos r01–r26: Anlegen, Kauf abgebrochen, Netz weg nach dem Kauf,
Einrichtung, Kasse/Stripe, Konto, Löschen-Hinweis, Abmelden/Anmelden, Käufe wiederherstellen, bekannte Adresse, dunkel + große Schrift,
Abo verwalten). „Netz weg“ geht über einen schaltbaren Vorschalt-Proxy vor dem lokalen Server:

```sh
node tattoofin/website/dev/netz-schalter.mjs            # 8890 → 8888, /__netz/aus und /__netz/an
TEST_RUNNER_TF_UI_API=http://localhost:8890 TEST_RUNNER_TF_UI_NETZ=http://localhost:8890/__netz \
  xcodebuild test-without-building … -only-testing:TattoofinUITests/RegistrierungE2ETests
```

Testmodus nach Testkauf (wie Sandbox, TestFlight und App Review live: Kasse offen, „Testzahlung auslösen“, keine Stripe-Einrichtung,
Bildschirmfotos r27–r33 inkl. Konto hell/dunkel und Vertrag „Sichern“ als PDF) braucht einen zweiten lokalen Server im Testmodus:

```sh
cd tattoofin/website && TF_TESTMODUS=1 PORT=8899 STRIPE_MOCK_PORT=12199 NODE_PATH=$PWD/node_modules node dev/app-lokal.mjs
TEST_RUNNER_TF_UI_TESTMODUS_API=http://localhost:8899 \
  xcodebuild test-without-building … -only-testing:TattoofinUITests/RegistrierungE2ETests/testTestmodusNachTestkauf
```

Prüfung 14.11.2026 (Befunde behoben): `Transaction.updates` schickt abgelaufene oder widerrufene Transaktionen nie an den Server, sondern
schließt sie nur ab (`AboManager.zuordnung(…, gueltig:)`); bei `abo_abgelaufen` und `token_passt_nicht` wird die Transaktion ebenfalls
abgeschlossen. Abschnittsköpfe und -fußzeilen in Listen über `ListenKopf`/`ListenFuss` (tfLeise, etwa 6:1 statt 3,4:1). Rechtsseiten haben
„Sichern“ (PDF zum Teilen, Sichern in Dateien, Drucken; § 312i BGB). `PrivacyInfo.xcprivacy`: zusätzlich Anschrift und Telefonnummer.

Beobachtung 14.11.: Die erste `SKTestSession` im UI-Test-Prozess wirkt nicht (Produkt „nicht gefunden“, auch nach „Nochmal versuchen“).
`RegistrierungE2ETests` wärmt deshalb einmal auf (Sitzung + App-Start/-Ende), danach eine frische Sitzung.

## Werbung, So geht's, Start-Bereich (14.11.2026)

- Tab „Werbung“ (`Features/Werbung`): Werbevideo (AVKit, öffentliche Adressen von `GET /api/app/werbung`), Studio-Beiträge, Zahlseiten-QR, Druckvorlagen. Klarna/Raten-Material nur bei `klarnaDauerhaft` (`WerbungRegeln.klarnaMaterial`), mit kleiner Fußnote `KlarnaTexte.pflichtsatz`.
- Studio-Beiträge zeichnet `app-kit.js` lokal in einem unsichtbaren `WKWebView` (Schema `tfkit://`, keine Netzzugriffe). Die Kit-Dateien liegen in `Tattoofin/Resources/WebKit` als Kopie aus `website/public`. **Nach jeder Änderung an app-kit.js, werbung-texte.js, klarna-texte.js, Figur, Wortmarke oder Schriften:** `bash scripts/web-kit-sync.sh` und die Kopie einchecken. `WerbungTests/kitGleichWieWebsite` schlägt sonst fehl.
- Speichern in Fotos nur mit `.addOnly` (`NSPhotoLibraryAddUsageDescription`).
- „So geht's“ (`Features/SoGehts`): Erklärvideo mit Kapiteln, ohne das Web-App-Kapitel „App auf den Startbildschirm“ (wird beim Abspielen übersprungen). Der Text sagt ehrlich, dass das Video Tattoofin im Browser zeigt (bis das iPhone-Video kommt); die Kapitel-Überschrift ohne Zahl. Raten-Fußnote nur mit Klarna dauerhaft, sonst „Im Video siehst du Klarna …“ (`soGehts.ohneKlarna`).
- Start-Bereich oben in der Kasse (`Features/Start`): eine schmale Zeile „Einrichtung 4/8 ›“ + „So geht's“, darunter „Diesen Monat“ als kleine Zeile. Die Checkliste öffnet als Blatt (`ChecklistenBlatt`, Recht/Fragebogen direkt darin, „Werbung“ springt in den Tab, „QR-Code an die Theke“ direkt zur Zahlseite über `AppState.werbungSprung`). Ist alles erledigt, lässt sich die Einrichtung ausblenden. Regel: Bei 402 pt und normaler Schrift steht „Zahlungslink erstellen“ ohne Scrollen im Bild (UI-Test prüft es, leer und mit Betrag).
- Werbung: Sprungleiste „Video · Beiträge · QR-Code · Drucken“, „In Fotos speichern“ beim Video im ersten Bildschirm, gleiche Bedienung wie bei Beiträgen („Text kopieren“ kopiert sofort, „Text ansehen“ zeigt ihn; Fußnote nicht doppelt). Knöpfe nebeneinander nur, wenn jede Beschriftung in eine Zeile passt (`GleichBreitOderUntereinander`). Anzeige ohne Fachwörter (`anzeigeTitel`/`anzeigeFormat`: „Bilder-Serie“, keine 9:16/4:5) – die Kit-Dateien bleiben bytegleich mit dem Web. Ohne Klarna: Hinweis mit nächstem Schritt + „Hilfe per WhatsApp“. Zahlseiten-Karte: „Zahlseite ansehen“ öffnet `…?app=1` (Impressum/Datenschutz ohne Weg zur Startseite).
- Videos: Lädt ein Video nicht (kein Internet), zeigt die App „Das Video lädt gerade nicht …“ und „Nochmal versuchen“ (`VideoLadeStatus`). Der Zwischenspeicher für Speichern/Teilen hängt am Stand der Datei auf dem Server (ETag/Last-Modified), ersetzte Videos werden neu geladen.
- Druckvorlagen liegen seit 14.11.2026 auf tattoofin.de (`website/public/druck/kunden/`), nicht mehr bei GitHub Pages (dort 404).

## Dein Studio: Einstellungen, Recht, Fragebogen, Nachweis (14.11.2026)

Konto → Abschnitt „Dein Studio“ (`Features/StudioMehr`, Daten über `StudioMehrStore` aus `GET /api/portal`, eigene API-Methoden in `Core/APIClient+Studio.swift`):

- Einstellungen (nur Inhaber, `PATCH /api/portal/kontakt`): Anzahlungsbedingungen, Anzahlung als Ausweg 10–50 %, Zahlseiten-Hinweis (beides nur mit `klarna`, Pflichtsatz klein darunter), E-Mail.
- Deine rechtliche Lage: `recht.html?app=1` in der Rechtsansicht (nur lesen), Bestätigung nativ mit Häkchen und Name (`POST /api/portal/recht`, nur Inhaber).
- Fragebogen nativ wie `onboarding.html` (gleiche Feldnamen, nur Inhaber). Klarna-Wunsch nur bei `klarna`, ohne Raten-Aussage.
- Abrechnungen nur bei Provision + Stripe-Abrechnung. „Bei Stripe ansehen“ (nur Inhaber) und Rechnungen in `SFSafariViewController`. Hilfe per WhatsApp (`wa.me/491624502375`, „unser Team“).
- QR-Aufsteller aus Holz: seit 1.1 (15.11.2026) entfernt (Domenic: gibt es nicht mehr). Keine Ansicht, kein `GET /api/app/aufsteller`, keine Foto-Auswahl (`PhotosPicker`) mehr; `PrivacyInfo.xcprivacy` ohne „Fotos oder Videos“. Der QR-Code der Zahlseite und die Druckvorlagen bleiben.
- Werbung im Testmodus: gleicher Hinweis wie in der Kasse (`Texte.Kasse.testmodusText`) über Sprungleiste und QR-Code. Bei beendetem Apple-Abo statt „Werbung gibt es, sobald …“ der Abo-Hinweis der Kasse; Inhaber springt mit „Zur Kasse: Abo erneuern“ in die Kasse, Team sieht „Bitte den Inhaber …“.
- Abmelden (`WerbungStore.leeren`) löscht auch `tf-checkliste-app-gemeldet`, damit der Punkt „App“ für das nächste Studio auf diesem Gerät wieder gemeldet wird.
- Zahlungsdetail: „Nachweis als PDF teilen“ (Server-PDF `?pdf=1`, Rückfall: PDF aus dem JSON mit `UIGraphicsPDFRenderer`). Kasse: Schalter „heute im Studio“ (nur Gesamtpreis) und Gebührenhinweis.
- Tests: `StudioMehrTests` (Unit), `StudioMehrUITests` (Ende zu Ende gegen `dev/app-lokal.mjs`).

## Rundgang Web = App (Ende zu Ende, 14.11.2026)

`TattoofinUITests/ParitaetRundgangUITests.swift` klickt jede neue Funktion durch und legt je Bildschirm ein Foto als Anhang ab
(`p…` Inhaber Werbung/Kasse, `q…` Inhaber Konto/Dein Studio, `r…` So geht's/WhatsApp/Fotos-App, `t…` Team, `k…` ohne Klarna,
`d…` dunkel + große Schrift). Server: `dev/app-lokal.mjs` (enthält jetzt `ohne@beispiel.test`, Ink Studio Coburg,
Risikofrei ohne dauerhaftes Klarna). `testDunkelGross` stellt den Simulator selbst auf dunkel.
Der lokale Server liefert Dateien jetzt mit Byte-Bereichen (206) wie Netlify, sonst spielt AVPlayer die Videos nicht ab.
Seit der Prüfrunde 14.11. prüft der Rundgang zusätzlich: „Zahlungslink erstellen“ ohne Scrollen sichtbar (leer und mit 250 €), Sprungleiste,
„In Fotos speichern“ beim Video im ersten Bildschirm, Druckvorlage ohne 404, Sprung aus der Checkliste zur Zahlseite, So geht's ohne Klarna
(keine Raten-Fußnote). Ablauf: frischer Server (`PORT=… node dev/app-lokal.mjs`), Simulator vorher `xcrun simctl erase`,
dann alle Rundgang-Tests (`testDunkelGross` schaltet selbst auf dunkel und zurück). Für `dev/e2e.mjs` und `dev/betrieb.mjs`
braucht `NODE_PATH` zusätzlich einen Ordner mit `playwright` (z. B. `…/Marketing-Maschine/node_modules`).

## Server

- Debug: `http://localhost:8888` (aus `TF_API_BASE` → Info.plist `TFApiBasis`), Release: `https://tattoofin.de`.
- Für Tests überschreibbar mit dem Startargument `-TFApiBase http://localhost:<port>`. Nur im Debug-Build füllt `-TFTestEmail <adresse>` das E-Mail-Feld vor.
- Nur im Debug-Build: `-TFSperreSekunden 5` verkürzt die Face-ID-Sperre nach dem Hintergrund von 5 Minuten auf 5 Sekunden (zum Testen).
- Texte eintippen im Simulator: `xcrun simctl pbcopy booted` und im Feld „Einsetzen“ (die Mac-Tastatur kommt nicht immer an).
- Lokaler Server mit Beispiel-Studios: `cd tattoofin/website && NODE_PATH=… node dev/app-lokal.mjs` (Adressen und Test-Code stehen in der Ausgabe).

## Wichtige Regeln

- Token nur im Schlüsselbund (`WhenUnlockedThisDeviceOnly`, kein iCloud). Bei 401 meldet die App sich selbst ab.
- Kauf nur über Apple (In-App-Abo, StoreKit 2) und nur auf dem Abo-Bildschirm; Preis ausschließlich `product.displayPrice`. Studios, die über die Website zahlen, sehen weiterhin keine Preise, keinen Kauf, keine Abo-Verwaltung (Apple 3.1.1/3.1.3). Keine Erstattungen in der App. Kündigen/Löschen ja (5.1.1(v)), Zurücknehmen nein (nur Hinweis auf info@tattoofin.de; der Server sperrt `DELETE /api/portal/kuendigung` mit App-Token).
- Rechtstexte (Impressum, Datenschutz, Vertrag, AVV) nur über `RechtsAnsicht` (WKWebView ohne gespeicherte Daten, `?app=1`, Inhaltsblocker für Tracking/Meta, nur die vier Seiten ladbar), erreichbar auch auf Anmelde- und Code-Bildschirm. Apple-EULA öffnet in Safari.
- Platzhalter in Eingabefeldern immer mit `prompt: tfPlatzhalter(…)` (Systemgrau erreicht kein WCAG AA).
- Demo-Studio (App-Prüfung): Stripe gilt als eingerichtet, „Testzahlung auslösen“ im Zahlungslink-Sheet (`POST /api/app/demo-zahlung/:id`). Angaben für App Store Connect: `AppStore/README.md`.
- Keine Raten- oder Später-zahlen-Aussagen. Falls je nötig: nur `KlarnaAussageView` (Warnsatz gleich groß direkt daneben + Fußnote). Gutscheine nie mit Klarna. Die Zahlart Klarna erscheint nur als Name.
- Push: Code ist fertig (Erlaubnis, APNs-Token an `PUT /api/app/push`, Banner im Vordergrund, Sprung zur Zahlung/Auszahlung). **Echt-Versand wartet auf Apple-Team-ID und APNs-Schlüssel (.p8).** Im Simulator ohne Signatur schlägt die APNs-Registrierung erwartungsgemäß fehl und wird nur protokolliert.
- Vor der Einreichung: `DEVELOPMENT_TEAM` setzen, `aps-environment` für Release auf `production` (macht Xcode beim Archivieren mit Distribution-Profil), App-Icon in höherer Auflösung prüfen (die Figur liegt nur als 300-px-PNG vor).

## Prüfung 16.11.2026 (App 1.1, Build 2)

- Kasse: Gebührenhinweis, Grenzen-Zeile und „heute im Studio“ haben immer ihren Platz (unsichtbar statt weg), damit beim Tippen nichts
  über dem Ziffernblock verrutscht. „Zahlungslink erstellen“ hängt per `.safeAreaInset(edge: .bottom)` über der Tab-Leiste; bei wenig
  Höhe (iPhone SE) sind die Ziffern-Tasten 44 statt 52 pt hoch. UI-Test `KasseLayoutUITests` (normal und xxxLarge), Abnahme auch auf
  einem iPhone SE (3. Generation).
- Schriftgrenze `.tfSchriftGrenze()` an jedem SwiftUI-Blatt (Blätter erben die Grenze der Wurzel nicht).
- Feldrahmen und Code-Kästchen in `tfFeldRahmen` (≥ 3:1), deaktivierte Knöpfe mit lesbarer Schrift (≥ 4,5:1).
- Konto ohne Netz: Fehler mit „Nochmal versuchen“ statt Lade-Kreisel und roter Stripe-Kreuze; Testmodus zeigt „kein Stripe nötig“.
- Einrichtung: „Mitteilungen erlauben?“ nur, solange das iPhone noch nie gefragt hat.

## Schriften und Lizenzen

- Luckiest Guy (Apache License 2.0) und DM Sans (SIL Open Font License 1.1), beide frei nutzbar, aus `website/public/assets/fonts` nach TTF gewandelt:
  `uvx --from 'fonttools[woff]' fonttools ttLib.woff2 decompress -o <name>.ttf <name>.woff2`
