#!/usr/bin/env python3
"""Allgemeine Vertragsvorlage TattooLeadz für NEUE Kunden (Stand 30.11.2026).

Basis: Itzehoe-Vertrag vom 11.11.2026, umgestellt nach Domenics Regeln:
  - Abrechnung und Laufzeit in Zeiträumen von je 30 Tagen (nicht nach Kalendermonat): der erste Zeitraum
    beginnt am Starttag der Kampagne; keine Mindestlaufzeit, kündbar zum Ende des laufenden 30-Tage-Zeitraums
  - KEINE Haftungsklausel (weder Hauptvertrag noch AGB noch AV-Vertrag)
  - Vorkasse: Rechnung bei Vertragsschluss (Einrichtung + erster 30-Tage-Zeitraum), Start erst nach
    Zahlungseingang; jeder weitere Zeitraum wird vorher bezahlt und beginnt erst nach Zahlungseingang
  - Leistungsumfang je Paket genau wie auf tattooleadz.de/preise (Stand 30.11.2026)

Benutzen: Ordner nach content/kunden/<studio>/vertrag-<datum>/ kopieren, NUR den Block
„KUNDENDATEN UND PAKET“ anpassen, dann:  pw-python build.py
Ergebnis: vertrag.html + <Studio>-Vertrag-zum-Unterschreiben.pdf
"""
import base64, glob, re
from pathlib import Path
from playwright.sync_api import sync_playwright

HIER = Path(__file__).resolve().parent

# =====================================================================
# KUNDENDATEN UND PAKET  (nur hier ändern)
# =====================================================================
STUDIO_NAME = "Musterstudio"                        # wie im Handelsregister / auf dem Schild
STUDIO_ADRESSE = "Musterstraße 1, 12345 Musterstadt"
STUDIO_ORT = "Musterstadt"                          # für die Unterschriftszeile
GEBIET = STUDIO_ORT                                 # nur Premium: Stadt für den Gebietsschutz
VERTRETEN_DURCH = "______________________________"  # Inhaber/Geschäftsführer, sonst Linie lassen
TELEFON = "______________________"
EMAIL = "______________________"
RECHNUNG_EMAIL = "______________________"           # wohin die Rechnungen gehen

# Pakete laut tattooleadz.de/preise (netto je Standort; im Vertrag je 30-Tage-Zeitraum)
PAKETE = {
    "Lead-Liste": 990.00,
    "Komplett": 1299.00,
    "Premium mit Gebietsschutz": 1990.00,
}
PAKET = "Komplett"                # "Lead-Liste", "Komplett" oder "Premium mit Gebietsschutz" (kurz: "Premium")
PAKET = {"Premium": "Premium mit Gebietsschutz"}.get(PAKET, PAKET)
if PAKET not in PAKETE:
    raise SystemExit(f"STOPP: unbekanntes Paket {PAKET!r}. Erlaubt: {', '.join(PAKETE)}")
PREIS_NETTO = PAKETE[PAKET]       # je 30-Tage-Zeitraum; nur überschreiben, wenn individuell anders vereinbart
EINRICHTUNG_NETTO = 299.00
UST_SATZ = 0.19
TAGESBUDGET = 20                  # € pro Tag, zahlt der Kunde direkt an Meta (Empfehlung ab etwa 20)
WEITERE_NUTZER = 0                # nur Komplett/Premium: weitere Nutzer im Team-Postfach (je 15 € netto je 30-Tage-Zeitraum)
STANDORTE = 1
FASSUNG_DATUM = "30.11.2026"      # Datum dieser Vertragsfassung
INDIVIDUELL = "Keine weiteren individuellen Vereinbarungen."
# =====================================================================

WEBSITE_STAND = "10.12.2026"      # Stand des Leistungsumfangs auf tattooleadz.de/preise (Quelle: _quelle-preise-2026-12-10.txt)
MIT_POSTFACH = PAKET != "Lead-Liste"
if WEITERE_NUTZER and not MIT_POSTFACH:
    raise SystemExit("STOPP: Paket Lead-Liste hat kein Team-Postfach, WEITERE_NUTZER muss 0 sein.")
AG = "TattooLeadz.de, Inhaber Andy Neelsen, Landshuter Allee 42, 80637 München"
KURZ = f"{STUDIO_NAME}, {STUDIO_ADRESSE}"
FASSUNG = f"Fassung vom {FASSUNG_DATUM} · Kunde: {KURZ}"
ZR = "30-Tage-Zeitraum"


def eur(x):
    return f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") + " €"


def ust(x):
    return round(x * UST_SATZ, 2)


M_NETTO, M_UST, M_BRUTTO = eur(PREIS_NETTO), eur(ust(PREIS_NETTO)), eur(PREIS_NETTO + ust(PREIS_NETTO))
E_NETTO, E_UST, E_BRUTTO = eur(EINRICHTUNG_NETTO), eur(ust(EINRICHTUNG_NETTO)), eur(EINRICHTUNG_NETTO + ust(EINRICHTUNG_NETTO))
UST_PROZENT = f"{UST_SATZ * 100:.0f} %"

logo = sorted(glob.glob(str(HIER / "img/*")))[0]
LOGO = f"data:image/{Path(logo).suffix[1:].replace('jpg', 'jpeg')};base64," + base64.b64encode(Path(logo).read_bytes()).decode()

