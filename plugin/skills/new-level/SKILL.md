---
description: Make a new Geometry Dash level from a description (mood, song, game modes, difficulty, length), checked to be beatable and shown in the viewer. Use when someone asks for a GD level, a layout, or a level on a certain song.
argument-hint: "[what the level should be like]"
---

# Make a new level

Request: $ARGUMENTS

Find the bench first: `node "${CLAUDE_PLUGIN_ROOT}/scripts/bench.js" where --data "${CLAUDE_PLUGIN_DATA}"`. Not there yet: follow the
`gdworkbench:start` skill. Run everything below from the bench folder.
Always quote names and paths in commands; the `gdworkbench:start` house rules say what to do with odd ones.

## 1. Settle the idea

Take what they said and decide the rest yourself; ask at most one question, and only when the answer changes the whole level.
Without other wishes: 20 seconds, two parts, Normal.

- **Song.** `node "${CLAUDE_PLUGIN_ROOT}/scripts/bench.js" songs [words] --data "${CLAUDE_PLUGIN_DATA}"` lists songs that are already measured (Creative
  Commons, by Newgrounds id). Pick one that fits. For another Newgrounds song, with its id: `node tools/songs.js <id>`, `node tools/beats.js`,
  then `node tools/impacts.js <id> --commit` (writes numbers only, no audio; needs ffmpeg).
- **Parts.** One game mode each, neighbours different: `cube`, `ship`, `ball`, `wave`, `ufo`, `robot`, `spider`, `swing`. About 8 to 15 seconds a part.
- **Difficulty** per part: `easy`, `normal`, `hard`, `harder`, `insane`.
- **Look.** `node tools/lookdress.js list` prints all 14 with a line on each. Choose one, or one per part.

Tell them the plan in two or three sentences, with the time from
`node tools/eta.js --secs <length> --sections <parts> --modes <a,b,c>` (the "whole" line, for a full build). Then start; don't wait for a yes.

## 2. Write the brief

`briefs/my_<short_name>.types.json`. The name is letters, digits and spaces, is what Geometry Dash will show, and does not start with GDLM
(that prefix marks the bench owner's own levels).

```json
{
  "name": "Glass Harbor",
  "desc": "A quiet harbor that wakes up when the drums come in.",
  "out": "specs/my_glass_harbor.json",
  "song": 785100, "to": 30, "reuseSong": true,
  "tier": "Normal", "seed": 1,
  "pure": true, "indicators": false, "signature": false,
  "sections": [
    { "mode": "cube", "tier": "normal" },
    { "mode": "ship", "tier": "normal" },
    { "mode": "ball", "tier": "normal" }
  ]
}
```

`to` is the length in seconds. `pure` builds the bare layout; the look goes on in step 4. To choose where the parts change, add
`"marks": [9.3, 18.6], "marksOnly": true` (seconds). Every other key is explained at the top of `tools/typebuild.js`.

## 3. Build it

Run it in the background, since it takes minutes, and wait for it:

```
node tools/typebuild.js briefs/my_<short_name>.types.json --run --jobs 4 --align-passes 0
```

`--align-passes 0` is the quick draft: 20 seconds of level took 2.3 minutes. Without it the build also moves every portal onto the beat, and 30 seconds of
level took 10 minutes. Use the draft for a first look, the full build once they like the idea. On a computer with less than 16 GB of memory use `--jobs 2`.

It cuts the song into parts, builds each one, joins them, and plays the whole level in a physics simulation. The
level lands in `levels/<name_in_lowercase>.gdlvl` and its report beside it in `.report.txt`. **It must say the level clears.** If it doesn't, change `seed` and
build again. Never hand over a level that doesn't clear, and say so if you couldn't get one.

## 4. Dress it

```
node tools/lookdress.js "levels/<name>.gdlvl" --spec specs/my_<short_name>.json --look <look>[,<look for part 2>,...] --out "levels/<name>_dressed.gdlvl"
node tools/routesave.js "levels/<name>_dressed.gdlvl" "levels/<name>_dressed.route.json"
```

The second line plays the dressed level once more and keeps the route for the viewer. It must not say the route dies. Keep the bare level:
changes are made on that one.

## 5. Look before you show

```
node tools/wbshots.js "levels/<name>_dressed.gdlvl" --out local/tmp/<name>.png
```

Open the picture. Check that the play is easy to see, that nothing deadly hides in the background, and that the last frame
is not a death. Fix what is wrong, then rebuild the viewer's list with `node tools/index_levels.js` and send them the viewer (start it if it isn't
running, see `gdworkbench:start`): the level's name, one thing to look at, and how hard the report says it is.

Then ask what feels off. Their notes go to `gdworkbench:change-level`; getting it into the game is `gdworkbench:play-in-gd`.
