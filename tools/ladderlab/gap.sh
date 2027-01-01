# sh gap.sh <command...> : runs the command (at most ~160 s of search) in the pause right after a GD play ends, one such command at a time
L=local/ladder/run17/gap.lock
until mkdir $L 2>/dev/null; do sleep 7; done
trap 'rmdir $L' EXIT
gd() { powershell -NoProfile -Command "if (Get-Process GeometryDash -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"; }
until gd; do sleep 4; done
while gd; do sleep 3; done
"$@"
