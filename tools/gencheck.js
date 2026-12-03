// node tools/gencheck.js [type ...] [--seeds 8] [--seed S (first seed: one piece the page showed)] [--from s (song start)] [--cols 40] [--tier normal] [--hf 2] [--bpm 120] [--verified] [--song <key>] [--write]
// Runs AS THE PAGE DOES by default (2026-11-28: a 68-piece sweep found 0 deaths while Evgeni saw cube / stairpath pieces die
// on the catalogue: node replays each plan and re-makes a dying piece from the next seed, the page has no replay and keeps
// the first try). --verified = the node way (what typebuild gets).
//   -- the AI's own critic of the section generators: every type over many seeds, its problems found without Evgeni
//
// Evgeni (2026-11-28, after finding unneeded spider clicks, a path drawn through saws, wave corridors you can slide along
// and orb pieces ending on a deadly floor by eye): "i want to be able and catch those stuff somehow by the AI, not just by
// me". Each generated piece (tools/sectiongen.js, presses-first) is built inside its join like tools/layoutcheck.js
// planCheck and its PLANNED presses are replayed in real physics. Checks (a flag = the generator's bug, not the seed's):
//   dies      the planned presses die in real physics (the plan is not "solved by design")
//   unforced  a planned click (or hold), or two neighbouring ones (a flip and its flip back), can be left out and the
//             piece still clears: no hazard forces it
//   lazy      the piece clears with no press at all, or with the button held the whole way (skipped gameplay)
//   slideable flying: no press or held gets over 60% through before dying (most of it can be slid along floor / ceiling)
//   noplan    the generator returned no planned presses at all (a failed generation)
//   loose     insane up, taps: over LOOSE of the taps moved ~70 ms early or late still clear (free clicks)
//   tight     a planned click's player window is under the tier's floor (TIGHT ms below)
//   slide     flying modes: share of the section's ticks spent touching the floor or ceiling (sliding) over SLIDE
//   low       a piece of 12+ rows whose route spans under 35% of them (hugs the ground or the ceiling)
//   into      a spike tip against a block or another spike's tip (^ under # or v, v over #): as tools/decogeom.js INTO / WEDGED
//   slowcube  cube taps: presses a second over the piece under the tier's floor (sectiongen CUBE_CPS; the mains' cube pieces run 1.35-1.65)
//   gravrepeat a gravity portal the plan takes that sets the gravity it already has (tools/gravrepeat.js; Evgeni 2026-11-30)
//   bareride  flying: the path slides 2+ columns on GD's bare ground or the band's invisible roof (no structure; g076)
//   heldride  cube taps, hard tiers up: a hold begun at any column rides 3+ planned taps (easy / normal: allowed, the held rhythm)
//   cliff     cube / robot: a planned jump off a platform's edge with no hazard on the lip (a free cliff jump)
//   sunk      the route's mean height sits in the lowest 35% of the piece's rows (Evgeni on 1890c: "still bit too low on the screen")
//   outside   the replayed route goes around the structures (tools/outside.js outsideMap) over 10% of the time
//   short     the generator's own drawn path stops before the piece's end (shown as a failed generation on the page)
//   empty     the gameplay stops early: a stretch with no press over max(24 cols, 20% of the piece), the end counting
//   ambig     ball / spider: a thin ledge floating in the middle that the route plays on one face with no hazard on the
//             other (floor or ceiling? unclear)
//   portalgap ball / spider: the clicks around a gravity portal are over 1.8x the piece's usual gap apart (a portal took a click's place)
//   openwave   a wave piece mostly open space, too roomy for its tier or hardly lined (RobTop's mains, wave_study.json)
//   smallspike a small spike (the squished third of a triple) floating or not next to a full spike
//   triple    cube / robot up to hard (GDLM 86, 2026-11-29): three full floor spikes in a row (make() squishes the third to a small one)
//   nobigflip ball / spider: 5+ flips, none of 6 rows or more
//   portalclicks a portal piece with fewer clicks than the plain ball at the same seed (a portal took a click)
//   offmap    the generator's own drawn path leaves the map's rows
//   drawn     the generator's own drawn path is over half a row off the real replay
//   shortflip ball / spider: over 60% of the flips move under 3 rows
//   flipmix   ball / spider: 6+ flips with under 15% short ones (< 3 rows) or a median of 5+ rows (no small movements)
//   longflip  spider: a teleport over 80% of the height (a difficulty spike)
//   burst     tap modes (ufo, cube, robot, ball, spider): two planned taps closer than the tier's BURST ms press to press
//             (Evgeni 2026-11-28 on a ufo plan's 3 taps 33 ms apart: "humans cant do such adjustant clicks")
//   pass      a portal the plan takes that a player can fly / jump past (tools/portalpass.js: the plan's inputs moved or
//             dropped, or a hold / let-go, miss it and live on): a skipped mode or gravity change
//   sawcut    a big saw with a block, slope or saw beside, over or under it (cut into a platform or another saw)
//   busy      wave: more inputs a second than the fly piece at its tier (3 at normal; tools/gencps.js)
//   end       the last 3 columns of the route pass within a block of a hazard (an ending that lands on death)
// Prints a line per type (share of seeds with each flag, worst example: seed + column) and, with --write,
// knowledge/gencheck.json (the catalogue shows it under each generator). Measured: ~1-3 s a piece (most of it the
// unforced test, one replay per press).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), OU = require("./outside.js");
const { GD } = require("./io.js"), { build } = require("./make.js");
const LOOSE = 0.3;   // from insane up: the share of taps moved ~70 ms that may still clear (a guess; rated Insane levels to be measured)
const TIGHT = { easy: 90, normal: 65, hard: 50, harder: 40, insane: 35, extreme: 30 };   // ms: a guess from DIFFICULTY.md's tier ladder
const BURST = { easy: 250, normal: 200, hard: 150, harder: 120, insane: 100, extreme: 90 };   // ms press to press (a person taps ~6-7 a second)
const SLIDE = 0.35, SLIDEOK = 0.6;
const FLY = new Set(["ship", "wave", "ufo", "swing"]);
const HAZ = /[\^vosqijmn]/;

