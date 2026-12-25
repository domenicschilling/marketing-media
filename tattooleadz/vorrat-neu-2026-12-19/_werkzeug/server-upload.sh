#!/usr/bin/env bash
# TattooLeadz-Vorrat 19.–28.12.2026 auf die Content-Maschine legen.
#   bash server-upload.sh            → nur Probe: zeigt, was passieren würde, ändert nichts
#   bash server-upload.sh --echt     → Live-Schritt (nur mit Domenics Freigabe, von Ultron auszuführen)
# Was --echt tut, je Tag:
#   1) alte TL-Dateien des Tages nach /home/maschine/sicherung-tl-vorrat-<zeit>/<datum>/ VERSCHIEBEN (nichts wird gelöscht)
#   2) neue Dateien hochladen (post.json, b2-post.json, Medien), Besitzer maschine
#   3) Status „entwurf“ → „bereit“, textFreigabe wie beim Server-Vorrat
#   4) freigabe/<datum>.json: TL-Einträge (nr 1 / nr 2) auf die neuen Themen setzen, Vermerk tl_vorrat_1912
#   5) Probe des Posters: lauf.sh auto --trocken für 19.12. 12:40
# Reserven (reserve-1/2) werden NIE hochgeladen. Niemals „lauf.sh posten“.
set -euo pipefail
ECHT=0; [[ "${1:-}" == "--echt" ]] && ECHT=1
KEY=~/.ssh/content_maschine; H=root@178.105.56.41; D=/home/maschine/daten
HIER="$(cd "$(dirname "$0")/.." && pwd)"
SICH=/home/maschine/sicherung-tl-vorrat-$(date +%m%d-%H%M)
VERMERK="${VERMERK:-Ultron 19.12.: neuer TL-Vorrat (Branch claude/focused-ardinghelli-a3a699), Domenic: „mit stimmt“ = mit Stimme + Freigabe}"
TAGE=(2026-12-19 2026-12-20 2026-12-21 2026-12-22 2026-12-23 2026-12-24 2026-12-25 2026-12-26 2026-12-27 2026-12-28)

for t in "${TAGE[@]}"; do
  [[ -f "$HIER/$t/post.json" && -f "$HIER/$t/b2-post.json" ]] || { echo "FEHLT: $t post.json/b2-post.json"; exit 1; }
  p1=$(python3 -c "import json;print(json.load(open('$HIER/$t/post.json'))['thema'])")
  p2=$(python3 -c "import json;print(json.load(open('$HIER/$t/b2-post.json'))['thema'])")
  dateien=$(cd "$HIER/$t" && ls | grep -vE '\.kontaktbogen\.png$' | tr '\n' ' ')
  echo "$t: nr1 $p1 | nr2 $p2 | $dateien"
  [[ $ECHT == 1 ]] || continue
  ssh -i $KEY $H "mkdir -p $SICH/$t && if [ -d $D/tattooleadz/$t ]; then find $D/tattooleadz/$t -maxdepth 1 -type f -exec mv {} $SICH/$t/ \; ; fi && mkdir -p $D/tattooleadz/$t"
  (cd "$HIER/$t" && scp -q -i $KEY $dateien $H:$D/tattooleadz/$t/)
  ssh -i $KEY $H "python3 - <<'PY'
import json
d='$D/tattooleadz/$t'
for f in ('post.json','b2-post.json'):
    p=json.load(open(f'{d}/{f}'))
    p['status']='bereit'
    p['textFreigabe']={'vonDomenic':True,'datum':'2026-12-19','art':'Freigabe neuer TL-Vorrat über Ultron (Domenic: „mit stimmt“)'}
    p.setdefault('verlauf',[]).append({'status':'bereit','von':'Ultron (TL-Vorrat 19.12.)'})
    json.dump(p,open(f'{d}/{f}','w'),ensure_ascii=False,indent=2); open(f'{d}/{f}','a').write('\n')
fg='$D/freigabe/$t.json'
g=json.load(open(fg))
g['beitraege']=[b for b in g['beitraege'] if b.get('marke')!='tattooleadz']+[{'marke':'tattooleadz','nr':1,'thema':'$p1'},{'marke':'tattooleadz','nr':2,'thema':'$p2'}]
g['tl_vorrat_1912']='$VERMERK'
json.dump(g,open(fg,'w'),ensure_ascii=False,indent=2); open(fg,'a').write('\n')
PY
chown -R maschine:maschine $D/tattooleadz/$t $D/freigabe/$t.json"
done

if [[ $ECHT == 1 ]]; then
  echo "Sicherung der alten Dateien: $SICH"
  ssh -i $KEY $H "sudo -u maschine bash -lc 'cd ~/repo && maschine/server/lauf.sh auto --trocken --jetzt 2026-12-19T12:40:00+01:00' 2>&1 | grep -i tattooleadz | tail -5"
else
  echo "PROBE – nichts geändert. Live: bash $0 --echt"
fi
