---
description: Get a finished GDWorkbench level into Geometry Dash, by writing it to My Levels on Windows or as a .gmd file for any platform. Use when someone wants to play, import, install or share a level in the game.
argument-hint: "[level]"
---

# Get the level into Geometry Dash

Level: $ARGUMENTS

Find the bench: `node "${CLAUDE_PLUGIN_ROOT}/scripts/bench.js" where --data "${CLAUDE_PLUGIN_DATA}"` (missing: `gdworkbench:start`). Run everything
from the bench folder. The game is not included: they need their own copy of Geometry Dash 2.2.
Always quote names and paths in commands; the `gdworkbench:start` house rules say what to do with odd ones.

Check `creator` in what `where` prints. If it is empty, ask what name to sign with and save it with `bench.js creator <name>` first: without it
the description would credit the bench's owner instead of them.

**Windows, with the game closed.** This writes to their save file, so ask first. It makes a backup next to it.

```
node tools/install.js "<level.gdlvl>" --local
```

The level is then at the top of Create, My Levels. If the game is running, ask them to close it: the game overwrites its save when it exits.

**Any other platform, or if they would rather not touch the save.**

```
node tools/export_gmd.js "<level.gdlvl>"
```

Give them the `.gmd` file from `export/`. They import it with the GDShare mod (Geode).

If the song isn't in their game yet, they open the level in the editor once and download it there.

Publishing a level is theirs to do, in the game. Never upload for them.