function quiet(f) { const log = console.log, warn = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = log; console.warn = warn; } }

// thin floating ledges played on one face with no hazard on the other (with no route: on neither face), by first column (gencheck "ambig")
function ambigLedges(map, touch = null) {   // touch: [[col, row]] where the route sits on something (row = the player's row)
  const H = map.length, W = map[0].length, cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : map[H - 1 - r][c], seen = new Set(), out = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { if (cell(c, r) !== "#" || seen.has(c + "," + r)) continue;
    const q = [[c, r]], comp = []; seen.add(c + "," + r);
    while (q.length) { const [x, y] = q.pop(); comp.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + "," + ny;
        if (!seen.has(k) && nx >= 0 && nx < W && ny >= 0 && ny < H && "#/\\7r".includes(cell(nx, ny))) { seen.add(k); q.push([nx, ny]); } } }
    const ys = comp.map(p => p[1]), xs = comp.map(p => p[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (y0 === 0 || y1 === H - 1 || x0 === 0 || x1 === W - 1 || y1 - y0 > 1 || x1 - x0 < 2) continue;
    const HZ = "^vojnim", top = [], bot = []; for (let x = x0; x <= x1; x++) { top.push(HZ.includes(cell(x, y1 + 1))); bot.push(HZ.includes(cell(x, y0 - 1))); }
    if (!touch) { if (!top.some(Boolean) && !bot.some(Boolean)) out.push(x0); continue; }
    // the face the route plays: rolled on top (the player's row just over it) or under (just under it); the cue goes on the other
    const on = touch.filter(([x, y]) => x >= x0 - 0.5 && x <= x1 + 1.5), onTop = on.some(([, y]) => Math.round(y) === y1 + 1), under = on.some(([, y]) => Math.round(y) === y0 - 1);
    if (onTop && !under && !bot.some(Boolean)) out.push(x0); else if (under && !onTop && !top.some(Boolean)) out.push(x0); }
  return out;
}
function checkPiece(z, tier, stats) {   // stats: an object filled with the piece's numbers (tools/genstudy.js)
  const S = LC.specOf(z), level = quiet(() => build(S.spec, "gencheck:" + z.key, {}).level);
  const w = GD.makeWorld(level.objects, level.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx);
  const acts = z.ticks ? z.ticks.map(t => [{ tick: T0 + t, type: "press" }, { tick: T0 + t + 1, type: "release" }]) : z.presses.map(q => Array.isArray(q) ? [{ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }]
    : [{ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" }]);
  const evOf = (skip, skip2 = -1) => acts.filter((a, i) => i !== skip && i !== skip2).flat().sort((a, b) => a.tick - b.tick);
  const W = z.map[0].length, H = z.map.length, ev = evOf(-1), r = GD.run(w, ev), col = s => GD.worldXY(s)[0] / 30 - S.x0;   // world x: a tower reverses (2900)
  const f = {};
  if (r.dead || !r.done) { const e = r.path[r.path.length - 1]; f.dies = { col: +col(e).toFixed(1), why: r.why || "" }; return f; }
  const inSec = r.path.filter(s => col(s) >= 0 && col(s) <= W);
  // a tower (z.ticks) goes back and forth over its columns: its end is the tick it leaves past the last column
  const tW = z.ticks ? (r.path.findIndex(q => !(q.hd || 0) && col(q) > W && q.tick > T0) + 1 || r.path.length) - 1 : tk(W);
  if (stats) { const secs = (tW - T0) / GD.PHYS.TPS, tks = acts.flat().map(a => a.tick).filter(t => t >= T0 && t <= tW).sort((a, b) => a - b);
    const taps = acts.map(a => a[0].tick).filter(t => t >= T0 && t <= tW), flying = FLY.has(z.mode);
    let gap = 0, prev = T0; for (const t of (flying ? tks : taps)) { gap = Math.max(gap, t - prev); prev = t; } gap = Math.max(gap, tW - prev);
    const flips = []; let y0 = null; for (let i = 1; i < inSec.length; i++) if (inSec[i].grav !== inSec[i - 1].grav) { if (y0 != null) flips.push(+(Math.abs(inSec[i].y - y0) / 30).toFixed(1)); y0 = inSec[i].y; }
    // falls (Evgeni 2026-11-29: "what about cubes/robots 'falling' in their way or after a jump"): cube / robot, every
    // time in the air that lands lower than it took off -- after a jump or a walk-off -- in rows (gravity's side)
    const falls = [], walkoffs = []; if (/^(cube|robot)/.test(z.mode || "cube")) { let a = null, jumped = false;
      const pressT = new Set(acts.map(q => q[0].tick));
      for (let i = 1; i < inSec.length; i++) { const p = inSec[i - 1], s = inSec[i];
        if (p.grounded && !s.grounded) { a = p; jumped = [0, 1, 2].some(k => pressT.has(p.t - k) || pressT.has(s.t - k)) || s.vy * s.grav > 1; }
        else if (a && !p.grounded && s.grounded) { const d = +((a.y - s.y) * (a.grav || 1) / 30).toFixed(1);
          if (d >= 0.9) (jumped ? falls : walkoffs).push(d); a = null; } } }
    const ys = inSec.map(s => s.y / 30);
    Object.assign(stats, { mode: z.mode, secs: +secs.toFixed(2), inputs: flying ? tks.length : taps.length, ips: +((flying ? tks.length : taps.length) / secs).toFixed(2),
      gapS: +(gap / GD.PHYS.TPS).toFixed(2), flips, falls, walkoffs, rows: H, spanRows: ys.length ? +(Math.max(...ys) - Math.min(...ys)).toFixed(1) : 0 }); }
  // burst: two planned taps too close for a person
  { const TAPM = new Set(["ufo", "cube", "robot", "ball", "spider"]), pt = acts.map(a => a[0].tick), lim = (BURST[tier] || 150) * 0.24, bad = [];
    for (let i = 0; i + 1 < pt.length; i++) { const s = r.path[pt[i]] || {}; if (pt[i + 1] - pt[i] < lim && TAPM.has(s.mode)) bad.push(+(col(s)).toFixed(1)); }
    if (bad.length) f.burst = { n: bad.length, col: bad[0], ms: Math.round(Math.min(...pt.slice(1).map((t, i) => t - pt[i]).filter((d, i) => TAPM.has((r.path[pt[i]] || {}).mode))) / 0.24) }; }
  // pass: a portal you can get past without taking it
  if (/[GNWHUALPXZ]/.test(z.map.join(""))) { const PP = require("./portalpass.js"), pr = PP.passOf(level.objects, level.header, ev);
    if (pr.length) f.pass = { n: pr.length, col: +(pr[0].x / 30 - S.x0).toFixed(1), how: pr[0].how, name: pr[0].name }; }
  // unforced: leave each click out
  const un = []; acts.forEach((a, i) => { const r2 = GD.run(w, evOf(i)); if (r2.done && !r2.dead) un.push(+(Array.isArray(z.presses[i]) ? z.presses[i][0] : z.presses[i]).toFixed(1)); });
  // ... and each PAIR of neighbouring clicks: a flip and its flip back (spider, gravity) can be both unneeded while each
  // alone is needed (Evgeni 2026-11-28: "the spides does some clicks that are not needed. no hazards are there force this")
  const cOf = i => +(Array.isArray(z.presses[i]) ? z.presses[i][0] : z.presses[i]).toFixed(1);
  for (let i = 0; i + 1 < acts.length; i++) { if (un.includes(cOf(i)) || un.includes(cOf(i + 1))) continue;
    const r2 = GD.run(w, evOf(i, i + 1)); if (r2.done && !r2.dead) un.push(cOf(i) + "+" + cOf(i + 1)); }
  if (un.length) f.unforced = { n: un.length, of: acts.length, cols: un };
  // into: a spike whose tip touches a block or another spike's tip (the decogeom thread, 2026-11-28: tools/decogeom.js INTO /
  // WEDGED on built levels, "these come from the layouts, not the deco"): ^ with # or v right over it, v with # right under
  { const cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : z.map[H - 1 - r][c], bad = [];
    for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) { const ch = cell(c, r);
      if ((ch === "^" && (cell(c, r + 1) === "#" || cell(c, r + 1) === "v")) || (ch === "v" && r > 0 && cell(c, r - 1) === "#")) bad.push(c); }
    if (bad.length) f.into = { n: bad.length, col: bad[0] }; }
  // hazard: a spike pointing into what holds it or a saw cut into a block's side (Evgeni on GDLM 78's flappy, 2026-11-28:
  // "reversed spike on the floor, and a saw merged into a structure"); sectiongen hazardFaults
  { const hf = SG.hazardFaults(z.map); if (hf.length) f.hazard = { n: hf.length, col: hf[0].c, why: hf[0].why }; }
  // sawcut: a big saw with a block, slope or saw in a cell beside, over or under it (Evgeni 2026-11-29 on the full Hellgate:
  // "saws inside platforms look bad, or inside themselves"); make() turns them into small saws (sectiongen sawCut)
  { const cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : z.map[H - 1 - r][c], bad = [];
    for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) if (cell(c, r) === "o" && SG.sawCut(cell, c, r)) bad.push(c);
    if (bad.length) f.sawcut = { n: bad.length, col: bad[0] }; }
  // busy: a flying piece asking for more inputs a second than the ship's fly piece at its tier (Evgeni 2026-11-29 on the
  // full Hellgate's wave: "a big spike in needed cps and control"); tools/gencps.js measures every type side by side
  if (z.mode === "wave") { const m = require("./gencps.js").measure(z), td = typeof tier === "number" ? tier : ({ easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 })[tier] ?? 0.35;
    if (m && m.ips > 3 + Math.max(0, td - 0.35) * 2) f.busy = { n: +m.ips.toFixed(2), col: 0 }; }
  // triple: three full floor spikes in a row on a surface, cube / robot, below hard (Evgeni 2026-11-28: "these thicc triples
  // are bit too hard, can we squish triples ... a small spike instead of the 3rd one"); make() squishes them
  { const td = typeof tier === "number" ? tier : ({ easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 })[tier] ?? 0.2;
    if (["cube", "robot"].includes(z.mode) && td <= 0.7) { const cell = (c, r) => r < 0 ? "#" : c < 0 || c >= W || r >= H ? "." : z.map[H - 1 - r][c], bad = [];
      for (const [t, d, sup] of [["^", -1, "#/\\"], ["v", 1, "#7r"]]) for (let r = 0; r < H; r++) for (let c = 0; c + 2 < W; c++) if ([0, 1, 2].every(k => cell(c + k, r) === t && sup.includes(d > 0 && r + 1 >= H ? "#" : cell(c + k, r + d))) && cell(c - 1, r) !== t && cell(c + 3, r) !== t && cell(c - 1, r) !== "#" && cell(c + 3, r) !== "#") bad.push(c);
      if (bad.length) f.triple = { n: bad.length, col: bad[0] }; } }
  // openwave: a wave piece that is mostly open space (Evgeni 2026-11-29: "all very basic, no wave shapes almost just open
  // space"): along the replayed flight, the share of columns with 7+ rows of room or no side at all over 0.35, or the
  // median room over the tier's (RobTop's mains: 3 rows at 10 stars, 5 at 7-9; knowledge/wave_study.json), or hardly any
  // spike or slope lining (under 0.4 of columns)
  if (z.mode === "wave") { const m = require("./wavestudy.js").measure(w, ev)[0], td = typeof tier === "number" ? tier : ({ easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 })[tier] ?? 0.35;
    // (+2 rows up to harder, +1 insane since Evgeni 2026-12-01: "the ship wave corridors still too hard ... the current is like
    // extreme": the mains' rooms are the extreme rows now; sectiongen WIDEN)
    const maxRoom = (td <= 0.2 ? 7 : td <= 0.5 ? 6 : td <= 0.8 ? 5 : 4) + (td < 1.2 - 1e-9 ? 2 : td < 1.4 - 1e-9 ? 1 : 0);
    const wid = td < 1.2 - 1e-9 ? 2 : td < 1.4 - 1e-9 ? 1 : 0;   // (open = 7+ rows: wider tiers get more of it)
    if (m && (m.open > 0.35 + 0.1 * wid || m.room[1] > maxRoom || m.slope + m.spike < 0.4)) f.openwave = { n: +m.open.toFixed(2), room: m.room[1], lining: +(m.slope + m.spike).toFixed(2), col: 0 }; }
  // smallspike: a small spike (i, hanging j) not on a surface, or not next to a full spike (Evgeni 2026-11-29: "3rd spike has
  // to be smaller, on the floor, tight to the other spike"); the converters push it against its neighbour, but only when
  // it HAS one on the same surface (built levels: tools/floatspikes.js)
  { const cell = (c, r) => r < 0 ? "#" : c < 0 || c >= W || r >= H ? "." : z.map[H - 1 - r][c], bad = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const ch = cell(c, r); if (!"ijmn".includes(ch)) continue;
      const hang = ch === "j" || ch === "n", sup = hang ? (r + 1 >= H ? "#" : cell(c, r + 1)) : cell(c, r - 1), big = hang ? "vjn" : "^im";
      if (!(hang ? "#7r" : "#/\\").includes(sup)) bad.push({ c, why: "floating" });
      else if (!FLY.has(z.mode) && !big.includes(cell(c - 1, r)) && !big.includes(cell(c + 1, r))) bad.push({ c, why: "apart" }); }   // a flying piece's lone small spike is its size, not a squished triple
    if (bad.length) f.smallspike = { n: bad.length, col: bad[0].c, why: bad[0].why }; }
  // ambig: ball / spider, a thin ledge floating in the middle (1-2 rows, 3+ columns, touching neither the map's top / bottom
  // nor another block) with no hazard on either face: it reads neither as floor nor as ceiling (Evgeni 2026-11-29 on the full
  // Hellgate's ball: "not sure if intended to play on the top or there supposed to be structures above it"); rollers() puts
  // the cue on the face that is not played
  if (["ball", "spider"].includes(z.mode)) { const bad = ambigLedges(z.map, inSec.filter(q => q.grounded).map(q => [col(q), q.y / 30 - 0.5])); if (bad.length) f.ambig = { n: bad.length, col: bad[0] }; }
  // portalgap: a gravity portal in place of a click (Evgeni 2026-11-28, ball portals: "we shouldnt replace a click with a
  // portal, it feels like we skip clicks"): ball / spider, the gap between the clicks around a portal over 1.8x the
  // piece's median gap between clicks with no portal in it
  if (["ball", "spider"].includes(z.mode)) { const ps = z.presses.map(p => [].concat(p)[0]).sort((a, b) => a - b), pc = [];
    for (let c = 0; c < W; c++) for (let r2 = 0; r2 < H; r2++) if ("GN".includes(z.map[H - 1 - r2][c])) pc.push(c);
    if (pc.length && ps.length > 2) { const gaps = []; for (let i = 0; i + 1 < ps.length; i++) gaps.push({ g: ps[i + 1] - ps[i], p: pc.some(c => c > ps[i] && c < ps[i + 1]) });
      const plain = gaps.filter(x => !x.p).map(x => x.g).sort((a, b) => a - b), med = plain[plain.length >> 1];
      const ref = z.plainGap || med, lim = z.plainGap ? 1.25 : 1.8;   // against the plain twin's gap when the generator gives it (2026-11-29), else the piece's own
      const bad = ref ? gaps.filter(x => x.p && x.g > lim * ref) : []; if (bad.length) f.portalgap = { n: bad.length, ratio: +(bad[0].g / ref).toFixed(1) }; } }
  // portalclicks: a portal piece with fewer clicks than the plain ball at the same seed, length and tier (Evgeni's pick
  // 2026-11-28: "keep all clicks, portal on top"); sectiongen gives the plain count as z.plainClicks
  if (z.plainClicks != null && z.presses.length < z.plainClicks) f.portalclicks = { n: z.presses.length, of: z.plainClicks };
  // heldride: cube taps only -- a hold begun at any column (not only from the start or at a tap) that rides 3+ planned taps
  // (the duals thread, 2026-11-28: the solver found a hold begun out of phase with the taps riding several obstacles).
  // Not always wrong: a staircase whose plan jumps right off each landing IS the held rhythm; shown so it can be judged
  // By tier (Evgeni 2026-11-28: holding a staircase "is fine for easier levels"; from hard up it is a skip): only from hard up
  const tierD = typeof tier === "number" ? tier : ({ easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 })[tier] ?? 0.2;
  if (z.mode === "cube" && !z.ticks && tierD >= 0.7 && z.presses.every(p => !Array.isArray(p))) for (let a = 2; a < W - 8; a++) {
    const ev2 = acts.filter((x, i) => [].concat(z.presses[i])[0] < a).flat().concat([{ tick: tk(a), type: "press" }, { tick: tk(W + 2), type: "release" }]).sort((x, y) => x.tick - y.tick);
    const r3 = GD.run(w, ev2), e3 = r3.path[r3.path.length - 1], end = r3.done && !r3.dead ? W + 1 : col(e3), cov = z.presses.filter(p => p >= a - 0.3 && p < end - 1).length;
    if (cov >= 3) { f.heldride = { col: a, taps: cov, to: r3.done && !r3.dead ? "the end" : +end.toFixed(1) }; break; } }
  // slowcube (the tower thread, 2026-11-29: "the cube section generators top out at about 1 press per second at any tier"):
  // a cube piece's planned presses a second (W columns at 1x) under its tier's floor
  if (z.mode === "cube" && !z.ticks && typeof tier === "string" && SG.CUBE_CPS[tier] && z.presses.length) { const cps = z.presses.length / (W * 30 / 311.58);
    if (cps < SG.CUBE_CPS[tier] - 1e-9) f.slowcube = { cps: +cps.toFixed(2), floor: SG.CUBE_CPS[tier] }; }
  // gravrepeat (Evgeni 2026-11-30: "sometimes i have 2 portals of the same gravity in a row"): a gravity portal the replayed
  // plan takes that sets the gravity it already has, nothing able to flip it since (tools/gravrepeat.js REPEAT)
  { const q = require("./gravrepeat.js").repeatsOf(w, r.path).filter(x => x.kind === "REPEAT"); if (q.length) f.gravrepeat = { n: q.length, col: +(q[0].x / 30 - S.x0).toFixed(1) }; }
  // bareride (Evgeni 2026-12-03, GENERATOR_ISSUES g076: "if we gonna ride on the roof, or ground ... there is one [a structure]"):
  // a flying piece's path slides 2+ columns along GD's own ground or the band's invisible roof (sectiongen ridesOf / coverRides)
  if (z.path && z.path.length && ["ship", "wave", "swing", "ufo"].includes(z.mode)) { const q = SG.ridesOf(z.map, z.path, { mode: z.mode }).rides.filter(x => x.side.startsWith("bare"));
    if (q.length) f.bareride = { n: q.length, col: q[0].c0, side: q[0].side }; }
  // cliff: a jump taken off a platform's edge with nothing on the lip (Evgeni 2026-11-28, orbs: "those free jumps off the
  // cliff are too hard to predit, and a spike on that cliff will force us to a bit more specific path. happens in
  // robot/cube sometimes"): a planned press, grounded, the support gone within 2 columns ahead, and no hazard on the
  // platform's last 3 columns or the 2 past it (rows on its top; hanging, under it)
  if (["cube", "robot"].includes(z.mode)) { const cl = [], cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : z.map[H - 1 - r][c];
    for (const a of acts) { const s = r.path[a[0].tick]; if (!s || !s.grounded) continue; const c = col(s), up = s.grav < 0;
      const sr = up ? Math.round((s.y + 15) / 30) : Math.round((s.y - 15) / 30) - 1, on = up ? sr - 1 : sr + 1, k = Math.floor(c);
      if (c < 1 || c > W - 4) continue;
      const edge = [k + 1, k + 2].find(x => cell(x, sr) !== "#"); if (edge == null) continue;
      let len = 0; while (len < 4 && cell(edge - 1 - len, sr) === "#") len++; if (len <= 2) continue;   // a 1-2 wide block: the spot is set already
      let haz = false; for (let x = k - 2; x <= edge + 1; x++) if (HAZ.test(cell(x, on)) || HAZ.test(cell(x, sr))) haz = true;
      if (!haz) cl.push(+c.toFixed(1)); }
    if (cl.length) f.cliff = { n: cl.length, cols: cl }; }
  // lazy: the piece clears with NO press, or with the button held the whole way (Evgeni 2026-11-28, wave: "could
  // basically slide most the path there (either top or bot)") -- a skipped gameplay, the worst kind of unforced
  const T1 = tk(W + 2), lazy = [];
  { const r0 = GD.run(w, [{ tick: T0 - 2, type: "release" }]); if (r0.done && !r0.dead) lazy.push("no press"); }
  { const r1 = GD.run(w, [{ tick: T0, type: "press" }, { tick: T1, type: "release" }]); if (r1.done && !r1.dead) lazy.push("held all the way"); }
  if (lazy.length) f.lazy = { how: lazy.join(", ") };
  // slideable: in a flying mode, the button left alone (slide the floor) or held (slide the ceiling) still gets over SLIDEOK
  // of the way through before it dies (Evgeni 2026-11-28, wave at height x2: "could basically slide most the path there
  // (either top or bot)" -- lazy only caught a slide of the WHOLE piece)
  if (!lazy.length && FLY.has(z.mode)) { const far = ev => { const q = GD.run(w, ev), e = q.path[q.path.length - 1]; return Math.max(0, Math.min(1, col(e) / W)); };
    const bot = far([{ tick: T0 - 2, type: "release" }]), top = far([{ tick: T0, type: "press" }, { tick: T1, type: "release" }]);
    if (Math.max(bot, top) > SLIDEOK) f.slideable = { share: +Math.max(bot, top).toFixed(2), how: bot >= top ? "along the floor" : "along the ceiling" }; }
  // tight windows
  try { let win = require("../lib/windows.js").inputWindows(w, ev, r.path, {}).map(x => ({ col: +col(r.path[Math.min(x.tick, r.path.length - 1)]).toFixed(1), ms: Math.round((x.hi - x.lo + 1) / GD.PHYS.TPS * 1000) }))
      .filter(x => x.col >= -1 && x.col <= W + 1);
    if (stats && win.length) { const ms = win.map(x => x.ms).sort((a, b) => a - b); stats.winMin = ms[0]; stats.winMed = ms[ms.length >> 1]; }
    win = win.filter(x => x.ms < (TIGHT[tier] || 60)).sort((a, b) => a.ms - b.ms);
    if (win.length) f.tight = { n: win.length, ms: win[0].ms, col: win[0].col }; } catch (e) {}
  // loose (Evgeni 2026-11-28 at the top tier: "the clicks cannot be too free (the first 2 and some more after) need
  // something not to allow too easy timing"): from insane up, tap types: each planned tap moved 0.75 columns (~70 ms) early
  // and late, the other taps kept, replayed in the real physics (lib/planreplay.js); over LOOSE of those still clearing
  try { const td = typeof tier === "number" ? tier : ({ easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 })[tier] ?? 0.2;
    if (td >= 1.2 && !z.ticks && z.presses.every(p => !Array.isArray(p))) { const PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"); let n = 0, fr = 0, c1 = null;
      for (let i = 0; i + 1 < z.presses.length; i++) for (const d of [-0.75, 0.75]) { const ps = z.presses.slice(); ps[i] += d; n++; if (PR.replay(Object.assign({}, z, { presses: ps }), { GD, SJ }).ok) { fr++; if (c1 == null) c1 = +z.presses[i].toFixed(1); } }
      if (n && fr / n > LOOSE) f.loose = { share: +(fr / n).toFixed(2), col: c1 }; } } catch (e) {}
  // sliding along the floor / ceiling in a flying mode
  if (FLY.has(z.mode) && inSec.length) { const sl = inSec.filter(s => s.grounded).length / inSec.length; if (sl > SLIDE) f.slide = { share: +sl.toFixed(2) }; }
  // route around the structures
  const route = []; for (let t = 0; t < r.path.length; t += 8) { const c = col(r.path[t]); if (c >= -0.5 && c <= W + 0.5) route.push([c, r.path[t].y / 30 - 0.5]); }
  const out = OU.outsideMap(z.map, route); if (out > 0.1) f.outside = { share: +out.toFixed(2) };
  // low: the route keeps to a thin band at the bottom (or top) of a tall piece (Evgeni 2026-11-28, wave at height x2: "the
  // wave corridors now stay a bit too much on the grounds"; his rule: gameplay spreads over the whole height). Flag when the
  // piece is 12+ rows and the route spans under 35% of them
  if (H >= 12 && route.length) { const ys = route.map(q => q[1]), span = (Math.max(...ys) - Math.min(...ys) + 1) / H;
    if (span < 0.35) f.low = { share: +span.toFixed(2), rows: `${Math.max(0, Math.min(...ys)).toFixed(0)}-${Math.max(...ys).toFixed(0)} of ${H}` }; }
  // sunk: the route's mean height in the lowest 35% of the rows (Evgeni 2026-11-28, swing 1890c: "better, still bit too low on
  // the screen maybe"), any height of piece
  if (route.length && H >= 8) { const m = route.reduce((a, q) => a + q[1], 0) / route.length / (H - 1); if (m < 0.35) f.sunk = { share: +m.toFixed(2) }; }
  // shortflip: ball / spider flips that move under 3 rows (Evgeni 2026-11-28: "some of the jumps are short distances ...
  // we could extend them in theory more ... not some, like all"): over 30% of the legs (row at each press vs the next)
  if (["ball", "spider"].includes(z.mode) && route.length && z.presses.length > 2) { const yAt = c => { let b = route[0]; for (const q of route) if (Math.abs(q[0] - c) < Math.abs(b[0] - c)) b = q; return b[1]; };
    const ps = z.presses.map(p => [].concat(p)[0]), legs = []; for (let i = 0; i + 1 < ps.length; i++) { { const pc = []; for (let c = Math.ceil(ps[i]); c < ps[i + 1]; c++) for (let r2 = 0; r2 < H; r2++) if ("GN".includes(z.map[H - 1 - r2][c])) pc.push(c); if (pc.length) continue; }   // a leg with a portal flip in it: not one flip
      legs.push(Math.abs(yAt(ps[i + 1] - 0.3) - yAt(ps[i] - 0.3))); }
    const sh = legs.filter(x => x < 2.9).length / legs.length; if (sh > 0.6) f.shortflip = { share: +sh.toFixed(2) };
    // flipmix, the other side (Evgeni 2026-11-30: "is length of motion rewarded too much now in spider ball so we dont almost
    // get small movements?"; the 2026-11-28 push for long flips had left the ball's median move at 5 rows, 10% short, against
    // the official 2.3): a piece of 6+ flips with under 15% short ones or a median of 5+ rows. shortflip above is now over 60%
    // (it was 30%: the mix is the goal, not all long). tools/flipsizes.js measures the spread.
    if (legs.length >= 6) { const md = legs.slice().sort((a, b) => a - b)[Math.floor(legs.length / 2)];
      if (sh < 0.15 || md >= 5) f.flipmix = { short: +sh.toFixed(2), median: +md.toFixed(1) }; }
    // nobigflip (Evgeni 2026-11-28: "the spider patterns still dont do big jumps, max half screen im seeing. same for ball"):
    // a piece of 5+ flips with none of 6 rows or more (most of the band)
    if (legs.length >= 5 && Math.max(...legs) < 5.5) f.nobigflip = { max: +Math.max(...legs).toFixed(1) };
    // longflip: a spider teleport over 80% of the piece's height (Evgeni 2026-11-29: "spider shouldnt go way too long as
    // thats big difficulty spike"); the ball's long rolls are fine
    if (z.mode === "spider") { const lg = legs.filter(x => x > 0.8 * (H - 1)); if (lg.length) f.longflip = { n: lg.length, max: +Math.max(...lg).toFixed(1), of: H }; }
    z._legs = legs; }
  // float: a ball / spider rolling on nothing drawn -- the invisible floor or roof of the band its portal set (Evgeni
  // 2026-11-28, spider corridors 89475 harder x2: "doesnt land there"; a band portal over the clamped band's middle set the
  // floor 2 rows up and the path ran on it in mid-air): grounded 1.4+ columns with no block under (or over) it
  if (["ball", "spider"].includes(z.mode)) { const solidAt = (c, rr) => rr < 0 || rr >= H || c < 0 || c >= W || /[#:\/\\7r]/.test(z.map[H - 1 - rr][c]);
    let run = 0, c0 = null; const fl = [];
    for (const s of inSec) { const c = col(s); if (c < 0.5 || c > W - 0.5) { run = 0; continue; }
      if (!s.grounded) { run = 0; continue; }
      const rr = s.grav < 0 ? Math.floor((s.y + 17) / 30) : Math.floor((s.y - 17) / 30), ok = [-0.4, 0, 0.4].some(d => solidAt(Math.floor(c + d), rr));
      if (ok) { run = 0; continue; } if (!run) c0 = c; run = c - c0 + 1e-9; if (run >= 1.4 && fl[fl.length - 1] !== +c0.toFixed(1)) fl.push(+c0.toFixed(1)); }
    if (fl.length) f.float = { n: fl.length, col: fl[0] }; }
  // short: the generator's own drawn path stops before the piece's end (Evgeni 2026-11-28: "the path should reach till the
  // end. any failing generation of physics is obviously a bug")
  if (z.path && z.path.length && z.path[z.path.length - 1][0] < W - 1.5) f.short = { col: +z.path[z.path.length - 1][0].toFixed(1) };
  // empty: the gameplay stops and the rest is a flat run with nothing to do (Evgeni 2026-11-28, orb gameplay 200 cols on
  // Clubstep: "maybe generations just end without anything ... it should loop then or something"): the longest stretch with
  // no press (the end of the piece counts) over max(24 cols, 20% of the piece)
  { const ps = (z.presses || []).slice().sort((a, b) => a - b), gaps = []; let prev = 0;
    for (const c of ps.concat([W])) { gaps.push([prev, c]); prev = c; }
    const g = gaps.reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a, [0, 0]), lim = Math.max(24, W * 0.2);
    if (ps.length && g[1] - g[0] > lim) f.empty = { col: +g[0].toFixed(1), cols: [+(g[1] - g[0]).toFixed(0)] }; }
  // offmap: the generator's own drawn path leaves the map's rows (Evgeni 2026-11-28, swing on a taller piece: "the paths are
  // not close on bigger heights": the corridor was built for one entry height and the path flown from another)
  if (z.path && z.path.some(([, y]) => y < -0.6 || y > H - 0.4)) { const q = z.path.find(([, y]) => y < -0.6 || y > H - 0.4); f.offmap = { col: +q[0].toFixed(1), row: +q[1].toFixed(1) }; }
  // drawn vs real
  if (z.path && z.path.length && z.pathFrom !== "replay") { let worst = 0, at = 0;
    for (const [c, row] of z.path) { const s = inSec.find(q => col(q) >= c); if (!s) continue; const d = Math.abs(s.y / 30 - 0.5 - row); if (d > worst) { worst = d; at = c; } }
    if (worst > 0.5) f.drawn = { rows: +worst.toFixed(2), col: +at.toFixed(1) }; }
  // the ending: the last 3 columns pass within a block of a hazard
  const near = (c, y) => { for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const cc = Math.floor(c) + dc, rr = Math.floor(y) + dr;
      if (cc >= 0 && cc < W && rr >= 0 && rr < H && HAZ.test(z.map[H - 1 - rr][cc])) return true; } return false; };
  const tail = inSec.filter(s => col(s) >= W - 3 && (z.exitRow == null || s.y >= z.exitRow * 30));   // a tower passes its last columns on every floor: only the top floor's run out counts if (tail.some(s => near(col(s), s.y / 30))) f.end = { col: W - 3 };
  return f;
}

