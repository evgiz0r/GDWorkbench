// node tests/sketchink.js -- reading his freehand pen (lib/sketchink.js) and flying a weaving trail (lib/sketchfit.js
// followFly) on the opening of his "prison escape" board sketch (tests/fixtures/sketch_ink_prison_open.json).
const assert = require("assert");
const I = require("../lib/sketchink.js"), F = require("../lib/sketchfit.js"), SK = require("../lib/sketch.js");
const fx = require("./fixtures/sketch_ink_prison_open.json"), sk0 = fx.sketch || fx;
const r = I.read(JSON.parse(JSON.stringify(sk0)));
const it = r.sketch.items;
assert.ok(it.filter(i => i.pen === "platform").length >= 30, "boxes and lines read as blocks");
assert.ok(it.filter(i => i.pen === "spikes").length >= 15, "red marks read as hazards");
assert.strictEqual(it.filter(i => i.pen === "path" && i.ink === true).length, 2, "two dashed trails");
assert.ok(it.some(i => i.ink === "ramp"), "a ramp up to his first floor");
assert.ok(it.some(i => i.k === "stamp" && i.what === "portal:ufo"), "the weaving trail becomes a UFO stretch");
assert.ok(it.filter(i => i.door).length >= 3, "red lines the trail runs through are doors");
const lv = SK.convert(r.sketch);
assert.ok(lv.play.some(o => o.id === 901 && +o.props[51] >= 950), "doors slide by a move trigger");
assert.ok(!lv.play.some(o => o.id === 1 && o.y < 0), "no blocks under GD's ground");
// a 45-degree ramp: slopes, not a staircase
assert.ok(lv.play.filter(o => o.id === 1338).length >= 5, "the ramp is drawn as slopes");
const f = F.fit(JSON.parse(JSON.stringify(sk0)), {});
assert.ok(f.clear, "the fitted level clears");
assert.ok(f.changes.some(c => /UFO taps flown/.test(c.text)), "the UFO flies his trail");
// the plan takes the ship portal at his trail's end (it follows the trail, not the floor under it)
const w = require("../lib/physics.js").makeWorld(f.level.play, f.level.header), path = require("../lib/physics.js").run(w, f.events).path;
assert.ok(path.some(s => s.mode === "ship"), "the route reaches his ship portal");
// 12-14 round 2: what his drawing means, not only where the strokes are
assert.ok(it.some(i => i.pen === "platform" && i.roof), "a line the trail runs under is a roof (blocks hang above it)");
assert.ok(r.found.some(x => /scaled up/.test(x.text)), "corridors drawn too tight are scaled so the player fits");
assert.ok(it.some(i => i.ink === "seal"), "the door maze is closed with a floor and a roof");
assert.ok(!f.changes.some(c => /spike at block .* taken out/.test(c.text)), "no drawn hazard taken out (corridor + maze play as drawn)");
{ const ufo = f.changes.find(c => /UFO taps flown/.test(c.text)); assert.ok(ufo && !/gets to block/.test(ufo.text), "the UFO flies his whole trail"); }
// a sketch drawn with real pens is left alone
const plain = { items: [{ k: "stroke", pen: "ground", pts: [[0, 0], [300, 0]] }, { k: "stroke", pen: "note", col: "#ffffff", pts: [[10, 10], [40, 10], [40, 40], [10, 40], [10, 10]] }] };
assert.strictEqual(I.read(plain).found.length, 0, "pens in use: the notes stay notes");
console.log("all ok");
// a trail behind his own ship portal is flown as a ship (held under the line, let go over it)
{
  const items = [{ k: "stroke", pen: "note", col: "#ffffff", pts: [[0, 0], [1400, 0]] }, { k: "stroke", pen: "note", col: "#ffffff", pts: [[300, 330], [1400, 330]] },
    { k: "stamp", what: "portal:ship", x: 290, y: 60 }];
  const ys = x => 120 + 70 * Math.sin((x - 320) / 130);
  for (let x = 320; x < 1300; x += 30) items.push({ k: "stroke", pen: "note", col: "#6ad1ff", pts: [[x, ys(x)], [x + 14, ys(x + 14)]] });
  for (let x = 20; x < 280; x += 30) items.push({ k: "stroke", pen: "note", col: "#6ad1ff", pts: [[x, 15], [x + 14, 15]] });
  const r = F.fit({ items, speed: 1 }, {});
  assert.ok(r.clear && r.changes.some(c => /ship holds and lets go flown/.test(c.text)), "a ship trail is flown as a ship");
  console.log("ship ok");
}
// his prison maze (sketch v190): 5 columns of boxes with red door gaps 2/3/4/3/2; read() marks the doors he did not pass "locked"
{
  const sk = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../knowledge/sketches/prison_escape_v190_opening.json"), "utf8"));
  const S = I.shapes(sk, I.frame({ x0: 135, y0: 297, k: 3 }), {}), cols = I.columns(S.boxes, S.reds).filter(c => c.doors.length);
  assert.deepStrictEqual(cols.map(c => c.doors.length), [2, 3, 4, 3, 2], "maze columns 2/3/4/3/2");
  const items = I.read(sk).sketch.items;
  const locked = items.filter(it => it.door === "locked").length, open = items.filter(it => it.door === "open").length;
  assert.ok(locked > 0 && locked + open === 14, "every maze door marked (locked " + locked + ", open " + open + ")");
  console.log("columns ok");
}
// regions / airPath / trailPath: two drawn walls make a corridor; the path keeps off the walls and avoids blocked cells
{
  const lines = [[[0, 0], [600, 0]], [[0, 120], [600, 120]]];
  const reg = I.regions(lines, [[300, 60]], { cell: 30, box: { x0: 0, x1: 600, y0: -60, y1: 180 }, thick: 1, bridge: 60, open: [] });
  assert.ok(reg.air.size > 0 && reg.solid.size > 0, "regions: air between the walls, solid rings round them");
  const runs = reg.runs(10);
  assert.strictEqual(runs.length, 1, "one open run in a column of the corridor");
  const p = I.airPath(reg, [reg.c0 + 1, runs[0][0] + 1], [reg.c1 - 1, runs[0][0] + 1], {});
  assert.ok(p && p.length > 5 && p.every(([x, y]) => y > 0 && y < 120), "airPath stays inside the corridor");
  console.log("regions ok");
}
// round 5 (prison ship re-sketch): clipX cuts a stroke, trimGates pulls gate ends off blockers, ways finds apart routes
{
  const c = I.clipX([[0, 0], [100, 100], [200, 0]], 50, 150);
  assert.ok(c && Math.abs(c[0][0] - 50) < 1e-6 && Math.abs(c[0][1] - 50) < 1e-6 && Math.abs(c[c.length - 1][0] - 150) < 1e-6, "clipX cuts at both ends");
  assert.strictEqual(I.clipX([[0, 0], [10, 0]], 50, 150), null, "clipX: nothing left");
  const g = I.trimGates([[[100, 0], [100, 300]]], [{ x: 100, y: -20, r: 0 }, { x: 100, y: 330, r: 0 }], 80, {});
  assert.ok(g[0][0][1] >= 59 && g[0][g[0].length - 1][1] <= 251, "trimGates leaves room at both ends: " + JSON.stringify(g[0]));
  const lines = [[[0, 0], [900, 0]], [[0, 300], [900, 300]], [[450, 120], [450, 180]]];
  const reg = I.regions(lines, [[100, 150]], { cell: 30, box: { x0: 0, x1: 900, y0: -60, y1: 360 }, thick: 1, bridge: 60, open: [] });
  const r = reg.runs(2)[0], from = [reg.c0 + 1, Math.round((r[0] + r[1]) / 2)], to = [reg.c1 - 1, from[1]];
  const ws = I.ways(reg, from, to, { cuts: [[440, 460]], k: 3, apart: 2 });
  assert.ok(ws.length >= 2, "ways: over and under the island (" + ws.length + ")");
  console.log("ways ok");
}

