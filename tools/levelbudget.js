// usage: node tools/levelbudget.js <level.gdlvl> [...] -- a level's lag budget: objects, triggers by kind, the busiest 20-block
// window, and how many objects each moved / rotated group carries (Evgeni 2026-12-04 on Snow Games: "we need to make sure level
// doesnt get laggy"). GD pays per object a move / rotate trigger moves, on screen or not, so a group of thousands animated all level
// long is the risk to watch; aim for every animated group under ~1000 objects (snowgd.js chunks its wind / crowd / flora groups).
"use strict";
const HIGH_OBJ = 40000, MARGIN_OBJ = 39500;   // builders aim under MARGIN_OBJ (Snow Games went in at 40,084, 2026-12-04)
const { readGdlvl } = require("./io.js");
function budget(level) { const g = new Map(), tc = {}, anim = new Set(), cols = new Map();
  for (const o of level.objects) { const pr = o.props || {}, s = pr["57"];
    if (s) for (const x of String(s).split(".")) g.set(x, (g.get(x) || 0) + 1);
    if ([901, 1346, 1007, 1914, 1006, 899].includes(o.id)) tc[o.id] = (tc[o.id] || 0) + 1;
    if ((o.id === 901 || o.id === 1346) && pr["51"]) anim.add(String(pr["51"]));
    const c = Math.floor(o.x / 600); cols.set(c, (cols.get(c) || 0) + 1); }
  const moved = [...anim].map(id => [id, g.get(id) || 0]).sort((a, b) => b[1] - a[1]);
  let peak = 0, at = 0; for (const [c, n] of cols) if (n > peak) { peak = n; at = c * 20; }
  return { objects: level.objects.length, triggers: tc, groups: g.size, animated: moved.length, biggest: moved.slice(0, 5), over1000: moved.filter(a => a[1] > 1000).length,
    movedObjects: moved.reduce((a, b) => a + b[1], 0), peak20: peak, peakAt: at }; }
module.exports = { budget, HIGH_OBJ, MARGIN_OBJ };
if (require.main === module) for (const f of process.argv.slice(2)) { const b = budget(readGdlvl(f).level);
  // over 40,000 objects GD shows a red "+" by the creator's name (HouseAdventure GDWB 93.5k has it, ThroughHell 39.9k does not; a guess
  // from his list, 2026-12-04): keep a release level under HIGH_OBJ
  if (b.objects > HIGH_OBJ) { console.log(`!! ${f}: ${b.objects} objects, over ${HIGH_OBJ}: GD's high-object mark (likely)`); process.exitCode = 1; }
  else if (b.objects > MARGIN_OBJ) { console.log(`!! ${f}: ${b.objects} objects, within ${HIGH_OBJ - b.objects} of the ${HIGH_OBJ} line: trim to under ${MARGIN_OBJ}`); process.exitCode = 1; }
  console.log(`${f}: ${b.objects} objects, triggers ${JSON.stringify(b.triggers)}, busiest 20 blocks ${b.peak20} (block ${b.peakAt}); ` +
    `${b.animated} animated groups carrying ${b.movedObjects} objects, biggest ${b.biggest.map(a => a[1]).join(" / ")}, over 1000: ${b.over1000}`); }
