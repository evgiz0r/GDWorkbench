# The Claude Code plugin

Evgeni, 2026-12-29: "Why don't we use it as a plugin?" A plugin lets somebody else's Claude Code use this workbench without knowing
the repo: two install commands, then `/gdworkbench:start`.

**State: first version (0.1.0), waiting for Evgeni to look at it.** Not announced, not submitted to any directory. Merging it to main is what makes the install commands
in `plugin/README.md` work for everybody.

## How it is built

- `.claude-plugin/marketplace.json`: the repo is its own marketplace, with one plugin.
- `plugin/`: the plugin. Five skills (`start`, `new-level`, `change-level`, `check-level`, `play-in-gd`) and `scripts/bench.js`.
- **The tools are not in the plugin.** The first skill clones this repo to the person's home folder and every skill runs the tools there. Reasons:
  the tools need the git history (caches are keyed by commit), the person's levels must survive a plugin update or uninstall (Claude Code replaces the
  plugin's folder on update and deletes its data folder on uninstall).
- `bench.js where | get | update [--yes] | creator <name> | songs [words]`: finds, clones and updates that clone. `update` keeps their levels and changes.
- **Their levels are signed by them**: `bench.js creator Nova` writes `local/creator.json`, and `tools/signature.js` reads it. Without that file everything
  still says evgiz0r, so nothing changes on Evgeni's computers. Before this, `install.js` wrote "Made by evgiz0r" into any level.
- The skills tell Claude not to read CLAUDE.md whole: it is long, and mostly one owner's rules.

## The pin (the security check of 2026-12-29)

- `plugin/scripts/pin.json` names one full commit. `get` checks that one out and `update` goes to that one, never to "whatever main is": a bad push to main must not
  run on other people's computers. `update` first says what changes; `--yes` does it, and the skills run it only when the person asks.
- The clone sits on its own branch `plugin`, and `local/no_self_update` turns off the fast-forward of `tools/heavy.js` and `tools/serve.js` there.
- **Releasing new tools to plugin users:** main holds the wanted, tested commit -> put its full hash in `pin.json` -> raise `version` in `plugin.json` -> `node tests/plugin.js` -> PR,
  merged with a merge commit (a squash would leave the pinned commit outside main).
- `bench.js` uses a folder only when its git remote is this repo, and never looks through the folders above the current one.
- The viewer is started with `--local-only`. Names from strangers go into commands only in quotes, odd ones not at all.

## Rules when you change it

- A tool a skill names must keep working for a stranger: no GD, no `local/`, no project files. `node tests/plugin.js` checks the tools exist, the
  manifests agree, and that `bench.js` works on a small repo.
- `claude plugin validate plugin --profile directory --strict` must pass.
- Raise `version` in `plugin/.claude-plugin/plugin.json` with every change people should get: Claude Code keeps them on their version until it changes.
- Install with `--sparse .claude-plugin plugin`: 5 MB in 2 s. The shorter one-line form `/plugin install gdworkbench --marketplace evgiz0r/GDWorkbench` works too but
  clones the whole repo as the marketplace (500 MB on disk) beside the bench, and Claude Code gives up on a clone after 120 s.
- Format as of 2026-12-29: https://code.claude.com/docs/en/plugins-reference and https://code.claude.com/docs/en/plugin-marketplaces

## Measured as a new person (fresh clone, cloud container, 4 cores, no Geometry Dash, 2026-12-29)

| step | time |
|---|---|
| install the plugin from GitHub (sparse) | 2 s, 5 MB |
| `bench.js get` (the clone) | 11 s here, about 210 MB; a home line takes longer |
| `tools/setup.js` | 11 s |
| the viewer's list with the short shelf | 2-9 s, 27 MB (all levels: 80 s, 176 MB) |
| a 20 s level, two parts, quick draft (`--align-passes 0`) | 2 min 20 s |
| a 30 s level, three parts, full build | 9 min 49 s |
| dress it, save its route, draw a check sheet | about 10 s |

Both levels cleared in the simulation. What was NOT tried: a real Claude session choosing and following the skills (this container's Claude Code is not signed in; the
commands in the skills were run by hand, in order), and a stranger doing it.

## Open

- A one-line install without the big download needs the plugin in a small repo of its own. Evgeni's call.
- Anthropic's public directory: a submission from his account at the developer portal. His call. The plugin has no hooks or servers, which keeps review simple.
- Not tried on Windows or macOS yet, or with a real game installed.
