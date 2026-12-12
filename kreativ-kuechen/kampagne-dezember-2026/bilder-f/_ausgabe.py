#!/usr/bin/env python3
import json, os, subprocess
B = os.path.expanduser("~/mm-kk-dez/content/kreativ-kuechen/kampagne-dezember-2026/bilder-f")
O = os.path.expanduser("~/mm-kk-dez/content/kreativ-kuechen/creatives/2026-12-08")
END = "👉 Kostenlosen Planungstermin vereinbaren, ca. 1 Minute."
KI_GRAFIK = "gestaltete Grafik ohne echte Firma, keine Fotos, keine KI-Bilder, keine Personen"
KI_VIZ = "Küchenbild ist eine Visualisierung (im Bild gekennzeichnet, wie auf der Werbeseite); keine KI-Personen"
KI_TYPO = "reine Typografie, keine Fotos, keine KI-Bilder"

C = {
 "f1-b1": dict(v="ehrlich", angle="EHRLICH – Riesenzahl: 90 % Rabatt durchgestrichen, 100 % Qualität und Service",
   hook="Zahlen-Kontrast 90 % vs. 100 %", ki=KI_TYPO + "; in der Story unten eine Küchen-Visualisierung (gekennzeichnet)",
   pt=["Keine 90 % Rabatt. Dafür 100 % Qualität und Service. 🛠️\nBei mir in Oberhaid gibt es keine Fake-Aktionen, sondern einen ehrlichen Preis von Anfang an. Ich plane Ihre Küche persönlich.\n" + END],
   hl=["100 % Qualität statt Fake-Rabatt", "Ehrlicher Preis von Anfang an"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Die harte Zahl stoppt im Feed schneller als ein Foto. Metrik: Link-CTR gegenüber f1-b3 (Zitat) nach 7 Tagen."),
 "f1-b2": dict(v="ehrlich", angle="EHRLICH – Gegenüberstellung: Rabatt-Theater-Plakat vs. ruhiges Angebotsblatt „Bei mir“",
   hook="Vergleich ✕/✓: Fake-Rabatt oder ehrlicher Preis?", ki="Grafik: Rabatt-Plakat und Angebotsblatt (ohne echte Firma), keine Fotos, keine Personen; in der Story unten eine Küchen-Visualisierung (gekennzeichnet)",
   pt=["Mega-Aktion, −90 %, nur bis Sonntag? Kennen Sie. 🙄\nBei mir gibt es das nicht. Sie bekommen einen ehrlichen Endpreis und eine Küche, die ich persönlich für Sie plane, bei mir in Oberhaid.\n" + END],
   hl=["Fake-Rabatt oder ehrlicher Preis?", "Bei mir: ehrlicher Endpreis"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der knallgelbe Plakat-Look stoppt durch Wiedererkennung (Möbelhaus-Werbung) und macht den Unterschied sofort sichtbar. Metrik: Hook-Rate/CTR gegenüber f1-b1."),
 "f1-b3": dict(v="ehrlich", angle="EHRLICH – Zitat aus dem Video als große Typografie (90 % rot durchgestrichen) über einer Küchen-Visualisierung",
   hook="Zitat: „Bei mir gibt’s keine 90 % Rabatt …“", ki=KI_VIZ,
   pt=["„Bei mir gibt’s keine 90 % Rabatt. Sondern 100 % Qualität und Service.“\nWenn Ihnen Qualität wichtiger ist als Fake-Rabatte: Lernen Sie mich bei einem kostenlosen Planungstermin in Oberhaid kennen.\n– Felix, FS Kreativ Küchen\n" + END],
   hl=["Keine 90 % Rabatt. 100 % Qualität.", "Ich plane Ihre Küche selbst"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der Satz aus dem Video in Ich-Form wirkt persönlich und schafft Wiedererkennung, die durchgestrichene 90 stoppt. Metrik: CTR und Kosten je Lead gegenüber f1-b1."),
 "f1-b4": dict(v="ehrlich", angle="EHRLICH – Objekt: Rabatt-Preisschild mit Stempel „Gibt’s hier nicht“",
   hook="Preisschild −90 % mit Stempel", ki=KI_VIZ + "; Preisschild ist eine gestaltete Grafik",
   pt=["Dieses Schild finden Sie bei mir nicht. 🏷️\nKein aufgeblähter Listenpreis, keine Aktion mit Frist. Dafür bekommen Sie von mir einen ehrlichen Endpreis von Anfang an und eine Küche, die zu Ihnen passt.\n" + END],
   hl=["Dieses Schild gibt’s bei mir nicht", "Ehrlicher Endpreis statt −90 %"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Ein greifbares Objekt (Preisschild + Stempel) wird schneller verstanden als Text. Metrik: Hook-Rate und CTR gegenüber f1-b2."),
 "f1-b5": dict(v="ehrlich", angle="EHRLICH – Umgekehrte Psychologie wie im Video: „Dann scrollen Sie weiter.“ – Handy, an dem Rabatt-Plakate vorbeiscrollen",
   hook="„Sie wollen 90 % Rabatt? Dann scrollen Sie weiter.“", ki=KI_GRAFIK,
   pt=["Sie wollen 90 % Rabatt auf Ihre neue Küche? Dann scrollen Sie weiter. 😉\nIhnen ist Qualität wichtiger als Fake-Rabatte? Dann kommen Sie zu mir nach Oberhaid. Ich plane Ihre Küche persönlich, mit ehrlichem Preis.\n" + END],
   hl=["Dann scrollen Sie weiter.", "Qualität statt Fake-Rabatt"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der Widerspruch (Werbung sagt „scroll weiter“) erzeugt Neugier und filtert Schnäppchenjäger aus. Metrik: CTR und Lead-Qualität (Termin wahrgenommen) gegenüber f1-b3."),
 "f2-b1": dict(v="jahre", angle="JAHRE – Riesenzahl „15–20 Jahre.“ (hell)",
   hook="Riesenzahl 15–20 Jahre", ki=KI_TYPO + "; in der Story unten eine Visualisierung (gekennzeichnet)",
   pt=["Eine Küche kauft man für 15 bis 20 Jahre. 🗓️\nWarum dann mit einer 08/15-Planung zufriedengeben? Ich plane Ihre Küche persönlich, passend zu Ihren Wünschen und Ihrem Budget, bei mir in Oberhaid.\n" + END],
   hl=["Eine Küche für 15–20 Jahre", "Keine 08/15-Planung"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der helle Grund hebt sich im dunklen Feed ab, die Zahl macht die Tragweite der Entscheidung sofort klar. Metrik: Hook-Rate/CTR gegenüber f2-b3."),
 "f2-b2": dict(v="jahre", angle="JAHRE – Skizze → fertige Küche (nach Maß statt Fließband)",
   hook="Vorher/Nachher: Skizze wird Küche", ki=KI_VIZ,
   pt=["Nicht vom Fließband, nicht von der Stange. ✏️\nIch plane Ihre Küche nach Ihren Maßen, Ihren Wünschen und Ihrem Budget. Sie sehen sie in 3D, bevor ein Schrank bestellt ist.\n" + END],
   hl=["Für Ihren Raum geplant", "Nicht vom Fließband"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der Übergang Skizze → Küche zeigt die Leistung (persönliche Planung), statt sie zu behaupten. Metrik: CTR und Formular-Öffnungen gegenüber f2-b1."),
 "f2-b3": dict(v="jahre", angle="JAHRE – Zitat aus dem Video auf einer Karte über einer Küche nach Maß (Visualisierung)",
   hook="Zitat (Clip 4787): „Keine Planung am Fließband, nichts von der Stange …“", ki=KI_VIZ,
   pt=["„Keine Planung am Fließband, nichts von der Stange …“\nIch plane Ihre Küche nach Ihren Wünschen und Ihrem Budget, bei mir in Oberhaid. Lernen Sie mich bei einem kostenlosen Planungstermin kennen.\n– Felix, FS Kreativ Küchen\n" + END],
   hl=["Keine Planung am Fließband", "Nichts von der Stange"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Der Satz aus dem Video plus Küche nach Maß schafft Wiedererkennung und zeigt das Ergebnis. Metrik: Kosten je Lead gegenüber f2-b1."),
 "f2-b4": dict(v="jahre", angle="JAHRE – Zeitstrahl 2026 → 2046",
   hook="„Planen Sie bis 2046.“ mit Zeitstrahl", ki=KI_VIZ,
   pt=["Die Küche, die Sie jetzt planen, begleitet Sie 15 bis 20 Jahre. 🕰️\nDarum lohnt sich eine Planung, die wirklich passt: Ich plane sie persönlich, nach Ihren Wünschen und Ihrem Budget.\n" + END],
   hl=["Planen Sie bis 2046", "Eine Küche für 15–20 Jahre"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Die Jahreszahl 2046 macht „15–20 Jahre“ greifbar und weckt Neugier. Metrik: Hook-Rate gegenüber f2-b1."),
 "f2-b5": dict(v="jahre", angle="JAHRE – Antipp-Frage „Wie lange soll sie halten?“ (Prinzip des Gewinners k5/d1)",
   hook="Frage mit Antwort-Knöpfen 5 / 10 / 15–20 Jahre", ki=KI_VIZ,
   pt=["Wie lange soll Ihre neue Küche halten? 5, 10 oder 15 bis 20 Jahre? 🤔\nWenn Sie sich für 15 bis 20 Jahre entscheiden, verdient sie mehr als eine 08/15-Planung. Ich plane sie persönlich, nach Ihren Wünschen und Ihrem Budget.\n" + END],
   hl=["Wie lange soll sie halten?", "Persönlich geplant in Oberhaid"], de=["Kostenlos & unverbindlich · Oberhaid"],
   hyp="Das Mitmach-Format (wie Gewinner k5) lädt zum Antippen ein. Metrik: CTR gegenüber d1 und f2-b1."),
}
LINK = {"ehrlich": "https://angebot.kuechen-oberhaid.de/?v=ehrlich", "jahre": "https://angebot.kuechen-oberhaid.de/?v=jahre"}
for k, c in C.items():
    d = os.path.join(O, k); os.makedirs(d, exist_ok=True)
    for t in ("feed", "story"):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{B}/{k}-{t}.png", "-q:v", "2", f"{d}/{t}.jpg"], check=True)
    j = {"id": f"2026-12-08/{k}", "date": "2026-12-08", "brand": "kreativ-kuechen", "konzept": "DS2", "ctaType": "LEARN_MORE",
         "freigabe": "OFFEN – wartet auf Domenics OK", "kiInfo": c["ki"], "key": k, "video": k[:2],
         "angle": c["angle"], "format": "Bild", "hook": c["hook"], "variante": c["v"],
         "primaryTexts": c["pt"], "headlines": c["hl"], "descriptions": c["de"], "hypothese": c["hyp"],
         "link": LINK[c["v"]], "adName": f"2026-12-08/{k} · {c['v'].upper()} · Bild",
         "quelle": f"content/kreativ-kuechen/kampagne-dezember-2026/bilder-f/{k}-feed.html, {k}-story.html",
         "files": {"feed": "feed.jpg", "story": "story.jpg"}}
    open(f"{d}/creative.json", "w").write(json.dumps(j, ensure_ascii=False, indent=2) + "\n")
# Übersicht: 2 Reihen à 5 Feed-Bilder
ins = []
for k in C: ins += ["-i", f"{O}/{k}/feed.jpg"]
f = "".join(f"[{i}]scale=432:540,pad=452:560:10:10:color=#e9e4dc[v{i}];" for i in range(10))
f += "".join(f"[v{i}]" for i in range(5)) + "hstack=5[r1];" + "".join(f"[v{i}]" for i in range(5, 10)) + "hstack=5[r2];[r1][r2]vstack=2"
subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", f, "-q:v", "3", f"{O}/uebersicht-bilder.jpg"], check=True)
print("ok")
