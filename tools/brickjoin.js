// node tools/brickjoin.js [--n 30] [--seed 1] [--pair <idA> <idB>] [--modes] [--out file.json] [--write]
//   Joins two of OUR structures (tools/structures.js, checked ok in knowledge/structures.json) into one small level, twice:
//     direct    -- B right after A, a stack of B's mode portals at the seam (the old lego_join way, LEGO.md "Joining");
//     connector -- a connector between them made from the seam contract (A's exit mode / row, B's entry mode / row):
//                  same mode on the ground: a short run (a drop is free); same flying mode: a corridor that ramps from A's
//                  exit row to B's entry row; mode change: a quiet run-up, ONE portal of B's mode at A's exit row in a gate
//                  (blocks over the rest of the height, so the portal can't be skipped), a quiet run-out (Evgeni 2026-11-25:
//                  "a small corridor with a proper portal, or just have mode ready").
//   Each join is solved (GD.solveAny) and checked: clear, a secret way (the route more than 2.5 blocks off the two bricks' own
//   routes for a block or more, or B played in the wrong mode), broken (where it dies). Results print one line per join as
//   it finishes and append to local/brickjoin/results.jsonl (peek at any time); --write puts the summary in
//   knowledge/brickjoin.json. --modes: pairs only across a mode change. LEGO.md "Connectors between our bricks".
//   Everything here is our own vocabulary (no RobTop layouts), so it runs in the cloud and in git.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B = 30;
const { GD } = require("./io.js");
const ST = require("./structures.js");

const MODE_PORTAL = { ship: "ship portal", ball: "ball portal", ufo: "ufo portal", wave: "wave portal", robot: "robot portal", spider: "spider portal", swing: "swing portal", cube: "cube portal" };
const LEADIN = { cube: 6, ship: 8, wave: 4, robot: 4, ufo: 4, ball: 5, spider: 5, swing: 6 };
const FLYING = new Set(["ship", "wave", "ufo", "swing"]);
const START = 8, QUIET = 4;   // QUIET: columns of calm on each side of a connector's portal (~0.4 s at 1x)
const r1 = v => Math.round(v * 10) / 10;
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// the bricks: library structures that passed their check, plain 1x, normal gravity in and out, with a solved picture path
function pool() {
  const db = ST.load().structures || {};
  return Object.values(db).filter(r => r && r.ok && r.pic && r.pic.path && r.pic.path.length > 3 && ST.byId(r.id) &&
    r.needs.grav === 1 && r.leaves.grav === 1 && !r.needs.mini && !r.leaves.mini && (r.needs.speed || "1x") === "1x" && (r.leaves.speed || "1x") === "1x")
    .map(r => { const s0 = r.pic.x0 + 60, s1 = s0 + r.width * B, P = r.pic.path;
      const at = x => { let q = P[0]; for (const p of P) { if (p[0] > x) break; q = p; } return q; };
      const rowOf = y => Math.max(0, Math.round((y - 15) / B));
      // own route relative to the brick's first column (units), and the rows the player enters and leaves on
      const own = P.map(p => [p[0] - s0, p[1]]).filter(p => p[0] >= -30 && p[0] <= r.width * B + 30);
      const exitP = at(s1 - 1);
      return { id: r.id, mode: r.needs.mode, out: r.leaves.mode, w: r.width, presses: r.presses || 0, entryRow: rowOf(at(s0)[1]), exitRow: rowOf(exitP[1]),
        exitGround: !FLYING.has(r.leaves.mode) && Math.abs(((exitP[1] - 15) / B) - Math.round((exitP[1] - 15) / B)) < 0.15, own, st: ST.byId(r.id), args: r.args };
    });
}

// a brick's spec objects placed at column c
function place(b, c) {
  const r = b.st.build(Object.assign({}, b.st.args, b.args || {}));
  return r.objects.map(e => e[0] === "pattern" ? ["pattern", e[1], c + e[2], e[3], e[4]] : [e[0], c + e[1], e[2], e[3]]);
}

