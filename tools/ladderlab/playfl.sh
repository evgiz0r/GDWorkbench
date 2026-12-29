# sh playfl.sh <play list> <route name> <id:name> ... : GD plays of fl/c<id>.json (clear or not), after any play already waiting
list=local/ladder/run17/$1.jsonl; r=$2; shift 2; : > $list; ids=
for q in "$@"; do id=${q%%:*}; echo "{\"id\":$id,\"name\":\"${q#*:}\",\"state\":\"clears\",\"file\":\"ladder/run17/fl/c$id.json\"}" >> $list; ids="$ids $id"; done
sh local/ladder/run17/waitplay.sh $ids --replay $list --route $r