# ---------------------------------------------------------------------
# Leistungsumfang je Paket – NUR aus tattooleadz.de/preise (Stand WEBSITE_STAND, Quelle _quelle-preise-2026-12-10.txt).
# 10.12.2026 (Domenic, entschieden über Ultron): 10 neue Werbemotive je Zeitraum und Videoschnitt in ALLEN Paketen;
# Premiums „bis zu 4 neue Reels/Motive“ entfällt. WEBSITE_STAND auf den Tag setzen, an dem die Paketkarten live gehen.
# Wortlaut der Website; nur „du/dein“ in „der Kunde“ umgesetzt und „Monat“ in den 30-Tage-Zeitraum.
# ---------------------------------------------------------------------
LEISTUNGEN_LEAD = [
    "Werbung auf Instagram und Facebook, nur für das Studio des Kunden: Einrichtung und laufende Betreuung",
    f"In jedem {ZR} 10 neue Werbemotive (Bilder und Videos)",
    "Videoschnitt: Die Agentur schneidet die Videos des Kunden zu fertigen Werbeclips",
    "Eigene Anfrage-Seite: Motiv, Stelle, Größe und Telefonnummer kommen gleich mit",
    "Jede Anfrage landet in der Google-Tabelle des Kunden, dazu bekommt der Kunde eine Mail",
    "Jeden Sonntag ein Wochenbericht: Werbekosten, Anfragen, Kosten pro Anfrage",
    "Laufende Optimierung der Anzeigen",
]
LEISTUNGEN_KOMPLETT = [
    "WhatsApp-Assistent schreibt jede Anfrage zuerst an (für Kunden des Studios als KI erkennbar)",
    "Er beantwortet die häufigsten Fragen und bietet zuerst ein kostenloses Beratungsgespräch an",
    "Preis- und Terminfragen gibt er an den Kunden weiter. Verbindlich bestätigt immer ein Mensch.",
    "Automatisches Nachfassen und Erinnerungen, damit Anfragen nicht versanden",
    "Eigenes Team-Postfach in der TattooLeadz-App fürs iPhone und im Browser: alle Chats an einem Ort, zuweisen, Notizen, Kurzfassung je Chat",
    "Kein zusätzliches Chat-Tool nötig: Das Postfach ist inklusive",
]
LEISTUNGEN_PREMIUM = [
    f"Gebietsschutz: In der Stadt des Kunden ({GEBIET}) arbeitet die Agentur während der Laufzeit nur für das Studio des Kunden",
    "Wöchentlicher Strategie-Call (20 Minuten): Zahlen ansehen, nächste Schritte festlegen",
    "Bis zu 3 Aktionen und Anfrage-Seiten gleichzeitig",
    "TattooLeadz Kalender mit allen Funktionen: Kalender je Artist, Online-Buchung, digitale Einwilligung, Anzahlung per Link und Terminerinnerungen per WhatsApp",
]
LEISTUNG_LISTEN = {
    "Lead-Liste": [("Enthalten:", LEISTUNGEN_LEAD)],
    "Komplett": [("Alles aus der Lead-Liste:", LEISTUNGEN_LEAD), ("und dazu:", LEISTUNGEN_KOMPLETT)],
    "Premium mit Gebietsschutz": [("Alles aus der Lead-Liste:", LEISTUNGEN_LEAD), ("alles aus Komplett:", LEISTUNGEN_KOMPLETT), ("und dazu:", LEISTUNGEN_PREMIUM)],
}[PAKET]
# Vergleichstabelle der Website: (Leistung, Lead-Liste, Komplett, Premium)
J, N = "✓ enthalten", "– nicht enthalten"
VERGLEICH = [
    ("Meta-Werbung: Einrichtung und Betreuung", J, J, J),
    (f"10 neue Werbemotive je {ZR}", J, J, J),
    ("Videoschnitt", J, J, J),
    ("Eigene Anfrage-Seite", J, J, J),
    ("Anfragen in Google-Tabelle plus Mail", J, J, J),
    ("Wochenbericht jeden Sonntag", J, J, J),
    ("Eigener WhatsApp-Assistent", N, J, J),
    ("Nachfassen und Erinnerungen", N, J, J),
    ("Team-Postfach (iPhone-App und Browser)", N, J, J),
    ("Gebietsschutz für die Stadt des Kunden", N, N, J),
    ("TattooLeadz Kalender (alle Funktionen)", N, N, J),
    ("Strategie-Call", N, N, "jede Woche"),
    ("Aktionen und Anfrage-Seiten gleichzeitig", "1", "1", "bis zu 3"),
]
SPALTE = list(PAKETE).index(PAKET) + 1
SCHON_GENANNT = {"Eigener WhatsApp-Assistent", "Nachfassen und Erinnerungen", "Team-Postfach (iPhone-App und Browser)"}
NICHT_ENTHALTEN = (
    (["Kein WhatsApp-Assistent: Der Kunde schreibt die Anfragen selbst an",
      "Kein Team-Postfach, kein automatisches Nachfassen"] if PAKET == "Lead-Liste" else [])
    + [z[0] for z in VERGLEICH if z[SPALTE] == N and z[0] not in SCHON_GENANNT]
    + ["Das Werbebudget: Es geht direkt an Meta, über das eigene Werbekonto des Kunden. Empfehlung: ab etwa 20 € am Tag, das sind rund 600 € in 30 Tagen.",
       "Tattoofin (separat buchbar)"]
)
if MIT_POSTFACH:
    POSTFACH_SATZ = f" Im Team-Postfach ist 1 Nutzer enthalten, jeder weitere Nutzer kostet 15,00 € netto je {ZR} (Anzahl weiterer Nutzer: {WEITERE_NUTZER})."
    PAKET_SATZ_1 = "Die Leads erhält der Kunde in einer Google-Tabelle und per Mail. Zusätzlich schreibt ein WhatsApp-Assistent jede Anfrage zuerst an und fasst nach; die Chats laufen im Team-Postfach der TattooLeadz-App."
else:
    POSTFACH_SATZ = ""
    PAKET_SATZ_1 = "Die Leads erhält der Kunde in einer Google-Tabelle und per Mail; er meldet sich selbst bei den Interessenten."


def kopf(titel, unter, neu=True):
    return f'<section class="{"neu" if neu else ""}"><img class="logo" src="{LOGO}"><h1>{titel}</h1><p class="unter">{unter}</p><p class="fassung">{FASSUNG}</p>'