// the connector between A (left) and B (right) from the seam contract -> { objects (columns from 0), width, kind }
function connector(A, Bk) {
  const ra = A.exitRow, rb = Bk.entryRow, o = [];
  if (A.out === Bk.mode) {
    if (!FLYING.has(A.out)) {
      // on the ground: a drop is free; a rise of 1-2 rows gets one step, more gets a step every 3 columns
      if (rb <= ra) return { objects: [], width: 3, kind: "run" };
      let c = 1; for (let r = Math.max(1, ra + 1); r <= rb; r += 2, c += 3) for (let k = 0; k < 3; k++) for (let y = 0; y < Math.min(r, rb); y++) o.push(["block", c + k, y]);
      return { objects: o, width: c + 2, kind: "steps" };
    }
    // flying: a corridor of 5 open rows (2 under, 2 over the path) that moves one row a column from ra to rb, flat at both ends
    const n = Math.max(6, Math.abs(rb - ra) + 4), lead = Math.floor((n - Math.abs(rb - ra)) / 2), d = Math.sign(rb - ra);
    for (let c = 0; c < n; c++) {
      const row = ra + d * Math.min(Math.abs(rb - ra), Math.max(0, c - lead));
      for (let y = 0; y < row - 2; y++) o.push(["block", c, y]);
      for (let y = row + 3; y < Math.max(row + 4, 11); y++) o.push(["block", c, y]);
    }
    return { objects: o, width: n, kind: rb === ra ? "corridor" : "ramp" };
  }
  // mode change: quiet run-up at A's exit row, one portal of B's mode in a gate, quiet run-out
  const p = FLYING.has(A.out) ? Math.max(1, ra) : ra + 1;   // the portal covers rows p-1..p+1: a cube runs into it on its floor
  if (!FLYING.has(A.out) && ra > 0) for (let c = 0; c <= QUIET; c++) for (let y = 0; y < ra; y++) o.push(["block", c, y]);   // the floor goes on at A's exit height
  o.push([MODE_PORTAL[Bk.mode], QUIET, p]);
  const top = Math.max(14, p + 8);   // the gate is taller than the band, so nothing flies over it
  for (let y = 0; y < top; y++) if (y < p - 1 || y > p + 1) o.push(["block", QUIET, y]);
  // a flying exit keeps its band for the run-up: a floor two under and a roof two over the portal (so it can't go round)
  if (FLYING.has(A.out)) for (let c = 0; c < QUIET; c++) { for (let y = 0; y < p - 2; y++) o.push(["block", c, y]); for (let y = p + 3; y < top; y++) o.push(["block", c, y]); }
  return { objects: o, width: QUIET * 2 + 1, kind: "gate", portalCol: QUIET, portalRow: p };
}

// the join as a spec: lead-in in A's mode, A, (connector | direct seam), B, run-out back to the cube
function spec(A, Bk, how) {
  const objs = []; let col = START;
  if (A.mode !== "cube") { objs.push([MODE_PORTAL[A.mode], col, 1]); col += 1; }
  col += A.mode !== "cube" ? LEADIN[A.mode] : 4;
  const a0 = col; objs.push(...place(A, a0)); col = a0 + A.w;
  let conn = null;
  if (how === "connector") { conn = connector(A, Bk); for (const e of conn.objects) objs.push([e[0], col + e[1], e[2], e[3]]); col += conn.width; }
  else { if (A.out !== Bk.mode) for (const r of [1, 4, 7]) objs.push([MODE_PORTAL[Bk.mode], col, r]); col += 1; }
  const b0 = col; objs.push(...place(Bk, b0)); let end = b0 + Bk.w;
  if (Bk.out !== "cube") { const ex = end + 4; for (const rr of [1, 4, 7]) objs.push(["cube portal", ex, rr]); objs.push(["block", ex, 9]); end = ex + 1; }
  objs.push(["block", end + 10, 0]);
  return { spec: { name: `brickjoin ${A.id}+${Bk.id}`, speed: "1x", style: "classic", indicators: false, signature: false, objects: objs }, a0, b0, seam: a0 + A.w, conn };
}

