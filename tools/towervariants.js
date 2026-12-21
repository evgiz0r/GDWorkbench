// node tools/towervariants.js --rooms local/tmp/variants/v1.gdlvl,v2.gdlvl,v3.gdlvl [--out levels/gdlm_105_random_tower.gdlvl]
//                             [--name "GDLM 105 Random Tower"] [--no-lives] [--check] [--lives 3] [--jobs 3] [--faces hard,insane] [--credit "Song by X (CC BY-NC-SA)"]
// THE RANDOM TOWER (RANDOM_LAYOUTS.md; Evgeni 2026-12-04: "different layouts every time he starts over (not in the middle of
// the run)"): K towers built the same way (tools/towerlab.js --side faces --no-lives, one song, one floor count, different
// seeds / layouts) cut into their floors, and joined into ONE level where floor k is a SLOT holding the K floors k as ROOMS.
// The run's rooms are rolled once at the start by lib/layoutpick.js's machinery and kept through every respawn.
//   x layout (slot-major, so a forward teleport only ever jumps over rooms NOT picked):
//     lives lane | start hall: the slot-0 doors | slot 0: room 1, room 2, ... | hall 1 (checkpoint, slot-1 doors) | slot 1:
//     room 2 .. K, room 1 | the shared ending (room 1's own summit run; rooms 2..K teleport into it where theirs begins)
//   - each room's groups renumbered (two towers number their groups the same way: a move in one would move the other's);
//   - each floor door (2902 -> the tower's next exit) sends to the next slot's hall instead; the hall's K doors (LP.doors, one
//     stack per room, only the picked one on) send into the room 90 units past its old exit, which takes back the hall's 90
//     units of run, so the song and the beats stay where the tower had them;
//   - the checkpoint of floor k sits in hall k (tools/lives.js add --at), so a respawn lands in the hall and the hall's doors
//     send it into the run's room: lives needs nothing per room;
//   - every trigger of a room carries the room's group, OFF unless picked: a forward teleport FIRES the x triggers it jumps
//     over (CONFIRMED in GD), so the rooms not picked must be silent;
//   - the pick lane (after lives, in its lane: x 33-58, before lives' respawn teleports at TP_X 100: lib/lives.js LANE_SAFE): P_s persistent, everything off,
//     a game over (lives' over group) takes the picks back (the next attempt rolls: DECIDED 2026-12-04), P_s == 0 -> roll
//     (1912 chain), P_s == v -> door_s_v + room_s_v on; TOWER NUMBER sign at the start; the end resets P_s.
//   --check: build + every layout's route in the sim, no file. Routes: one per layout code composed from each room's own
//   presses (counted from its door), <out>.routes.json; <out>.planned.json = layout 1-1 (the one the viewer replays).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const LP = require("../lib/layoutpick.js"), OB = require("../lib/objects.js");
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
const TP_G = 9950, AFTER = 42, GAP = 1500, HALL_RUN = 90, ENTRY0 = 60, START_DOOR = 60;
const G_POOL = 1000, G_PICK = 8000, G_EXTRA = 8400, G_FADE = 8990, ITEM0 = 30, NUM_ITEM = 50;
const o = (id, x, y, p) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) });
const isTrig = q => (OB.objInfo(q.id) || {}).kind === "trigger";
const grpsOf = q => q.props && q.props["57"] ? String(q.props["57"]).split(".").map(Number) : [];
const inG = (q, g) => { q.props["57"] = q.props["57"] ? q.props["57"] + "." + g : String(g); return q; };
const NO_REMAP = new Set([899, 1934, 1913, 1916, 1917, 1935]);   // their 51 / 71 are not groups

function readRoom(file) {
  const R = readGdlvl(file), L = R.level, ev = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
  const r = GD.run(GD.makeWorld(L.objects, L.header), ev);
  if (!r.done || r.dead) throw new Error(`${file}: its route dies (${r.why})`);
  const exits = L.objects.filter(q => q.id === 2064 && grpsOf(q).some(g => g >= TP_G && g < TP_G + 20)).map(q => ({ x: q.x, y: q.y, g: grpsOf(q).find(g => g >= TP_G) })).sort((a, b) => a.x - b.x);
  const doors = exits.map(e => Math.min(...L.objects.filter(q => q.id === 2902 && +q.props["51"] === e.g).map(q => q.x)));
  const end = GD.worldXY(r.path[r.path.length - 1])[0];
  return { file, R, L, ev, path: r.path, exits, doors, end, F: exits.length + 1 };
}

