// The join between two layout sections (the theme board's "current scene": tools/layoutsections.js joined() in node and
// tools/designs_tab.js sceneTiles() in the page, the same code: tools/designs.js page() puts this file in front of the tab).
// Tiles are {t, c, r}: c from the section's left edge, r rows above the ground; "#" block, "/" "\" floor slopes, "r" "7"
// ceiling slopes (r: low on the left, 7: low on the right), "D" the wave's slide-safe cell (below).
// The floor ramps by 45-degree slopes from one section's exit height to the next one's entry height. The ceiling merges the
// same way (Evgeni 2026-11-27, on the fly -> wave join: "it should merge in the same y locations, where some merging is
// done on both entrances like regular structures"): two corridors with ceilings get one ceiling that slopes from the first
// one's exit height to the second one's entry height; a ceiling with nothing on the other side tapers up to its top instead
// of stopping as a cut wall.
// join(prev, next) with {T: tiles, w, h} -> { n: columns, tiles: [{t, c, r}] (c from the join's left edge), floor: entry floor }
(function (root) {
  "use strict";
  const FLOOR = /[#\/\\]/, CEIL = /[#r7]/;
  const at = (T, c) => { const m = new Map(); for (const z of T) if (z.c === c) m.set(z.r, z.t); return m; };
  // floor edge height on a column's left (side "L") or right ("R") edge: the solid run from the ground up
  function floorEdge(T, c, side) { const m = at(T, c); let f = 0; while (FLOOR.test(m.get(f) || ".")) f++;
    if (!f) return 0; const top = m.get(f - 1); if (top === "/") return side === "R" ? f : f - 1; if (top === "\\") return side === "R" ? f - 1 : f; return f; }
  // ceiling edge height (its bottom) on a column's edge, or null when the column has no ceiling run down from the top row
  function ceilEdge(T, c, h, side) { const m = at(T, c); if (!CEIL.test(m.get(h - 1) || ".")) return null; let r = h - 1;
    while (r - 1 >= 0 && CEIL.test(m.get(r - 1) || ".")) r--; const b = m.get(r);
    if (b === "r") return side === "R" ? r + 1 : r; if (b === "7") return side === "R" ? r : r + 1; return r; }
  // 45-degree ramp of edge heights from a to b over n columns, flat at the two ends
  const top0 = (prev, next) => Math.max(prev.h, next.h) - 1;
  const ramp = (a, b, n) => { const d = Math.sign(b - a), k = Math.abs(b - a), lead = Math.max(0, Math.floor((n - k) / 2));
    return x => a + d * Math.min(k, Math.max(0, x - lead)); };
  // the middle row of a flying section's exit: in the last column (of its last 8) with two or more tiles, the middle of the
  // widest gap between two of them (a corridor of saws or blocks), or null
  function exitRow(prev) { for (let c = prev.w - 1; c >= Math.max(0, prev.w - 8); c--) { const rs = [...at(prev.T, c).keys()].sort((x, y) => x - y);
      if (rs.length < 2) continue; let best = null; for (let i = 1; i < rs.length; i++) if (rs[i] - rs[i - 1] > 2 && (!best || rs[i] - rs[i - 1] > best[1] - best[0])) best = [rs[i - 1], rs[i]];
      if (best) return Math.floor((best[0] + best[1]) / 2); }
    return null; }
  // the middle row of the next section's way in: in its first column (of its first 8) with two or more tiles, the middle of
  // the widest gap of 2+ open rows between two of them (a tunnel's mouth), or null when its entry is open
  function entryRow(next) { for (let c = 0; c < Math.min(next.w, 8); c++) { const rs = [...at(next.T, c).keys()].sort((x, y) => x - y);
      if (rs.length < 2) continue; let best = null; for (let i = 1; i < rs.length; i++) if (rs[i] - rs[i - 1] > 2 && (!best || rs[i] - rs[i - 1] > best[1] - best[0])) best = [rs[i - 1], rs[i]];
      if (best) return (best[0] + best[1]) / 2; return null; }
    return null; }
  // THE PLAYER'S OWN EXIT AND ENTRY (2026-12-04, tools/layoutstats.js: 14 of 48 runs died in a join -- a spider leaving on a
  // ledge 4 rows up over open air, a ufo leaving 8 rows up under a roof into a spider portal on the floor): the floor and
  // ceiling edges count solid runs from the ground / roof, so a played-on ledge or a flying exit high in a roofed corridor
  // read as "floor 0" and the ramp ran into the player. edgesOf(z) reads where the PLAN puts the player at the section's
  // ends (z.path: [col, row]; z.map; z.mode) -> {exit, entry}: {floor} where it stands on a floor (ground modes), {row} where
  // it flies; join() takes them as prev.exit / next.entry and builds from there (a raised floor, the portal at the exit row).
  const GROUND = /^(cube|robot|ball|spider)$/, FLY = /^(ship|wave|ufo|swing)$/;
  // PORTALS BY TIER (Evgeni 2026-12-09, his pick "Mix by tier" on g095): a cube / robot walks onto a ground mode portal over 2
  // flat blocks into an Easy / Normal section; into a Hard+ one a SMALL spike stands 2 columns before the portal and the
  // planned press jumps over it into the portal (the mains take 93% of their portals on the move). jumpsIn(tier): a name
  // (easy .. demon) or a numeric tier (tools/sectiongen.js TIERS); unknown = walk. tools/portalflat.js, typebuild and the
  // judge use this one rule.
  const JUMP_IN_FROM = "hard", TIER_NUM = { auto: -1, easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4, demon: 1.6 };
  function jumpsIn(tier) { const d = typeof tier === "number" ? tier : TIER_NUM[String(tier == null ? "" : tier).toLowerCase()];
    return d != null && d >= TIER_NUM[JUMP_IN_FROM] - 1e-9; }
  // the planned tap: this many units before the small spike's centre (player centre), by speed -- the middle of the presses
  // that clear the spike AND are in the air when the player first touches the portal 2 columns on (flat floor, the sim,
  // 2026-12-09: 0.5x -68..-24, 1x -98..-24, 2x -136..-26, 3x -150..-28)
  const JUMPIN_LEAD = { "0.5x": 46, "1x": 60, "2x": 80, "3x": 90, "4x": 95 }, RATIO_NAME = [[0.806, "0.5x"], [1, "1x"], [1.243, "2x"], [1.502, "3x"], [1.849, "4x"]];
  const jumpLead = sp => JUMPIN_LEAD[typeof sp === "number" ? (RATIO_NAME.reduce((b, q) => Math.abs(q[0] - sp) < Math.abs(b[0] - sp) ? q : b)[1]) : sp] || JUMPIN_LEAD["1x"];
  const BEAT_COLS = 14;   // ~1.35 s at 1x (10.4 columns a second): over it a ground join gets a beat
  function edgesOf(z) { if (!z || !z.map || !z.path || !z.path.length) return {}; const H = z.map.length, W = z.map[0].length;
    const cell = (c, r) => r < 0 ? "#" : r >= H || c < 0 || c >= W ? "." : z.map[H - 1 - r][c];
    const stand = (p, c) => { if (!p || !GROUND.test(z.mode || "")) return null; const r = Math.round(p[1]); if (Math.abs(p[1] - r) > 0.15 || r < 1) return null;
      return FLOOR.test(cell(c, r - 1)) && cell(c, r) === "." ? r : null; };
    const inS = z.path.filter(p => p[0] >= 0 && p[0] <= W), last = inS[inS.length - 1], first = inS.find(p => p[0] >= 0.5) || inS[0], out = {};
    if (last) { out.exit = { row: Math.round(last[1]), floor: stand(last, W - 1) }; if (!FLY.test(z.mode || "")) { if (out.exit.floor == null) out.exit.air = Math.max(0, Math.floor(last[1])); delete out.exit.row; }
      // (in the air at the end: the floor it last stood on, in its last 8 columns)
      if (out.exit.air != null) for (let i = inS.length - 1; i >= 0 && inS[i][0] >= W - 8; i--) { const f = stand(inS[i], Math.min(W - 1, Math.round(inS[i][0]))); if (f != null) { out.exit.stood = f; break; } } }
    if (first) { out.entry = { floor: stand(first, 0) }; if (FLY.test(z.mode || "")) out.entry.row = +first[1].toFixed(2); }   // (a flying plan's height at its way in: joins come down to it)
    // the columns with no press at each end (tap = its column, hold = press .. release): what the join adds to a no-click gap
    const ps = (z.presses || []).map(q => Array.isArray(q) ? q : [q, q]).filter(q => q[0] >= 0 && q[0] <= W);
    if (ps.length) { if (out.exit) out.exit.tail = +(W - Math.max(...ps.map(q => q[1]))).toFixed(2); if (out.entry) out.entry.head = +Math.min(...ps.map(q => q[0])).toFixed(2); }
    return out; }
  function join(prev, next) {
    let a = floorEdge(prev.T, prev.w - 1, "R"), b = floorEdge(next.T, 0, "L");
    const ex = prev.exit || null, en = next.entry || null;
    if (ex && ex.floor != null && ex.floor > a && ex.floor < (prev.h || 99)) a = ex.floor;
    if (en && en.floor != null && en.floor > b && en.floor < (next.h || 99)) b = en.floor;
    // A GROUND EXIT IN THE AIR (2026-12-04, lego doors: a robot leaving mid-jump over its last pit, row 6, read "floor 0" from the
    // pit's ground and the join ramped 0 -> 6 behind an 18-column join): the join's floor starts under the player, at the row it
    // leaves at (it lands on it), not at the ground of the pit it is flying over
    // A GROUND EXIT HIGH OVER A FLYING ENTRY (2026-12-05, layout stats easy run 3: a cube left at row 7 into a ship piece whose
    // corridor starts at row 1; the join dropped its floor to the ship's and the falling cube hit the portal gate's wall): the
    // cube keeps its own floor to the portal, the portal stands where the cube runs, and the flying player comes down to the
    // piece's way in over `drop` columns after it (lib/combo.js syncEntry then lands it on the plan's height)
    // (a player leaving in the air: its own floor under it if it has one, else a row under the row it leaves at)
    const exA = ex ? (ex.floor != null ? ex.floor : ex.stood != null && ex.stood <= (ex.air ?? 99) ? ex.stood : ex.air != null ? ex.air - 1 : null) : null;
    // (never into a SWING: both ways need a second portal of the same mode a few columns on, and Evgeni 2026-12-23 on the full Hellgate: "there is
    // also some double swing portal, one after the other, and its super awkward and hard". The floor climbs or drops to the swing's own door)
    const oneDoor = next.mode === "swing";
    const fromHigh = !!(!oneDoor && prev.mode && next.mode && GROUND.test(prev.mode) && FLY.test(next.mode) && exA != null && exA > b + 1 && exA < (prev.h || 99) - 2);
    if (fromHigh) a = exA;
    else if (ex && ex.floor == null && ex.air != null && ex.air > a && ex.air < (prev.h || 99)) a = Math.min(ex.air, Math.max(b, a));
    // A FLYING EXIT OVER THE NEXT FLOOR (2026-12-04, lego doors: the next box raised to the door row): the player flies over the
    // join, so its floor is the next one's from the first column -- no ramp up from the open exit's ground under it (a ramp
    // only a walking player needs; it made a 10-column join under a ship leaving at the ball's door row)
    if (ex && ex.row != null && FLY.test(prev.mode || "") && ex.row >= b && b > a) a = b;
    // A BALL / SPIDER HANGING UNDER ITS ROOF (g149, GDLM 111 v3 at 165 s: the spider rode its roof 14 columns, 1.4 s with no
    // click, while the floor 6 rows under it ramped up to the ship's floor, +5 columns for a walking player's launch): its floor
    // is not under it, so the join's floor is the next one's from the first column -- a step far under the player, no ramp
    // (typebuild passes exit.hang with the exit row when the section ends hanging)
    const hangs = !!(ex && ex.hang && ex.row != null && /^(ball|spider)$/.test(prev.mode || "") && ex.row >= Math.max(a, b) + 2);
    if (hangs) a = b;
    const ca = ceilEdge(prev.T, prev.w - 1, prev.h, "R"), cb = ceilEdge(next.T, 0, next.h, "L");
    // a ceiling on one side only tapers up to that side's top; a roof the player LEAVES climbs away over the join's length, never setting it (2026-12-04, lego
    // doors: a wave leaving a roofed corridor into an open robot entry got an 8-column join only for its roof to climb away; a
    // roof the player flies INTO still sets it, a ship met it too soon and hit the saw under it)
    const c0 = ca != null ? ca : cb != null ? next.h : null, c1 = cb != null ? cb : ca != null ? prev.h : null;
    // a mode change after a climb: the ramp ends 4 columns before the portal (2026-11-28, random entry heights: a cube
    // leaving a 45-degree slope is launched up, ~3 columns of air, and met the portal still rising, so a ship section
    // planned from rest on its entry floor flew 1-3 rows off its plan and died)
    // Only into a flying mode (ship, wave, ufo, swing: planned from rest on the entry floor); into ball / spider / robot / cube
    // the join is the plain ramp (the theme gallery's ufo -> ball, ship -> cube and spider -> ball joins grew by 3 columns
    // and the gallery stopped clearing, the board thread 2026-11-28)
    // (and only out of a WALKING mode: a ship / ufo / wave / swing leaving is not launched off the ramp's top, it flies; the
    // +5 made GDLM 110 v7's ufo -> ship join 8 columns, a ufo dropped to the floor rolled up the ramp and over the flat to the
    // portal, and a held button skipped the ufo's last press and the join's two -- g127, 2026-12-07)
    // (and not out of a BALL / SPIDER on its floor (g149 step 2, 2026-12-13: Hellgate v11's ball -> wave joins, rows 2 -> 4, were
    // 13-15 columns, core 7 of them the +5): measured with tools/ramplaunch.js, a ball / spider rolling off a 45-degree ramp's top
    // rises at most 0.9 row at 1x and 1.4 at 2x -- inside the portal's 3-row mouth -- and a ship it turns into is at rest on the
    // floor 2-4 columns on whether the portal stands at the ramp's top or 3 columns after it; a wave has no momentum to carry. The
    // flat run-up is the cube's and robot's: the jump-in into a portal from Hard up needs it (jumpsIn))
    const modeUp = !hangs && prev.mode && next.mode && prev.mode !== next.mode && b > a && /^(ship|wave|ufo|swing)$/.test(next.mode) && !FLY.test(prev.mode) && !(/^(ball|spider)$/.test(prev.mode) && !(typeof process !== "undefined" && process.env && process.env.GDLM_ROLLUP === "old"));
    // A GROUND EXIT LOW UNDER A FLYING ENTRY, NO CLIMB (the coordinator for Evgeni, 2026-12-13, RainbowRoad v15: "no join should
    // climb several rows into a flying mode"; v15's cube -> ufo and ball -> wave joins walked up a 45-degree ramp 4-5 rows, then 5
    // flat columns to the portal): the walking player keeps its own floor to the portal (3 columns), the flying player rises to
    // the piece's way in over open air after it (PERU columns a row), and the next floor comes in as ONE box at the join's end, a
    // straight face, the mirror of fromHigh (a second portal there sets the band the piece was checked with). tools/doorjoin.js
    // counts CLIMB on a built level.
    // (a piece's own check, lib/planreplay.js level, joins from a plain cube on the ground the same way, so a flying piece is
    // planned from the rise it gets in the level, not from rest on its floor; a reference join (_ref) keeps the old walk)
    // (and out of a BALL / SPIDER into a flying mode on any higher floor, g158 step 2, RainbowRoad v15 s5: the plain ramp up a row
    // into the mouth launched a 2x ball into the gate's roof, the seeded repair flipped it over the step, and it met the wave
    // portal 2 rows over the floor its wave piece was checked from: every planned wave press was off. On its own floor to the
    // portal it rolls in as the piece's check has it)
    const rollIn = !hangs && prev.mode && next.mode && /^(ball|spider)$/.test(prev.mode) && /^(ship|wave|ufo|swing)$/.test(next.mode) && b > a;
    const fromLow = !!(!oneDoor && (modeUp && b - a >= 2 && prev.lowRise || rollIn) && !fromHigh && !prev._ref);   // (prev.lowRise: only where the caller knows the real section before -- typebuild's level and its checks; a generator's own replay from a flat run-up has no presses for the rise and keeps the ramp)
    // OUT OF AN OPEN FLYING EXIT (2026-11-28, the theme gallery's tall swing ended in a saw corridor ~14 rows up, the gated
    // mouth into the ship sat on the floor 3 columns on, and GD keeps a flying player in its 10-block band, so no route got
    // down: the gallery stopped clearing): when the last section flies (no floor, no ceiling at its exit), the join gets a
    // descent from the corridor's middle to the mouth, 1.5 columns a row, with a portal of the flying mode (R for a swing:
    // the ship + swing pair) every 3 rows on the way, each setting the band again around it
    const MOVER = { swing: "R", ship: "H", ufo: "U", wave: "A" }, flyEx = prev.mode && next.mode && prev.mode !== next.mode && MOVER[prev.mode] ? (ex && ex.row != null ? Math.max(a + 1, ex.row) : !a && ca == null ? exitRow(prev) : null) : null;
    // A FLYING EXIT CHANGES MODE IN THE MIDDLE, NOT ON THE GROUND (Evgeni 2026-11-28, the hellgate card's swing -> ship at
    // col 461: "when its flying (or any mode in a way), we could transition from anywhere, not only on the ground. in a way we
    // should transition more around the middle if possible"; the swing came down 14 rows to a portal on the floor and the
    // ship climbed 5 back to its tunnel): the gated portal sits at the next section's mouth (the middle of its way in), or
    // with an open entry up to 4 rows over its floor toward the exit; its band (5 rows each side) covers the mouth either way
    const er = flyEx != null ? entryRow(next) : null;
    // (into a ground mode with the plan's exit row known: the portal right at the exit row -- a ufo left 4 rows over a floor
    // portal could not fall there in the join and hit its wall, a ufo falls ~4x slower than a cube -- and `drop` flat columns
    // at the entry floor after it, where the cube / robot / ball / spider lands and rolls in as its plan was checked, from rest)
    const toGround = flyEx != null && ex && ex.row != null && GROUND.test(next.mode || "");
    const pr = fromHigh ? a : fromLow ? a + 1 : flyEx == null ? b + 1 : toGround ? Math.max(b + 1, Math.min(top0(prev, next) - 3, flyEx - 1)) : Math.max(b + 1, Math.min(top0(prev, next) - 3, er != null ? Math.round(er) - 1 : Math.min(flyEx - 1, b + 4)));
    const desc = flyEx != null && Math.abs(flyEx - pr) > (ex && ex.row != null ? 1 : 4) ? flyEx - pr : 0;
    // columns a row of descent: what the flying mode needs to come down with the button let go (a ufo falls slowest: one left
    // 4 rows over the portal hit the join's wall at 1.5 a row; the wave goes down at 45 degrees)
    const PER = { ufo: 2.6, ship: 1.6, swing: 1.6, wave: 1.2 }[prev.mode] || 1.5;
    // (down to the plan's own height at its way in, else the mouth's middle; a ship / ufo needs room to brake its fall there too)
    const erH = fromHigh || fromLow ? (en && en.row != null ? en.row : entryRow(next)) : null, PERN = { ufo: 2.6, ship: 2, swing: 1.6, wave: 1.2 }[next.mode] || 1.5;
    const PERU = { ufo: 1.8, ship: 1.6, swing: 1.6, wave: 1.2 }[next.mode] || 1.6;
    const drop = fromLow ? Math.ceil(Math.max(0, (erH != null ? erH : b + 1) - pr) * PERU) + 3 : fromHigh ? Math.ceil(Math.max(0, pr - (erH != null ? erH : b + 1)) * PERN) + (/^(ship|ufo)$/.test(next.mode) ? 4 : 2) : toGround && pr > b + 1 ? Math.ceil((pr - b - 1) * 1.2) + 2 : 0;   // (+2 rest columns, was 3: layout stats 2026-12-04, ship -> ball joins 1.7-2.4 s with no click)
    // A FLYER INTO A FLYER, NO SLOPE UP OR DOWN TO THE NEXT FLOOR (2026-12-23, smooth ship -> smooth swing: floors 0 -> 4 under a ship
    // already flying at the swing's way in made a 6-column core, 1.6 s with nothing to press, for all 8 seeds): what sets the length
    // is the height the flyer has to change (desc), and the next floor stands as one box in the join's last column
    // (prev.flyRow: the row its planned flight leaves at, typebuild's joinPrev; not known -> the slope as before)
    const flyRow = ex && ex.row != null ? ex.row : prev.flyRow, flyFly = flyRow != null && !fromHigh && !fromLow && prev.mode !== next.mode && FLY.test(prev.mode || "") && FLY.test(next.mode || "") && !drop,
      stepF = modeUp ? 5 : flyFly ? Math.ceil(Math.max(0, b - flyRow - 0.5) * PER) + 3 - Math.abs(b - a) : 2;
    let n0 = fromHigh || fromLow ? 3 : Math.max(3, Math.abs(b - a) + stepF, cb != null ? Math.abs(c1 - c0) + 2 : 0, desc && !toGround ? Math.ceil(Math.abs(desc) * PER) + 4 : 0), n = n0 + drop;
    // which term set the join's length (typebuild logs it: the core of a long join, 2026-12-06)
    const why = fromHigh ? "high exit" : fromLow ? `low exit (rows ${a} -> ${b}, rise in the air)` : ({ floor: Math.max(0, Math.abs(b - a) + stepF), roof: cb != null ? Math.abs(c1 - c0) + 2 : 0, descent: desc && !toGround ? Math.ceil(Math.abs(desc) * PER) + 4 : 0 });
    const whyS = typeof why === "string" ? why : (() => { const k = Object.keys(why).sort((u, v) => why[v] - why[u])[0]; return why[k] > 3 ? `${k} ${why[k]}${k === "floor" ? ` (rows ${a} -> ${b}${modeUp ? ", +5 into a flying mode" : ""})` : k === "roof" ? ` (roof ${c0} -> ${c1})` : ""}` : "minimum"; })() + (drop ? `, +${drop} drop` : "");
    // OUT OF A FLYING EXIT INTO A HIGHER GROUND FLOOR, NO STAIRCASE (Evgeni 2026-12-13 on RainbowRoad v14: "the joins are just so
    // fking annoying still"; v15's ship -> cube join was a 45-degree climb from the ground, rows 0 -> 7, under a ship already
    // flying at the door): the ship / ufo needs no ramp to climb, so the join is open air, then ONE box up to the next floor at
    // once, a lego step with a straight face, the landing on its flat top
    const flyBox = !fromHigh && !modeUp && prev.mode && next.mode && FLY.test(prev.mode) && GROUND.test(next.mode) && b > a;
    const fe0 = fromHigh || fromLow ? (() => a) : flyFly ? (x => x < n0 - 1 ? a : b) : flyBox ? (x => x < Math.floor(n0 / 2) ? a : b) : modeUp ? (x => a + Math.min(b - a, Math.max(0, x - 1))) : ramp(a, b, n0), N0 = n0, NN0 = n; let fe = fromLow ? (x => x >= NN0 - 2 ? b : a) : drop ? (x => x >= N0 ? b : fe0(x)) : fe0;
    const ce0 = c0 != null ? ramp(c0, c1, n0) : null; let ce = ce0 ? (x => ce0(Math.min(x, N0))) : null;
    // (from a high ground exit the player comes down under the roof: it stays over the portal's mouth and the descent, and
    // comes down to the next one's at 45 degrees only in the join's last columns)
    if (fromHigh && c1 != null) { const NN = n, mo = a + 2; ce = x => Math.max(c1, x <= n0 ? mo + 1 : 0, c1 + (NN - x)); } const top = Math.max(prev.h, next.h) - 1, out = [];
    // room for a beat (below): a cube / robot join with a long no-click gap and no flat 7 columns gets LEAD flat columns at its
    // start, at the exit floor, where the beat's spike goes -- only in a join that is a real bridge (7+ columns): with lego doors a 3-6 column join gets no extra columns for a beat (2026-12-04: they made a matched join 13 columns)
    const beatOk = ex && en && ex.tail != null && en.head != null && /^(cube|robot)$/.test(prev.mode || "") && ex.tail + n + en.head > BEAT_COLS;
    const flatAt = (f, k, N) => { for (let d = -3; d <= 3; d++) if (k + d < 0 || k + d > N || f(k + d) !== f(k)) return false; return true; };
    if (beatOk) { let any = false; for (let k = 3; k <= n0 - 4; k++) if (flatAt(fe, k, n)) any = true;
      if (!any && n0 >= 7) { const L = 7, f1 = fe, c1f = ce; fe = x => x < L ? a : f1(x - L); if (c1f) ce = x => c1f(Math.max(0, x - L)); n0 += L; n += L; } }
    // (a jump-in, see jumpsIn: the join's last RUN_IN columns flat at the entry floor -- run-up, take-off, spike, landing, portal:
    // a take-off on a ramp's slope is no jump, the cube is falling or launched there -- flat columns added at the end until they are)
    // (a cube leaving HIGH over a flying entry, fromHigh, keeps its floor a to the portal: the jump-in is on that floor, and the
    // run-up columns go in at the join's start, everything after them shifted, as the beat's)
    const jumpIn = !!(prev.mode && next.mode && prev.mode !== next.mode && /^(cube|robot)$/.test(prev.mode) && flyEx == null && (fromHigh || fromLow || !drop) && jumpsIn(next.tier)), JF = fromHigh || fromLow ? a : b;
    if (jumpIn) { const RUN_IN = 6, fits = (f, N) => N >= RUN_IN && Array.from({ length: RUN_IN }, (_, i) => N - 1 - i).every(k => f(k) === JF && f(k + 1) === JF);
      if (fromHigh || fromLow) { const E = Math.max(0, RUN_IN - n0); if (E) { const f1 = fe, c1f = ce; fe = x => x < E ? a : f1(x - E); if (c1f) ce = x => c1f(Math.max(0, x - E)); n0 += E; n += E; } }
      else { let E = 0; while (E < RUN_IN && !fits(fe, n0 + E)) E++; if (E) { const f1 = fe, NN = n0; fe = x => x >= NN ? b : f1(x); n0 += E; n += E; } } }
    // ROOM UNDER THE ROOF (g163, Hellgate v12 at block 587: a 2x spider left under its roof at row 5 into a ufo whose floor is
    // row 5; the floor ramped up 1 row a column while the roof climbed away over the whole join, so they met -- 1 row of room,
    // a dead join no route got past, and the join check rerolled sections for 4 rounds): wherever the roof would come within
    // ROOM rows of the floor under it, it is lifted to ROOM rows over it (a roof that climbs away climbs at least as fast as the
    // floor; past the top row it is simply open)
    if (ce) { const ce1 = ce, ROOM = 3; ce = x => Math.max(ce1(x), Math.max(fe(x), fe(x + 1)) + ROOM); }
    for (let k = 0; k < n; k++) { const p = fe(k), q = fe(k + 1), lo = Math.min(p, q);
      for (let r = 0; r < lo; r++) out.push({ t: "#", c: k, r });
      if (q > p && !flyBox && !flyFly && !fromLow) out.push({ t: "/", c: k, r: p }); if (q < p && !flyBox && !flyFly) out.push({ t: "\\", c: k, r: q });
      if (ce) { const u = ce(k), v = ce(k + 1), hi = Math.max(u, v), cap = Math.min(top, Math.max(ca != null ? prev.h : 0, cb != null ? next.h : 0) - 1);
        for (let r = hi; r <= cap; r++) out.push({ t: "#", c: k, r });
        if (v > u && u <= cap) out.push({ t: "r", c: k, r: u }); if (v < u && v <= cap) out.push({ t: "7", c: k, r: v }); } }
    // A MODE PORTAL NOBODY CAN SKIP (Evgeni 2026-11-27: "there are some portals that can be skipped in the connectors"):
    // when the mode changes, the portal (3 rows: floor+0..2) sits in the join's last column, and that column is walled from
    // the portal's top to the roof, the column before it slopes down into the mouth, so every way on goes through the portal
    let portal = null;
    const pc = n0 - 1;
    // (raised to pr over a flying exit: the column is walled under the portal too, the one before it slopes up into it)
    if (prev.mode && next.mode && prev.mode !== next.mode) { const lift = prev.flyRow != null && FLY.test(prev.mode || "") && !(ex && ex.row != null) && pr + 2 <= prev.flyRow;
      // THE MOUTH NEVER UNDER THE FLYER'S OWN ROW (2026-12-22, Hellgate's full song: a smooth ship's walls are free objects, so the map
      // reads open down to the ground and the mouth went to rows 4-6 under a ship leaving at row 7 whose band starts at row 6 (124 s),
      // and to rows 9-10 under one leaving at row 13, where typebuild's own gate corridor closed them (212 s): dead for every seed of
      // the next section). Where the caller knows the row the route leaves at (prev.flyRow, typebuild), the mouth opens up to it
      const mouth = lift ? Math.max(pr + 2, Math.min(top - 1, prev.flyRow + 2)) : pr + 2 + (jumpIn ? 1 : 0);   // (a jump-in arcs ~2.2 rows over its floor: the gate's roof a row higher, or its slope over the mouth caught the jump's top)
      portal = { c: pc, r: pr, mode: next.mode };
      const keep = out.filter(q => !((q.c === pc || q.c === pc - 1) && (q.r >= mouth || (pr > b + 1 && q.r < pr)))); out.length = 0; out.push(...keep);
      for (let r = mouth; r <= top; r++) out.push({ t: "#", c: pc, r });
      if (pc >= 1 && mouth + 1 <= top) { out.push({ t: "7", c: pc - 1, r: mouth }); for (let r = mouth + 1; r <= top; r++) out.push({ t: "#", c: pc - 1, r }); }
      // A FUNNEL, NOT A TOOTH (2026-12-22, Hellgate 1:34 v25 at 75.3 s: the roof hung 4 rows over the mouth, so that one column stood
      // down as a lone 1-wide tooth right before the portal and the ship flew into its face): out of a ship / UFO / swing the roof
      // comes down to the mouth one row a column, as far back as the join goes or until it meets the join's own roof. The wave is
      // left out: it dies on a slope with no D tile (typebuild waveArm / g196 own its exits). Not where the floor needs the room
      if (/^(ship|ufo|swing)$/.test(prev.mode)) for (let c = pc - 2, r = mouth + 1; c >= 0 && r < top; c--, r++) {
        const fl = Math.max(-1, ...out.filter(q => q.c === c && q.r < r && (q.t === "#" || q.t === "/" || q.t === "\\")).map(q => q.r));
        const at = out.filter(q => q.c === c && q.r > fl).map(q => q.r), roof = at.length ? Math.min(...at) : Infinity;
        if (roof <= r || r - fl < 4) break;
        for (const q of out) if (q.c === c && q.r === roof) q.t = "#";
        out.push({ t: "7", c, r }); for (let k = r + 1; k <= Math.min(top, roof - 1); k++) out.push({ t: "#", c, r: k }); }
      if (pr > b + 1) { for (let r = 0; r < pr; r++) out.push({ t: "#", c: pc, r }); if (pc >= 1) { for (let r = 0; r < pr - 1; r++) out.push({ t: "#", c: pc - 1, r }); out.push({ t: fromHigh ? "#" : "/", c: pc - 1, r: pr - 1 }); } } }
    // GRAVITY BACK TO NORMAL at a mode change (2026-11-27, the hellgate scene: a swing section ended upside down, the ship
    // after it flew upside down and the orb section's cube fell up into the sky -- every section is drawn and checked from
    // normal gravity): a normal-gravity portal in the gated mouth, one column before the mode portal, so it can't be skipped
    // Only when the player CAN come out upside down (Evgeni 2026-11-30: "sometimes i have 2 portals of the same gravity in a
    // row"): ball / spider / swing flip by a click; any other mode only by its own gravity portals and blue / green orbs and
    // blue pads, so it needs the N only when the last of those is not a normal portal (tools/gravrepeat.js)
    const lastG = (() => { let best = null; for (const q of prev.T) if ("GNBEK".includes(q.t) && (!best || q.c > best.c || (q.c === best.c && q.t !== "N"))) best = q; return best && best.t; })();
    if (portal && pc >= 1 && (/^(ball|spider|swing)$/.test(prev.mode) || (lastG && lastG !== "N"))) out.push({ t: "N", c: pc - 1, r: pr });
    let jump = null;
    if (portal && jumpIn && pc >= 3 && fe(pc - 2) === JF) { for (let k = out.length - 1; k >= 0; k--) if (out[k].c === pc - 2 && out[k].r === JF) out.splice(k, 1);
      jump = { c: pc - 2, r: JF }; out.push({ t: "i", c: pc - 2, r: JF, jumpIn: true }); }
    if (portal && desc && prev.mode === "swing") { const r = Math.round((flyEx + pr) / 2), k = Math.round(Math.abs(flyEx - r) * 1.5); if (Math.abs(desc) > 5 && k < pc - 1) out.push({ t: MOVER.swing, c: k, r }); }   // (a swing coming down: one band portal half way at most, never a row of them)
    else if (portal && desc) { const d = Math.sign(desc); for (let r = flyEx - 3 * d; d > 0 ? r >= pr + 1 : r <= pr - 1; r -= 3 * d) { const k = Math.round(Math.abs(flyEx - r) * 1.5); if (k < pc - 1) out.push({ t: MOVER[prev.mode], c: k, r }); } }
    // SLIDE-SAFE SURFACES AT A WAVE PORTAL (Evgeni 2026-11-28: "the merges between sections still bit wierd, probably worst on
    // the wave as it just crashes the grounds. can we the 'D' blocks near the wave so it can slide near the portals?"). The
    // wave slides flat faces but dies sliding off a block's end and flying head-on into a slope, and a join is all ends
    // and slopes. Into or out of a wave, every floor top and ceiling bottom near the portal gets a "D" tile (GD's D block,
    // 1755: the wave touches blocks safely; lib/physics.js dArm, UNCHECKED in the game) in the empty cell against it, 3 rows
    // tall in the level (tools/designthemes.js sampleOf), so it covers the surface's own cell too: into a wave the join's
    // last 5 columns and the next section's first 4, out of one the last 4 of the section before and the whole join.
    // Tiles can lie outside the join (c < 0 or c >= n): they land on the sections around it. The rule per mode:
    // knowledge/section_types.md "Where each mode can slide".
    // (prev.armed: a wave piece checked alone, its join leads to flat ground with no portal: the same tiles as in the level)
    if (portal && (prev.mode === "wave" || next.mode === "wave") || prev.armed) {
      const cols = new Map(), occ = new Set(out.map(q => q.c + "," + q.r));
      const add = (c, src, sc) => { if (!cols.has(c)) cols.set(c, [src, sc]); };
      // (from a high ground exit the portal's own floor too: the wave starts on it)
      if (next.mode === "wave") { for (let k = Math.max(0, fromHigh || fromLow ? pc - 1 : n - 5); k < n; k++) add(k); for (let k = 0; k < Math.min(4, next.w); k++) add(n + k, next, k); }
      if (prev.mode === "wave" || prev.armed) { for (let k = 0; k < n; k++) add(k); for (let k = 1; k <= Math.min(4, prev.w); k++) add(-k, prev, prev.w - k); }
      for (const [c, [src, sc]] of cols) {
        const m = src ? at(src.T, sc) : at(out, c), h = src ? src.h : top + 1, free = r => r >= 0 && r < h && !m.has(r) && !occ.has(c + "," + r);
        let f = 0; while (FLOOR.test(m.get(f) || ".")) f++;
        if (f > 0 && free(f)) out.push({ t: "D", c, r: f });
        if (CEIL.test(m.get(h - 1) || ".")) { let r = h - 1; while (r - 1 >= 0 && CEIL.test(m.get(r - 1) || ".")) r--; if (r - 1 > f && free(r - 1)) out.push({ t: "D", c, r: r - 1 }); }
      }
    }
    // a ball / spider let in high keeps the band its portal set (GD: the portal's height sets the band's floor; it rolled on an
    // invisible floor 2 rows over the real one): a second portal of its mode on the entry floor at the drop's end sets it again
    // A BEAT IN A LONG GROUND JOIN (Evgeni 2026-12-04, layout stats: 22 of 68 joins left over 1.4 s with no click; DESIGN_RULES
    // "joins" <= 1.4 s): a cube / robot running through a join whose no-click gap (the section before's tail + the join + the next
    // one's head, from the plans: edgesOf tail / head) is over BEAT_COLS gets one spike on a flat stretch of the join floor, 3
    // columns of run-up and 3 of landing, clear of the portal; the press over it is the join's (lib/combo.js fixJoin finds it).
    // Only where both plans are known (typebuild has its own joinJump).
    let beat = null;
    if (beatOk) { const lim = portal ? pc - (jump ? 6 : 3) : n - 3, mid = Math.max(3, Math.min(lim, (n + en.head - ex.tail) / 2)); let best = null;   // halves the gap: tail + k ~ (n - k) + head
      for (let k = 3; k <= lim; k++) if (flatAt(fe, k, n) && (best == null || Math.abs(k - mid) < Math.abs(best - mid))) best = k;
      if (best != null && !out.some(q => q.c === best && q.r === fe(best))) { beat = { c: best, r: fe(best) }; out.push({ t: "^", c: best, r: fe(best) }); } }
    // (a low exit: a portal of the new flying mode, no wall, where the rise ends, so GD's band is the one the piece was checked
    // with -- the first portal stood rows under the piece; tools/typebuild.js joinPad puts its wall at this join's portal column)
    // (and one on the way up every 4 rows: GD's band is 10 rows round the first portal, so a rise of 5+ rows met the band's roof before the next floor's top and
    // nothing got in: GDLM 141's spider -> wave, rows 6 -> 12, a dead join for every wave it was given, 2027-01-02)
    if (portal && fromLow && MOVER[next.mode]) { const up = Math.round(erH != null ? erH : b + 1), per = next.mode === "wave" ? 1 : PERU; for (let d = 4; pr + d < Math.max(b + 1, up); d += 4) { const c = portal.c + Math.round(d * per); if (c < n - 1) out.push({ t: MOVER[next.mode], c, r: pr + d }); } }
    // (into a wave that last one stands ON its 45-degree climb, not at the join's end: there the wave was already at the roof of the band before, flew over the portal and
    // played the whole part in a band a row too low, its turns cut flat by a roof nobody sees: GDLM 141's last wave, 2027-01-02)
    if (portal && fromLow && MOVER[next.mode]) { const r = Math.max(b + 1, Math.round(erH != null ? erH : b + 1)); out.push({ t: MOVER[next.mode], c: next.mode === "wave" ? Math.min(n - 1, portal.c + Math.max(2, r - pr + 1)) : n - 1, r }); }
    let portal2 = portal && drop && /^(ball|spider)$/.test(next.mode || "") ? { c: n - 1, r: b + 1, mode: next.mode } : null;
    // ... and a flying player let in high (fromHigh) too: GD sets its band from the portal's height (lib/physics.js BAND), so the
    // high portal put an invisible floor 4 rows up inside the piece (layout stats insane run 2: a wave slid on it). A second
    // portal of its mode where it comes down sets the band the piece was checked with: the same row as its alone run-up's
    // portal (lib/planreplay.js level: a join from a plain cube), or, where that band sits on the ground, any row up to 5
    if (portal && fromHigh && FLY.test(next.mode || "")) { const ref = join({ mode: "cube", T: [], w: 1, h: next.h, _ref: true }, next), rA = ref.portal ? ref.portal.r : b + 1;
      const r2 = rA <= 5 ? Math.max(1, Math.min(5, Math.round(erH != null ? erH : b + 1))) : rA; portal2 = { c: n - 1, r: r2, mode: next.mode }; }
    return { n, tiles: out, floor: b, portal, portal2, beat, jump, why: whyS, low: fromLow, exitFloor: a };
  }
  const api = { join, floorEdge, ceilEdge, exitRow, entryRow, edgesOf, jumpsIn, jumpLead, JUMPIN_LEAD, JUMP_IN_FROM };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SceneJoin = api;
})(typeof window !== "undefined" ? window : this);
