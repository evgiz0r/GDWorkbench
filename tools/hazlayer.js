#!/usr/bin/env node
// node tools/hazlayer.js [level.gdlvl ...]   (no args: levels/*.gdlvl)   -- spikes drawn over the structure they stand on
//
// Evgeni 2026-11-30 on the Thumper jumper's wave: "the spike block is seen inside and is squaish, just keep the spikes on the
// lower layers so we see ony the outside ( above the background )"; "we usually dont want to layer things into the structure
// as a side effect of something else". A spike whose base is on a block or slope belongs BEHIND that structure's dressed body
// (B1, under T1), so the part of it and of its design that reaches into the structure is hidden. structdeco does it on every
// build (onStructure); this check flags a dressed level where such a spike (or a design part right on it) is still above B1.
//   ABOVE  block B: a spike on a structure drawn on T1 or higher (N parts of its design too)
// onStructure(objects) -> the spikes standing on a block or slope; check(level) -> [{x, y, parts}]. In tools/rules.js ("hazard layer").
"use strict";
const fs = require("fs"), path = require("path");
const IO = require("./io.js"), GD = IO.GD;
const isSpike = o => { const i = GD.objInfo(o.id) || {}; return i.kind === "hazard" && /spike/i.test(i.name || "") && !/saw|blade|orb/i.test(i.name || ""); };
function onStructure(objects) {
  const cells = new Set(); for (const o of objects) { const i = GD.objInfo(o.id) || {}; if (i.kind === "solid" || i.kind === "slope") cells.add(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)); }
  return objects.filter(o => { if (!isSpike(o)) return false; const p = o.props || {};
    let rot = ((Math.round(+(o.rot ?? p[6] ?? 0)) % 360) + 360) % 360; if (o.flipY || p[5] === "1") rot = (rot + 180) % 360;
    const d = { 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] }[Math.round(rot / 90) * 90 % 360] || [0, -1];
    return cells.has(Math.floor((o.x + d[0] * 20) / 30) + "," + Math.floor((o.y + d[1] * 20) / 30)); });
}
function check(level) {
  const spikes = onStructure(level.objects), decoDressed = level.objects.some(o => o.id === 211 && o.props && +o.props[24] === 5);
  if (!decoDressed) return [];   // an undressed lab: nothing to hide behind
  return spikes.filter(o => +((o.props || {})[24] || 5) >= 5).map(o => ({ x: Math.round(o.x), y: Math.round(o.y), block: +(o.x / 30).toFixed(1) }));
}
module.exports = { onStructure, check };
if (require.main === module) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(__dirname, "../levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(__dirname, "../levels", f));
  let bad = 0;
  for (const f of files) { const s = check(IO.readGdlvl(f).level); if (!s.length) continue; bad++;
    console.log(`${path.basename(f)}: ${s.length} spikes on a structure drawn over it (first at block ${s[0].block})`); }
  console.log(`${files.length} levels, ${bad} with spikes over their structure`); process.exit(bad ? 1 : 0);
}