def unterschrift(l1, l2, r1, r2):
    return f'''<table class="sig"><tr><td>Ort, Datum: {l1}, ______________</td><td>Ort, Datum: {r1}, ______________</td></tr>
<tr><td class="linie">____________________________________</td><td class="linie">____________________________________</td></tr>
<tr><td>{l2}</td><td>{r2}</td></tr></table>'''


def zeilen(rows):
    return "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in rows)


VERTRAG = kopf("Vertrag über Werbekampagnen", f"Rahmenvertrag – Paket {PAKET}", neu=False) + f'''
<p>zwischen</p>
<p><b>TattooLeadz.de</b>, Inhaber Andy Neelsen, Landshuter Allee 42, 80637 München, USt-IdNr. DE348150427<br>– nachfolgend „Agentur“ –</p>
<p>und</p>
<p><b>{STUDIO_NAME}</b>, {STUDIO_ADRESSE}, vertreten durch: {VERTRETEN_DURCH}, Tel. {TELEFON}, E‑Mail: {EMAIL}, Rechnungen an: {RECHNUNG_EMAIL}<br>– nachfolgend „Kunde“ –</p>
<h2>§ 1 Vertragsgegenstand</h2>
<p>(1) Die Agentur plant, erstellt und betreut für den Kunden Werbekampagnen auf den Plattformen von Meta (Facebook und Instagram) mit dem Ziel, Anfragen potenzieller Tattoo-Kunden („Leads“) zu gewinnen. {PAKET_SATZ_1}</p>
<p>(2) Art und Umfang der Leistungen ergeben sich aus dem nachfolgend gewählten Paket und der <b>Anlage 1 (Leistungsbeschreibung und Preise)</b>. Ergänzend gelten die <b>Allgemeinen Geschäftsbedingungen der Agentur (Anlage 2)</b> und der <b>Auftragsverarbeitungsvertrag (Anlage 3)</b>. Bei Widersprüchen gilt dieser Vertrag vor Anlage 1, Anlage 1 vor Anlage 2.</p>
<p>(3) Die Agentur schuldet eine fachgerechte Dienstleistung (Dienstvertrag, §§ 611 ff. BGB), aber keinen bestimmten Erfolg, insbesondere keine bestimmte Anzahl an Leads, Terminen oder Umsätzen. Eine Lead-Garantie gilt nur, wenn sie gesondert schriftlich vereinbart ist (Zusatzvereinbarung Lead-Garantie).</p>
<p>(4) Der Kunde schließt diesen Vertrag als Unternehmer im Sinne von § 14 BGB.</p>
<h2>§ 2 Gewähltes Paket</h2>
<p class="box">☒ &nbsp;<b>Paket {PAKET}</b> (Leistungen siehe Anlage 1; Leistungsumfang laut tattooleadz.de/preise, Stand {WEBSITE_STAND}). Vergütung {M_NETTO} netto je {ZR} zzgl. {UST_PROZENT} Umsatzsteuer ({M_UST}) = {M_BRUTTO} brutto je {ZR}. Einmalige Einrichtung {E_NETTO} netto zzgl. {UST_PROZENT} Umsatzsteuer ({E_UST}) = {E_BRUTTO} brutto. Abrechnung in Zeiträumen von je 30 Tagen, jeweils im Voraus (§ 4).{POSTFACH_SATZ}</p>
<p>Anzahl der Standorte: {STANDORTE}. Die Vergütung gilt pro Standort.</p>
<h2>§ 3 Werbebudget und Werbekonto</h2>
<p>(1) Das Werbebudget ist nicht in der Vergütung der Agentur enthalten. Der Kunde zahlt es selbst direkt an Meta über sein eigenes Werbekonto; die Agentur stellt dafür nichts in Rechnung. Vereinbartes Tagesbudget: {TAGESBUDGET} € (Empfehlung der Agentur: ab etwa 20 € am Tag).</p>
<p>(2) Der Kunde räumt der Agentur Zugriff auf sein Meta-Business-Konto bzw. Werbekonto ein (Partnerzugriff). Das Werbekonto, die Seiten und alle Daten darin bleiben Eigentum des Kunden. Nach Vertragsende entzieht der Kunde der Agentur den Zugriff oder die Agentur gibt ihn zurück.</p>
<p>(3) Änderungen des Tagesbudgets stimmen die Parteien in Textform (z. B. WhatsApp, E-Mail) ab.</p>
<h2>§ 4 Vergütung und Zahlung</h2>
<p>(1) Rechnungen stellt die Agentur. Mit Vertragsschluss stellt sie die einmalige Einrichtungsgebühr und die Vergütung für den ersten {ZR} in einer Rechnung. Diese Rechnung ist innerhalb von 7 Tagen nach Rechnungsdatum ohne Abzug zu zahlen. Die Agentur beginnt mit Einrichtung und Kampagne erst, wenn diese Zahlung eingegangen ist.</p>
<p>(2) Abgerechnet wird in Zeiträumen von je 30 Tagen („{ZR}“). Der erste {ZR} beginnt am Tag des Kampagnenstarts (§ 5 Abs. 1) und dauert 30 Tage. Danach folgt jeweils ein weiterer {ZR}.</p>
<p>(3) Die Vergütung für jeden weiteren {ZR} ist vor dessen Beginn zu zahlen, also spätestens am letzten Tag des laufenden {ZR}s; die Agentur stellt dafür vorher die Rechnung. Ein weiterer {ZR} beginnt erst, wenn die Zahlung dafür eingegangen ist. Bis dahin ruht die Kampagne; diese Zeit zählt nicht als Pause nach § 6. Alle Preise verstehen sich zuzüglich der gesetzlichen Umsatzsteuer.</p>
<p>(4) Zahlungen erfolgen per Überweisung an Kreissparkasse München Starnberg Ebersberg, IBAN DE71 7025 0150 0023 6476 62, BIC BYLADEM1KMS.</p>
<p>(5) Kommt der Kunde mit einer Zahlung in Verzug, bleiben gesetzliche Verzugszinsen (§ 288 Abs. 2 BGB) und die Verzugspauschale von 40 € (§ 288 Abs. 5 BGB) vorbehalten.</p>
<h2>§ 5 Laufzeit und Kündigung</h2>
<p>(1) Der Vertrag beginnt mit Unterzeichnung. Die Laufzeit beginnt an dem Tag, an dem die erste Anzeige live geht (Kampagnenstart). Mit diesem Tag beginnt der erste {ZR} (§ 4 Abs. 2). Die Agentur startet die Kampagne nach Eingang der ersten Zahlung (§ 4 Abs. 1) und vollständiger Übergabe aller Unterlagen durch den Kunden.</p>
<p>(2) Es gibt keine Mindestlaufzeit. Der Vertrag läuft auf unbestimmte Zeit, ein {ZR} nach dem anderen. Beide Seiten können jederzeit zum Ende des laufenden {ZR}s kündigen. Ist ein {ZR} abgelaufen und hat der nächste noch nicht begonnen, weil die Zahlung fehlt (§ 4 Abs. 3), wird eine Kündigung mit Zugang wirksam. Eine Kündigung vor dem Kampagnenstart wirkt zum Ende des ersten {ZR}s; die Agentur startet die Kampagne trotzdem, sobald die erste Zahlung eingegangen ist und die Unterlagen vollständig sind.</p>
<p>(3) Das Recht zur außerordentlichen Kündigung aus wichtigem Grund bleibt unberührt. Die Kündigung bedarf der Textform (z. B. E-Mail).</p>
<h2>§ 6 Pausierung</h2>
<p>(1) Der Kunde kann die Kampagnen einmal pro Kalenderjahr für bis zu 4 Wochen pausieren (z. B. Urlaub, volle Auftragsbücher). Den Zeitraum stimmen die Parteien mindestens 7 Tage vorher in Textform ab.</p>
<p>(2) Während der Pause ruht der laufende {ZR}: Er hält am ersten Tag der Pause an und läuft nach der Pause mit den restlichen Tagen weiter. Durch die Pause verschiebt sich nur das Ende des laufenden {ZR}s; es wird nichts erstattet oder verrechnet.</p>
<h2>§ 7 Mitwirkung des Kunden</h2>
<ul><li>Der Kunde stellt innerhalb von 7 Tagen nach Vertragsschluss alle benötigten Inhalte bereit (Logo, Bilder, Videos, Texte, Preise, Öffnungszeiten) und dreht Reels nach den TattooLeadz Reel-Vorgaben.</li>
<li>Der Kunde richtet den Partnerzugriff auf sein Meta-Werbekonto ein und hinterlegt dort ein gültiges Zahlungsmittel.</li>
<li>Der Kunde reagiert auf Leads zeitnah, möglichst innerhalb von 24 Stunden. Die Lead-Qualität hängt wesentlich von der schnellen Kontaktaufnahme ab.</li>
<li>Der Kunde informiert die Agentur über Angebote, Preise und Termine, die beworben werden dürfen, und über deren Änderungen.</li>
<li>Verzögert sich der Start, weil Mitwirkungen fehlen, verschieben sich die Fristen der Agentur entsprechend.</li></ul>
<h2>§ 8 Inhalte und Rechte</h2>
<p>(1) Der Kunde versichert, dass er an allen übergebenen Inhalten die nötigen Rechte hat, insbesondere die Einwilligung abgebildeter Personen (Tattoo-Kunden, Models, Artists). Er stellt die Agentur von Ansprüchen Dritter frei, die auf einer Verletzung dieser Zusicherung beruhen, einschließlich angemessener Rechtsverteidigungskosten.</p>
<p>(2) Der Kunde räumt der Agentur das einfache, auf die Vertragslaufzeit beschränkte Recht ein, die Inhalte für die Kampagnen zu bearbeiten und zu veröffentlichen.</p>
<p>(3) An den von der Agentur erstellten Anzeigen erhält der Kunde nach vollständiger Bezahlung ein einfaches, zeitlich unbegrenztes Nutzungsrecht für eigene Werbezwecke. Vorlagen, Kampagnenkonzepte (z. B. Glücksrad, Wunsch-Tattoo-Aktion, Slotmachine), Automationen und Nachrichtentexte bleiben Eigentum der Agentur.</p>
<p>(4) Die Agentur darf den Kunden als Referenz nennen (Name, Logo, anonymisierte Kampagnenergebnisse): ☐ ja &nbsp; ☐ nein</p>
<h2>§ 9 Datenschutz und Werberecht</h2>
<p>(1) Soweit die Agentur personenbezogene Daten der Leads im Auftrag des Kunden verarbeitet, gilt der Auftragsverarbeitungsvertrag (Anlage 3). Der Kunde ist gegenüber den Leads Verantwortlicher im Sinne der DSGVO.</p>
<p>(2) Die Agentur baut die Lead-Formulare so, dass Interessenten der Kontaktaufnahme per WhatsApp und Telefon ausdrücklich zustimmen. Für Inhalt und Zulässigkeit beworbener Angebote, Preise und Gewinnspiele ist der Kunde verantwortlich.</p>
<h2>§ 10 Vertraulichkeit</h2>
<p>Beide Parteien behandeln alle nicht öffentlichen Informationen der anderen Partei (insbesondere Preise, Kampagnenergebnisse, Kundendaten) vertraulich, auch über das Vertragsende hinaus.</p>
<h2>§ 11 Schlussbestimmungen</h2>
<p>(1) Individuelle Absprachen haben Vorrang. Änderungen und Ergänzungen bedürfen mindestens der Textform.</p>
<p>(2) Ist eine Bestimmung unwirksam, bleibt der Vertrag im Übrigen wirksam. Es gilt deutsches Recht. Gerichtsstand ist München, soweit der Kunde Kaufmann, juristische Person des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen ist.</p>
<h2>Individuelle Vereinbarungen</h2>
<p>Paket {PAKET}: {M_NETTO} netto je {ZR} zzgl. {UST_PROZENT} USt ({M_UST}) = {M_BRUTTO} brutto je {ZR}, einmalige Einrichtung {E_NETTO} netto zzgl. {UST_PROZENT} USt ({E_UST}) = {E_BRUTTO} brutto. Leistungsumfang laut tattooleadz.de/preise, Stand {WEBSITE_STAND} (Anlage 1). Abrechnung und Laufzeit in Zeiträumen von je 30 Tagen; der erste {ZR} beginnt am Starttag der Kampagne. Zahlung im Voraus per Überweisung, Rechnungen stellt die Agentur: Rechnung über Einrichtung und ersten {ZR} bei Vertragsschluss, Kampagnenstart erst nach Zahlungseingang; jeder weitere {ZR} wird vor seinem Beginn bezahlt und beginnt erst nach Zahlungseingang (§ 4). Keine Mindestlaufzeit, jederzeit kündbar zum Ende des laufenden {ZR}s (§ 5). Das Werbebudget ({TAGESBUDGET} € pro Tag) zahlt der Kunde selbst direkt an Meta (§ 3). Rechnungen gehen per E‑Mail an {RECHNUNG_EMAIL}. Vertragsbeginn mit Unterzeichnung (§ 5 Abs. 1). {INDIVIDUELL}</p>
<p class="klein">Anlagen: Anlage 1 Leistungsbeschreibung und Preise · Anlage 2 AGB · Anlage 3 Auftragsverarbeitungsvertrag</p>
{unterschrift("München", "TattooLeadz.de – Andy Neelsen", STUDIO_ORT, f"{STUDIO_NAME} – Name in Druckbuchstaben / Unterschrift")}
</section>'''