// round 10 (prison: "tunnels that you don't need to fly that much higher", soft gates): gateTunnel keeps a low band, a window per
// way at each gate, and each way passes only its own window
{
  const T = I.gateTunnel({ c0: 100, c1: 300, cell: 30, entry: [23, 28], exit: [23, 29], band: 11, lanes: 3, every: 16, wander: 3, keep: [150], seed: 7 });
  assert.ok(T.gates.length >= 8, "gateTunnel: gates (" + T.gates.length + ")");
  for (let c = T.c0; c <= T.c1; c++) { const rs = T.runs(c); assert.ok(rs.length >= 1, "gateTunnel: air in column " + c);
    assert.ok(rs[0][0] >= 23 - 3 - 1 && rs[rs.length - 1][1] <= 23 + 3 + 1 + 11, "gateTunnel: stays low at column " + c + " " + JSON.stringify(rs)); }
  assert.ok(T.gates.every(g => Math.abs(g.c - 150) > 5), "gateTunnel: no gate on a kept column");
  assert.strictEqual(T.ways.length, 3, "gateTunnel: a way per lane");
  T.gates.forEach(g => { assert.strictEqual(g.win.length, 3, "gateTunnel: 3 windows");
    T.ways.forEach((w, l) => { const p = w.find(q => Math.abs(q[0] - g.x) < 80), [lo, hi] = g.win[g.slot[l]];
      assert.ok(p && p[1] > lo && p[1] < hi, `gateTunnel: way ${l} through its window at x ${g.x}`); }); });
  console.log("gateTunnel ok");
}
