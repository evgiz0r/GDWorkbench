---
description: Change a Geometry Dash level made with GDWorkbench from plain notes like "the ship part is boring" or "this jump at 12 seconds is too tight". Use for feedback on a level, fixing one spot, making it easier or harder, or redoing a part.
argument-hint: "[level and what to change]"
---

# Change a level

Request: $ARGUMENTS

Find the bench: `node "${CLAUDE_PLUGIN_ROOT}/scripts/bench.js" where --data "${CLAUDE_PLUGIN_DATA}"` (missing: `gdworkbench:start`). Run everything
from the bench folder. If they name no level, take the one you made last; `ls -t levels/*.gdlvl` shows the newest.
Always quote names and paths in commands; the `gdworkbench:start` house rules say what to do with odd ones.

Read the note as a player's feeling and find the cause before you change anything: which part, which second, which click.
Then pick the smallest change that answers it.

| The note is about | Do this |
|---|---|
| one spot ("this spike", "at 12 s") | `node tools/edit.js "levels/<name>.gdlvl" --at t=12.3 "<change>"`. `--show` in place of the change lists what is there, `node tools/edit.js --vocab` the words it knows. It works on a copy and checks it again. |
| a whole part (boring, wrong mode, wrong difficulty) | change that part in the brief, then `node tools/typebuild.js briefs/my_<name>.types.json --run --jobs 4 --section <n>` (counted from 0, as in the report). The other parts stay as they are. |
| the whole level easier or harder | `node tools/retarget.js "levels/<name>.gdlvl" --to easier` (or `harder`, or a tier) |
| colours, background, mood | dress it again with another look: `node tools/lookdress.js`, step 4 of `gdworkbench:new-level` |

`edit.js` and `retarget.js` print where the new copy is. Change the bare level and dress it again afterwards, so a look never ends up
drawn twice.

Afterwards the level must still clear: every one of these tools says so. Look at a picture (`node tools/wbshots.js "<level>" --out local/tmp/x.png`),
run `node tools/index_levels.js`, and tell them what you changed and at which second to look. If the note also fits other places in the level,
fix those too and say how many.