def liste(punkte):
    return "<ul>" + "".join(f"<li>{x}</li>" for x in punkte) + "</ul>"


ANLAGE1 = kopf("Anlage 1: Leistungsbeschreibung und Preise", f"zum Vertrag über Werbekampagnen · Leistungsumfang laut tattooleadz.de/preise, Stand {WEBSITE_STAND} · Preise zzgl. gesetzlicher Umsatzsteuer") + f'''
<h2>1. Paket im Überblick</h2>
<table class="t"><tr><th>Punkt</th><th>{STUDIO_NAME}</th></tr>{zeilen([
("Paket", PAKET),
("Leistungsumfang", f"laut tattooleadz.de/preise, Stand {WEBSITE_STAND} (siehe Nr. 2 und 3)"),
("Laufzeit", f"Keine Mindestlaufzeit, jederzeit kündbar zum Ende des laufenden {ZR}s"),
("Abrechnung", f"in Zeiträumen von je 30 Tagen; der erste {ZR} beginnt am Starttag der Kampagne"),
("Zahlung", f"im Voraus, Rechnungen stellt die Agentur: Einrichtung und erster {ZR} bei Vertragsschluss, Kampagnenstart nach Zahlungseingang; jeder weitere {ZR} wird vor seinem Beginn bezahlt und beginnt erst nach Zahlungseingang"),
("Einrichtung (einmalig)", f"{E_NETTO.replace(',00', '')} netto (zzgl. {UST_PROZENT} USt {E_UST} = {E_BRUTTO} brutto)"),
(f"Vergütung je {ZR}", f"{M_NETTO.replace(',00', '')} netto (zzgl. {UST_PROZENT} USt {M_UST} = {M_BRUTTO} brutto)"),
("Standorte", f"{STANDORTE} (die Vergütung gilt je Standort)"),
("Werbekonto", "Konto des Kunden"),
("Werbebudget", "nicht enthalten, zahlt der Kunde selbst direkt an Meta; Empfehlung ab etwa 20 € am Tag"),
] + ([("Nutzer im Team-Postfach", f"1 inklusive, weitere je 15 € netto je {ZR}")] if MIT_POSTFACH else []))}</table>
<h2>2. Leistungen im Paket {PAKET}</h2>
{"".join(f"<p><b>{titel}</b></p>" + liste(punkte) for titel, punkte in LEISTUNG_LISTEN)}
<h2>3. Auf einen Blick</h2>
<table class="t"><tr><th>Leistung</th><th>Paket {PAKET}</th></tr>{zeilen([(z[0], z[SPALTE]) for z in VERGLEICH])}</table>
<h2>4. Einrichtung</h2>
{liste(["Die Agentur prüft das Werbekonto, baut die Kampagne, erstellt die Anzeigen aus dem Material des Kunden und richtet die Anfrage-Seite ein."]
       + (["Dazu kommt der Ablauf im WhatsApp-Assistent."] if MIT_POSTFACH else [])
       + ["Start in der Regel etwa 5 Werktage, nachdem die erste Zahlung eingegangen ist und die Agentur alle Unterlagen vom Kunden hat"])}
<h2>5. Nicht enthalten</h2>
{liste(NICHT_ENTHALTEN)}
<h2>6. Zusatzleistungen (netto)</h2>
<table class="t"><tr><th>Leistung</th><th>Preis</th></tr>{zeilen(
([("Weiterer Nutzer im Team-Postfach", f"15 € je {ZR}")] if MIT_POSTFACH else [])
+ [("Weiterer Standort", "Vergütung des Pakets je Standort"), ("Tattoofin", "separat buchbar")])}</table></section>'''

