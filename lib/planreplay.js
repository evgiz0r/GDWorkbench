// A generated section's planned presses replayed in the real physics, in node AND in the browser (the catalogue's 🎲
// generator). Evgeni 2026-11-28: "i did get some deaths in cube ( on the top ), and some in the stairpath" -- the page had no
// physics and drew each type's own planner path, which can leave the real one (a fake death on the picture, or a real one
// hidden). This builds the same level tools/layoutcheck.js specOf + make.js build make for the gameplay (the run-up, the
// join in front, the map, the join after; no deco) and runs it with lib/physics.js. tests/planreplay.js checks it against
// layoutcheck.planCheck on many pieces.
//   PR.replay(z, {GD, SJ}) -> {ok, path: [[col, row], ...], dieCol, dieRow, why}
(function (root) {
  "use strict";
  const RUN = 8;   // as tools/layoutcheck.js
  const SMALL_SPIKE = 0.5, MEDIUM_SPIKE = 0.75;   // a small spike's default size (Stereo Madness's half spike); sectiongen's squish sets it by tier
  const PORTAL = { cube: 12, ship: 13, wave: 660, ufo: 111, ball: 47, robot: 745, spider: 1331, swing: 1933 };
  const SPEED = { "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 };
  // 2:1 slope anchors (tails b d f h hold no object) and speed portals by letter (0 = 0.5x, 1 = 1x, 2 = 2x, 3 = 3x, 4 = 4x)
  const SHALLOW = { a: { fx: false, fy: false }, c: { fx: true, fy: false }, e: { fx: false, fy: true }, g: { fx: true, fy: true } };
  const SPEEDCH = { "0": 200, "1": 201, "2": 202, "3": 203, "4": 1334 };
  // a section map -> [kind, col, row, extra] (the same table as tools/designthemes.js sampleOf; kinds as GD ids)
// TOWER letters (tools/towergen.js, knowledge/section_types.md "Tower climb"): T red pad (on the cell's floor), < > a rotate-
  // gameplay turn (2900) to travel left / right. The turns chain through GD's trigger channels, bottom row first: the k-th
  // sits in channel 40+k (the first in 0) and switches to the next; the last switches back to 0 (the rest of the level).
  function towerTurns(MAP) { const H = MAP.length, L = [];
    MAP.forEach((line, i) => [...line].forEach((ch, c) => { if (ch === "<" || ch === ">") L.push({ c, r: H - 1 - i }); }));
    L.sort((a, b) => a.r - b.r || a.c - b.c); const m = new Map(), chan = k => k === 0 ? 0 : 40 + k;
    L.forEach((q, k) => m.set(q.c + "," + q.r, { "170": String(chan(k)), "171": "1", "173": String(k + 1 === L.length ? 0 : chan(k + 1)) }));
    return m; }
  // path: the piece's planned path ([col, row] points), optional: a long gravity run's portal goes where the path crosses it
  function cells(MAP, path) { const out = [], TURNS = towerTurns(MAP);
    MAP.forEach((line, i) => { const r = MAP.length - 1 - i;
      [...line].forEach((ch, c) => {
        if (ch === "#" || ch === ":") out.push([1, c, r]);
        else if ("/\\7r".includes(ch)) out.push([1338, c, r, { flipX: ch === "\\" || ch === "r", flipY: ch === "7" || ch === "r" }]);
        // 2:1 SLOPES (Evgeni 2026-12-12, smooth flying corridors: tools/smoothfly.js): GD's 60 x 30 slope (1339) over two cells,
        // the object at the anchor letter, the tail letter only marks the cell taken. a / b floor rising, c / d floor falling,
        // e / f ceiling falling to the right (as "7"), g / h ceiling rising (as "r") -- anchor left, tail right
        else if (SHALLOW[ch]) out.push([1339, c, r, { dx: 15, flipX: SHALLOW[ch].fx, flipY: SHALLOW[ch].fy }]);
        else if (SPEEDCH[ch] != null) out.push([SPEEDCH[ch], c, r]);
        else if (ch === "^") out.push([8, c, r]);
        else if (ch === "v") out.push([8, c, r, { rot: 180 }]);
        // the third of a squished triple, on its floor and against the spike beside it (Evgeni 2026-11-29: "the 3d spike is in
        // the air", "3rd spike has to be smaller, on the floor, tight to the other spike"): spike 8 scaled by key 32 -- i / j
        // small (j hanging), m / n medium; the size per cell from z.offsets (sectiongen's squish, by tier)
        else if ("ijmn".includes(ch)) out.push([8, c, r, smallSpike(MAP, c, r, ch === "j" || ch === "n", "mn".includes(ch) ? MEDIUM_SPIKE : null)]);
        else if (ch === "o") out.push([1706, c, r, { dy: -15 }]);
        else if (ch === "q") out.push([1707, c, r, { dy: -15 }]);
        else if (ch === "s") out.push([1707, c, r, { dy: -8 }]);
        else if (ch === "G" || ch === "N") { const at = q => q < 0 || q >= MAP.length ? "" : MAP[MAP.length - 1 - q][c];   // a run up the column = one stretched portal (as sampleOf)
          if (at(r - 1) !== ch) { let k = 1; while (at(r + k) === ch) k++; const id = ch === "G" ? 11 : 10, sc = k * 30 / 85;
            // PORTALS NORMAL SIZE (Evgeni 2026-12-04, g091: a gate portal stretched 3.2x hung over the path in the layout lab;
            // DESIGN_RULES "portals normal size"): a run up to 1.3x is one portal over it, a longer one is ONE plain portal at the
            // row the plan crosses the column (the run's middle with no path), as typebuild does it in a level (there it also
            // follows the player)
            if (k === 1) out.push([id, c, r]); else if (sc <= 1.3) out.push([id, c, r, { dy: (k - 1) * 15, props: { "129": String(+sc.toFixed(3)) } }]);
            else { let rr = null; if (path && path.length) { const near = path.reduce((b, p) => Math.abs(p[0] - c - 0.5) < Math.abs(b[0] - c - 0.5) ? p : b, path[0]); if (Math.abs(near[0] - c - 0.5) < 2) rr = near[1]; }
              // no path there: a run standing on the floor gets typebuild's static gate (1.3x on its foot), else its middle
              if (rr == null && r <= 1) out.push([id, c, r, { dy: +(85 * 1.3 / 2 - 15).toFixed(1), props: { "129": "1.3" } }]);
              else out.push([id, c, Math.max(r, Math.min(r + k - 1, Math.round(rr == null ? r + (k - 1) / 2 : rr)))]); } } }
        else if (ch === "D") out.push([1755, c, r, { props: { "129": "3" } }]);
        else if ("WHUALPC".includes(ch)) out.push([{ W: 1933, H: 13, U: 111, A: 660, L: 47, P: 1331, C: 12 }[ch], c, r]);
        else if (ch === "X") out.push([286, c, r]);
        else if (ch === "Z") out.push([287, c, r]);
        else if (ch === "I") out.push([101, c, r]);   // mini portal (tools/shipmoves.js mini squeeze)
        else if (ch === "S") out.push([99, c, r]);    // normal-size portal
        else if (ch === "Y") out.push([36, c, r]);
        else if (ch === "B") out.push([84, c, r]);
        else if (ch === "E") out.push([1022, c, r]);
        else if (ch === "O") out.push([1333, c, r]); else if (ch === "F") out.push([1330, c, r]);
        else if (ch === "Q") out.push([1704, c, r]); else if (ch === "M") out.push([1751, c, r]);
        else if (ch === "↗" || ch === "↘") out.push([1704, c, r, { rot: ch === "↗" ? -45 : 45 }]);   // a dash orb turned 45 degrees: the dash goes up / down (tools/stepgen.js dash)
        else if (ch === "J") out.push([35, c, r, { dy: -13 }]);
        else if (ch === "K") out.push([67, c, r, { dy: -13 }]);
        // k pink pad on the floor; p / l a yellow / pink pad hanging from the roof (for a player upside down; tools/stepgen.js hop)
        else if (ch === "k") out.push([140, c, r, { dy: -13 }]);
        else if (ch === "p" || ch === "l") out.push([ch === "p" ? 35 : 140, c, r, { dy: 13, flipY: true }]);
        else if (ch === "T") out.push([1332, c, r, { dy: -13 }]);
        else if (ch === "<" || ch === ">") out.push([2900, c, r, { props: Object.assign({ "166": "2", "167": ch === "<" ? "3" : "4" }, TURNS.get(c + "," + r)) }]);
        else if (ch === "R") { out.push([13, c - 0.25, r]); out.push([1933, c + 0.25, r]); }
      }); });
    return hazardsClear(sawsClear(MAP, out)); }
  // SAWS CLEAR OF BLOCKS, SPIKES AND EACH OTHER (moved here from tools/designthemes.js 2026-12-04 so every builder of a piece
  // draws it the same: the section checks (make.js via designthemes sampleOf) scaled the saws, lib/combo.js and the page did
  // not, so a joined run met full-size saws the piece was never checked with -- layout stats, extreme run 3). K: the kinds of
  // block / slope / spike in the list (ids here, names in designthemes)
  const KINDS = { block: 1, slope: 1338, spike: 8 };
  function spikeTri(o) { const ex = o[3] || {}, s = +((ex.props || {})[32] || 1), cx = o[1] * 30 + 15 + (ex.dx || 0), cy = o[2] * 30 + 15 + (ex.dy || 0), up = Math.round(+(ex.rot || 0)) % 360 !== 180 ? 1 : -1;
    return [[cx - 15 * s, cy - up * 15 * s], [cx + 15 * s, cy - up * 15 * s], [cx, cy + up * 15 * s]]; }
  function hazardsClear(objs, K) { K = K || KINDS;
    const saws = [], tris = [];
    for (const o of objs) { if (SAW_VIS[o[0]]) saws.push(o); else if (o[0] === K.spike) tris.push(spikeTri(o)); }
    if (!saws.length) return objs;
    const pos = o => { const ex = o[3] || {}; return [o[1] * 30 + 15 + (ex.dx || 0), o[2] * 30 + 15 + (ex.dy || 0)]; };
    const scl = o => +(((o[3] || {}).props || {})[32] || 1), R = o => SAW_VIS[o[0]] * scl(o);
    const setS = (o, s) => { o[3] = Object.assign({}, o[3] || {}); o[3].props = Object.assign({}, o[3].props || {}, { 32: String(+Math.max(0.45, s).toFixed(2)) }); };
    // blocks as drawn (block and slope cells as squares) for the room a moved saw has
    const blocks = objs.filter(o => o[0] === K.block || o[0] === K.slope).map(o => [o[1] * 30, o[2] * 30]);
    const toBlocks = (x, y) => { let m = Infinity; for (const [bx, by] of blocks) { if (Math.abs(bx + 15 - x) > 75 || Math.abs(by + 15 - y) > 75) continue;
      m = Math.min(m, Math.hypot(Math.max(bx - x, 0, x - bx - 30), Math.max(by - y, 0, y - by - 30))); } return m; };
    const toSpikes = (x, y) => { let m = Infinity; for (const T of tris) { if (Math.abs(T[2][0] - x) > 60 || Math.abs(T[2][1] - y) > 60) continue; m = Math.min(m, triDist(x, y, T)); } return m; };
    for (const o of saws) { const [x, y] = pos(o), r = R(o), m = toSpikes(x, y); if (m >= r - 1) continue;
      // on top of the spike it sits in (a saw stacked on a spike's tip): moved up off an upright one, down off a hanging one,
      // as little as it takes, while it stays clear of blocks; else scaled to the room it has
      const near = tris.filter(T => Math.abs(T[2][0] - x) < 30 && Math.abs(T[2][1] - y) < 45), up = near.some(T => T[2][1] > T[0][1]) ? 1 : near.length ? -1 : 0; let moved = false;
      if (up) for (let k = 1; k <= 30; k++) { const y2 = y + up * k; if (toSpikes(x, y2) >= r - 1 && toBlocks(x, y2) >= r - 1) { o[3] = Object.assign({}, o[3] || {}, { dy: +(((o[3] || {}).dy || 0) + up * k).toFixed(1) }); moved = true; break; } }
      if (!moved) setS(o, Math.min(scl(o), (m - 1) / SAW_VIS[o[0]])); }
    // each saw by the tightest of its pairs, all from the sizes before this pass: a row of them comes out even
    const f = saws.map(() => 1), P = saws.map(pos), R0 = saws.map(R);
    for (let i = 0; i < saws.length; i++) for (let j = i + 1; j < saws.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
      if (d > 70 || R0[i] + R0[j] <= d - 1) continue; const k = Math.max(0, d - 1) / (R0[i] + R0[j]); f[i] = Math.min(f[i], k); f[j] = Math.min(f[j], k); }
    saws.forEach((o, i) => { if (f[i] < 1) setS(o, scl(o) * f[i]); });
    return objs; }
  // SAWS NEVER INSIDE A STRUCTURE (Evgeni 2026-11-30: "we have some saws inside structures. just put on top of the block if
  // possible, or scale it to the size so it doesnt overlap with the blocks ( by the generator )"): a saw whose drawn disc (its
  // hitbox / 0.75: 1706 ~29, 1707 ~16 units) reaches into a block cell is lifted to rest on the block when it sits on one (or
  // hangs under it), else scaled down (key 32, the hitbox scales with it) to the room it has, not under 0.45. The section
  // checks build from this same list, so a seed whose route the change touches is checked as it is drawn.
  // tools/sawblock.js checks a finished level.
  const SAW_VIS = { 1706: 21.6 / 0.75, 1707: 12 / 0.75 };
  // a point's distance to a triangle (0 inside): the slopes' solid half for sawsClear and tools/sawblock.js
  function triDist(x, y, T) {
    const side = (a, b) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const s0 = side(T[0], T[1]), s1 = side(T[1], T[2]), s2 = side(T[2], T[0]);
    if ((s0 >= 0 && s1 >= 0 && s2 >= 0) || (s0 <= 0 && s1 <= 0 && s2 <= 0)) return 0;
    let m = Infinity;
    for (let i = 0; i < 3; i++) { const a = T[i], b = T[(i + 1) % 3], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
      m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); }
    return m; }
  function sawsClear(MAP, SAMPLE) {
    // slopes count as their solid half (GDLM 101 regen, Evgeni 2026-12-02: "saw merged into the structure" -- a small saw at a
    // slope's foot, 5 units into it, that a blocks-only test passed; GENERATOR_ISSUES g040): the square corner of "/" is
    // bottom-right, "\\" bottom-left, "7" top-right, "r" top-left (sectiongen DUAL_FLIP)
    const H = MAP.length, ch = (c, r) => r >= 0 && r < H && c >= 0 ? (MAP[H - 1 - r] || "")[c] || "." : ".";
    const CORNER = { "/": [1, 0], "\\": [0, 0], "7": [1, 1], "r": [0, 1] };
    const blk = (c, r) => "#:".includes(ch(c, r)) || !!CORNER[ch(c, r)];
    const dist = (x, y, c, r) => { const k = CORNER[ch(c, r)];
      if (k) return triDist(x, y, [[c + k[0], r + k[1]], [c + 1 - k[0], r + k[1]], [c + k[0], r + 1 - k[1]]].map(([a, b]) => [a * 30, b * 30]));
      const dx = Math.max(c * 30 - x, 0, x - (c + 1) * 30), dy = Math.max(r * 30 - y, 0, y - (r + 1) * 30); return Math.hypot(dx, dy); };
    const room = (x, y, c0, r0) => { let m = Infinity; for (let c = c0 - 2; c <= c0 + 2; c++) for (let r = r0 - 2; r <= r0 + 2; r++) if (blk(c, r)) m = Math.min(m, dist(x, y, c, r)); return m; };
    for (const e of SAMPLE) { const R = SAW_VIS[e[0]]; if (!R) continue;
      const c = e[1], r = e[2], ex = e[3] = Object.assign({}, e[3] || {}), x = c * 30 + 15, y = r * 30 + 15 + (ex.dy || 0);
      if (room(x, y, c, r) >= R - 1) continue;
      // resting on the block under it (its centre on the block's top): lifted so the disc sits on it; hanging under one: lowered
      const on = blk(c, r - 1) && y - r * 30 < R, under = blk(c, r + 1) && (r + 1) * 30 - y < R;
      let best = { dy: ex.dy || 0, rm: room(x, y, c, r) };
      for (const dy of (on ? [R + 0.5 - 15] : under ? [15 - R - 0.5] : []).concat([0])) { const rm = room(x, r * 30 + 15 + dy, c, r);
        if (rm >= R - 1) { best = { dy, rm }; break; } if (rm > best.rm + 0.5) best = { dy, rm }; }   // else the cell's centre: the most room
      ex.dy = +best.dy.toFixed(1);
      const y2 = r * 30 + 15 + (ex.dy || 0), rm = room(x, y2, c, r);
      if (rm < R - 1) ex.props = Object.assign({}, ex.props || {}, { 32: String(+Math.max(0.45, (rm - 1) / R).toFixed(2)) });
    }
    return SAMPLE; }
  // A SMALL SPIKE (the third of a squished triple; Evgeni 2026-11-29: "3rd spike has to be smaller, on the floor, tight to
  // the other spike", "the bigger the 3rd spike the harder it is, but always on the ground and adjustent to the other
  // spikes"): a full spike (8) scaled by s (key 32), its base on the floor (or the roof, hanging) and pushed against the
  // spike beside it. s is the difficulty knob: the piece's z.offsets {"c,r": [dx, dy, s]} sets it, SMALL_SPIKE the default.
  // tools/designthemes.js sampleOf does the same; tests/smallspike.js checks both
  function smallSpike(MAP, c, r, hang, s) { const H = MAP.length, at = cc => cc < 0 || cc >= MAP[0].length ? "." : MAP[H - 1 - r][cc],
      big = hang ? "vjn" : "^im", side = big.includes(at(c - 1)) && !big.includes(at(c + 1)) ? -1 : big.includes(at(c + 1)) && !big.includes(at(c - 1)) ? 1 : 0;
    return smallGeom({ side, hang }, s == null ? SMALL_SPIKE : s); }
  function smallGeom(sm, s) { const k = 15 * (1 - s);
    return { small: sm, rot: sm.hang ? 180 : 0, dx: sm.side * k, dy: sm.hang ? k : -k, props: { "32": String(s) } }; }
  function offs(list, o) { if (!o || !Object.keys(o).length) return list;
    return hazardsClear(list.map(q => { const d = o[Math.floor(q[1]) + "," + Math.floor(q[2])]; if (!d) return q;
      let ex = Object.assign({}, q[3] || {}); if (ex.small && d[2]) ex = Object.assign(ex, smallGeom(ex.small, d[2]));
      ex.dx = (ex.dx || 0) + (d[0] || 0); ex.dy = (ex.dy || 0) + (d[1] || 0); return [q[0], q[1], q[2], ex]; })); }
  // +v.toFixed(2) / (3) without making the text: the nearest hundredth (thousandth), and the text only within a hair of a tie
  const fixed = (v, k, d) => { const q = v * k, m = Math.round(q); return Math.abs(Math.abs(q - Math.floor(q)) - 0.5) < 1e-6 || !(Math.abs(q) < 1e12) ? +v.toFixed(d) : m / k; };
  const fix2 = v => fixed(v, 100, 2), fix3 = v => fixed(v, 1000, 3);
  const obj = ([id, col, row, e]) => { e = e || {}; const props = {}; if (e.props) Object.assign(props, e.props);
    return { id, x: fix3(col * 30 + 15 + (e.dx || 0)), y: row * 30 + 15 + (e.dy || 0), rot: e.rot || 0, flipX: !!e.flipX, flipY: !!e.flipY, props }; };
  // o.exitGate {a, b} (rows): the way out as a level's join makes it out of a flying mode (tools/typebuild.js: a wall with a gate
  // round the row the player leaves at, open past it) instead of the flat cube join, so a held / let-go run that gets out through
  // the gate lives on, as it does in the level (g122, 2026-12-06: GDLM 110's ship hold rode out of the piece through the 5-row gate
  // and skipped its last 3 presses; the piece's own check met the flat join's roof and died)
  // FREE OBJECTS (tools/smoothfly.js, 2026-12-12): z.free = [{id, x, y, rot, props}] placed off the grid, x / y in units from
  // the piece's column 0 / row 0 corner (curved wall deco and the hidden saws that are its hitbox) -> spec cells
  function freeCells(free, x0) { const out = []; for (const f of free || []) { const c = Math.floor(f.x / 30), r = Math.floor(f.y / 30);
    out.push([f.id, x0 + c, r, { dx: +(f.x - c * 30 - 15).toFixed(3), dy: +(f.y - r * 30 - 15).toFixed(3), rot: f.rot || 0, props: f.props }]); } return out; }
  function level(z, SJ, o) { o = o || {};
    const w = z.map[0].length, h = z.map.length, flat = { T: [], w: 1, h }, T = [];
    z.map.forEach((l, i) => [...l].forEach((t, c) => { if (t !== ".") T.push({ t, c, r: h - 1 - i }); }));
    // z.runFloor (tools/typebuild.js runOn, g158): the run-up on the floor the section before leaves on, rows 0..runFloor-1 solid
    const RF = z.runFloor | 0, RR = z.runRoof != null && z.runRoof > RF + 2 && z.runRoof < h ? z.runRoof : null, rfT = []; for (let r = 0; r < RF; r++) rfT.push({ t: "#", c: 0, r });
    if (RR != null) for (let r = RR; r < h; r++) rfT.push({ t: "#", c: 0, r });   // (z.runRoof: and under the roof it leaves under -- the level's join reads both edges)
    const RM = z.runMode && PORTAL[z.runMode] ? z.runMode : "cube", a = SJ.join(Object.assign({ mode: RM }, flat, RF ? { T: rfT } : {}, RF || z.runMode ? { lowRise: true } : {}), { T, w, h, mode: z.mode }), b = SJ.join({ T, w, h, armed: z.mode === "wave" }, flat), POST = Math.max(0, z.runPost | 0), x0 = RUN + a.n + POST;
    const mapOf = (tiles, n) => { const g = Array.from({ length: h }, () => Array(n).fill(".")); for (const q of tiles) if (q.r < h && q.c >= 0 && q.c < n) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
    const list = [], put = (map, dc, o, p) => { for (const q of offs(cells(map, p), o)) list.push([q[0], q[1] + dc, q[2], q[3]]); };
    if (RF || RR != null) { const run = []; for (let c = 0; c < RUN; c++) { for (let r = 0; r < Math.min(c, RF); r++) run.push({ t: "#", c, r }); if (c < RF) run.push({ t: "/", c, r: c }); if (RR != null && c >= 2) for (let r = RR; r < h; r++) run.push({ t: "#", c, r }); }   // (a 45-degree ramp up from the spawn, then the floor)
    put(mapOf(run, RUN), 0); }
    put(mapOf(a.tiles, a.n), RUN);
    // z.runPost / z.runShift (tools/typebuild.js runOn, g184 round 3): the level's join has flat tail columns after the core (copies
    // of its last column) and its portal moved by runShift columns: the check gets the same, so its player meets the portal as
    // the level's does
    if (POST) { const lastT = a.tiles.filter(q => q.c === a.n - 1 && q.t === "#"), tl = []; for (let k = 0; k < POST; k++) for (const q of lastT) tl.push({ t: "#", c: k, r: q.r }); put(mapOf(tl, POST), RUN + a.n); }
    put(z.map, x0, z.offsets, z.path);
    if (o.exitGate) { for (let r = 0; r < h + 4; r++) if (r < o.exitGate.a || r > o.exitGate.b) list.push([1, x0 + w + 2, r]); }
    else put(mapOf(b.tiles, b.n), x0 + w);
    const on = [...a.tiles.filter(q => q.c >= a.n).map(q => ({ t: q.t, c: q.c - a.n, r: q.r })), ...b.tiles.filter(q => q.c < 0).map(q => ({ t: q.t, c: w + q.c, r: q.r }))]
      .filter(q => q.c >= 0 && q.c < w && q.r < h && z.map[h - 1 - q.r][q.c] === ".");
    if (on.length) put(mapOf(on, w).map(l => l.replace(/[^D]/g, ".")), x0);
    for (const q of freeCells(z.free, x0)) list.push(q);
    if (RM !== "cube") list.unshift([PORTAL[RM], Math.min(RUN - 1, RF + 1), RF + 1]);   // (z.runMode: the run-up in the mode the section before leaves in)
    if (z.mode !== "cube") list.unshift(a.portal ? [PORTAL[z.mode], RUN + a.portal.c + (z.runShift | 0), a.portal.r] : [PORTAL[z.mode], RUN - 3, 1]);
    // portalCol: the mode portal's column relative to the piece (negative: in the join before it) -- where the level's grace
    // window starts (tools/transitions.js), for tools/stepgen.js's held-entry check (g177)
    return { objects: list.map(obj), x0, end: x0 + w + (o.exitGate ? 3 : b.n), portalCol: z.mode !== "cube" ? (a.portal ? a.portal.c + (z.runShift | 0) - a.n - POST : -3 - a.n - POST) : null };
  }
  // o.hold: the button held from the piece's start to past its end instead of the plan; o.every: the path's step in ticks
  // (as tools/layoutcheck.js planCheck, so sectiongen's forced-click passes run on it in the page)
  // the start state and one tick after it (all replay needs for the tick <-> column clock): two ticks, not a whole free run
  // (it was a full press-less run of the piece on every replay, half of every replay's time -- stepgen profile 2026-12-08)
  function startPair(GD, w) { if (!GD.startState || !GD.step) return GD.run(w, []).path;
    const s0 = GD.startState(w), s1 = GD.cloneState(s0); GD.step(w, s1, { press: false, held: false }); return [s0, s1]; }
  // RESUMED RUNS (2026-12-08, Evgeni: "speed first that sounds like a bug" -- the click-by-click generator, tools/stepgen.js,
  // replays its piece thousands of times, each a map that differs from an earlier one only right of some column, with the same
  // presses up to there; every replay ran from column 0, so a 120-column piece cost O(n^2)). replay(z, deps, {cache: {}}) keeps
  // its runs (world + a state every RES_EVERY ticks); a later replay starts from the latest kept state where the player is still
  // RES_GAP columns left of the first changed column and before the first changed input. step() is a pure function of the world,
  // the state and the input, and an object that far right can't touch the player yet, so the run is the same (tests/stepgen.js
  // "resume" checks it against plain runs). Orbs the state has used are matched by id + place (object order differs between maps).
  const RES_EVERY = 8, RES_GAP = 4, RES_KEEP = 12, RES_IDX = ["dtI", "slopeI", "snapI"];   // state fields that index the world's objects
  // POINTS, NOT STATES (2026-12-12 SPARSE PATHS, 2026-12-23: a third of a piece's time was still cloned states and the whole path
  // written out again for every replay): replay() needs a run's path only as [col, row] points every `st` ticks, so a run keeps
  // those (pts[k] = tick t1 + k st, `at(s)` makes one, null = outside the piece) and a resumed run starts with a copy of them.
  // Points are shared between results: read only. B = built()'s piece ({L, w}): a run on the same world needs no map compare.
  const colsOf = m => { const W = m[0].length, H = m.length, k = []; for (let c = 0; c < W; c++) { let s = ""; for (let r = 0; r < H; r++) s += m[r][c]; k.push(s); } return k; };
  const keyOf = ob => ob.id + "|" + ob.x + "|" + ob.y;
  function resumeRun(GD, B, ev, z, cache, st, at) { const { w, L } = B;
    const map = new Map(); for (const e of ev) { if (typeof e === "number") { map.set(e, "press"); if (!map.has(e + 1)) map.set(e + 1, "release"); } else map.set(e.tick, e.type); }
    const list = [...map.entries()].sort((a, b) => a[0] - b[0]), W = z.map[0].length, H = z.map.length, max = GD.maxTicksOf(w);
    const cols = B.cols || (B.cols = colsOf(z.map)), runs = cache.runs || (cache.runs = []);
    let best = null, bt = -1;
    for (const e of runs) {
      if (e.st !== st || e.W !== W || e.H !== H || e.x0 !== L.x0 || e.skyY !== w.skyY || e.endX !== w.endX) continue;
      let c0 = 0; if (e.w === w) c0 = Infinity; else while (c0 < W && e.cols[c0] === cols[c0]) c0++;
      let i = 0; while (i < list.length && i < e.list.length && list[i][0] === e.list[i][0] && list[i][1] === e.list[i][1]) i++;
      const t0 = Math.min(i < list.length ? list[i][0] : Infinity, i < e.list.length ? e.list[i][0] : Infinity);
      const xLim = (L.x0 + c0 - RES_GAP) * 30;
      let k = -1; for (let j = 0; j < e.snaps.length; j++) { const sn = e.snaps[j]; if (sn.s.tick < t0 && sn.s.x < xLim) k = j; else break; }
      if (k >= 0 && e.snaps[k].s.tick > bt) { bt = e.snaps[k].s.tick; best = { e, k }; }
    }
    let s, pts = [], t1 = -1, held = false;
    if (best) {
      // a snapshot keeps the objects it indexes by key (id + place): its run may have inherited it from a run on another map
      const sn = best.e.snaps[best.k]; s = GD.cloneState(sn.s); held = sn.held;
      if (sn.usedK.length || Object.keys(sn.idxK).length) { const ix = B.index || (B.index = new Map(w.objects.map((ob, i) => [keyOf(ob), i]))), re = k => ix.get(k);
        s.used = sn.usedK.map(re); if (s.used.some(i => i == null)) s = null;
        if (s) for (const f of RES_IDX) if (sn.idxK[f] != null) { s[f] = re(sn.idxK[f]); if (s[f] == null) { s = null; break; } } }
      else s.used = [];
      if (s && best.e.t1 >= 0 && best.e.t1 <= s.tick) { t1 = best.e.t1; pts = best.e.pts.slice(0, Math.floor((s.tick - t1) / st) + 1); }
    }
    const point = () => { if (s.tick % st) return; const p = at(s); if (!p) return; if (t1 < 0) t1 = s.tick; pts.push(p); };
    const from = s ? s.tick : 0;
    if (!s) { s = GD.startState(w); s.used = (s.used || []).slice(); held = false; point(); }
    const snaps = best && from ? best.e.snaps.slice(0, best.k + 1) : [];
    while (!s.dead && !s.done && s.tick < max) {
      if (s.tick % RES_EVERY === 0 && (!snaps.length || snaps[snaps.length - 1].s.tick < s.tick)) { const idxK = {}; for (const f of RES_IDX) if (s[f] != null && s[f] >= 0) idxK[f] = keyOf(w.objects[s[f]]);
        snaps.push({ s: GD.cloneState(s), held, usedK: s.used.map(i => keyOf(w.objects[i])), idxK }); }
      const e = map.get(s.tick); let press = false;
      if (e === "press") { press = true; held = true; } if (e === "release") held = false;
      GD.step(w, s, { press, held }); point();
    }
    if (typeof process !== "undefined" && process.env && process.env.RESVERIFY && from) { const pl = GD.run(w, ev).path, q = []; for (let t = 0; t < pl.length; t += st) { const p = at(pl[t]); if (p) q.push(p); }
      let k = 0; while (k < q.length && k < pts.length && q[k][0] === pts[k][0] && q[k][1] === pts[k][1]) k++;
      if (k < Math.max(q.length, pts.length) || pl[pl.length - 1].tick !== s.tick) { console.error("RESUME MISMATCH at point", k, "from tick", from, "plain", q[k], "resumed", pts[k]); process.exit(3); } }
    runs.unshift({ st, w, W, H, x0: L.x0, skyY: w.skyY, endX: w.endX, cols, list, snaps, pts, t1 }); if (runs.length > RES_KEEP) runs.pop();
    cache.hits = (cache.hits || 0) + (best ? 1 : 0); cache.miss = (cache.miss || 0) + (best ? 0 : 1); cache.saved = (cache.saved || 0) + (bt > 0 ? bt : 0);
    return { pts, end: s };
  }
  // THE SAME PIECE WITH OTHER PRESSES (2026-12-23, "a piece costs 5-15 s": a third of a click-by-click piece's time was building the
  // level and its world for every replay, and most replays ask a map that was just built -- each window, each held or stray press):
  // with o.cache the last WORLD_KEEP built maps are kept with their world and start pair (step() never changes a world). Only plain
  // pieces (map, mode, speed): anything else in z that shapes the level builds it anew.
  const WORLD_KEEP = 16, SHAPERS = ["offsets", "path", "free", "runFloor", "runRoof", "runMode", "runPost", "runShift"];
  function built(z, deps, o, header) { const GD = deps.GD, make = () => { const L = level(z, deps.SJ, o.exitGate ? { exitGate: o.exitGate } : null), w = (GD.pieceWorld || GD.makeWorld)(L.objects, header);
      return { L, w, p0: startPair(GD, w) }; };
    if (!o.cache || o.exitGate || SHAPERS.some(k => z[k] != null)) return make();
    const key = z.mode + "|" + header + "|" + z.map.join("\n"), kept = o.cache.worlds || (o.cache.worlds = []), i = kept.findIndex(e => e.key === key);
    const e = i < 0 ? Object.assign(make(), { key }) : kept.splice(i, 1)[0]; kept.unshift(e); if (kept.length > WORLD_KEEP) kept.pop();
    return e; }
  function replay(z, deps, o) { o = o || {};
    const GD = deps.GD, kA4 = SPEED[z.speedName || "1x"] || 0;
    let header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4);
    if (deps.header) header = deps.header(header);
    const B = built(z, deps, o, header), { L, w, p0 } = B, dx = p0[1].x - p0[0].x;
    const T0 = Math.ceil((L.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
    if (o.hold) ev.push({ tick: T0, type: "press" }, { tick: tk(z.map[0].length + 2), type: "release" });
    else if (z.ticks) for (const t of z.ticks) ev.push(T0 + t);   // a tower (tools/towergen.js): presses in ticks after the section's start (its travel reverses)
    else for (const q of z.presses || []) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); } else ev.push(tk(q));
    const W = z.map[0].length, st = o.every || 8, xy = s => GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
    const at = s => { const XY = xy(s), c = XY[0] / 30 - L.x0; return c >= -0.5 && c <= W + 0.5 ? [fix2(c), fix2(XY[1] / 30 - 0.5)] : null; };
    let path, end;
    if (o.cache && GD.step && GD.maxTicksOf && !w.hasDual) { const r = resumeRun(GD, B, ev, z, o.cache, st, at); path = r.pts; end = r.end; }
    else { const r = GD.run(w, ev); end = r.path[r.path.length - 1]; path = [];
      for (let t = 0; t < r.path.length; t += st) { const p = at(r.path[t]); if (!p) continue; path.push(p); if (r.path[t].p2) (path.p2 = path.p2 || []).push([p[0], fix2(r.path[t].p2.y / 30 - 0.5)]); }
      end = Object.assign({}, end, { dead: r.dead, done: r.done, why: r.why }); }
    const E = end.dead ? xy(end) : null;
    return { ok: !!end.done && !end.dead, path, path2: path.p2, dieCol: E ? +(E[0] / 30 - L.x0).toFixed(1) : undefined, dieRow: E ? +(E[1] / 30).toFixed(1) : undefined, why: end.dead ? end.why : undefined, portalCol: L.portalCol, world: o.raw ? w : undefined, events: o.raw ? ev : undefined, x0: o.raw ? L.x0 * 30 : undefined };
  }
  // THE SOLVER IN THE PAGE (2026-12-03, Evgeni on layout lab 1's robot: "Skippable orb", twice; g077): sectiongen's orb test
  // ("does any way clear this piece without the orb?") needs a solver, and the page had only this replayer, so every orb counted
  // as needed. lib/physics.js's coarse sweep runs in the browser too: solve(z, deps) -> {ok, route: [[col, row], ...], events}
  // on the same level replay() builds (no press plan: the solver finds its own).
  function solve(z, deps, o) { o = o || {};
    const GD = deps.GD, SJ = deps.SJ, L = level(z, SJ), kA4 = SPEED[z.speedName || "1x"] || 0;
    const w = (GD.pieceWorld || GD.makeWorld)(L.objects, GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4));
    let s; try { s = GD.solveAny(w, { coarse: true, maxStates: o.maxStates || 400000, deadline: Date.now() + (o.ms || 1500) }); } catch (e) { return { ok: false }; }   // a search past o.ms (1.5 s) stops: no way found
    if (!s || !s.ok) return { ok: false, timeout: !!(s && s.timeout) };   // timeout: no answer (the caller must not read it as "no way")
    const r = GD.run(w, s.events), W = z.map[0].length, route = [];
    for (let t = 0, st = o.every || 8; t < r.path.length; t += st) { const XY = GD.worldXY ? GD.worldXY(r.path[t]) : [r.path[t].x, r.path[t].y], c = XY[0] / 30 - L.x0; if (c >= -0.5 && c <= W + 0.5) route.push([fix2(c), fix2(XY[1] / 30 - 0.5)]); }
    return { ok: !!r.done && !r.dead, route, events: s.events };
  }
  const PR = { SHALLOW, SPEEDCH, freeCells, replay, solve, level, cells, smallSpike, smallGeom, SMALL_SPIKE, MEDIUM_SPIKE, hazardsClear, sawsClear, spikeTri, triDist, SAW_VIS };
  if (typeof module !== "undefined" && module.exports) module.exports = PR; else root.PlanReplay = PR;
})(typeof window !== "undefined" ? window : this);
