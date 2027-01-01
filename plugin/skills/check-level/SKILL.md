---
description: Check a Geometry Dash level file (.gdlvl or .gmd) - whether it can be beaten, how hard it is, which spots are unfair or dull. Use when someone wants feedback on a level they made in the editor or with GDWorkbench.
argument-hint: "[level file]"
---

# Check a level

Level: $ARGUMENTS

Find the bench: `node "${CLAUDE_PLUGIN_ROOT}/scripts/bench.js" where --data "${CLAUDE_PLUGIN_DATA}"` (missing: `gdworkbench:start`). Run everything
from the bench folder and give the level as a full path. Reading a level never changes it. A level that only exists in their game (Windows): step 2
also takes `save:<level name>` in place of a file.
Always quote names and paths in commands; the `gdworkbench:start` house rules say what to do with odd ones.

1. `node tools/check.js "<level>"`: can it be beaten, and with how many clicks. A long level can take minutes: run it in
   the background and tell them.
2. `node tools/review.js "<level>" --no-html`: a ranked list of issues.
3. `node tools/difficulty.js "<level>"`: how hard it is, and how many milliseconds each click leaves.

Then tell them, in this order: whether it can be beaten, how hard it is, and the three things most worth fixing, each with
the second it happens. Leave the rest for when they ask. Say what each thing does to a player ("you can't see the spike
before you land on it"), not which tool found it.

Be honest about the limits:
- "Not beatable" means the simulation found no way. It does not know every trigger in Geometry Dash 2.2, so with a level that uses many
  of them, say that the simulation stopped at this point, not that the level is broken.
- Many checks come from one creator's taste (every click marked, no bare ground, always something moving). Treat those as suggestions, and
  drop the ones that clearly are not what this person is going for.