ANLAGE2 = kopf("Allgemeine Geschäftsbedingungen", "TattooLeadz.de · für Unternehmer (B2B)") + '''
<h2>§ 1 Geltungsbereich</h2>
<p>(1) Diese AGB gelten für alle Verträge zwischen TattooLeadz.de, Inhaber Andy Neelsen, Landshuter Allee 42, 80637 München („Agentur“) und ihren Kunden über Online-Marketing-Leistungen, insbesondere Werbekampagnen auf Meta-Plattformen, Erfassung und Weiterleitung von Anfragen (Leads) sowie automatisierte Nachrichten.</p>
<p>(2) Die Agentur schließt Verträge ausschließlich mit Unternehmern im Sinne von § 14 BGB. Abweichende Bedingungen des Kunden gelten nur, wenn die Agentur ihnen ausdrücklich in Textform zustimmt.</p>
<h2>§ 2 Vertragsschluss</h2>
<p>Angebote der Agentur sind freibleibend. Der Vertrag kommt durch Unterzeichnung des Vertrags (auch elektronisch, z. B. per DocuSign) oder durch Annahme eines Angebots in Textform zustande.</p>
<h2>§ 3 Leistungen</h2>
<p>(1) Umfang und Inhalt der Leistungen ergeben sich aus dem Vertrag und der Leistungsbeschreibung. Die Agentur erbringt Dienstleistungen; ein bestimmter wirtschaftlicher Erfolg (Anzahl Leads, Termine, Umsatz) ist nicht geschuldet, sofern nicht ausdrücklich eine Garantie vereinbart wurde.</p>
<p>(2) Die Agentur darf Subunternehmer und Software-Dienste (z. B. Meta, Google, Make, Superchat) einsetzen. Für die Verarbeitung personenbezogener Daten gilt der Auftragsverarbeitungsvertrag.</p>
<p>(3) Werbeplattformen entscheiden selbst über Freigabe, Ausspielung und Kosten von Anzeigen. Bei Ablehnungen oder Sperren durch die Plattform unterstützt die Agentur den Kunden bei der Klärung.</p>
<h2>§ 4 Mitwirkungspflichten</h2>
<p>Der Kunde stellt Inhalte, Zugänge und Informationen rechtzeitig und vollständig bereit, prüft ihm vorgelegte Anzeigen und Texte innerhalb von 3 Werktagen und bearbeitet eingehende Leads zeitnah. Kommt der Kunde einer Mitwirkung nicht nach, verschieben sich Fristen entsprechend; der Vergütungsanspruch der Agentur bleibt bestehen.</p>
<h2>§ 5 Freigaben</h2>
<p>Legt die Agentur Anzeigen oder Nachrichtentexte zur Freigabe vor und äußert sich der Kunde nicht innerhalb von 3 Werktagen, gelten sie als freigegeben. Die Agentur weist bei Vorlage auf diese Folge hin.</p>
<h2>§ 6 Preise und Zahlung</h2>
<p>(1) Es gelten die im Vertrag vereinbarten Preise zuzüglich gesetzlicher Umsatzsteuer. Werbebudgets bei Plattformen trägt der Kunde. Rechnungen stellt die Agentur. Die Vergütung ist im Voraus zu zahlen und wird in Zeiträumen von je 30 Tagen abgerechnet: Die Agentur beginnt mit ihren Leistungen erst nach Eingang der ersten Zahlung; jeder weitere 30-Tage-Zeitraum ist vor seinem Beginn zu zahlen und beginnt erst nach Zahlungseingang. Einzelheiten regelt der Vertrag.</p>
<p>(2) Bis zum Eingang einer fälligen Zahlung darf die Agentur ihre Leistungen zurückhalten. Der Kunde kann nur mit unbestrittenen oder rechtskräftig festgestellten Forderungen aufrechnen.</p>
<p>(3) Die Agentur kann die Pauschalen mit einer Ankündigungsfrist von 60 Tagen zum Beginn eines 30-Tage-Zeitraums anpassen. Bei einer Erhöhung um mehr als 5 % kann der Kunde den Vertrag zum Zeitpunkt der Erhöhung kündigen.</p>
<h2>§ 7 Nutzungsrechte</h2>
<p>Der Kunde erhält an den für ihn erstellten Anzeigen nach vollständiger Zahlung ein einfaches, zeitlich unbegrenztes Nutzungsrecht für eigene Werbezwecke. Konzepte, Vorlagen, Automationen, technische Abläufe, Skripte und Texte der Agentur dürfen ohne Zustimmung nicht an Dritte weitergegeben oder nach Vertragsende weiter genutzt werden.</p>
<h2>§ 8 Rechte Dritter und Werberecht</h2>
<p>Der Kunde ist dafür verantwortlich, dass beworbene Angebote, Preise, Rabatte und Gewinnspiele zulässig sind und dass er die Rechte an übergebenen Inhalten hält (Urheber-, Marken- und Persönlichkeitsrechte, insbesondere Einwilligungen abgebildeter Personen). Er stellt die Agentur von Ansprüchen Dritter frei, die auf einer Verletzung dieser Pflichten beruhen.</p>
<h2>§ 9 Laufzeit, Kündigung, Vertragsende</h2>
<p>(1) Laufzeit und Kündigungsfristen ergeben sich aus dem Vertrag. Kündigungen bedürfen der Textform.</p>
<p>(2) Nach Vertragsende stoppt die Agentur alle Kampagnen, Automationen und die Datenweiterleitung, gibt Zugänge zurück und übergibt dem Kunden auf Wunsch eine Liste der Leads aus der Vertragslaufzeit. Danach löscht sie die Lead-Daten gemäß Auftragsverarbeitungsvertrag.</p>
<h2>§ 10 Referenzen</h2>
<p>Die Agentur darf den Kunden nur mit dessen Zustimmung als Referenz nennen. Anonymisierte Kennzahlen (z. B. Kosten pro Lead ohne Studionamen) darf sie für eigene Werbung verwenden.</p>
<h2>§ 11 Schlussbestimmungen</h2>
<p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Gerichtsstand ist München, soweit der Kunde Kaufmann ist. Ist eine Bestimmung unwirksam, bleiben die übrigen wirksam.</p></section>'''

