# sh small.sh <dir> <id ...>: a small flood (4 min, grain 2, 1500 states) from 600 ticks before the end of each level's saved route, one after the other; a line each in <dir>/small.txt. Waits for 2.5 GB free and while a GD play runs or waits
cd "$(git rev-parse --show-toplevel)"; D=$1; shift; mkdir -p $D
playing() { powershell.exe -NoProfile -Command "if (Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ? { \$_.CommandLine -match 'ladderplay.js' }) { exit 0 } else { exit 1 }"; }
for id in "$@"; do until [ $(node -p 'Math.round(require("os").freemem()/1048576)') -gt 2500 ] && ! playing; do sleep 5; done
node tools/floodroute.js c$id --route local/difficulty/c$id.json --back 600 --grain 2 --states 1500 --secs 240 --inside 500 --out $D/c$id.json > $D/c$id.log 2>&1; echo "$id $(tail -n 2 $D/c$id.log | tr '\n' ' ' | cut -c1-400)" >> $D/small.txt; done
