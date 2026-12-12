#!/bin/zsh
# shot.sh <name> [warte-sek]  → .tmp-gs/sim/<name>.png (voll) + k.png (klein)
D=/Users/domi/Marketing-Maschine/.claude/worktrees/admiring-turing-f96798/.tmp-gs/sim
sleep ${2:-1.5}
xcrun simctl io 8EC718D4-D2AC-461D-AD26-743DB579E5EB screenshot $D/$1.png >/dev/null 2>&1
sips -Z 640 $D/$1.png --out $D/k.png >/dev/null