// the floor an object of a tower belongs to: by x, the gap between a door and the next exit split by y (floors climb)
function floorOf(T, q) {
  for (let k = 0; k < T.exits.length; k++) {
    const d = T.doors[k], e = T.exits[k];
    if (q.x < d) return k;
    if (q.x < e.x) return isTrig(q) ? (q.x < (d + e.x) / 2 ? k : k + 1) : (q.y >= e.y - 60 ? k + 1 : k);
  }
  return T.exits.length;
}

function remapGroups(objs, next) {
  const map = new Map(), m = g => { if (!g) return g; if (!map.has(g)) map.set(g, next()); return map.get(g); };
  for (const q of objs) {
    const p = q.props || {};
    if (p["57"]) p["57"] = grpsOf(q).map(m).join(".");
    if (NO_REMAP.has(q.id) || (q.id === 1006 && p["52"] !== "1")) continue;
    for (const k of ["51", "71"]) if (p[k] != null && +p[k] > 0 && isTrig(q) || (p[k] != null && q.id === 2902 && k === "51")) p[k] = String(m(+p[k]));
  }
  return map;
}

function build(files) {
  const T = files.map(readRoom), K = T.length, F = T[0].F;
  if (T.some(t => t.F !== F)) throw new Error("the towers have different floor counts");
  const slots = Array(F).fill(K);
  let gNext = G_POOL; const next = () => { if (gNext >= G_PICK) throw new Error("groups: out of the room pool"); return gNext++; };
  let xg = G_EXTRA; const extra = () => xg++;
  const G = LP.groupsOf(slots, G_PICK);
  if (G.next > G_EXTRA) throw new Error("pick groups overflow");
  // cut every tower into its floors; the top floor of towers 2..K ends where tower 1's summit run starts
  const rooms = [];   // rooms[k][v] = {objs, T, k, v}
  for (let k = 0; k < F; k++) rooms.push([]);
  T.forEach((t, v) => {
    const objs = t.L.objects.map(q => Object.assign({}, q, { props: Object.assign({}, q.props) }));
    // machinery the tower faded out at its start (its teleports, reset portals): faded in the joined level by one group
    const fadedG = new Set(t.L.objects.filter(q => q.id === 1007 && q.props["35"] === "0" && !(+q.props["10"] > 0) && q.x < 300).map(q => +q.props["51"]));
    for (const q of objs) if (grpsOf(q).some(g => fadedG.has(g))) q.hideMe = true;
    const map = remapGroups(objs, next);
    for (const q of objs) if (q.hideMe) { delete q.hideMe; inG(q, G_FADE); }
    t.gmap = map; t.cut = t.end - AFTER * 30;
    for (let k = 0; k < F; k++) rooms[k][v] = { objs: [], t, k, v };
    for (const q of objs) { const k = floorOf(t, q); if (k === F - 1 && v > 0 && q.x >= t.cut) continue; rooms[k][v].objs.push(q); }
  });
  const out = [], spans = [];
  // x placement, slot-major; the top slot puts tower 1 last so its summit run follows on
  let cursor = 150 + START_DOOR + 600;
  const hallAt = [];   // hallAt[k] = {x, y} for k >= 1
  const exitG = [];    // exitG[k][v]: the group of room (k, v)'s new entry
  for (let k = 0; k < F; k++) {
    exitG.push([]);
    if (k > 0) {   // hall k: the checkpoint and the slot's doors, on floor k's height
      const e = T[0].exits[k - 1], hx = cursor + 90, gH = extra();
      hallAt[k] = { x: hx, y: e.y, g: gH };
      for (let x = hx - 120; x <= hx + 210; x += 30) out.push(o(1, x, e.y - 30, { 21: blockCh(rooms[k][0]) }));
      out.push(o(2064, hx, e.y, { 57: gH, 135: 1 }));
      cursor = hx + 210 + GAP;
    }
    const order = k === F - 1 ? [...Array(K).keys()].slice(1).concat([0]) : [...Array(K).keys()];
    for (const v of order) {
      const R = rooms[k][v], xs = R.objs.map(q => q.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const dx = cursor - x0; R.dx = dx;
      for (const q of R.objs) q.x += dx;
      // the entry on a tick of the tower's own run (its x and y there), so the run in the room is the tower's run tick for tick
      const t = R.t, ex0 = k === 0 ? ENTRY0 : t.exits[k - 1].x + HALL_RUN, tIn = t.path.findIndex(s => GD.worldXY(s)[0] >= ex0);
      const [ex, ey] = GD.worldXY(t.path[tIn]); R.tIn = tIn;
      const g = extra(); exitG[k][v] = g; R.entry = { x: ex + dx, y: ey, g };
      out.push(o(2064, ex + dx, ey, { 57: g, 135: 1 }));
      const xEnd = (k === F - 1 && v === 0) ? x1 + dx : (k === F - 1 ? t.cut + dx : x1 + dx);
      spans.push({ k, v, x0: x0 + dx - 1, x1: k === F - 1 && v === 0 ? t.cut + dx : xEnd + 1 });
      cursor = x1 + dx + GAP;
    }
  }
  // doors: the start hall's into slot 0; each floor door into the next hall; top rooms 2..K into tower 1's summit run
  out.push(...LP.doors({ s: 0, K, x: 150 + START_DOOR - 150, y0: 15, y1: 285, exitGroup: v => exitG[0][v - 1] }, G));
  for (let k = 1; k < F; k++) { const h = hallAt[k];
    out.push(...LP.doors({ s: k, K, x: h.x + HALL_RUN, y0: h.y - 30, y1: h.y + 240, exitGroup: v => exitG[k][v - 1] }, G)); }
  for (let k = 0; k < F - 1; k++) for (let v = 0; v < K; v++) { const t = T[v], gOld = t.gmap.get(TP_G + k);
    for (const q of rooms[k][v].objs) if (q.id === 2902 && +q.props["51"] === gOld) q.props["51"] = String(hallAt[k + 1].g); }
  // the summit run: rooms 2..K of the top slot teleport where theirs would begin into tower 1's, at the player's height there
  const top = rooms[F - 1], sG = extra(), t1 = T[0], yAt = (t, x) => { const s = t.path.find(p => GD.worldXY(p)[0] >= x); return s ? GD.worldXY(s)[1] : 15; };
  const sumX = t1.cut + top[0].dx, sumY = yAt(t1, t1.cut);
  out.push(o(2064, sumX, sumY, { 57: sG, 135: 1 }));
  for (let v = 1; v < K; v++) { const t = T[v], y = yAt(t, t.cut), x = t.cut + top[v].dx - 30;
    if (Math.abs(y - sumY) > 1) console.log(`  !! tower ${v + 1}'s summit run is at y ${y}, tower 1's at ${sumY}`);
    for (let yy = y - 90; yy <= y + 180; yy += 90) top[v].objs.push(o(2902, x, yy, { 51: sG, 11: 1, 36: 1, 350: 1, 135: 1 })); }
  for (const q of out) if (q.id === 2902 || q.id === 2064) inG(q, G_FADE);
  for (const R of rooms.flat()) for (const q of R.objs) if ((q.id === 2902 || q.id === 2064) && !grpsOf(q).includes(G_FADE)) inG(q, G_FADE);
  out.push(o(1007, 5, 1500, { 51: G_FADE, 35: 0, 10: 0 }));
  const objects = out.concat(...rooms.flat().map(R => R.objs));
  return { T, K, F, slots, G, rooms, spans, hallAt, objects, header: T[0].L.header, rec: T[0].R.rec, extra, sumX };
}
function blockCh(R) { const n = {}; for (const q of R.objs) if (q.id === 1 && q.props["21"]) n[q.props["21"]] = (n[q.props["21"]] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || 1; }

// a route for one layout (picks [v per slot], 1-based): each room's presses from the tower they came from, counted from the
// tick the run lands in the room; world.itemStart sets the picks (lives' items left as a first attempt)
function compose(B, objects, header, picks, items) {
  let ev = [];
  // one world for all of this layout's runs (making it is most of the time at 200k+ objects; the run cache then shares the prefix)
  let W = null; const world = () => { if (!W) { W = GD.makeWorld(objects, header); if (items) W.itemStart = Object.assign({}, items); } return W; };
  for (let k = 0; k < B.F; k++) {
    const R = B.rooms[k][picks[k] - 1], t = R.t;
    const r = GD.run(world(), ev);
    const land = r.path.findIndex(s => { const [x, y] = GD.worldXY(s); return Math.abs(x - R.entry.x - (B.sh || 0)) < 1 && Math.abs(y - R.entry.y) < 2; });
    if (land < 0) return { ev, dead: true, why: `never reached floor ${k + 1} room ${picks[k]} (${r.why || "?"} at x ${Math.round(GD.worldXY(r.path[r.path.length - 1])[0])})` };
    const tIn = R.tIn;
    const tOut = k < B.F - 1 ? t.path.findIndex(s => GD.worldXY(s)[0] >= t.doors[k] - 1) : Infinity;
    const sh = land - tIn, base = ev;
    // the room's presses, counted from its landing: the tower's own, or a repair of them made once (R.fix) and reused by
    // every layout -- x is a 32-bit float, so a room moved to another x steps its sub-unit positions differently and a
    // long floor drifts (the 5-floor tower's floor 2 at x 31k: 0.5 unit in 2 s, a block hit 30 s in); the hall run into a
    // room is the same in every layout, so one repair holds for all of them
    const fixed = R.fix && R.fixSh === (B.sh || 0) ? R.fix : null;
    const own = fixed || t.ev.filter(e => e.tick >= tIn && e.tick < tOut).map(e => Object.assign({}, e, { tick: e.tick - tIn }));
    ev = base.concat(own.map(e => Object.assign({}, e, { tick: e.tick + land })));
    if (!fixed && B.repair !== false) {
      R.fixSh = B.sh || 0;
      const goal = k < B.F - 1 ? B.hallAt[k + 1].x - 30 + (B.sh || 0) : null;
      const through = rr => goal == null ? !!rr.done && !rr.dead : rr.path.some(s => GD.worldXY(s)[0] >= goal);
      if (!through(GD.run(world(), ev))) {
        const SS = require("./seedsolve.js"), seeds = [];
        for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") { const rl = ev.slice(i + 1).find(e => e.type === "release");
          seeds.push({ t: ev[i].tick / 240, hold: ((rl ? rl.tick : ev[i].tick + 2) - ev[i].tick) / 240 }); }
        const sv = SS.solveSeeded(world(), seeds, { through, maxRepairs: 30, repairMs: 120000 });
        if (!sv.ok) return { ev, dead: true, why: `floor ${k + 1} room ${picks[k]} dies at its new x and could not be repaired` };
        const firstOwn = ev.length > base.length ? ev[base.length].tick : land;
        ev = sv.events.slice().sort((a, b) => a.tick - b.tick);
        console.log(`  floor ${k + 1} room ${picks[k]}: its presses repaired at its new x (${sv.repairs} repair(s))`);
        R.fix = ev.filter(e => e.tick >= Math.min(firstOwn, land)).map(e => Object.assign({}, e, { tick: e.tick - land }));
      } else R.fix = own;
    }
  }
  const r = GD.run(world(), ev);
  return { ev, dead: !r.done || r.dead, why: r.why, at: Math.round(GD.worldXY(r.path[r.path.length - 1])[0]), secs: (r.path.length - 1) / 240 };
}

// many layouts at once in worker threads (each one its own copy of the level), once every room has its presses at its new x
// (R.fix): -> Map code -> compose()'s result. --jobs N, default 3 (~1.5 GB a worker on the 216k-object tower)
function composeAll(B, objects, header, codes, itemsOf, jobs, onEach) {
  const { Worker } = require("worker_threads");
  const lite = { F: B.F, sh: B.sh, hallAt: B.hallAt.map(h => h && { x: h.x }),
    rooms: B.rooms.map(row => row.map(R => ({ t: { ev: [], path: [], doors: R.t.doors }, tIn: R.tIn, entry: R.entry, fix: R.fix, fixSh: R.fixSh }))) };
  const queue = codes.slice(), out = new Map();
  return Promise.all(Array.from({ length: Math.min(jobs, codes.length) }, () => new Promise((ok, fail) => {
    const w = new Worker(__filename, { workerData: { towervariants: true, B: lite, objects, header }, resourceLimits: { maxOldGenerationSizeMb: 3500 } });
    const next = () => { const c = queue.shift(); if (c) w.postMessage({ c, items: itemsOf(c) }); else w.terminate().then(ok); };
    w.on("message", m => { if (m.r) { out.set(m.c.join("-"), m.r); onEach(m.c, m.r); } next(); });
    w.on("error", fail);
  }))).then(() => out);
}

async function main() {
  const files = (arg("rooms") || "").split(",").filter(Boolean).map(f => path.resolve(f));
  if (files.length < 2) { console.log("usage: node tools/towervariants.js --rooms a.gdlvl,b.gdlvl[,...] [--out f] [--check]"); process.exit(2); }
  const OUT = path.resolve(arg("out", "levels/gdlm_105_random_tower.gdlvl")), NAME = arg("name", "GDLM 105 Random Tower");
  const B = build(files);
  console.log(`${B.K} towers x ${B.F} floors -> ${B.K ** B.F} layouts; ${B.objects.length} objects before lives`);
  // 32-bit x (RANDOM_LAYOUTS.md "Lag stress"): past 2^18 units a step is 1/32 unit and a room's route, timed near x 0, drifts
  { const X18 = 262144, xm = B.objects.reduce((m, q) => Math.max(m, q.x), -Infinity);
    if (xm > X18) console.log(`!! the tower reaches x ${Math.round(xm)}, past 2^18 = ${X18}: rooms there may not clear (32-bit x); use fewer or shorter rooms a floor`); }
  const one = compose(B, B.objects, B.header, Array(B.F).fill(1));
  console.log(`layout ${Array(B.F).fill(1).join("-")} before lives: ${one.dead ? "DIES: " + one.why + " at x " + one.at : "clears (" + one.secs.toFixed(1) + " s)"}`);
  if (one.dead) process.exit(1);
  const rec = B.rec; GD.setField(rec, "k2", "s", NAME);
  GD.setField(rec, "k3", "s", Buffer.from("A tower that changes every run: " + B.K ** B.F + " towers, its number shown at the start. " + arg("credit", "Time Shaper by DJ-Zyzyx (CC BY-NC-SA)") + ". Made by evgiz0r").toString("base64").replace(/\+/g, "-").replace(/\//g, "_"));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, rec, { header: B.header, objects: B.objects });
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: one.ev, from: "tools/towervariants.js" }));
  // lives: 3, +1 at each hall (the floors' doors), the checkpoints in the halls; same options as tools/towerlab.js addLives
  const ZC = require("./zoomcentre.js"), halls = B.hallAt.filter(Boolean).map(h => Math.round(h.x));
  if (!argv.includes("--no-lives")) {
    const cp = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "lives.js"), "add", OUT, "--lives", arg("lives", "3"), "--gain", "1", "--respawn-pause", "2", "--hud-relock", "--hud-ui", "--groups", "9000", "--at", halls.join(","), "--gain-at", halls.join(","), "--hud-floors", halls.join(","), "--hud-y", String(Math.round(268 + ZC.comp(0.7))), "--hud-zoom", "0.7", "--hud-cam-off", String(ZC.comp(0.7)), "--hud-stack", "--hud-scale", "0.7", "--hud-off", String(Math.round(B.sumX)), "--hud-faces", arg("faces", B.F === 5 ? "normal,hard,harder,insane,extreme" : "hard,insane"), "--route", OUT.replace(/\.gdlvl$/, ".planned.json"), "--out", OUT],
      { encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
    console.log((cp.stdout || "").trim().split("\n").map(l => "  lives: " + l).join("\n")); if (cp.status) { console.log(cp.stderr); process.exit(1); }
  }
  // the pick lane, the rooms' groups, the end reset and the sign, on the lives level (everything shifted by lives' lane)
  const R = readGdlvl(OUT), L = R.level, sh = argv.includes("--no-lives") ? 0 : require("../lib/lives.js").LANE;
  B.sh = sh;
  const items = B.slots.map((_, s) => ITEM0 + s), G = B.G, lane = [];
  const over = (L.objects.find(q => q.id === 1817 && Math.abs(q.x - 33) < 0.5 && q.props["80"] === "10" && q.props["57"]) || {}).props;
  const overG = over ? +String(over["57"]).split(".")[0] : null;
  const row = 1800, m = B.slots.map((K, s) => B.slots.slice(0, s).reduce((a, k) => a * k, 1));
  B.slots.forEach((K, s) => lane.push(o(3641, 3, row + 30 * s, { 80: items[s], 491: 1 })));
  lane.push(o(3641, 3, row - 30, { 80: NUM_ITEM, 491: 1 }));
  const goG = B.slots.map(K => Array.from({ length: K }, () => B.extra()));
  G.off.concat(goG.flat()).forEach((g, i) => lane.push(o(1049, 27, row + 30 * i, { 51: g, 56: 0 })));
  B.slots.forEach((K, s) => {
    for (let v = 1; v <= K; v++) {   // a game over: the picks back to 0, so this attempt rolls a new tower
      if (overG) inG(lane[lane.push(o(1811, 33.5, row + 600 + 30 * (s * 8 + v), { 80: items[s], 77: v, 51: goG[s][v - 1], 56: 1, 88: 0 })) - 1], overG);
      inG(lane[lane.push(o(1817, 39.5, row + 600 + 30 * (s * 8 + v), { 80: items[s], 77: -v })) - 1], goG[s][v - 1]);
      const back = (v - 1) * m[s] + (s === 0 ? 1 : 0); if (back) inG(lane[lane.push(o(1817, 39.6, row + 900 + 30 * (s * 8 + v), { 80: NUM_ITEM, 77: -back })) - 1], goG[s][v - 1]);
    }
    lane.push(o(1811, 45.5, row + 30 * s, { 80: items[s], 77: 0, 51: G.roll(s), 56: 1, 88: 0 }));
    for (let j = 0; j < K - 1; j++) { const q = o(1912, 51.5 + 0.2 * j, row + 30 * s, { 51: G.pick(s, j + 1), 71: j + 1 < K - 1 ? G.link(s, j + 1) : G.pick(s, K), 10: +(100 / (K - j)).toFixed(3) });
      if (j === 0) inG(q, G.roll(s)); else { q.props["62"] = "1"; inG(q, G.link(s, j)); } lane.push(q); }
    for (let v = 1; v <= K; v++) { lane.push(inG(o(1817, 52, row + 1200 + 30 * (s * 8 + v), { 80: items[s], 77: v, 62: 1 }), G.pick(s, v)));
      const add = (v - 1) * m[s] + (s === 0 ? 1 : 0); if (add) lane.push(inG(o(1817, 52.2, row + 1500 + 30 * (s * 8 + v), { 80: NUM_ITEM, 77: add, 62: 1 }), G.pick(s, v))); }
    for (let v = 1; v <= K; v++) { lane.push(o(1811, 57.5, row + 30 * (s * 8 + v), { 80: items[s], 77: v, 51: G.door(s, v), 56: 1, 88: 0 }));
      lane.push(o(1811, 57.7, row + 30 * (s * 8 + v), { 80: items[s], 77: v, 51: G.room(s, v), 56: 1, 88: 0 })); }
  });
  // every trigger of a room in its room group
  let tagged = 0;
  for (const q of L.objects) { if (!isTrig(q)) continue; const sp = B.spans.find(s => q.x >= s.x0 + sh && q.x <= s.x1 + sh); if (sp) { inG(q, G.room(sp.k, sp.v + 1)); tagged++; } }
  const endX = L.objects.reduce((m, q) => isTrig(q) ? m : Math.max(m, q.x), -Infinity);   // no spread: 160k+ objects overflow the stack
  lane.push(...LP.ends({ x: endX - 150, slots: B.slots, items, number: NUM_ITEM, row: 1800 }, G));
  // the sign: TOWER NUMBER n, in the opening view of the room the run starts in
  for (const R of B.rooms[0]) lane.push(...LP.sign({ x: R.entry.x + sh + 330, y: 255, number: NUM_ITEM, scale: 0.6, dx: 170 }));   // in each first room's opening view
  L.objects.push(...lane);
  console.log(`pick lane: ${lane.length} objects, ${tagged} room triggers in their room groups, game over ${overG ? "re-rolls (over group " + overG + ")" : "NOT hooked (no lives over group found)"}`);
  // every layout in the sim, composed per room
  const codes = []; const rec2 = (n, a) => { if (n === B.F) { codes.push(a); return; } for (let v = 1; v <= B.K; v++) rec2(n + 1, a.concat([v])); }; rec2(0, []);
  const routes = {}; let bad = 0;
  const itemsOf = c => { const it = {}; c.forEach((v, s) => { it[items[s]] = v; }); it[NUM_ITEM] = LP.number(B.slots, c); return it; }, got = {};
  const tell = (c, r) => { got[c.join("-")] = r; if (r.dead) bad++;
    console.log(`  tower ${LP.number(B.slots, c)} (${c.join("-")}): ${r.dead ? "DIES " + (r.why || "") + " at x " + r.at : "clears, " + r.secs.toFixed(1) + " s"}`); };
  // first here, until every room has its presses at its new x (1-1-.., 2-2-.., ...), then the rest in parallel
  const same = codes.filter(c => c.every(v => v === c[0])), rest = codes.filter(c => !same.includes(c)), jobs = +arg("jobs", 3);
  for (const c of same) tell(c, compose(B, L.objects, L.header, c, itemsOf(c)));
  if (jobs > 1 && B.rooms.every(row => row.every(R => R.fix))) await composeAll(B, L.objects, L.header, rest, itemsOf, jobs, tell);
  else for (const c of rest) tell(c, compose(B, L.objects, L.header, c, itemsOf(c)));
  for (const c of codes) routes[c.join("-")] = got[c.join("-")].ev;
  // sim rooms moved by lives' lane: compose() reads R.entry / R.dx from the pre-lives build
  if (!argv.includes("--check")) {
    writeGdlvl(OUT, R.rec, L);
    fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".routes.json"), JSON.stringify({ items, number: NUM_ITEM, slots: B.slots, routes }));
    // the viewer's route: the tower the sim rolls with no seed given (the viewer's draw), so its replay clears
    const it0 = GD.run(GD.makeWorld(L.objects, L.header), []).end.it || {}, c0 = items.map(i => it0[i]).join("-");
    fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: routes[c0] || routes[codes[0].join("-")], from: "tools/towervariants.js", code: c0 }));
    console.log(`the viewer rolls tower ${it0[NUM_ITEM]} (${c0}): its route is <out>.planned.json`);
    console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${L.objects.length} objects; ${codes.length - bad} of ${codes.length} layouts clear in the sim`);
  }
  if (!argv.includes("--no-lives")) bad += session(B, L, items, routes);
  process.exit(bad ? 1 : 0);
}

// a session in the sim (GD draws a new random on every attempt): attempt 1 rolls a tower and dies past the checkpoint; the
// respawns must land in the SAME tower's rooms; dying until the lives run out, the attempt after the game over rolls again
function session(B, L, items, routes) {
  const LV = require("../lib/lives.js"), keep = LV.persistentItems(L.objects);
  let carry = {}, bad = 0, first = null, cpX = Math.round(B.hallAt[1].x + B.sh);
  for (let k = 1; k <= 9; k++) {
    const w = GD.makeWorld(L.objects, L.header); w.itemStart = Object.assign({}, carry); w.rseed = 1000 + 7 * k;
    const code0 = items.map(i => carry[i] || 0);
    // a fresh roll: play the rolled tower's route until 1 s after the checkpoint; a respawn: no presses (dies in the room)
    let ev = [];
    if (!carry[LV.ITEMS.C]) { const probe = GD.run(w, []), it = probe.end.it || {};
      const code = items.map(i => it[i]); ev = (routes[code.join("-")] || []);
      const r0 = GD.run(w, ev), cpT = r0.path.findIndex(s => GD.worldXY(s)[0] >= cpX);
      ev = ev.filter(e => e.tick < cpT + 240); }
    const r = GD.run(w, ev), it = r.end.it || {}, code = items.map(i => it[i]);
    const rooms = B.rooms.map((row, s) => row.findIndex(R => r.path.some(p => Math.abs(GD.worldXY(p)[0] - R.entry.x - B.sh) < 1)) + 1);
    const ok = code.every(v => v >= 1) && rooms.every((v, s) => !v || v === code[s]);
    if (!first) first = code.join("-");
    console.log(`  session attempt ${k}: lives ${it[LV.ITEMS.L] || 0}, tower ${it[NUM_ITEM]} (${code.join("-")})${code0.join("-") === code.join("-") ? " kept" : " rolled"}, rooms entered ${rooms.join("-")}, ${r.dead ? "dies x " + Math.round(GD.worldXY(r.path[r.path.length - 1])[0]) : "clears"}${ok ? "" : "  !! WRONG ROOM"}`);
    if (!ok) bad++;
    const next = {}; for (const i of keep) if (it[i]) next[i] = it[i]; carry = next;
  }
  return bad;
}
module.exports = { build, compose };
const WT = require("worker_threads");
if (!WT.isMainThread && WT.workerData && WT.workerData.towervariants) {
  const D = WT.workerData;
  WT.parentPort.on("message", ({ c, items }) => WT.parentPort.postMessage({ c, r: compose(D.B, D.objects, D.header, c, items) }));
  WT.parentPort.postMessage({});
} else if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
