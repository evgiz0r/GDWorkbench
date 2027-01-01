# sh waitplay.sh <ladderplay args...> : waits until no other ladderplay / pushon of ours runs, then plays
while powershell -NoProfile -Command "if (Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ? { \$_.CommandLine -match 'ladderplay.js|pushon.js' }) { exit 0 } else { exit 1 }"; do sleep $((11 + $$ % 17)); done
node tools/ladderplay.js "$@" 2>&1 | cut -c1-300
