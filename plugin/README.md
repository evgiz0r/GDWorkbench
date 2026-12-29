# GDWorkbench for Claude Code

Describe a Geometry Dash level and Claude makes it: it cuts the song into parts, builds each part, plays the whole level in a
physics simulation to check it can be beaten, draws a look on it and shows it to you with its clicks. Say what feels off and
it changes it. You bring the idea and the taste.

## Install

In a terminal, with [Claude Code](https://claude.com/claude-code) and git installed:

```
claude plugin marketplace add evgiz0r/GDWorkbench --sparse .claude-plugin plugin
claude plugin install gdworkbench@gdworkbench
```

Then start `claude` in any folder and type `/gdworkbench:start`.

## What it does

| say | or type |
|---|---|
| "Set me up and show me something" | `/gdworkbench:start` |
| "Make a 20 second level: a glass harbor, cube then ship, not too hard" | `/gdworkbench:new-level` |
| "The ship part is boring" | `/gdworkbench:change-level` |
| "Is my level fair?" with a `.gdlvl` or `.gmd` file | `/gdworkbench:check-level` |
| "Put it in my game" | `/gdworkbench:play-in-gd` |

## What it puts on your computer

- The plugin itself: a few text files and one small script.
- On first use, after asking: the workbench, a git clone in `GDWorkbench` in your home folder (about 210 MB to download, 500 MB on disk). Your
  levels live there too. Uninstalling the plugin leaves that folder alone.
- Working copies of its tools in `.gdlm` in your home folder while it builds.
- It needs Node.js 18 or newer. Geometry Dash 2.2 is only needed to play the levels in the game itself.

It writes to your Geometry Dash save only when you say so, and backs it up first. It never uploads a level.

Free and MIT licensed. The songs in the workbench keep their own Creative Commons licences. Unofficial: not affiliated with RobTop Games.
