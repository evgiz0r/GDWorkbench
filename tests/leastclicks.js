// node tests/leastclicks.js -- clicks that do nothing (tools/leastclicks.js): on an empty floor all of them, over spikes only the ones that clear nothing
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), LC = require("../tools/leastclicks.js"), M = require("../tools/make.js"), header = { kA2: "0", kA4: "0" };
const world = spikes => { const rows = [["block", 60, 8]]; for (const c of spikes) rows.push([8, c, 0, {}]); return GD.makeWorld(rows.flatMap(e => [].concat(M.toObj(e))), header); };
const X = GD.run(world([]), []).path, tickAt = c => X.findIndex(p => p.x >= c * 30), ev = [12, 22, 32, 42].flatMap(c => [{ type: "press", tick: tickAt(c) }, { type: "release", tick: tickAt(c) + 12 }]), of = s => LC.least(world(s), ev, null)[0];
const empty = of([]); assert(empty.clicks === 4 && empty.least === 0 && empty.void === 4 && LC.tooMany(empty), JSON.stringify(empty));
// (a held button goes on jumping, so one click can take two spikes)
const two = of([14, 34]), all = of([14, 24, 34, 44]); assert(two.least >= 1 && two.void < empty.void, JSON.stringify(two)); assert(all.least >= 2 && all.void < two.void, JSON.stringify(all));
console.log("leastclicks ok");