function run(keys, o) {
  const res = {};
  for (const key of keys) { const rows = [];
    for (let seed = o.seed || 1; seed < (o.seed || 1) + o.seeds; seed++) { let z; try { z = quiet(() => { const bo = o.bpm ? { bpm: o.bpm } : {};
        // --page: as the catalogue's 🎲 runs it (no replay inside the generators: verify off, pageSim on), so a piece the
        // page shows as failed is flagged here too; --song <key>: that song's real hits from a start second by seed
        if (o.page) Object.assign(bo, { verify: false, pageSim: true, replayer: (zz, oo) => require("../lib/planreplay.js").replay(zz, { GD, SJ: require("../lib/scenejoin.js") }, oo), solver: (zz, oo) => require("../lib/planreplay.js").solve(zz, { GD, SJ: require("../lib/scenejoin.js") }, oo) });   // the page verifies with the real-physics replay too
        if (o.song) { const secs = o.cols * 30 / 311.58 + 1, from = o.from != null ? o.from : (seed * 13) % 60, b = o.song.filter(x => x[0] >= from && x[0] <= from + secs).map(x => ({ t: x[0] - from, s: x[1] })); if (b.length) bo.beats = b; }
        let q = SG.make(key, { cols: o.cols, seed, tier: o.tier, ...bo, ...(o.hf && o.hf !== 1 ? { force: false } : {}) });   // (only its row count is used)
        // the catalogue's "height xN": the type's own rows times N (designs_tab.js generate)
        if (o.hf && o.hf !== 1) q = SG.make(key, { cols: o.cols, seed, tier: o.tier, ...bo, rows: Math.round(q.map.length * o.hf) }); return q; }); } catch (e) { rows.push({ seed, err: e.message }); continue; }
      // a presses-first type that comes back with no plan is a failed generation (Evgeni 2026-11-28: "some of the
      // generations have no paths"; "any failing generation of physics is obviously a bug"): flagged, not skipped
      if (!z.presses || !z.presses.length) { rows.push({ seed, noplan: true }); continue; }
      z.key = key; const t = Date.now(); let f; try { f = checkPiece(z, o.tier); } catch (e) { f = { error: { why: e.message } }; } rows.push({ seed, f, ms: Date.now() - t }); }
    // (a type that plans on some seeds and not on others: the others are failed generations)
    if (rows.some(x => x.f)) for (const x of rows) if (x.noplan) { delete x.noplan; x.f = { noplan: { why: "no planned presses" } }; }
    const planned = rows.filter(x => x.f), kinds = ["noplan", "dies", "short", "empty", "lazy", "slideable", "unforced", "tight", "loose", "slide", "outside", "portalgap", "portalclicks", "offmap", "into", "hazard", "sawcut", "busy", "flipmix", "triple", "smallspike", "openwave", "burst", "pass", "heldride", "slowcube", "gravrepeat", "bareride", "cliff", "ambig", "low", "sunk", "shortflip", "longflip", "nobigflip", "drawn", "end", "error"], sum = {};
    for (const k of kinds) { const hit = planned.filter(x => x.f[k]); if (hit.length) sum[k] = { share: +(hit.length / planned.length).toFixed(2), example: Object.assign({ seed: hit[0].seed }, hit[0].f[k]) }; }
    res[key] = { pieces: planned.length, noplan: rows.filter(x => x.noplan).length, flags: sum, at: new Date().toISOString().slice(0, 16), opts: o };
    const s = Object.entries(sum).map(([k, v]) => `${k} ${Math.round(v.share * 100)}% (seed ${v.example.seed}${v.example.col != null ? " col " + v.example.col : ""}${v.example.cols ? " cols " + v.example.cols.join(",") : ""}${v.example.ms ? " " + v.example.ms + " ms" : ""}${v.example.share != null ? " " + Math.round(v.example.share * 100) + "%" : ""}${v.example.rows ? " " + v.example.rows + " rows" : ""}${v.example.why ? " " + v.example.why : ""}${v.example.how ? ": " + v.example.how : ""}${v.example.rows && typeof v.example.rows === "string" ? "" : ""})`);
    console.log(key.padEnd(14) + (planned.length ? `${planned.length} pieces: ` + (s.length ? s.join(" · ") : "clean") : "no plan (shape first)")); }
  return res;
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : d; };
  const o = { seeds: +opt("seeds", 8), cols: +opt("cols", 40), tier: opt("tier", "normal"), hf: +opt("hf", 1), bpm: +opt("bpm", 0), seed: +opt("seed", 0) || 0, from: opt("from") != null ? +opt("from") : null, page: !a.includes("--verified") };
  if (opt("song")) { const f = path.join(__dirname, "..", "knowledge", "song_notes", opt("song").replace(/\.json$/, "") + ".json"); o.song = JSON.parse(fs.readFileSync(f, "utf8")).notes.filter(x => x[1] >= 0.3); }
  const keys = a.filter((x, i) => !x.startsWith("--") && !(i && a[i - 1].startsWith("--") && !["--write", "--page", "--verified"].includes(a[i - 1])));
  const res = run(keys.length ? keys : SG.KEYS.filter(k => k !== "hanging"), o);
  if (a.includes("--write")) { const F = path.join(__dirname, "..", "knowledge", "gencheck.json"), old = (() => { try { return JSON.parse(fs.readFileSync(F, "utf8")); } catch (e) { return {}; } })();
    fs.writeFileSync(F, JSON.stringify(Object.assign(old, res), null, 1) + "\n"); console.log("-> knowledge/gencheck.json"); }
}
module.exports = { ambigLedges, checkPiece, run, TIGHT };
