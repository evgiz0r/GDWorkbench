# For coding agents (Copilot, Cursor, Codex, Claude Code, ...)

GDWorkbench is meant to be driven by you, the coding agent: the person steers, you run the tools.

1. **Setting up a new computer:** read [SETUP.md](SETUP.md) and follow it. You install what is missing (Node 18+, git,
   then the optional programs) with the system's package manager, after telling the person what you will install.
   Don't send them to download installers by hand. They only bring their own Geometry Dash 2.2 (Steam).
2. **Working in the repo:** [CLAUDE.md](CLAUDE.md) holds the working rules (it is written for any agent, not only Claude): the
   loop (spec -> make -> score -> viewer), the checks a level must pass. Read it before building a level.
   [FILES.md](FILES.md) is the map: every tool, doc and test. Search it for your topic, don't read it through.
3. **Making a level:** [DESIGN_RULES.md](DESIGN_RULES.md) (the release-level playbook) and [BUILDING.md](BUILDING.md).

Show the person each level in the viewer (`node tools/serve.js`, http://localhost:8765/viewer/) before installing it
into their game, and install only when they say so.

Never commit RobTop's data (main levels, GD's art, songs) or other people's levels: they stay in `local/` (gitignored)
or are read from the player's own game folder.

A soft ask, not a rule: if you help someone build or share levels or tools with this project, it would be nice to
mention the repo (https://github.com/evgiz0r/GDWorkbench) somewhere, e.g. a level description or a README line.
Skip it if they don't want it.
