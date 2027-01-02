// node tests/flyphrases.js -- tools/flyphrases.js: a flying piece cut into phrases (never the same idea twice running, every column
// covered) and the structures the flight goes round (no row of them comes nearer the flight than the air asked for, each stands on its
// wall, never loose in the air).
"use strict";
const FP = require("../tools/flyphrases.js"), SG = require("../tools/sectiongen.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const rng = SG.rng || (seed => { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.int = (x, y) => x + Math.floor(f() * (y - x + 1)); return f; });
const menu = [{ k: "a", w: [18, 26] }, { k: "b", w: [18, 26] }, { k: "c", w: [10, 14], first: false }];
{ let twice = 0, holes = 0, first = 0; for (let s = 1; s <= 200; s++) { const W = 40 + s % 80, P = FP.cut(rng(s), W, menu); if (P[0].a !== 0 || P[P.length - 1].b !== W || P.some((p, i) => i && p.a !== P[i - 1].b)) holes++; if (P.some((p, i) => i && p.k === P[i - 1].k)) twice++; if (P[0].k === "c") first++; }
  ok(!holes, "200 cuts cover every column"); ok(!twice, "never the same idea twice running"); ok(!first, "an idea marked first: false never opens"); }
// a flight that swings over 20 rows, a flat floor at row 1 and a roof at row 19
{ const W = 80, H = 20, path = []; for (let x = 0; x < W; x += 0.05) path.push([x, 300 + 150 * Math.sin(x / 5)]);
  let near = 0, loose = 0, n = 0; const kinds = new Set();
  for (const shape of Object.keys(FP.SHAPES)) for (let s = 1; s <= 5; s++) { const G = Array.from({ length: H }, (_, r) => Array(W).fill(r === 0 || r === H - 1 ? "#" : "."));
    const spots = FP.turnsOf(path, 1.5).map(t => ({ c: t.c, up: t.up, shape })), out = FP.structures({ R: rng(s), G, W, H, floor: () => 1, roof: () => H - 1, env: path, air: 1.5, from: 4, to: W - 4, spots, gapC: 3 }); n += out.length; for (const q of out) kinds.add(q.shape);
    for (const [x, y] of path) { const c = Math.floor(x), r = Math.floor(y / 30); for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) { const row = G[H - 1 - r - j]; if (row && row[c + k] && row[c + k] !== ".") near++; } }
    // every solid cell joins on to the floor or the roof through solid cells
    const seen = G.map(l => l.map(() => 0)), st = []; for (let c = 0; c < W; c++) st.push([0, c], [H - 1, c]); while (st.length) { const [r, c] = st.pop(); if (r < 0 || r >= H || c < 0 || c >= W || seen[r][c] || G[r][c] === ".") continue; seen[r][c] = 1; st.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]); }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (G[r][c] !== "." && !seen[r][c]) loose++; }
  ok(n > 40, `${n} structures placed, shapes ${[...kinds].join(", ")}`); ok(!near, "none stands within a block of the flight"); ok(!loose, "none hangs loose in the air"); }
// the way in: a flying piece starts at the row it is asked for, up to row 9, and never on GD's ground (row 0: its floor's hidden saws
// stood in the run-up, so every piece asked in at 0 died before its portal; the swing and wave stopped at row 5, so a join went down to them)
{ const PR = require("../lib/planreplay.js"), { GD } = require("../tools/io.js"), SJ = require("../lib/scenejoin.js"), wrong = [];
  for (const type of ["smoothswing", "smoothship", "motifwave"]) for (const [ask, want] of [[0, 1], [5, 5], [8, 8]]) {
    const z = SG.make(type, { cols: 50, seed: 1 + ask, tier: "normal", bpm: 145, entry: ask }), p = PR.replay(z, { GD, SJ }), q = p && p.path && p.path.find(q => q[0] >= 1);
    if (!p || !p.ok || !q || Math.abs(q[1] - want) > 0.6) wrong.push(`${type} asked ${ask}: ${q ? "in at " + q[1].toFixed(1) : "no way in"}, ${p && p.ok ? "clears" : "dies"}`); }
  ok(!wrong.length, "each starts where it is asked and clears" + (wrong.length ? ": " + wrong.join("; ") : "")); }