// the bricks' own route height at x (units), or null on the connector (any route is fine there)
function ownY(A, Bk, J, x) {
  const pick = x < J.seam * B ? [A, J.a0] : x >= J.b0 * B ? [Bk, J.b0] : null; if (!pick) return null;
  const rx = x - pick[1] * B, P = pick[0].own; if (!P.length || rx > P[P.length - 1][0] + 30) return null;
  let q = P[0]; for (const p of P) { if (p[0] > rx) break; q = p; } return q[1];
}

function check(A, Bk, how) {
  const { build } = require("./make.js");
  const J = spec(A, Bk, how), t0 = Date.now();
  const res = { a: A.id, b: Bk.id, how, modes: A.out + ">" + Bk.mode, modeChange: A.out !== Bk.mode, dRow: Bk.entryRow - A.exitRow, kind: J.conn ? J.conn.kind : "direct" };
  let level; try { level = build(J.spec, J.spec.name).level; } catch (e) { return Object.assign(res, { ok: false, why: "build: " + e.message, ms: Date.now() - t0 }); }
  const w = GD.makeWorld(level.objects, level.header);
  let r = null; try { r = GD.solveAny(w, { maxStates: 1500000 }); } catch (e) { r = { ok: false, why: e.message }; }
  res.ms = Date.now() - t0;
  if (!r || !r.ok) { const dx = r && r.dieAt ? r.dieAt.x : null; return Object.assign(res, { ok: false, why: (r && r.why) || "no clear", dieAt: dx == null ? null : r1(dx / B - J.seam) }); }
  const run = GD.run(w, r.events);
  let from = null, offMax = 0, offAt = null, wrongMode = 0;
  const bx0 = J.b0 * B, bx1 = (J.b0 + Bk.w) * B;
  for (const s of run.path) {
    const x = GD.progressX ? GD.progressX(s) : s.x;
    if (x >= bx0 + 30 && x < bx1 - 30 && s.mode !== Bk.mode) wrongMode++;
    const oy = ownY(A, Bk, J, x); if (oy == null) { from = null; continue; }
    if (Math.abs(s.y - oy) > 2.5 * B) { if (from == null) from = x; if (x - from > offMax) { offMax = x - from; offAt = r1(from / B - J.b0); } } else from = null;
  }
  res.ok = true; res.presses = r.events.filter(e => e.type === "press").length; res.own = A.presses + Bk.presses;
  res.offBlocks = r1(offMax / B); res.offAt = offAt; res.wrongMode = wrongMode > 0;
  // a secret way: flown above or below every structure around it for 0.4 s+ (tools/outside.js, the same rule the levels get),
  // inside A, the seam or B; or B played in another mode (its portal skipped). offBlocks (drift from the bricks' own saved
  // routes) is kept as information only: a 5-row tunnel has room for another line that is not a skip.
  const O = require("./outside.js").outside(level.objects, level.header, r.events, { path: run.path });
  res.around = O.stretches.filter(t => t.block1 >= J.a0 && t.block0 <= J.b0 + Bk.w).map(t => `${t.side} ${t.mode} ${r1(t.block0 - J.seam)}..${r1(t.block1 - J.seam)}`);
  res.secret = res.around.length > 0 || res.wrongMode;
  return res;
}

function fitsGrav(A, Bk) { return true; }
function pairs(P, n, seed, modes) {
  const R = rng(seed), out = [], seen = new Set();
  for (let k = 0; out.length < n && k < n * 400; k++) {
    const A = P[Math.floor(R() * P.length)], Bk = P[Math.floor(R() * P.length)];
    if (A === Bk || A.id.split("~")[0] === Bk.id.split("~")[0]) continue;
    if (modes && A.out === Bk.mode) continue;
    // half the pairs across a mode change, the rest in one mode (cube pieces are most of the library)
    if (!modes && (out.length % 2 === 0) !== (A.out !== Bk.mode)) continue;
    const key = A.id + "+" + Bk.id; if (seen.has(key)) continue; seen.add(key); out.push([A, Bk]);
  }
  return out;
}