AVV = kopf("Auftragsverarbeitungsvertrag", "Anlage 3 zum Vertrag über Werbekampagnen · nach Art. 28 DSGVO") + f'''
<p>zwischen dem Kunden ({KURZ}) als Verantwortlichem und {AG}, als Auftragsverarbeiter (Art. 28 DSGVO).</p>
<h2>§ 1 Gegenstand und Dauer</h2>
<p>Die Agentur verarbeitet im Auftrag des Kunden personenbezogene Daten von Interessenten, die über Werbekampagnen Anfragen stellen. Die Verarbeitung dauert so lange wie der Hauptvertrag über Werbekampagnen.</p>
<h2>§ 2 Art, Zweck und Betroffene</h2>
<table class="t"><tr><th>Punkt</th><th>Beschreibung</th></tr>{zeilen([
("Zweck", "Erfassung, Weiterleitung und automatisierte Erstansprache von Anfragen für Tattoo-/Piercing-Termine"),
("Datenarten", "Name, Telefonnummer, ggf. E-Mail, Wohnort/PLZ, Angaben zum Wunschmotiv (Größe, Körperstelle, Stil, Budget), Chatverläufe, Zeitpunkt und Quelle der Anfrage, Einwilligungsnachweis"),
("Besondere Kategorien", "Grundsätzlich keine. Der Kunde stellt sicher, dass keine Gesundheitsdaten (z. B. Allergien, Narben aus medizinischen Gründen) über die Formulare abgefragt werden."),
("Betroffene", "Interessenten und Kunden des Studios, Teilnehmer an Aktionen und Gewinnspielen"),
("Verarbeitungen", "Erheben über Lead-Formulare, Speichern in Google Sheets, Übertragen an das WhatsApp-Postfach, Versand von WhatsApp-Vorlagen, Auswertung (anonymisiert) zur Kampagnenoptimierung, Löschen"),
])}</table>
<h2>§ 3 Weisungen</h2>
<p>Die Agentur verarbeitet die Daten nur auf dokumentierte Weisung des Kunden; der Hauptvertrag und dieser Vertrag sind diese Weisung. Weitere Weisungen erteilt der Kunde in Textform. Hält die Agentur eine Weisung für rechtswidrig, weist sie darauf hin.</p>
<h2>§ 4 Pflichten der Agentur</h2>
<ul><li>Vertraulichkeit: Alle Personen mit Zugriff sind auf Vertraulichkeit verpflichtet.</li>
<li>Technische und organisatorische Maßnahmen nach Art. 32 DSGVO (siehe Anhang 1).</li>
<li>Unterstützung des Kunden bei Auskunft, Berichtigung, Löschung und Widerspruch von Betroffenen.</li>
<li>Meldung von Datenschutzverletzungen an den Kunden unverzüglich, spätestens innerhalb von 24 Stunden nach Kenntnis.</li>
<li>Unterstützung bei Datenschutz-Folgenabschätzungen, soweit erforderlich.</li>
<li>Nachweis der Einhaltung dieses Vertrags auf Anfrage; Kontrollen nach Absprache mit angemessener Vorankündigung.</li></ul>
<h2>§ 5 Unterauftragsverarbeiter</h2>
<p>Der Kunde stimmt dem Einsatz folgender Unterauftragsverarbeiter zu. Über neue oder ersetzte Unterauftragsverarbeiter informiert die Agentur 14 Tage vorher; der Kunde kann aus wichtigem datenschutzrechtlichen Grund widersprechen.</p>
<table class="t v"><tr><th>Dienst</th><th>Anbieter</th><th>Zweck</th><th>Ort</th></tr>
<tr><td>Google Workspace / Sheets</td><td>Google Ireland Ltd., Dublin</td><td>Lead-Liste</td><td>EU / USA (EU-US DPF, SCC)</td></tr>
<tr><td>Superchat</td><td>SuperX GmbH, Prenzlauer Allee 242–247, 10405 Berlin</td><td>WhatsApp-Postfach, Automationen</td><td>EU</td></tr>
<tr><td>WhatsApp Business Platform</td><td>Meta Platforms Ireland Ltd., Dublin (über Superchat)</td><td>Nachrichtenversand</td><td>EU / USA (DPF, SCC)</td></tr>
<tr><td>Make</td><td>Make (Celonis)</td><td>Datenweiterleitung Formular → Sheet / WhatsApp-Postfach</td><td>EU (Server-Region eu2)</td></tr></table>
<p class="klein">Hinweis: Die Lead-Formulare von Meta selbst verarbeitet Meta für den Kunden als Werbetreibenden auf Grundlage der Meta-Nutzungsbedingungen für Lead-Werbeanzeigen (gemeinsame bzw. eigene Verantwortlichkeit des Kunden).</p>
<h2>§ 6 Pflichten des Kunden</h2>
<p>Der Kunde ist für die Rechtmäßigkeit der Verarbeitung verantwortlich, insbesondere für die Rechtsgrundlage (Einwilligung bzw. Vertragsanbahnung), seine Datenschutzerklärung und die Information der Betroffenen. Die Agentur stellt dafür Textbausteine für Formular und Datenschutzhinweis bereit.</p>
<h2>§ 7 Löschung und Rückgabe</h2>
<p>Nach Ende des Hauptvertrags übergibt die Agentur dem Kunden auf Wunsch die Lead-Daten als Tabelle und löscht sie anschließend innerhalb von 30 Tagen bei sich und den Unterauftragsverarbeitern, soweit keine gesetzliche Aufbewahrungspflicht besteht. Während der Laufzeit werden Leads, die nicht zum Kunden werden, spätestens nach 12 Monaten gelöscht.</p>
<h2>§ 8 Schlussbestimmung</h2>
<p>Bei Widersprüchen geht dieser Vertrag den Regelungen des Hauptvertrags zum Datenschutz vor.</p>
<h2>Anhang 1: Technische und organisatorische Maßnahmen (Kurzfassung)</h2>
<ul><li>Zugang zu Google-, Meta- und Superchat-Konten nur mit persönlichen Logins und Zwei-Faktor-Authentifizierung</li>
<li>Freigaben von Sheets nur für namentlich benannte Personen, keine „Jeder mit Link“-Freigaben für Lead-Listen</li>
<li>Rollen und Rechte: Kunden sehen nur eigene Leads, Mitarbeiter nur betreute Kunden</li>
<li>Geräte mit Bildschirmsperre und Festplattenverschlüsselung, aktuelle Updates</li>
<li>Datenminimierung: im Formular nur abfragen, was für die Terminvereinbarung nötig ist</li>
<li>Protokoll aller Personen mit Zugriff, Entzug von Zugängen beim Ausscheiden am selben Tag</li>
<li>Regelmäßige Löschroutine laut § 7</li></ul>
{unterschrift(STUDIO_ORT, f"{STUDIO_NAME} (Verantwortlicher)", "München", "TattooLeadz.de – Andy Neelsen (Auftragsverarbeiter)")}
</section>'''