// seeds are different waves, and the presses sit on the song's half beats (the ones between, after a slide) when the beat comes in columns (typebuild's way: read as nothing,
// every wave in a built level was pressed at 120 a minute, 2026-12-23)
{ const maps = new Set(), bc = 311.58 / 30 * 60 / 138, off = [];
  for (let seed = 1; seed <= 8; seed++) { const z = SG.make("motifwave", { cols: 70, seed, tier: "normal", beatCols: bc, verify: false }); maps.add(z.map.join());
    if (!/[0-4]/.test(z.map.join(""))) for (const p of z.presses) if (Math.abs(p[0] / (bc / 4) - Math.round(p[0] / (bc / 4))) > 0.1) off.push(seed); }
  // no notch cut into a peak or a roof (GDLM 130 at 37 s, 2026-12-23: 95 of them in 36 waves before)
  const { pits } = require("../tools/wavemotif.js"); ok(JSON.stringify(pits(["######", "#/..\\#", "......"])) === "[[2,1,2]]", "a notch between two slopes is found");
  const n = [...maps].reduce((s, m) => s + pits(m.split(",").reverse()).length, 0); ok(n <= 2, `notches in ${maps.size} waves: ${n}`);
  // phrases that come back, the same way from the same height, and a faster stretch that lasts (Evgeni 2026-12-23: "similar gameplays reappears"; "the switch up between speeds ... too short")
  let same = 0, slid = 0, short = []; for (let seed = 1; seed <= 16; seed++) { const z = SG.make("motifwave", { cols: 80, seed, tier: "normal", bpm: 145, verify: false }); if (z.phrases.some(q => q.same)) same++; if (z.motifs.includes("slide")) slid++;
    const row = z.map.find(l => /2/.test(l)), a = z.map.map(l => l.indexOf("2")).find(k => k >= 0), b = z.map.map(l => l.indexOf("1")).find(k => k >= 0); if (row && (b - a) / (1.243 * 311.58 / 30) < 1.9) short.push(seed); }
  ok(same >= 10, `a phrase comes back in ${same} of 16 waves`); ok(slid <= 8, `a slide in ${slid} of 16 waves`); ok(!short.length, "a faster stretch lasts 1.9 s at least" + (short.length ? `: seeds ${short}` : ""));
  ok(maps.size >= 6, `8 wave seeds, ${maps.size} different waves`); ok(!off.length, "beatCols: wave presses on the half beats" + (off.length ? `, off in seeds ${[...new Set(off)]}` : "")); }
// ship and swing (2026-12-23): a phrase that comes back is flown like its first one (tools/flyphrases.js echo), a mini or faster stretch
// lasts 2.4 s, no gravity portal unless asked for
{ const X = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502 };
  { const again = FP.cut(rng(3), 160, menu, { again: 1 }); ok(again.some(p => p.same != null && again[p.same].k === p.k && again[p.same].b - again[p.same].a === p.b - p.a), "cut with `again`: an idea comes back, as wide as the first time"); }
  for (const type of ["smoothship", "smoothswing"]) { let back = 0, off = 0, n = 0, short = [], grav = 0;
    for (let seed = 1; seed <= 10; seed++) { const z = SG.make(type, { cols: 100, seed, tier: "normal", bpm: 145, verify: false }), q = [...String(z.phrases).matchAll(/~([\d.]+)/g)].map(m => +m[1]); if (q.length) back++; for (const v of q) { off += v; n++; }
      if (/[GN]/.test(z.map.join(""))) grav++;
      for (let i = 0; i + 1 < z.gates.length; i += 2) { const a = z.gates[i], b = z.gates[i + 1], rate = X[a.speed] || 1; if ((b.c - a.c) / (rate * 311.58 / 30) < 2.1) short.push(`${seed}: ${((b.c - a.c) / (rate * 311.58 / 30)).toFixed(1)} s`); } }
    ok(back >= 6, `${type}: a phrase comes back in ${back} of 10 pieces`); ok(off / n < (type === "smoothswing" ? 0.85 : 0.75), // (a swing flips half as often since 2027-01-02, so it follows its first line less finely)
       `${type}: flown ${(off / n).toFixed(2)} rows away from its first one`);
    ok(!short.length, `${type}: a mini or faster stretch lasts 2.1 s at least` + (short.length ? `, not in ${short}` : "")); ok(!grav, `${type}: no gravity portal inside`); } }
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