if (require.main === module) {
  const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
  const P = pool(), byId = Object.fromEntries(P.map(p => [p.id, p]));
  const list = argv.includes("--pair") ? [[byId[argv[argv.indexOf("--pair") + 1]], byId[argv[argv.indexOf("--pair") + 2]]]] : pairs(P, +opt("n", 30), +opt("seed", 1), argv.includes("--modes"));
  const dir = path.join(ROOT, "local", "brickjoin"); fs.mkdirSync(dir, { recursive: true });
  const log = path.join(dir, "results.jsonl"), rows = [];
  console.log(`${P.length} bricks in the pool, ${list.length} pairs, partial results -> ${path.relative(ROOT, log)}`);
  const tally = { direct: { clean: 0, secret: 0, broken: 0 }, connector: { clean: 0, secret: 0, broken: 0 } };
  for (const [a, b] of list) {
    if (!a || !b) { console.log("no such brick"); continue; }
    for (const how of ["direct", "connector"]) {
      const res = check(a, b, how); rows.push(res);
      const k = !res.ok ? "broken" : res.secret ? "secret" : "clean"; tally[how][k]++;
      fs.appendFileSync(log, JSON.stringify(Object.assign({ at: new Date().toISOString() }, res)) + "\n");
      console.log(`${k.padEnd(6)} ${how.padEnd(9)} ${res.modes.padEnd(12)} ${(a.id + " + " + b.id).padEnd(50)} ${res.kind.padEnd(8)} ${res.ok ? `presses ${res.presses} (own ${res.own})${res.secret ? `${res.around.length ? ", around: " + res.around.join("; ") : ""}${res.wrongMode ? ", B in the wrong mode" : ""}` : ""}, drift ${res.offBlocks} bl` : `dies ${res.dieAt} bl from seam: ${res.why}`}  ${res.ms} ms`);
    }
    const n = rows.length / 2;
    console.log(`  so far ${n}/${list.length}: direct ${tally.direct.clean} clean / ${tally.direct.secret} secret / ${tally.direct.broken} broken; connector ${tally.connector.clean} / ${tally.connector.secret} / ${tally.connector.broken}`);
  }
  const pct = (how, k) => Math.round(tally[how][k] / Math.max(1, rows.length / 2) * 100);
  const by = how => { const R = rows.filter(r => r.how === how), g = f => { const S = R.filter(f); return { n: S.length, clean: Math.round(S.filter(r => r.ok && !r.secret).length / Math.max(1, S.length) * 100) }; };
    return { clean: pct(how, "clean"), secret: pct(how, "secret"), broken: pct(how, "broken"), sameMode: g(r => !r.modeChange), modeChange: g(r => r.modeChange) }; };
  const sum = { made: new Date().toISOString().slice(0, 10), physics: require("./solutions.js").physicsCommit(), pairs: rows.length / 2, seed: +opt("seed", 1),
    direct: by("direct"), connector: by("connector"),
    causes: rows.reduce((m, r) => { const k = r.how + " " + (!r.ok ? "broken: " + String(r.why).split(/[:(@]/)[0].trim() : r.secret ? (r.wrongMode ? "secret: wrong mode" : "secret: around the structures") : "clean"); m[k] = (m[k] || 0) + 1; return m; }, {}),
    rows: rows.map(r => ({ a: r.a, b: r.b, how: r.how, modes: r.modes, kind: r.kind, ok: r.ok, secret: !!r.secret, dRow: r.dRow, dieAt: r.dieAt, why: r.why })) };
  if (argv.includes("--write")) fs.writeFileSync(path.join(ROOT, "knowledge", "brickjoin.json"), JSON.stringify(sum, null, 1));
  if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify(sum, null, 1));
  console.log(JSON.stringify(sum.causes));
  console.log(`\n${sum.pairs} pairs. direct: ${sum.direct.clean}% clean, ${sum.direct.secret}% secret, ${sum.direct.broken}% broken. connector: ${sum.connector.clean}% clean, ${sum.connector.secret}% secret, ${sum.connector.broken}% broken`);
  console.log(`  same mode: direct ${sum.direct.sameMode.clean}% of ${sum.direct.sameMode.n}, connector ${sum.connector.sameMode.clean}%; mode change: direct ${sum.direct.modeChange.clean}% of ${sum.direct.modeChange.n}, connector ${sum.connector.modeChange.clean}%`);
}
module.exports = { pool, connector, spec, check, pairs };