CSS = """
*{box-sizing:border-box}body{font:10.5pt/1.38 Arial,Helvetica,sans-serif;color:#111;margin:0}
section{position:relative}section.neu{break-before:page}
.logo{position:absolute;right:0;top:-8mm;width:24mm}
h1{font-size:17pt;margin:12mm 0 2mm}h2{font-size:12.5pt;margin:5mm 0 2mm;break-after:avoid}
.unter{color:#555;margin:0 30mm 1mm 0}.fassung{color:#777;font-size:8.5pt;margin:0 0 3mm}
p{margin:0 0 2mm;text-align:left}ul{margin:0 0 2mm;padding-left:5mm}li{margin:0 0 1mm}
.box{padding-left:4mm}.klein{font-size:9pt;color:#444}
table.t{border-collapse:collapse;width:100%;margin:0 0 3mm;font-size:9.5pt}
table.t th{background:#111;color:#fff;text-align:left;padding:1.4mm 2mm}
table.t td{border:0.3mm solid #bbb;padding:1.4mm 2mm;vertical-align:top}table.t tr{break-inside:avoid}
table.t td:first-child{width:42%}table.v td:first-child{width:21%}table.v td:nth-child(2){width:33%}table.f td:first-child{width:38%;font-weight:bold}
table.sig{width:100%;margin-top:9mm;break-inside:avoid;font-size:10pt}table.sig td{width:50%;padding:1mm 3mm 1mm 0;vertical-align:top}.linie{padding-top:11mm!important}
"""
html = f'<!doctype html><html lang="de"><meta charset="utf-8"><title>Vertrag {STUDIO_NAME}</title><style>{CSS}</style><body>{VERTRAG}{ANLAGE1}{ANLAGE2}{AVV}</body></html>'

