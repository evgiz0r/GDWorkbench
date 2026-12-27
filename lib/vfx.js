// The visual side of GD 2.2's triggers, for drawing (viewer, tools/shoot.js): what colours, opacities,
// positions, turns and camera a level has at time t of a replay. Nothing here changes gameplay: the
// physics' own trigger engine (lib/physics.js) decides collisions; this one only decides looks, from
// the replayed path (player x, y at every 240 Hz step).
//
// Firing (all trigger ids): a trigger fires when the player's x passes its x (touch-triggered ones too,
// approximated; by the player's box where the run goes back over the same x), or -- spawn-triggered (62) -- when a spawn trigger (1268) calls a group it is in, after
// the spawn's delay (63). Multi-activate (87) triggers fire every time they are called (spawn loops);
// others once; a trigger in a group toggled off (1049) does not fire. Not modelled: counters, events (on jump...), collision / touch /
// instant-count triggers, stop (1616) and pause, spawn remaps. Event / collision listeners: what the sim's run
// spawned (path's last state .slog) plays here.
// Effects at time t:
//   899 colour   23 channel, 7-9 rgb, 10 fade s, 35 opacity, 50 copy channel + 49 HSV, 15/16 player colour
//   1006 pulse   51 target, 52 0 channel / 1 group, 7-9 rgb or 48 HSV mode (49, copy 50), 45 fade in,
//                46 hold, 47 fade out, 65 main only, 66 detail only
//   1007 alpha   51 group, 35 opacity, 10 fade s
//   901 move     51 group, 28/29 offset (units), 10 s, 30 easing, 85 rate; 58/59 lock to player x/y with
//                143/144 multipliers (10 = -1: forever) -- the parallax layers of 2.2 deco
//   1346 rotate  51 group, 68 deg + 69 turns, 71 centre group, 70 lock own rotation, 10 s, 30 easing
//   1049 toggle  51 group, 56 on (1) / off
//   1913 zoom    371, 10 s;  1916 camera offset 28/29 (units), 10 s
// Measured against the user's recordings of rated 2.2 levels: VISUALS.md.
(function (GD) {
  "use strict";
  const isNode = typeof module !== "undefined" && typeof require !== "undefined";
  const TPS = 240;
  const CAMM_ = (typeof GD !== "undefined" && GD.CAM) || (typeof require === "function" && typeof module !== "undefined" ? (() => { try { return require("./camera.js"); } catch (e) { return null; } })() : null);

  // as lib/physics.js randPick (kept identical: tests/fxvs.js checks they agree)
  function randPick(seed, i, n) {
    let h = (Math.imul(seed | 0, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA77) ^ Math.imul(n + 1, 0xC2B2AE3D)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7FEB352D) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x846CA68B) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }
  const num = (v, d) => v === undefined || v === "" ? d : +v;
  const groupsOf = o => { const g = o.props && o.props[57]; return g ? String(g).split(".").map(Number).filter(n => n > 0) : []; };

  // ---- HSV strings "h a s a v a sAdd a vAdd" (h degrees; s, v multiply unless the add flag) ----
  function hsvParse(s) {
    if (!s) return null;
    const p = String(s).split("a").map(Number);
    return { h: p[0] || 0, s: isFinite(p[1]) ? p[1] : 1, v: isFinite(p[2]) ? p[2] : 1, sAdd: p[3] === 1, vAdd: p[4] === 1 };
  }
  function hsvApply(rgb, q) {
    if (!q) return rgb;
    let [r, g, b] = rgb.map(x => x / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0, s = mx ? d / mx : 0, v = mx;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + q.h + 720) % 360;
    s = Math.max(0, Math.min(1, q.sAdd ? s + q.s : s * q.s));
    v = Math.max(0, Math.min(1, q.vAdd ? v + q.v : v * q.v));
    const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
    const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(a + m) * 255, (bb + m) * 255, (cc + m) * 255];
  }
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ---- firing ----
  // Rotated gameplay (2900 channels; PHYSICS.md "Rotated gameplay"): the player's x is no clock, so a passed trigger fires
  // when the run's ACTIVE channel reaches it along that channel's axis -- the walk lib/physics.js does for gameplay triggers
  // (walkQueue), here for every trigger, visual ones too. world = GD.makeWorld's, raw = the run's path in frame coordinates
  // (before any worldXY conversion), worldXY = GD.worldXY. Returns object index -> second, or null for a level with no queue
  // (then build() times by x). GDLM loop lab (LOOP.md): lap 2's ring and text had fired at lap 1's x.
  function chanTimes(level, world, raw, worldXY) {
    const Q = world && (world.base || world).trig && (world.base || world).trig.queue;
    if (!Q || !raw || !raw.length || !worldXY) return null;
    const chans = new Map();
    level.objects.forEach((o, i) => {
      const p = o.props || {};
      if (o.id === 2900 || p[62] === "1" || p[11] === "1") return;
      if (!(o.id === 899 || o.id === 1006 || o.id === 1007 || o.id === 901 || o.id === 1346 || o.id === 1049 || o.id === 1268 || o.id === 1913 || o.id === 1914 || o.id === 1916 || o.id === 1912 || o.id === 1814 ||
        o.id === 29 || o.id === 30 || o.id === 105 || o.id === 900 || o.id === 915 || o.id === 2899 || o.id === 1612 || o.id === 1613 || o.id === 1347 || o.id === 1811 || o.id === 1817)) return;
      const ch = +p[170] || 0;
      if (!chans.has(ch)) chans.set(ch, []);
      chans.get(ch).push({ i, px: o.x, py: o.y, ord: +p[115] || 0 });
    });
    for (const [ch, L] of chans) {
      const d = (Q.dir && Q.dir.get(ch)) || 4, ax = e => d === 1 ? e.py : d === 2 ? -e.py : d === 3 ? -e.px : e.px;
      L.sort((a, b) => a.ord !== b.ord ? a.ord - b.ord : Math.trunc(a.ord + ax(a)) - Math.trunc(b.ord + ax(b)) || a.i - b.i);
    }
    const out = new Map(), at = new Map();
    for (let k = 0; k < raw.length; k++) {
      const s = raw[k], ch = s.ch || 0, L = chans.get(ch);
      if (!L) continue;
      let j = at.get(ch) || 0;
      if (j >= L.length) continue;
      const [wx, wy] = worldXY(s), rev = ((s.crev || 0) >> ch) & 1, vert = (s.hd || 0) >= 2, ref = vert ? wy : wx;
      while (j < L.length) { const e = L[j], p = vert ? e.py : e.px; if (!rev ? ref < p : p < ref) break; out.set(e.i, k / TPS); j++; }
      at.set(ch, j);
    }
    return out;
  }
  // what the player did, tick by tick, as GD's event trigger numbers it (3604 key 430; checked in GD per mode with
  // tools/fxmodeslab.js, 2026-12-23): [{ k: tick, codes }]. GD fires ONE landing code (4 mostly, 5 for a hard landing, 1 in a
  // spider's); where it cuts is unmeasured, so all five are given here and a listener should name all five. A robot's jump is
  // 13, not 12. Not read: 14 (robot lets go), 69 / 70 (button down / up in the ground modes: a path does not keep the button).
  const ACT_EV = { jump: 12, flap: 15, teleport: 18, tap: 19, swing: 20 };
  function playEvents(path, objs) {
    const info = GD.objInfo || (typeof require === "function" ? require("./objects.js").objInfo : () => null), kind = i => { const d = objs[i] && info(objs[i].id); return d ? d.kind : ""; }, out = [];
    let air = 0, up = null; // up: the button is down in a ship / wave, read back from the flight (a path does not keep the button)
    for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], codes = []; if (b.ghost || b.dead) break;
      if (b.mode !== a.mode) up = null;
      else if ((b.mode === "ship" || b.mode === "wave") && b.grav === a.grav) { const d = b.grav * (b.mode === "wave" ? (b.y - a.y) : (b.vy - a.vy));
        if (Math.abs(d) > 1e-6 && d > 0 !== up) { const known = up !== null; up = d > 0; if (known) codes.push(b.mode === "ship" ? (up ? 16 : 17) : up ? 21 : 22); } }
      if (b.grounded) { if (!a.grounded && air > 6) codes.push(1, 2, 3, 4, 5); air = 0; } else air++;
      if (b.act && b.act !== a.act && ACT_EV[b.act]) codes.push(b.act === "jump" && b.mode === "robot" ? 13 : ACT_EV[b.act]);
      if (b.used && b.used !== a.used) for (const i of b.used) if (!(a.used || []).includes(i)) { const d = kind(i); if (d === "orb") codes.push(7, 8); else if (d === "pad") codes.push(9); }
      if (b.grav !== a.grav && b.mode === a.mode) codes.push(b.grav < 0 ? 10 : 11);
      if (codes.length) out.push({ k, codes }); }
    return out;
  }
  function build(level, path, look, fireAt) {
    const objs = level.objects, trig = [], byGroup = new Map();
    objs.forEach((o, i) => { o._i = i; }); // pose() and groupTint() find an object's groups by it
    const endT = (path.length - 1) / TPS;
    objs.forEach((o, i) => {
      const id = o.id, p = o.props || {};
      if (!(id === 899 || id === 1006 || id === 1007 || id === 901 || id === 1346 || id === 1049 || id === 1268 || id === 1913 || id === 1914 || id === 1916 || id === 1912 || id === 1814 || id === 29 || id === 30 || id === 105 || id === 900 || id === 915 ||
        id === 2899 || id === 1612 || id === 1613 || id === 1347 || id === 1811 || id === 1817 || (id === 3016 && p[138] === "1"))) return;
      const t = { i, id, o, p, x: o.x, groups: groupsOf(o), spawned: p[62] === "1", multi: p[87] === "1", fires: [] };
      trig.push(t);
      if (t.spawned) for (const g of t.groups) { if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(t); }
    });
    // the player's x at each tick is increasing: a binary search gives when x is first reached
    const x0 = path[0].x;
    // a run that goes back (a teleport, a mirror turn): the furthest x so far is what grows, and a touch trigger is asked at
    // every visit, by the player's box (the same x is passed again and again: GDLM wrap lab, 2026-12-24)
    let far = null;
    for (let k = 1, m = x0; k < path.length; k++) { if (path[k].x > m) m = path[k].x; else if (path[k].x < m - 30) { far = new Float64Array(path.length); break; } }
    if (far) for (let k = 0, m = -Infinity; k < path.length; k++) far[k] = m = Math.max(m, path[k].x);
    const reach = far ? k => far[k] : k => path[k].x;
    const timeAtX = x => {
      if (x <= x0) return 0;
      let lo = 0, hi = path.length - 1;
      if (reach(hi) < x) return Infinity;
      while (lo < hi) { const m = (lo + hi) >> 1; if (reach(m) >= x) hi = m; else lo = m + 1; }
      return lo / TPS;
    };
    // the ticks the player's box comes onto a trigger's own box
    const touches = t => {
      const out = [], w = 15 * num(t.p[128], num(t.p[32], 1)), h = 15 * num(t.p[129], num(t.p[32], 1));
      for (let k = 0, was = false; k < path.length; k++) { const s = path[k], r = s.mini ? 9 : 15, on = Math.abs(s.x - t.x) <= w + r && Math.abs(s.y - t.o.y) <= h + r; if (on && !was) out.push(k); was = on; }
      return out;
    };
    // GD makes a rotate's (1346) first step 2 ticks after it fires; a camera rotate (2015) moves on the firing tick (12-15 order
    // lab, LABS.md; lib/physics.js ROT_LAG). GDLM_ROTLAG=<ticks> overrides
    const ROTLAG = (typeof process !== "undefined" && process.env && process.env.GDLM_ROTLAG !== undefined ? +process.env.GDLM_ROTLAG : 2) / TPS;
    // event queue: what the run sets off by itself is collected, then sorted once (first); what those set off (spawns) goes
    // into a small sorted array beside it -- one array for both moved 50,000 entries at every push and shift
    const first0 = [], q = []; let started = false, head = 0;
    // a spawn trigger's remap (1268 key 442, lib/physics.js SPAWN REMAP): what it calls acts on the swapped groups. Each trigger called
    // under a map is a copy of its own (its keys rewritten, its firings apart), and a spawn among them passes the map on (441 = 1: not)
    const maps = new Map(), under = (t, m) => {
      if (!m || !m.size) return t;
      const key = t.i + "|" + [...m].sort((a, b) => a[0] - b[0]).join(";");
      let c = maps.get(key);
      if (!c) { const p = Object.assign({}, t.p); for (const k of [51, 71, 395]) if (m.has(+p[k])) p[k] = String(m.get(+p[k]));
        c = Object.assign({}, t, { p, map: m, fires: [] }); maps.set(key, c); trig.push(c); }
      return c;
    };
    const mapOf = t => {
      const down = t.map && t.p[441] !== "1" ? t.map : null;
      if (!t.p[442]) return down;
      const a = String(t.p[442]).split(".").map(Number), m = new Map(down || []);
      for (let k = 0; k + 1 < a.length; k += 2) if (a[k] !== a[k + 1]) m.set(a[k], down && down.has(a[k + 1]) ? down.get(a[k + 1]) : a[k + 1]);
      return m;
    };
    const push = (tm, t) => { if (tm > endT + 1) return; if (!started) { first0.push([tm, t]); return; } let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m][0] <= tm) lo = m + 1; else hi = m; } q.splice(lo, 0, [tm, t]); };
    // fireAt (chanTimes below): object index -> second, for a level that turns its gameplay, where x is no clock
    for (const t of trig) if (!t.spawned) {
      if (far && t.p[11] === "1") { for (const k of touches(t)) push(k / TPS, t); continue; }
      const tm = fireAt && t.p[11] !== "1" ? (fireAt.has(t.i) ? fireAt.get(t.i) : Infinity) : timeAtX(t.x); // GD 2.2 fires a move / rotate / lock / camera trigger when the player's CENTRE reaches it (12-15 planet hop probe: a rotate and a camera rotate at one x start on one tick; PR 750's front edge put them 12 ticks apart)
      if (isFinite(tm)) push(tm, t);
    }
    // groups the PLAYER set off: event (3604, on press) and collision (1815) listeners are decided by lib/physics.js during
    // the run (its state's slog: [tick, group, why]); their spawned triggers play here like any spawn (STORYFIGHT.md)
    const last = path.length ? path[path.length - 1] : null;
    if (last && last.slog) for (const [tk, g] of last.slog) for (const u of byGroup.get(g) || []) push(tk / TPS, u);
    // events the sim does not fire but a level's DECO may listen to (3604 on a landing, jump, orb, pad, tap ...; tools/fxkit.js):
    // read off the run, drawing only -- lib/physics.js fires press / release alone, so a gameplay group on one of these is not simulated
    const evs = objs.filter(o => o.id === 3604 && o.props && String(o.props[430] || "").split(".").some(c => +c !== 69 && +c !== 70));
    if (evs.length) { const E = playEvents(path, objs), L = evs.map(o => ({ x: o.x, g: +o.props[51] || 0, codes: new Set(String(o.props[430]).split(".").map(Number)) }));
      for (const e of E) for (const l of L) if (path[e.k].x >= l.x && e.codes.some(c => l.codes.has(c))) for (const u of byGroup.get(l.g) || []) push(e.k / TPS, u); }
    let budget = 300000;
    // toggled-off groups (2026-11-30, TowerOfSkill v11): a trigger in a group a toggle (1049) switched off does not fire, as in
    // GD (lives' respawn-only triggers sit at their checkpoints' x in groups switched off at the start; firing them on the route
    // put a respawn's camera snap on every pass). Toggles are applied in time order as they fire.
    const offG = new Set(), items = {};
    first0.sort((a, b) => a[0] - b[0]); started = true;
    while ((q.length || head < first0.length) && budget-- > 0) {
      const [tm, t] = !q.length || (head < first0.length && first0[head][0] <= q[0][0]) ? first0[head++] : q.shift();
      if (offG.size && t.groups.some(g => offG.has(g))) continue;
      if (t.id === 1049 && !(t.fires.length && !t.multi)) { const g = +t.p[51] || 0; if (t.p[56] === "1") offG.delete(g); else offG.add(g); }
      // items as lib/physics.js has them (LIVES.md): pickup 1817 adds 77 to item 80 (139 = set); instant count 1811 switches
      // group 51 on / off (56) when item 80 compares to 77 by 88 (0 equal, 1 larger, 2 smaller) -- the lives HUD's first-attempt
      // copy is switched on this way
      if (t.id === 1817 && !(t.fires.length && !t.multi)) { const it = +t.p[80] || 0, n = +t.p[77] || 0; items[it] = t.p[139] === "1" ? n : (items[it] || 0) + n; }
      if (t.id === 1811 && !(t.fires.length && !t.multi)) { const v = items[+t.p[80] || 0] || 0, n = +t.p[77] || 0, c = +t.p[88] || 0;
        if (c === 0 ? v === n : c === 1 ? v > n : v < n) { const g = +t.p[51] || 0; if (t.p[56] === "1") offG.delete(g); else offG.add(g); (t.hits = t.hits || []).push(tm); } }
      if (t.fires.length && !t.multi) continue;
      if (t.fires.length > 4000) continue;
      t.fires.push(tm);
      if (t.id === 1268) { const g = +t.p[51] || 0, d = num(t.p[63], 0), m = mapOf(t); for (const u of byGroup.get(g) || []) push(tm + d, under(u, m)); }
      // random 1912: the same branch as lib/physics.js (randPick on the level's seed, the object index, the n-th firing)
      if (t.id === 1912) { const g = randPick(level.rseed || 0, t.i, t.fires.length - 1) * 100 < num(t.p[10], 50) ? +t.p[51] || 0 : +t.p[71] || 0; for (const u of byGroup.get(g) || []) push(tm, under(u, t.map)); }
    }
    // effect lists
    const V = { trig, path, endT, colour: {}, pulseCh: {}, pulseGr: {}, alpha: {}, move: {}, follow: {}, riders: {}, rot: {}, toggle: {}, zoom: [], offset: [], statics: [], look,
      options: [], hideP: [] };
    // V.events: every fired effect once, flat and sorted by time, with its kind, target group and the trigger it came
    // from -- for showing motion (the viewer's 🎬 motion overlay and lane, motionAt / describe below), not for drawing
    V.events = [];
    // the first object of a group (once per level: a planet level has thousands of static cameras, each looked through every object)
    let first = null;
    const firstOf = g => { if (!first) { first = new Map(); for (const o of objs) for (const h of groupsOf(o)) if (!first.has(h)) first.set(h, o); } return first.get(g); };
    let curT = null;
    const KIND = { 899: "colour", 1006: "pulse", 1007: "alpha", 901: "move", 1346: "rotate", 1049: "toggle", 1811: "toggle", 1913: "zoom", 1916: "camera", 1268: "spawn" };
    const add = (m, k, e) => { (m[k] = m[k] || []).push(e); if (curT) V.events.push({ kind: KIND[curT.id] || "colour", g: +k || 0, t: e.t, dur: e.dur || (e.fin || 0) + (e.hold || 0) + (e.fout || 0), src: curT.i, e }); };
    const OLD = { 29: 1000, 30: 1001, 105: 1004, 900: 1009, 915: 1002 };
    for (const t of trig) for (const f of t.fires) {
      if (t.id === 1817) continue;
      curT = t;
      if (t.id === 1811) { if ((t.hits || []).includes(f)) add(V.toggle, +t.p[51] || 0, { t: f, on: t.p[56] === "1" }); continue; }   // a count that came true shows or hides its group

      if (t.id === 1268) { V.events.push({ kind: "spawn", g: +t.p[51] || 0, t: f, dur: num(t.p[63], 0), src: t.i, e: { t: f } }); continue; }
      const p = t.p, dur = Math.max(0, num(p[10], t.id === 1007 || t.id === 899 ? 0.5 : 0.5));
      if (t.id === 899 || OLD[t.id]) {
        const ch = t.id === 899 ? num(p[23], 1) : OLD[t.id];
        add(V.colour, ch, { t: f, dur, to: [num(p[7], 255), num(p[8], 255), num(p[9], 255)], op: num(p[35], 1), copy: +p[50] || 0, hsv: hsvParse(p[49]), player: p[15] === "1" ? 1 : p[16] === "1" ? 2 : 0 });
      } else if (t.id === 1006) {
        const e = { t: f, fin: num(p[45], 0), hold: num(p[46], 0), fout: num(p[47], 0), rgb: [num(p[7], 255), num(p[8], 255), num(p[9], 255)],
          hsvMode: p[48] === "1", hsv: hsvParse(p[49]), copy: +p[50] || 0, main: p[65] === "1", detail: p[66] === "1" };
        e.grp = p[52] === "1";
        add(e.grp ? V.pulseGr : V.pulseCh, +p[51] || 0, e);
      } else if (t.id === 1007) add(V.alpha, +p[51] || 0, { t: f, dur: num(p[10], 0), to: num(p[35], 1) });
      else if (t.id === 901) add(V.move, +p[51] || 0, { t: f, dur: num(p[10], 0.5), dx: num(p[28], 0), dy: num(p[29], 0), ease: num(p[30], 0), rate: num(p[85], 2),
        lockX: p[58] === "1" || p[141] === "1", camX: p[141] === "1", lockY: p[59] === "1", camY: p[142] === "1", mx: num(p[143], 1), my: num(p[144], 1) });
      // follow (1347): group 51 moves by group 71's own movement since it fired, times 72 (x) / 73 (y), for key 10 s. Drawn
      // here when the followed group rides a lock (to the player or the camera), which lib/physics.js's pose has not (GDLM 90's
      // room ball: its sideways part follows a helper locked to the player's y, so the drawn ball goes where the real one is)
      else if (t.id === 1347) { V.follow[+p[51] || 0] = V.follow[+p[51] || 0] || []; V.follow[+p[51] || 0].push({ t: f, dur: num(p[10], 0.5), fg: +p[71] || 0, fx: num(p[72], 1), fy: num(p[73], 1) }); }
      // advanced follow (3016) on player 1 with Rotate Dir (339) and an offset (340): each object of the group sits on the player and
      // points along the way they move (without 339 it keeps its own angle); built lying along x it points ahead at 340 = -90 (the PC's follow labs, 2026-12-04: median
      // 0 degrees off in cube / ball / wave / ship). The skier's skis (tools/snowgd.js, tools/nightlook.js) turn with it.
      // follow player y (1814): the group's height is the player's own height `delay` (91) s ago + offset (92), as lib/physics.js
      // "pfollow" moves it (speed 1 = the whole way each step; a slower one is drawn as if it kept up); whole 0.01 s, 1.99 s at most (measured in GD, 2026-12-23)
      else if (t.id === 1814) { const g = +p[51] || 0, d = num(p[10], 0.5); (V.pfol = V.pfol || {}); (V.pfol[g] = V.pfol[g] || []).push({ t: f, dur: d < 0 ? 1e9 : d, delay: Math.min(1.99, Math.floor(Math.max(0, num(p[91], 0)) * 100 + 1e-6) / 100), off: num(p[92], 0) }); }
      else if (t.id === 3016) { const g = +p[51] || 0; (V.riders[g] = V.riders[g] || []).push({ t: f, rot: num(p[340], 0) + 90, turn: p[339] === "1" }); }
      else if (t.id === 1346) add(V.rot, +p[51] || 0, { t: f, lag: ROTLAG, dur: num(p[10], 0.5), deg: num(p[68], 0) + 360 * num(p[69], 0), center: +p[71] || 0, lock: p[70] === "1", ease: num(p[30], 0), rate: num(p[85], 2) });
      else if (t.id === 1049) add(V.toggle, +p[51] || 0, { t: f, on: p[56] === "1" });
      else if (t.id === 1913) { const e = { t: f, dur: num(p[10], 0.5), to: Math.max(0.4, num(p[371], 1)), ease: num(p[30], 0), rate: num(p[85], 2) }; V.zoom.push(e); V.events.push({ kind: "zoom", g: 0, t: f, dur: e.dur, src: t.i, e }); }
      // static camera 1914 (EFFECTS.md "Camera and player triggers", checked in GD on GDLM 84 / 86): the view eases over key 10
      // (easing 30) to centre on the object of group 71 where it was BUILT (moving it later does not move the view), and holds;
      // a later 1914 pans on to its own aim. tools/arcade.js pans a chain of them with an auto run; tools/camhold.js holds scenes with them.
      // exit static (110 = 1, GDLM static camera lab run 1, 2026-12-13): the view eases back to the follow camera over key 10
      else if (t.id === 1914 && p[110] === "1") { const e = { t: f, dur: num(p[10], 0.5), ease: num(p[30], 0), rate: num(p[85], 2), to: null, exit: true }; V.statics.push(e); V.events.push({ kind: "camera", g: 0, t: f, dur: e.dur, src: t.i, e }); }
      else if (t.id === 1914) { const c = firstOf(+p[71] || -1);
        if (c) { const e = { t: f, dur: num(p[10], 0.5), ease: num(p[30], 0), rate: num(p[85], 2), to: [c.x, c.y], xOnly: p[101] === "1" /* 101 = 1: x held, y follows (static camera lab, station 3) */ }; V.statics.push(e); V.events.push({ kind: "camera", g: 0, t: f, dur: e.dur, src: t.i, e }); } }
      else if (t.id === 1916) { const e = { t: f, dur: num(p[10], 0.5), to: [num(p[28], 0), num(p[29], 0)], ease: num(p[30], 0), rate: num(p[85], 2) }; V.offset.push(e); V.events.push({ kind: "camera", g: 0, t: f, dur: e.dur, src: t.i, e }); }
      // options 2899 (EFFECTS.md "Camera and player triggers", confirmed in GD 2026-11-29): 161 hide ground, 195 hide
      // middleground, 532 hide the attempt text; 1 = on, -1 = off, absent = unchanged
      else if (t.id === 2899) V.options.push({ t: f, ground: num(p[161], 0), mg: num(p[195], 0), attempts: num(p[532], 0) });
      // hide / show player (1612 / 1613): the game draws no icon (nor its trail) in between
      else if (t.id === 1612 || t.id === 1613) V.hideP.push({ t: f, hide: t.id === 1612 });
    }
    V.options.sort((a, b) => a.t - b.t); V.hideP.sort((a, b) => a.t - b.t);
    // the camera's height over the run, as the viewer moves it (lib/camera.js want + ease, game look), for moves locked to
    // the camera's y (142): without it a camera-locked scene stayed put while the camera rose (depth lab v5 in the viewer,
    // 2026-11-29). The view's size is the game look's default; a zoom changes it a little (not modelled).
    const CAMM = (typeof GD !== "undefined" && GD.CAM) || (isNode ? require("./camera.js") : null);
    // Also for a level with a zoom (1913) or camera offset (1916): centresOf follows this height there (lib/scene.js follow), and
    // without it the view stayed at the floor all run (GDLM 119 prison v3.1, 2026-12-14: "the prison is bad in the viewer again").
    if (CAMM && path.length && objs.some(o => o.id === 1914 || o.id === 1913 || o.id === 1916 || o.id === 901 && (o.props || {})[142] === "1")) {
      const Z = V.zoom.sort((a, b) => a.t - b.t);
      V.camY = CAMM.track(path, { look: true, GD: typeof GD !== "undefined" ? GD : null, zoom: Z.length ? k => zoomAt(V, k / TPS) : null });
    }
    curT = null;
    V.events.sort((a, b) => a.t - b.t);
    V.maxDur = V.events.reduce((m, v) => Math.max(m, v.dur || 0), 0);
    const byT = (a, b) => a.t - b.t;
    for (const m of [V.colour, V.pulseCh, V.pulseGr, V.alpha, V.move, V.follow, V.rot, V.toggle]) for (const k in m) m[k].sort(byT);
    V.zoom.sort(byT); V.offset.sort(byT); V.statics.sort(byT);
    // what a lock to the camera's y follows: the camera's height plus a camera offset trigger's (1916) y (GDLM 89 v5.1, 2026-11-30:
    // floor 3's -105 offset moved the view down while the lives HUD stayed, so hudcheck called it off screen; in GD the lock
    // follows the camera as it is drawn, offset included -- assumed, LABS.md "camera offset and locks")
    if (V.camY && V.offset.length) { V.camYLock = Float64Array.from(V.camY); let from = 0, to = 0, t0 = -1, dur = 0, j = 0;
      let ez = 0, er = 2; const at = tt => dur <= 0 ? to : from + (to - from) * ease(ez, er, Math.min(1, Math.max(0, (tt - t0) / dur)));   // with the trigger's easing (TowerOfSkill v11 door pulses: expo out)
      for (let k = 0; k < V.camYLock.length; k++) { const tt = k / TPS;
        while (j < V.offset.length && V.offset[j].t <= tt) { const e = V.offset[j++]; from = t0 < 0 ? 0 : at(e.t); to = e.to[1]; t0 = e.t; dur = e.dur; ez = e.ease || 0; er = e.rate || 2; }
        // GD never takes the camera under cam y 0 (GDLM 98 camera lab, tools/sceneview.js view): a lock follows the camera
        // as drawn, so a negative offset on the ground floor is eaten here too (TowerOfSkill v10 hudcheck DRIFT, 2026-11-30)
        V.camYLock[k] = Math.max(0, V.camYLock[k] + (t0 < 0 ? 0 : at(tt))); } }
    // objects whose groups something moves / turns / tints / hides: posed each frame
    const touched = new Set([...Object.keys(V.move), ...Object.keys(V.follow), ...Object.keys(V.pfol || {}), ...Object.keys(V.riders), ...Object.keys(V.rot), ...Object.keys(V.pulseGr), ...Object.keys(V.toggle), ...Object.keys(V.alpha)].map(Number));
    V.groupObj = new Map(); // group -> first object in it (rotation centres)
    V.dynamic = [];
    objs.forEach((o, i) => {
      const gs = groupsOf(o);
      for (const g of gs) if (!V.groupObj.has(g)) V.groupObj.set(g, o);
      if (gs.some(g => touched.has(g))) V.dynamic.push(i);
    });
    V.groups = objs.map(groupsOf); V.objY = objs.map(o => o.y);
    // groups whose motion only lib/physics.js models (move to target 100, follow 1347, scale 2067, a move a stop / pause
    // trigger 1616 reaches): the viewer and tools/fxvs.js take those objects from GD.posedObjects, as the hitboxes are
    // (GDLM 82's run, 2026-11-29: this file had drawn them 35-150 units off)
    const stopG = new Set(objs.filter(o => o.id === 1616).map(o => +(o.props || {})[51] || 0));
    V.physGroups = new Set();
    const lockG0 = new Set(objs.filter(o => o.id === 901 && ["58", "59", "141", "142"].some(k => (o.props || {})[k] === "1")).map(o => +(o.props || {})[51] || 0));
    // a group that rides a lock itself and follows a helper on follow player y (1814) is drawn here too: the helper's height is known
    // here (V.pfol), and the physics' pose has no locks (tools/santa.js: a drawn deer behind the sleigh, 2026-12-27)
    for (const o of objs) if (o.id === 1347 && lockG0.has(+(o.props || {})[51] || 0) && V.pfol && V.pfol[+(o.props || {})[71] || 0]) lockG0.add(+o.props[71]);
    for (const o of objs) {
      const p = o.props || {}, g = +p[51] || 0; if (!g) continue;
      if ((o.id === 901 && (p[100] === "1" || groupsOf(o).some(q => stopG.has(q)))) || (o.id === 1347 && !lockG0.has(+p[71] || 0)) || o.id === 2067) V.physGroups.add(g);
    }
    // a scale (2067) on a group that also rides a lock (to the player or the camera: 901 keys 58 / 59 / 141 / 142) is left to
    // this file: the physics' pose has no locks, so it drew the group where it was built, far behind the view (GDLM 90's room
    // ball: shrunk by a scale at the ending, it was never seen in the viewer -- Evgeni 2026-11-30 "the ball still doesnt work")
    const lockG = new Set(objs.filter(o => o.id === 901 && ["58", "59", "141", "142"].some(k => (o.props || {})[k] === "1")).map(o => +(o.props || {})[51] || 0));
    for (const o of objs) { const p = o.props || {}, g = +p[51] || 0; if (o.id === 2067 && lockG.has(g) && !objs.some(q => q.id !== 2067 && +((q.props || {})[51] || 0) === g && ((q.id === 1347 && !lockG0.has(+q.props[71] || 0)) || (q.id === 901 && q.props[100] === "1")))) V.physGroups.delete(g); }
    V.physIdx = [];
    if (V.physGroups.size) objs.forEach((o, i) => { if (groupsOf(o).some(g => V.physGroups.has(g))) V.physIdx.push(i); });
    V.trigIdx = new Set(trig.map(t => t.i));
    V.fired = trig.reduce((n, t) => n + t.fires.length, 0);
    // time warps (1935, key 120): the triggers' clock (lib/physics.js warpAt / wclk: a warp over 1 counts as 1)
    const warps = objs.filter(o => o.id === 1935).map(o => ({ x: o.x, m: Math.min(1, num((o.props || {})[120], 1)) })).sort((a, b) => a.x - b.x);
    if (warps.length) {
      V.wc = new Float64Array(path.length + 1);
      let j = -1, m = 1;
      for (let k = 0; k < path.length; k++) {
        while (j + 1 < warps.length && warps[j + 1].x <= path[k].x) m = warps[++j].m;
        V.wc[k + 1] = V.wc[k] + m / TPS;
      }
    }
    return V;
  }

  // ---- values at time t ----
  const easeOf = (type, rate, u) => ease(type, rate, u);
  // cocos2d easings (as lib/physics.js; repeated so this file stands alone)
  function ease(type, r, t) {
    if (t <= 0) return 0; if (t >= 1) return 1;
    const PI = Math.PI, per = r > 0 ? r : 0.3, sh = per / 4;
    const bo = u => u < 1 / 2.75 ? 7.5625 * u * u : u < 2 / 2.75 ? 7.5625 * (u -= 1.5 / 2.75) * u + 0.75 : u < 2.5 / 2.75 ? 7.5625 * (u -= 2.25 / 2.75) * u + 0.9375 : 7.5625 * (u -= 2.625 / 2.75) * u + 0.984375;
    switch (type) {
      case 1: { const u = t * 2; return u < 1 ? 0.5 * Math.pow(u, r) : 1 - 0.5 * Math.pow(2 - u, r); }
      case 2: return Math.pow(t, r);
      case 3: return Math.pow(t, 1 / r);
      case 4: { const u = t * 2 - 1; return u < 0 ? -0.5 * Math.pow(2, 10 * u) * Math.sin((u - sh) * 2 * PI / per) : Math.pow(2, -10 * u) * Math.sin((u - sh) * 2 * PI / per) * 0.5 + 1; }
      case 5: { const u = t - 1; return -Math.pow(2, 10 * u) * Math.sin((u - sh) * 2 * PI / per); }
      case 6: return Math.pow(2, -10 * t) * Math.sin((t - sh) * 2 * PI / per) + 1;
      case 7: return t < 0.5 ? (1 - bo(1 - 2 * t)) * 0.5 : bo(2 * t - 1) * 0.5 + 0.5;
      case 8: return 1 - bo(1 - t);
      case 9: return bo(t);
      case 10: { const u = t * 2; return u < 1 ? 0.5 * Math.pow(2, 10 * (u - 1)) : 0.5 * (2 - Math.pow(2, -10 * (u - 1))); }
      case 11: return Math.pow(2, 10 * (t - 1));
      case 12: return 1 - Math.pow(2, -10 * t);
      case 13: return -0.5 * (Math.cos(PI * t) - 1);
      case 14: return 1 - Math.cos(t * PI / 2);
      case 15: return Math.sin(t * PI / 2);
      case 16: { const o = 2.5949095, u = t * 2; return u < 1 ? (u * u * ((o + 1) * u - o)) / 2 : ((u - 2) * (u - 2) * ((o + 1) * (u - 2) + o)) / 2 + 1; }
      case 17: { const o = 1.70158; return t * t * ((o + 1) * t - o); }
      case 18: { const o = 1.70158, u = t - 1; return u * u * ((o + 1) * u + o) + 1; }
      default: return t;
    }
  }
  // a trigger's own clock: under a time warp (1935) it runs at the warp, as the game does (GDLM 82, 2026-11-29); WC = the
  // warped seconds at each tick of the level being drawn (null: no warp), set by stateAt / groupOffset
  let WC = null;
  const wt = t => { if (!WC) return t; const k = t * TPS, i = Math.max(0, Math.min(WC.length - 2, Math.floor(k))); return WC[i] + (WC[i + 1] - WC[i]) * (k - i); };
  const prog = (e, t) => e.dur > 0 ? Math.min(1, Math.max(0, (wt(t) - wt(e.t)) / e.dur)) : 1;
  // a fade list: each event fades from wherever the last one had got to
  // the camera's zoom at time t (zoom triggers, as stateAt reads them) and how far the view's left edge is behind the player at zoom 1
  const CAM_LEFT = 0.36 * 569, HALF_W = 569 / 2, HALF_H = 320 / 2;
  function zoomAt(V, t) {   // with the trigger's easing (key 30), as GD moves it
    return fadeVal(1, V.zoom, t, e => e.to, true) || 1; }
  // the static camera chain at t (in world units, the view's centre without the offset): {e, from} for the last 1914 that fired,
  // from = where the view was when it fired (null = on the follow camera). V.follow2 (centresOf) gives the follow camera.
  function staticChain(V, t) {
    const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const pos = (c, tt) => { const k = ease(c.e.ease, c.e.rate, prog(c.e, tt)), fo = c.e.xOnly ? followAt(V, tt) : null, to = c.e.to ? (fo ? [c.e.to[0], fo[1]] : c.e.to) : followAt(V, tt);
      if (!to) return c.e.exit ? null : k >= 1 ? c.e.to : null;
      const from = c.from || followAt(V, tt); if (!from) return k >= 1 ? to : null;
      if (c.e.exit && k >= 1) return null; return lerp(from, to, k); };
    let c = null;
    for (const e of V.statics) { if (e.t > t) break; const p0 = c ? pos(c, e.t) : null; c = { e, from: p0 }; }
    if (c) c.pos = pos(c, t);
    return c;
  }
  // the follow camera's centre at t (no offset): x a fixed lead on the player at the zoom, y the camera's height (lib/camera.js)
  function followAt(V, t) {
    if (!V.path || !V.path.length || !V.camY) return null;
    const k = Math.max(0, Math.min(V.path.length - 1, Math.round(t * TPS))), z = V.zoom.length ? zoomAt(V, t) : 1, below = (CAMM_ && CAMM_.BELOW) || 93;
    return [V.path[k].x + (HALF_W - CAM_LEFT) / z, V.camY[k] - below + HALF_H / z];
  }
  // the view's centre per tick with static cameras and offsets (what a lock to the camera follows when a level holds the view)
  function centresOf(V) {
    if (V.centres) return V.centres;
    WC = V.wc || null;
    const n = V.path.length, C = new Float64Array(2 * n);
    for (let k = 0; k < n; k++) { const t = k / TPS, c = staticChain(V, t), off = V.offset.length ? fadeVal([0, 0], V.offset, t, e => e.to, true) : [0, 0];
      const p = (c && c.pos) || followAt(V, t) || [V.path[k].x, 0];
      C[2 * k] = p[0] + (+off[0] || 0); C[2 * k + 1] = Math.max(p[1] + (+off[1] || 0), -((CAMM_ && CAMM_.BELOW) || 93) + HALF_H / (V.zoom.length ? zoomAt(V, t) : 1)); }
    return (V.centres = C);
  }
  // the value a list of fades has reached at t. fixed: every event's own value holds whenever it is read (no copied colour),
  // so what each fade starts from is worked out once per list and the running fade is found by search
  const FROMS = new WeakMap();
  function fadeVal(start, list, t, get, fixed) {
    if (!list || !list.length || list[0].t > t) return start;
    const at = (from, e, tt) => { const to = get(e), k = e.dur <= 0 ? 1 : ease(e.ease || 0, e.rate || 2, Math.min(1, Math.max(0, (tt - e.t) / e.dur)));   // e.ease: only camera offsets carry one so far
      return Array.isArray(from) ? from.map((v, i) => v + (to[i] - v) * k) : from + (to - from) * k; };
    if (!fixed) { let from = start, i = 0; while (i + 1 < list.length && !(list[i + 1].t > t)) { from = at(from, list[i], list[i + 1].t); i++; } return at(from, list[i], t); }
    let M = FROMS.get(list);
    if (!M || M.n !== list.length) { M = { n: list.length, from: [start] }; for (let i = 1; i < list.length; i++) M.from.push(at(M.from[i - 1], list[i - 1], list[i].t)); FROMS.set(list, M); }
    let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].t > t) hi = m - 1; else lo = m; }
    return at(M.from[lo], list[lo], t);
  }
  function pulseK(e, t) {
    const d = t - e.t;
    if (d < 0) return 0;
    if (d < e.fin) return d / e.fin;
    if (d < e.fin + e.hold) return 1;
    if (d < e.fin + e.hold + e.fout) return 1 - (d - e.fin - e.hold) / e.fout;
    return 0;
  }
  // the state at time t: {col, alpha, zoom, blend, opacity, off, offsets, rots, camOff, groupPulse}
  // base: lib/look.js's stateAt (header colours); colour triggers here replace its colour part
  // the camera's part of the state at t (zoom, offset, static camera) alone: what a view needs, without posing every group
  // (tools/thin.js asks for thousands of views)
  function cameraAt(V, t, base, st) {
    st = st || {};
    st.zoom = V.zoom.length ? zoomAt(V, t) : base.zoom;
    st.camOff = fadeVal([0, 0], V.offset, t, e => e.to, true);
    // the static camera: {to, from (null = the follow camera the first one eases away from), k}; the viewer centres on it
    st.static = null;
    // an exit (to null) eases back to the follow camera and ends the hold once it is there
    if (V.statics.length) { const c = staticChain(V, t);
      if (c && !(c.e.exit && (c.from == null || ease(c.e.ease, c.e.rate, prog(c.e, t)) >= 1))) st.static = { to: c.e.to, from: c.from, k: ease(c.e.ease, c.e.rate, prog(c.e, t)), xOnly: !!c.e.xOnly }; }
    return st;
  }
  // one group's toggle, turns, and the pieces that ride the player, at time t
  function offAt(V, g, t) { let on = true; for (const e of V.toggle[g] || []) { if (e.t > t) break; on = e.on; } return !on; }
  function rotsAt(V, g, t) { const list = []; for (const e of V.rot[g] || []) { if (e.t > t) break; list.push([e, e.deg * easeOf(e.ease, e.rate, prog(e.lag ? { t: e.t + e.lag, dur: e.dur } : e, t))]); } return list; }
  function rideAt(V, t, tick) { let ride = null; const px = V.path[tick].x, py = V.path[tick].y;
    for (const g in V.riders) if (V.riders[g].some(e => e.t <= t)) { const a = V.path[Math.max(0, tick - 1)], b = V.path[Math.min(V.path.length - 1, tick + 1)], e = V.riders[g].filter(q => q.t <= t).pop();
      (ride = ride || {})[g] = [px, py, e.turn ? -Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + e.rot : 0]; }
    return ride; }
  // what pose() and an object's opacity need at time t, worked out per group when it is asked for: for a check that looks at a few
  // pieces at thousands of moments (stateAt works out every group and colour of the level each time)
  function poseAt(V, t) {
    WC = V.wc || null;
    const lazy = f => { const seen = new Map(); return new Proxy({}, { get: (o, g) => { if (typeof g !== "string") return undefined; if (!seen.has(g)) seen.set(g, f(g)); return seen.get(g); } }); };
    const tick = Math.min(V.path.length - 1, Math.max(0, Math.round(t * TPS))), LK = V.look || {}; let base;
    const lookAlpha = g => { if (!LK.alpha || !LK.alpha[g]) return undefined; if (!base) base = (GD.LOOK || require("./look.js").LOOK).stateAt(LK, t).alpha; return base[g]; };
    return { off: lazy(g => offAt(V, g, t)), offsets: lazy(g => V.move[g] || V.follow[g] ? groupOffset(V, g, t) : undefined), rots: lazy(g => V.rot[g] ? rotsAt(V, g, t) : undefined),
      alpha: lazy(g => V.alpha[g] ? fadeVal(1, V.alpha[g], t, e => e.to, true) : lookAlpha(g)), ride: rideAt(V, t, tick), player: [V.path[tick].x, V.path[tick].y] };
  }
  function stateAt(V, t, base) {
    WC = V.wc || null;
    const st = Object.assign({}, base);
    const col = Object.assign({}, base.col), start = V.look ? V.look.start : base.col;
    // colour triggers (copy colour reads the copied channel at the trigger's own time, roughly)
    for (const ch in V.colour) {
      col[ch] = fadeVal(start[ch] || [255, 255, 255], V.colour[ch], t, e => {
        let c = e.to;
        if (e.player) c = (start[e.player === 2 ? 1006 : 1005] || [255, 255, 255]);
        if (e.copy) c = hsvApply(col[e.copy] || start[e.copy] || [255, 255, 255], e.hsv);
        return c;
      }, !V.colour[ch].some(e => e.copy));
    }
    // pulses on channels
    for (const ch in V.pulseCh) for (const e of V.pulseCh[ch]) {
      if (e.t > t) break;
      const k = pulseK(e, t); if (k <= 0) continue;
      const pc = e.hsvMode ? hsvApply(col[e.copy || ch] || [255, 255, 255], e.hsv) : e.rgb;
      col[ch] = mix(col[ch] || [255, 255, 255], pc, k);
    }
    // copy-colour channels follow their (now triggered / pulsed) source
    if (base.copy && GD.LOOK && GD.LOOK.applyCopies) GD.LOOK.applyCopies(col, base.copy);
    else if (base.copy && isNode) require("./look.js").LOOK.applyCopies(col, base.copy);
    st.col = col;
    const alpha = Object.assign({}, base.alpha);
    for (const g in V.alpha) alpha[g] = fadeVal(1, V.alpha[g], t, e => e.to, true);
    st.alpha = alpha;
    cameraAt(V, t, base, st);
    // toggles
    st.off = {};
    for (const g in V.toggle) if (offAt(V, g, t)) st.off[g] = true;
    // group pulses: per group, the colour mix to apply to its objects' main / detail
    st.groupPulse = {};
    for (const g in V.pulseGr) for (const e of V.pulseGr[g]) {
      if (e.t > t) break;
      const k = pulseK(e, t); if (k <= 0) continue;
      st.groupPulse[g] = { rgb: e.hsvMode ? null : e.rgb, hsv: e.hsvMode ? e.hsv : null, copy: e.copy, k, main: !e.detail, detail: !e.main };
    }
    // move offsets and turns per group
    const tick = Math.min(V.path.length - 1, Math.max(0, Math.round(t * TPS)));
    const px = V.path[tick].x, py = V.path[tick].y;
    st.offsets = {};
    for (const g in V.move) st.offsets[g] = groupOffset(V, g, t);
    for (const g in V.pfol || {}) if (!st.offsets[g]) st.offsets[g] = groupOffset(V, g, t);
    for (const g in V.follow) if (!st.offsets[g]) st.offsets[g] = groupOffset(V, g, t);
    st.rots = {};
    for (const g in V.rot) st.rots[g] = rotsAt(V, g, t);
    st.player = [px, py];
    st.ride = rideAt(V, t, tick);
    // options and hide player at t
    st.hideGround = false; st.hideMG = false; st.hideAttempts = false;
    for (const e of V.options) { if (e.t > t) break; if (e.ground) st.hideGround = e.ground > 0; if (e.mg) st.hideMG = e.mg > 0; if (e.attempts) st.hideAttempts = e.attempts > 0; }
    st.hidePlayer = false;
    for (const e of V.hideP) { if (e.t > t) break; st.hidePlayer = e.hide; }
    return st;
  }
  // how far group g's move triggers have moved it by time t (units): the one copy stateAt uses too.
  // noLock: leave out moves locked to the player / camera (parallax layers ride with the view, they don't travel)
  function lockYAt(V, k) {
    if (!V.lockYc || V.lockYc.length !== V.path.length) { const P = V.path, c = new Float64Array(P.length);
      for (let i = 1; i < P.length; i++) { const d = P[i].y - P[i - 1].y; c[i] = c[i - 1] + (P[i].mode === "spider" && Math.abs(d) > 12 ? 0 : d); }
      V.lockYc = c; }
    return V.lockYc[k];
  }
  // the player's x or y between two ticks: the page draws the player and moves the camera between ticks, so what is locked to him must glide too
  // (on whole ticks it shook by half a tick against the ground: the drawn Santa, "way too jumpy", Evgeni 2026-12-27); a teleport is not blended
  function between(V, kf, c) {
    const n = V.path.length - 1, k = Math.max(0, Math.min(n, Math.floor(kf + 1e-6))), f = kf - k, a = V.path[k][c], b = V.path[Math.min(n, k + 1)][c];
    return f > 1e-6 && f < 1 && Math.abs(b - a) < 12 ? a + (b - a) * f : f >= 0.5 && f < 1 ? b : a;
  }
  function groupOffset(V, g, t, noLock) {
    WC = V.wc || null;
    let dx = 0, dy = 0;
    for (const e of V.move[g] || []) {
      if (e.t > t) break;
      if (e.lockX || e.lockY || e.camY) {
        if (noLock) continue;
        const tEnd = e.dur < 0 ? t : Math.min(t, e.t + e.dur), k0 = Math.min(V.path.length - 1, Math.round(e.t * TPS)), k1 = Math.min(V.path.length - 1, Math.round(tEnd * TPS));
        // a level that holds the view with static cameras (tools/camhold.js): a lock to the camera follows the view's centre as
        // drawn -- held, panned, offset (GD: the lock follows the camera's CHANGES, GDLM 96 / static camera lab)
        if (V.statics.length && (e.camX || e.camY)) { const C = centresOf(V);
          if (e.camX) dx += (C[2 * k1] - C[2 * k0]) * e.mx; else if (e.lockX) dx += (between(V, tEnd * TPS, "x") - V.path[k0].x) * e.mx;
          if (e.camY) dy += (C[2 * k1 + 1] - C[2 * k0 + 1]) * e.my;
          if (e.lockY) dy += (between(V, tEnd * TPS, "y") - V.path[k0].y) * e.my;
          continue; }
        if (e.lockX) dx += (between(V, tEnd * TPS, "x") - V.path[k0].x) * e.mx;
        // lock to the camera (141 / 142) under a zoom, measured in GD (GDLM 96 zoom lock lab, run 1, 2026-11-30): a locked object
        // keeps its WORLD offset from the view's centre, x = cam.x + c + 284.7 / z, y = cam.y + c' + 160 / z, where cam.x is the
        // view's left edge (0.36 * 569 / z behind the player) and cam.y its bottom (fixed). Against the player that is
        // (284.5 - 204.8) * (1/z1 - 1/z0) in x, and 160 * (1/z1 - 1/z0) in y: on screen it zooms about the view's centre.
        if (e.camX && V.zoom.length) dx += (HALF_W - CAM_LEFT) * (1 / zoomAt(V, k1 / TPS) - 1 / zoomAt(V, k0 / TPS)) * e.mx;
        if (e.camY && V.zoom.length) dy += HALF_H * (1 / zoomAt(V, k1 / TPS) - 1 / zoomAt(V, k0 / TPS)) * e.my;
        // GD's lock to the player's y does NOT follow a spider's teleport (RGB dream v15 run, 2026-12-13: the locked avatar
        // stood still through 7 spider flips while it followed the ball and the cube 1:1): those steps are left out
        if (e.lockY) dy += (lockYAt(V, k1) + between(V, tEnd * TPS, "y") - V.path[k1].y - lockYAt(V, k0)) * e.my;
        // lock to camera (141 / 142): x as the player's (the camera follows it 1:1 until the end); y as the camera's
        // height (V.camY, lib/camera.js over the run)
        if (e.camY && V.camY) { const C = V.camYLock || V.camY; dy += (C[k1] - C[k0]) * e.my; }
      } else {
        const k = easeOf(e.ease, e.rate, prog(e, t));
        dx += e.dx * k; dy += e.dy * k;
      }
    }
    if (V.pfol && V.pfol[g]) { const m = members(V, g); let e = null; for (const q of V.pfol[g]) if (q.t <= t) e = q;
      if (e && m.length) { const at = Math.min(t, e.t + e.dur), k = at * TPS - Math.ceil(e.delay * TPS); dy += between(V, k, "y") + e.off - V.objY[m[0]]; } }
    if (!noLock && !(V.physGroups && V.physGroups.has(+g))) for (const e of V.follow[g] || []) {
      if (e.t > t || !e.fg || +e.fg === +g) continue;
      const a = groupOffset(V, e.fg, e.t), b = groupOffset(V, e.fg, Math.min(t, e.t + e.dur));
      dx += e.fx * (b[0] - a[0]); dy += e.fy * (b[1] - a[1]);
    }
    return [dx, dy];
  }

  // ---- showing motion (the viewer's 🎬 motion overlay and lane) ----
  // the objects in group g (no triggers), as indices into level.objects
  function members(V, g) {
    if (!V.memb) {
      V.memb = new Map();
      V.groups.forEach((gs, i) => { for (const q of gs) { if (!V.memb.has(q)) V.memb.set(q, []); V.memb.get(q).push(i); } });
      if (V.trigIdx) for (const [q, list] of V.memb) V.memb.set(q, list.filter(i => !V.trigIdx.has(i)));
    }
    return V.memb.get(+g) || [];
  }
  // the events running at t (started up to `pre` s ahead, ended up to `post` s ago), oldest first
  function motionAt(V, t, pre, post) {
    const ev = V.events || [], out = [], from = t - (V.maxDur || 0) - post;
    let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m].t < from) lo = m + 1; else hi = m; }
    for (let i = lo; i < ev.length && ev[i].t <= t + pre; i++) { const v = ev[i]; if (v.t + Math.max(0, v.dur) + post >= t) out.push(v); }
    return out;
  }
  const EASE = ["", "ease in-out", "ease in", "ease out", "elastic in-out", "elastic in", "elastic out", "bounce in-out", "bounce in", "bounce out",
    "expo in-out", "expo in", "expo out", "sine in-out", "sine in", "sine out", "back in-out", "back in", "back out"];
  const r1 = v => Math.round(v * 10) / 10;
  // one line for an event: "move group 12 by 3 right, 1.5 down blocks in 1.0 s, ease out"
  function describe(v) {
    const e = v.e, g = v.g ? "group " + v.g : "", s = (v.dur > 0 ? ` in ${r1(v.dur)} s` : " at once") + (e.ease ? ", " + (EASE[e.ease] || "eased") : "");
    switch (v.kind) {
      case "move": if (e.lockX || e.lockY) return `${g} rides with the ${e.camY ? "camera" : "player"} (${e.lockX ? "x" + (e.mx !== 1 ? " ×" + e.mx : "") : ""}${e.lockY ? " y" + (e.my !== 1 ? " ×" + e.my : "") : ""})`;
        { const bx = r1(e.dx / 30), by = r1(e.dy / 30), parts = [];
          if (bx) parts.push(`${Math.abs(bx)} ${bx > 0 ? "right" : "left"}`); if (by) parts.push(`${Math.abs(by)} ${by > 0 ? "up" : "down"}`);
          return `move ${g} ${parts.length ? "by " + parts.join(" and ") + " blocks" : "nowhere"}${s}`; }
      case "rotate": return `turn ${g} ${Math.abs(r1(e.deg))}° ${e.deg >= 0 ? "clockwise" : "anticlockwise"}${e.center ? " around group " + e.center : ""}${s}`;
      case "alpha": return `fade ${g} to ${Math.round(e.to * 100)}%${s}`;
      case "toggle": return `switch ${g} ${e.on ? "on" : "off"}`;
      case "pulse": return `pulse ${e.grp ? "group" : "colour"} ${v.g} (${r1(e.fin)} in, ${r1(e.hold)} hold, ${r1(e.fout)} out s)`;
      case "colour": return `colour ${v.g} to rgb(${e.to.map(Math.round).join(",")})${s}`;
      case "spawn": return `spawn group ${v.g}${v.dur ? " after " + r1(v.dur) + " s" : ""}`;
      case "zoom": return `camera zoom to ${e.to}${s}`;
      case "camera": return `camera offset ${r1(e.to[0] / 30)}, ${r1(e.to[1] / 30)} blocks${s}`;
    }
    return v.kind;
  }

  // where an object is at state st, written into `out` ({x, y, turn}); false when hidden (toggled off). No copy of the object: for
  // whoever asks this of thousands of pieces a moment (tools/actorview.js; pose() below when a copy is wanted)
  function place(V, st, o, i, out) {
    const gs = V.groups[i];
    out.x = o.x; out.y = o.y; out.turn = 0;
    if (!gs.length) return true;
    if (st.ride) for (const g of gs) if (st.ride[g] && !st.off[g]) { const r = st.ride[g]; out.x = r[0]; out.y = r[1]; out.turn = r[2]; return true; }
    let dx = 0, dy = 0, turn = 0;
    for (const g of gs) { if (st.off[g]) return false; const v = st.offsets[g]; if (v) { dx += v[0]; dy += v[1]; } }
    let x = o.x + dx, y = o.y + dy;
    for (const g of gs) { const rs = st.rots[g]; if (rs) for (const [e, a] of rs) {
      if (e.center) {
        const c = V.groupObj.get(e.center);
        if (c) {
          let cx = c.x, cy = c.y;
          for (const cg of centreGroups(V, e.center, c)) { const v = st.offsets[cg]; if (v) { cx += v[0]; cy += v[1]; } }
          const r = a * Math.PI / 180, co = Math.cos(r), sn = Math.sin(r), ux = x - cx, uy = y - cy;
          x = cx + ux * co + uy * sn; y = cy - ux * sn + uy * co;
        }
      }
      if (!e.lock) turn += a;
    } }
    out.x = x; out.y = y; out.turn = turn;
    return true;
  }
  // the groups of a rotation's centre object, read from its text once a level
  function centreGroups(V, g, c) {
    const m = V.centreGs || (V.centreGs = new Map());
    let l = m.get(g); if (!l) m.set(g, l = groupsOf(c));
    return l;
  }
  // a bound on where a box of pieces that share their groups `gs` is along x at state st, without placing them: writes [lo, hi] into
  // `out`, false when they are hidden. One turn about a centre keeps a piece within its distance to that centre; more than one, or a
  // piece riding the player: no bound (-Infinity, Infinity)
  function spanX(V, st, gs, box, out) {
    if (st.ride) for (const g of gs) if (st.ride[g] && !st.off[g]) { out[0] = -Infinity; out[1] = Infinity; return true; }
    let dx = 0, dy = 0, free = false, turn = null;
    for (const g of gs) { if (st.off[g]) return false; const v = st.offsets[g]; if (v) { dx += v[0]; dy += v[1]; }
      for (const [e] of st.rots[g] || []) if (e.center && V.groupObj.get(e.center)) { if (turn) free = true; turn = e; } }
    out[0] = box.x0 + dx; out[1] = box.x1 + dx;
    if (turn && !free) { const c = V.groupObj.get(turn.center); let cx = c.x, cy = c.y;
      for (const cg of centreGroups(V, turn.center, c)) { const v = st.offsets[cg]; if (v) { cx += v[0]; cy += v[1]; } }
      const r = Math.hypot(Math.max(Math.abs(out[0] - cx), Math.abs(out[1] - cx)), Math.max(Math.abs(box.y0 + dy - cy), Math.abs(box.y1 + dy - cy))) + 0.01;
      out[0] = cx - r; out[1] = cx + r; }
    if (free) { out[0] = -Infinity; out[1] = Infinity; }
    return true;
  }
  // an object as it is at state st: a moved / turned copy, or null when hidden (toggled off)
  const AT = { x: 0, y: 0, turn: 0 };
  function pose(V, st, o, i) {
    if (!V.groups[i].length) return o;
    if (!place(V, st, o, i, AT)) return null;
    if (AT.x === o.x && AT.y === o.y && !AT.turn && !st.ride) return o;
    return Object.assign({}, o, { x: AT.x, y: AT.y, rot: (o.rot || 0) + AT.turn });
  }
  // the colours an object ends up with after group pulses: {main, detail} overrides or null
  function groupTint(V, st, o, i, mainCol, detailCol) {
    const gs = V.groups[i];
    let m = mainCol, d = detailCol, any = false;
    for (const g of gs) {
      const gp = st.groupPulse[g]; if (!gp) continue;
      const pc = gp.rgb || hsvApply(st.col[gp.copy] || [255, 255, 255], gp.hsv);
      if (gp.main && m) { m = mix(m, pc, gp.k); any = true; }
      if (gp.detail && d) { d = mix(d, pc, gp.k); any = true; }
    }
    return any ? { main: m, detail: d } : null;
  }

  GD.VFX = { randPick, playEvents, build, chanTimes, stateAt, poseAt, cameraAt, centresOf, zoomAt, pose, place, spanX, groupTint, hsvParse, hsvApply, ease, groupOffset, members, motionAt, describe };
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
