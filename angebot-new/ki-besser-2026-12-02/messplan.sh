#!/bin/sh
# Messplan 02.12.2026: immer nur eine Messung gleichzeitig, Pause 46 s (Drossel 80/Std.). Vorschauen mit Code 8776a9e3 (v2), je Modell eine.
cd "$(dirname "$0")/../../../apps/angebot-new"
M=../../content/angebot-new/ki-besser-2026-12-02/messung
HAIKU=https://6b0f70f6b80893370d755df5--angebot-new.netlify.app
SONNET=https://6b0f70f6ea685d22496fbd8d--angebot-new.netlify.app
OPUS=https://6b0f70f6aa9d5d63af5dcba7--angebot-new.netlify.app
ALLE=z-f1-zwei-mann-tag,z-drei-gesellen,z-halber-tag,z-je-stunden,z-manntage,z-anderthalb,z-monteure-material,z-preis-gesagt,z-stufen,z-umzug-transporter,z-zwei-tage,z-tagessatz,z-eine-person,z-elektro-kabel,z-insgesamt,z-ein-mann-stunden,u-f2-gelaender,u-laufende-meter,u-kubik,u-rinne,u-zaun-tore,u-teppich,u-bohrung-schlitz,u-schutt,u-rasenkante,w-f3-wann,w-wende,w-fliessen,w-frage-bleibt,w-die-wann,w-wann-fliesen,w-wann-und-decke,r1-mulde-komma,r1-geruest-maler,r1-elektriker-davor,r1-stundenpreis-und,r1-woche,r1-hecke-davor,r1-frage-nomen,r2-je-kueche,r2-traeger,r2-und-kraefte,r2-a-neun-stunden,r2-tagessatz-pro-mann,r2-stundensatz-gesagt,r2-insgesamt,r2-komma-fuenf,r2-heizkoerper-stueck,r2-stundenpreis-kein-tagessatz,r2-frag-die-wann,pz-befund-pausen,pz-absaetze,pz-dialekt,pz-masse,pz-wort-doppelt,pz-korrektur-pause,pz-lang-dach,pz-apple-ziffern,pz-kurze-abschnitte,pz-km-montage,umzug-1,h-mann-stunden,n-halber-tag-zwei,n-woche-ein-maler,n-je-zimmer,n-tagessatz-drei,n-tag-neun-std,n-insgesamt-leute,n-ohne-kraft,n-laminat-und-zeit,n-anderthalb-std,n-je-drei-preis,n-meister-gesellen,n-container-tage
SCHWER=z-manntage,z-anderthalb,z-monteure-material,z-stufen,z-umzug-transporter,z-eine-person,z-elektro-kabel,z-tagessatz,r1-mulde-komma,r1-geruest-maler,r1-stundenpreis-und,r1-woche,r2-je-kueche,r2-und-kraefte,r2-tagessatz-pro-mann,pz-befund-pausen,pz-wort-doppelt,pz-korrektur-pause,pz-km-montage,n-halber-tag-zwei,n-woche-ein-maler,n-je-zimmer,n-tagessatz-drei,n-tag-neun-std,n-insgesamt-leute,n-ohne-kraft,n-laminat-und-zeit,n-anderthalb-std,n-je-drei-preis,n-meister-gesellen,n-container-tage
while ! grep -q "^Betrag:" $M/live-neu-1.txt 2>/dev/null; do sleep 20; done
lauf() { name=$1; url=$2; shift 2; node scripts/ki-live-pruefung.mjs --zugang ~/.config/angebotnew/kipruefung.env --url "$url" --preis-modus nachfragen --pause 46000 --ausgabe $M/$name.json "$@" > $M/$name.txt 2>&1; echo "$(date +%H:%M) fertig $name: $(grep '^Betrag:' $M/$name.txt)"; }
# Aufruf: sh messplan.sh haiku-1 sonnet-1 …  (nur diese Läufe, in dieser Reihenfolge)
for name in "$@"; do
  case $name in
    haiku-*) lauf $name $HAIKU --nur $ALLE ;;
    sonnet-*) lauf $name $SONNET --nur $ALLE ;;
    opus-*) lauf $name $OPUS --nur $SCHWER ;;
  esac
done