# Selbstprüfung der PFLICHT-Regeln (Domenic): bricht ab, statt einen falschen Vertrag zu bauen
text = re.sub(r"<[^>]+>", " ", html.split("<body>", 1)[1])
VERBOTEN = [
    r"haftung", r"haftet", r"haftungs",                         # R2 keine Haftungsklausel
    r"mindestlaufzeit\s*:?\s*(3|drei)", r"mindestens 3 monate",  # R1
    r"verlängerungsperiode", r"weitere 3 monate", r"verlängert sich",
    r"rechnung zum kampagnenstart", r"ab kampagnenstart", r"nach (dem )?kampagnenstart zu zahlen",  # R3
    r"\bhaft", r"(?<!sc)haft(?!e[nrsm]?\b|\b|ig)", r"verjähr", r"schadens?ersatz", r"mindestlaufzeit von",   # 30.11.: Haftung/Verjährung/Mindestlaufzeit
    r"kalendermonat", r"monatsende", r"monatsbeginn", r"folgemonat", r"monatsrechnung",  # 30.11.: 30-Tage-Zeiträume
    r"monatlich", r"(pro|je|jeden|im|ersten) monat\b", r"monat für monat", r"/\s*monat\b", r"monatspauschale",
    r"\b\d+\s*monat(e|en)?\b(?!\s+gelöscht)",                 # Fristen in Monaten (außer AV § 7 Löschfrist)
    r"anteilig", r"tagesgenau", r"7 tage vor\b",
]
treffer = [m.group(0) for v in VERBOTEN for m in re.finditer(v, text, flags=re.I)]
if treffer:
    raise SystemExit(f"STOPP: verbotene Formulierung im Vertrag gefunden: {treffer}")

(HIER / "vertrag.html").write_text(html, encoding="utf8")
DATEI = re.sub(r"[^A-Za-z0-9ÄÖÜäöüß]+", "-", STUDIO_NAME).strip("-") + "-Vertrag-zum-Unterschreiben.pdf"
FOOT = f"""<div style="width:100%;font:7pt Arial;color:#777;text-align:center;padding:0 14mm">TattooLeadz.de · Inhaber Andy Neelsen · Landshuter Allee 42 · 80637 München · USt-IdNr. DE348150427 · Kreissparkasse München Starnberg Ebersberg · IBAN DE71 7025 0150 0023 6476 62 · BIC BYLADEM1KMS<br>Vertrag {STUDIO_NAME} · Blatt <span class="pageNumber"></span> von <span class="totalPages"></span></div>"""
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page()
    g.goto((HIER / "vertrag.html").as_uri()); g.wait_for_timeout(300)
    g.pdf(path=str(HIER / DATEI), format="A4", print_background=True, display_header_footer=True, header_template="<span></span>", footer_template=FOOT, margin={"top": "18mm", "bottom": "20mm", "left": "20mm", "right": "20mm"})
    b.close()
print("ok", DATEI)
