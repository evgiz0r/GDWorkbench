// THE LAYOUT PLAYER -- one light, shared view for any layout (LAYOUTPLAYER.md). Every thread uses this instead of making its own.
// Evgeni 2026-12-03: "we have layouts everywhere and we invent some new ui all the time. i want something like the viewer but not
// that heavy and akward for layout playing ( build when reuiqred, playback , path , marks ) each thread invents on its own".
//
// What it does, in node AND the browser (the core) and in a page (mount):
//   - load a layout: a level string, {header, objects}, a .gdlvl (base64url gzip record), with its planned presses (events)
//     or none; an entry with no level yet has a build() the page calls only when it is opened ("build when required")
//   - the static layout: every gameplay object where it is, pan / pinch / wheel zoom, ⤢ fit height, ↔ all
//   - the path the presses fly in the real physics (lib/physics.js) and the presses; 🧭 solve finds one in the page
//   - playback: ▶ / ⏸, scrub bar, speed; NEVER autoplays; plays THROUGH a spot the plan dies at: the spot is marked ✕
//     "not solved" and the run goes on just past it (core.runThrough), so the replay never restarts
//   - 🎮 you play: hold the button / Space; a death goes back 2 s (practice), marked
//   - 📍 marks: tap to pin a note (autosaves), the list with "✓ done" replies and 🗑 remove, 📨 send to Claude
//     (db collection "marks", the viewer's fields + view: "layout"; localStorage when there is no db)
//   - ✏ edit on the grid: place block / spike / orb / pad, remove, slide; every edit re-checks the plan at once; ↶<span class="tl"> undo</span>
//   - host hooks: bands (sections / joins), rings (blockers, skippable presses), pressColor, explain(wx, wy), onTap
// Needs window.GD with lib/gd.js, objects_extra.js, objects_gd22.js, objects.js, dual.js, physics.js loaded first.
// Test: node tests/layoutplayer.js (core in node + the page headless).
(function (root) {
  "use strict";
  const TPS = 240;

  // ---------------------------------------------------------------- core (node + browser) ----------------------------------------
  const pos = (GD, s) => GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
  function copyState(s) { const c = Object.assign({}, s); for (const k in c) { const v = c[k]; if (Array.isArray(v)) c[k] = v.slice(); else if (v && typeof v === "object" && k !== "killer" && k !== "object") c[k] = Object.assign({}, v); } return c; }
  // a level from whatever a thread has: "header;obj;..." / {header, objects} / {level: "..."}
  function toLevel(GD, x) {
    if (!x) return null;
    if (typeof x === "string") return GD.parseLevel(x);
    if (x.objects) return { header: x.header || GD.DEFAULT_HEADER, objects: x.objects };
    if (typeof x.level === "string") return GD.parseLevel(x.level);
    if (x.level && x.level.objects) return toLevel(GD, x.level);
    return null;
  }
  // a .gdlvl (base64url(gzip(record))) -> {name, level, song}: node uses zlib, a page DecompressionStream
  async function gunzip(bytes) {
    if (typeof module !== "undefined" && module.exports && typeof require !== "undefined") return require("zlib").gunzipSync(Buffer.from(bytes)).toString("utf8");
    const ds = new DecompressionStream("gzip"), r = new Response(new Blob([bytes]).stream().pipeThrough(ds)); return await r.text();
  }
  async function decodeGdlvl(GD, text) {
    const rec = GD.parseRecord(await gunzip(GD.b64urlToBytes(String(text).trim())));
    const k4 = GD.getField(rec, "k4"), lvl = await gunzip(GD.b64urlToBytes(k4));
    return { name: GD.getField(rec, "k2") || "layout", level: lvl };
  }
  // presses as a thread may have them: ticks, {tick, type}, or {events}
  function eventsOf(x) { if (!x) return []; const e = Array.isArray(x) ? x : x.events || (x.solution && x.solution.events) || [];
    return e.map(q => typeof q === "number" ? { tick: q, type: "press" } : q).concat(e.filter(q => typeof q === "number").map(q => ({ tick: q + 1, type: "release" }))).sort((a, b) => a.tick - b.tick); }

  // THE RUN THAT PLAYS THROUGH: the events replayed tick by tick; where the player dies the spot is kept (deaths[]) and the run
  // goes on from the tick before, a block and a half further on (then further, if it dies again at once), so the replay never
  // restarts and the rest of the layout still gets a path. Returns per tick x / y / mode / resumed flag.
  function runThrough(GD, w, events, o) { o = o || {};
    const ev = new Map(); for (const e of events || []) ev.set(e.tick, e.type);
    let s = GD.startState(w), prev = copyState(s), held = false, since = 1e9, bump = 0;
    const max = o.maxTicks || GD.maxTicksOf(w), xs = [], ys = [], md = [], gh = [], deaths = [], MODES = {}, st = [];
    // st: per tick what the mode icon needs (gravity, mini, rotation, vy for the wave's angle)
    const push = (ghost) => { const [x, y] = pos(GD, s); xs.push(x); ys.push(y); if (!(s.mode in MODES)) MODES[s.mode] = Object.keys(MODES).length; md.push(MODES[s.mode]); gh.push(ghost ? 1 : 0);
      st.push([s.grav < 0 ? -1 : 1, s.mini ? 1 : 0, Math.round(s.rot || 0), Math.round((s.vy || 0) * 100) / 100]); };
    push(false);
    while (!s.done && s.tick < max && deaths.length <= (o.maxDeaths || 40)) {
      const e = ev.get(s.tick); let press = false; if (e === "press") { press = true; held = true; } if (e === "release") held = false;
      prev = copyState(s); GD.step(w, s, { press, held }); since++;
      if (s.dead) { const [x, y] = pos(GD, s);
        if (since < 60 && deaths.length) deaths[deaths.length - 1].n++; else deaths.push({ tick: s.tick, x, y, why: s.why || "dies", n: 1 });
        bump = since < 60 ? bump + 60 : 0; since = 0;
        s = resume(GD, w, prev, bump); s.tick = prev.tick + 1; push(true); continue; }
      push(since < 60);
    }
    const modes = Object.keys(MODES);
    return { xs, ys, mode: md, modes, ghost: gh, st, deaths, ok: !deaths.length && !!s.done, done: !!s.done, ticks: xs.length - 1, seconds: (xs.length - 1) / TPS };
  }
  // where to go on from after a death: the first spot past it (1.5 blocks on, then further; level, then higher, then lower) where
  // the player lives 0.15 s with no input; else just further on
  function resume(GD, w, prev, extra) {
    for (const dx of [45, 90, 150, 240, 360].map(d => d + extra)) for (const dy of [0, 30, 60, 90, -30, 120, 180, -60]) {
      const c = copyState(prev); c.dead = false; c.why = undefined; c.hDead = false; c.x += dx; c.y += dy; c.vy = 0;
      const k = copyState(c); let ok = true; for (let i = 0; i < 36 && ok; i++) { GD.step(w, k, { press: false, held: false }); if (k.dead) ok = false; }
      if (ok) return c; }
    const c = copyState(prev); c.dead = false; c.why = undefined; c.hDead = false; c.x += 45 + extra; c.vy = 0; return c; }
  // everything about a loaded layout: the world, the run, the presses
  function prepare(GD, level, events) { const w = GD.makeWorld(level.objects, level.header); return { w, level, run: runThrough(GD, w, events), events: events || [] }; }
  // the in-page solver (lib/physics.js coarse sweep, a deadline): -> events or null
  // The coarse sweep first, then the exact one with the time left: the coarse one can run out of time where the exact one
  // finishes at once (an edit that walls the way: exact proves it in < 1 s). solveWhy says WHY there is no path: none
  // exists (every path dies by dieAt, killed by killer) or the time ran out.
  function solveWhy(GD, level, ms) { const w = GD.makeWorld(level.objects, level.header), end = Date.now() + (ms || 6000);
    let last = null; const far = r => r && r.dieAt ? r.px : -Infinity;
    for (const coarse of [true, false]) {
      const left = end - Date.now(); if (left < 300) break;
      const prev = last;
      try { const s = GD.solveAny(w, { coarse, maxStates: coarse ? 600000 : 2000000, deadline: Date.now() + (coarse ? left / 2 : left) });
        if (s && s.ok) return { events: s.events };
        last = { timeout: !!(s && s.timeout), dieAt: s && s.dieAt ? { x: s.dieAt.x, y: s.dieAt.y, tick: s.dieAt.tick } : null, px: s && s.dieAt ? (GD.progressX ? GD.progressX(s.dieAt) : s.dieAt.x) : -Infinity,
          why: s && s.why, killer: s && s.killer ? { id: s.killer.id, x: s.killer.x, y: s.killer.y } : null,
          trail: s && Array.isArray(s.trail) && s.trail.length ? s.trail.map(e => ({ type: e.type, tick: e.tick })) : (s && Array.isArray(s.trail) ? [] : null) };
        if (prev && far(prev) > far(last)) last = Object.assign(prev, { timeout: last.timeout });   // keep the furthest run either pass found
        if (!coarse && !last.timeout) return Object.assign(last, { none: true });
      } catch (e) { last = { error: String(e && e.message || e) }; } }
    return last || { timeout: true }; }
  function solve(GD, level, ms) { const r = solveWhy(GD, level, ms); return r.events || null; }
  // fewest inputs: drop press / release pairs while the run still gets as far (or clears). The sweep keeps whichever state
  // reached a spot first, so in a corridor it can zigzag on 40+ presses where 2 holds slide along the walls (Evgeni 2026-12-03,
  // his D-armed wave corridor: "why solver still doesnt slide"). Each try is one replay; ms caps it.
  function simplify(GD, level, events, ms) { const w = GD.makeWorld(level.objects, level.header), end = Date.now() + (ms || 2500);
    let ev = (events || []).slice().sort((a, b) => a.tick - b.tick); const reach = list => { const r = GD.run(w, list); return r.done ? Infinity : r.path.length; };
    const base = reach(ev); let changed = true;
    while (changed && Date.now() < end) { changed = false;
      for (let i = 0; i + 1 < ev.length && Date.now() < end; i++) { if (ev[i].type === ev[i + 1].type) continue;
        const t = ev.slice(0, i).concat(ev.slice(i + 2)); if (reach(t) >= base) { ev = t; changed = true; i--; } } }
    return ev; }
  // 🧭 after an edit: keep the plan up to a bit before where it now dies and solve only the rest (Evgeni 2026-12-03: "it always
  // resolves from the start even if i changed nothing in the first 30 sec"). The plan is replayed on the edited layout; the
  // sweep starts from its state 1, 2, 4, 8 s before the first death (button held or not as the plan has it there), and the
  // joined plan is replayed to the end before it counts. Nothing found that way: the whole-level solve (solveWhy).
  function solveKeep(GD, level, events, ms) { const end = Date.now() + (ms || 6000), w = GD.makeWorld(level.objects, level.header);
    const ev = (events || []).filter(e => e && isFinite(e.tick)).sort((a, b) => a.tick - b.tick);
    if (ev.length) { const r = GD.run(w, ev);
      if (r.done) return { events: ev, kept: r.path.length - 1 };
      const D = r.path.length - 1;
      // back off further and further (Evgeni 2026-12-04: "go back further more then"); each try gets most of the time left, a
      // short one was cut off mid-search on his wave gate (the sweep needed ~5 s and got 3)
      for (const back of [240, 480, 960, 1920, 3840, 7680]) { const T0 = D - back; if (T0 < 60) break; const left = end - Date.now(); if (left < 400) break;
        const pre = ev.filter(e => e.tick < T0), held = pre.length ? pre[pre.length - 1].type === "press" : false;
        try { const s = GD.solveSweep(w, { start: r.path[T0], held, coarse: true, maxStates: 600000, deadline: Date.now() + Math.min(left, Math.max(left * 0.6, 6000)) });
          if (s && s.ok) { const all = pre.concat(s.events.filter(e => e.tick >= T0)); if (GD.run(w, all).done) return { events: all, kept: T0 }; }
        } catch (e) { /* too big here: back off further */ } } }
    return solveWhy(GD, level, Math.max(1500, end - Date.now())); }

  // ---- grid edits (pure: they return a new object list) ----
  const TOOLS = { block: { id: 1, name: "block" }, spike: { id: 8, name: "spike" }, orb: { id: 36, name: "yellow orb" }, blue: { id: 84, name: "blue orb" }, pad: { id: 35, name: "yellow pad", dy: -13 }, dblock: { id: 1, name: "slide block" }, portal: { id: 13, name: "portal", tall: true } };
  // the 🌀 portal tool's dropdown (Evgeni 2026-12-03: "give me to place the portals ( dropdown ill pick which )"); a mode portal sets its band from its y in the sim
  const PORTAL_KIND = { mode: 1, gravity: 1, size: 1, speed: 1, dual: 1 };
  const portalName = (id, d) => { const p = PORTALS.find(q => q[0] === id); return p ? p[1] : (d && d.name || "portal").replace(/ portal.*$/, ""); };
  const PORTALS = [[12, "cube"], [13, "ship"], [47, "ball"], [111, "ufo"], [660, "wave"], [745, "robot"], [1331, "spider"], [1933, "swing"],
    [10, "gravity down (normal)"], [11, "gravity up (upside down)"], [2926, "gravity flip"], [101, "mini"], [99, "normal size"],
    [200, "0.5x speed"], [201, "1x speed"], [202, "2x speed"], [203, "3x speed"], [1334, "4x speed"], [286, "dual on"], [287, "dual off"]];
  const isPlay = (GD, o) => { const d = GD.objInfo(o.id); return d && d.kind !== "decoration" && d.kind !== "trigger"; };
  function nearest(GD, objects, wx, wy, r) { let best = -1, bd = r || 22; objects.forEach((o, i) => { if (!isPlay(GD, o)) return; const inf = GD.objInfo(o.id), hh = inf.hit && inf.hit.h > 40 ? inf.hit.h / 2 - 15 : 0;   // a tall portal is hit anywhere along its height
    const d = Math.hypot(o.x - wx, Math.max(0, Math.abs(o.y - wy) - hh)); if (d < bd) { bd = d; best = i; } }); return best; }
  // the 🧊 slide block (Evgeni 2026-12-03: "that corridor in the wave i made, i want it to be slidable. maybe you can give a
  // 'slidable' block i can place"; "by slider i mean in a way block + Dblock"): a block, plus GD's D block (1755) in the open cell
  // on its top and under its bottom -- the wave touches the D and slides that face instead of dying. Painting over a block keeps it
  // and arms it; a slide tile never takes a cell a spike / orb / block holds.
  const isSolidAt = (GD, objects, c, r) => objects.some(o => { const d = GD.objInfo(o.id); return d && (d.kind === "solid" || d.kind === "slope") && Math.floor(o.x / 30) === c && Math.floor(o.y / 30) === r; });
  const hasAt = (objects, id, c, r) => objects.some(o => o.id === id && Math.floor(o.x / 30) === c && Math.floor(o.y / 30) === r);
  function placeSlide(GD, objects, c, r) { let out = objects, changed = false;
    if (!isSolidAt(GD, out, c, r)) { out = out.filter(o => !(isPlay(GD, o) && Math.floor(o.x / 30) === c && Math.floor(o.y / 30) === r)); out.push({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} }); changed = true; }
    const busy = q => out.some(o => isPlay(GD, o) && Math.floor(o.x / 30) === c && Math.floor(o.y / 30) === q);   // anything there (a D too) keeps its cell
    const add = [r + 1, r - 1].filter(q => q >= 0 && !busy(q));
    if (!add.length && !changed) return objects;
    return attach(GD, out.concat(add.map(q => ({ id: 1755, x: c * 30 + 15, y: q * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} })))); }
  function place(GD, objects, tool, wx, wy, id) { const t = TOOLS[tool]; if (!t) return objects; const c = Math.floor(wx / 30), r = Math.floor(wy / 30), x = c * 30 + 15, y = r * 30 + 15 + (t.dy || 0);
    if (tool === "dblock") return placeSlide(GD, objects, c, r);
    const out = objects.filter(o => !(isPlay(GD, o) && Math.abs(o.x - x) < 1 && Math.abs(o.y - (r * 30 + 15)) < (t.tall ? 46 : 16)));   // one thing per cell (a portal: its 3 cells)
    out.push({ id: id || t.id, x, y, rot: 0, flipX: false, flipY: false, props: {} }); return attach(GD, out); }
  // a spike hangs from what holds it (Evgeni 2026-12-03: "rotate spikes that attach to roofs"): in its column, the nearest
  // solid / slope above against the nearest below (the ground counts as below); the closer one holds it -> points away from it
  // (rot 180 = hanging). A tie, or nothing on either side, leaves it as it is; spikes turned sideways too. Same array when unchanged.
  const SPIKES = { 8: 1, 39: 1, 103: 1, 392: 1 };
  function attach(GD, objects) { const cols = new Map();
    for (const o of objects) { const d = GD.objInfo(o.id); if (!d || (d.kind !== "solid" && d.kind !== "slope")) continue;
      const sc = +(o.props && o.props["32"]) || 1, hw = ((d.hit && d.hit.w) || 30) * sc / 2, hh = ((d.hit && d.hit.h) || 30) * sc / 2;
      for (let c = Math.floor((o.x - hw + 1) / 30); c <= Math.floor((o.x + hw - 1) / 30); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push([o.y - hh, o.y + hh]); } }
    let changed = false; const out = objects.map(o => { if (!SPIKES[o.id]) return o; const rot = (((o.rot || 0) % 360) + 360) % 360; if (rot !== 0 && rot !== 180) return o;
      const c = Math.floor(o.x / 30), r = Math.floor(o.y / 30), cy = r * 30 + 15, down = (rot === 180) !== !!o.flipY;
      let up = Infinity, dn = cy;                                   // the ground (y 0) is below at its distance
      for (const [b, t] of cols.get(c) || []) { if (b >= cy) up = Math.min(up, b - cy); else if (t <= cy) dn = Math.min(dn, cy - t); }
      const want = up < dn ? true : dn < up ? false : down; if (want === down) return o;
      changed = true; const m = ((o.y % 30) + 30) % 30;
      return Object.assign({}, o, { rot: want ? 180 : 0, flipY: false, y: o.id !== 8 ? r * 30 + 30 - m : o.y, props: Object.assign({}, o.props) }); });
    return changed ? out : objects; }
  function remove(GD, objects, wx, wy) { const i = nearest(GD, objects, wx, wy); return i < 0 ? objects : attach(GD, objects.filter((o, k) => k !== i)); }
  function slide(objects, i, dc, dr) { return objects.map((o, k) => k === i ? Object.assign({}, o, { x: o.x + dc * 30, y: o.y + dr * 30, props: Object.assign({}, o.props) }) : o); }
  // what is at a spot, in words (the host adds its own lines: section names, blockers)
  function describe(GD, P, wx, wy, r) { const out = [], objs = P.level.objects;
    const near = objs.map(o => ({ o, d: Math.hypot(o.x - wx, o.y - wy), i: GD.objInfo(o.id) })).filter(q => q.i && q.d < r && q.i.kind !== "decoration" && q.i.kind !== "trigger").sort((a, b) => a.d - b.d);
    const names = [...new Set(near.map(q => q.i.name))].slice(0, 4); if (names.length) out.push(names.join(", "));
    const R = P.run; for (const e of P.events) { if (e.type !== "press" || R.xs[e.tick] == null) continue; if (Math.hypot(R.xs[e.tick] - wx, R.ys[e.tick] - wy) < r) { out.push(`a planned press at ${(e.tick / TPS).toFixed(2)} s`); break; } }
    for (const d of R.deaths) if (Math.hypot(d.x - wx, d.y - wy) < r * 1.5) { out.push(`✕ not solved: the presses die here (${d.why}); playback goes on past it`); break; }
    return out; }
  const core = { TPS, toLevel, decodeGdlvl, eventsOf, runThrough, prepare, solve, solveWhy, solveKeep, simplify, place, remove, attach, PORTALS, slide, nearest, describe, TOOLS, copyState };

  // ---------------------------------------------------------------- the page component --------------------------------------------
  const CSS = `
.lp{--bg:#0b0620;--pn:#160d33;--ln:#3b2f73;--ink:#e8e4ff;--dim:#8b84b8;--acc:#6aa7ff;--ok:#3dffb0;--bad:#ff5b82;--warn:#ffd24d;display:flex;flex-direction:column;height:100%;min-height:0;color:var(--ink);font:13px/1.35 system-ui,sans-serif;background:var(--pn);border-radius:10px;overflow:hidden}
.lp button,.lp select{font:13px system-ui;padding:4px 9px;border-radius:7px;border:1px solid var(--ln);background:#241a52;color:var(--ink);min-height:30px;transition:filter .12s,transform .12s,box-shadow .12s}
.lp button:hover:not(:disabled),.lp select:hover{filter:brightness(1.18);box-shadow:0 0 0 2px rgba(120,170,255,.35);cursor:pointer}.lp button:active:not(:disabled){transform:translateY(1px);filter:brightness(.95)}
.lp button.on{background:#3b2f73;border-color:var(--acc)}.lp button.lp-main{background:#2b5cff;border-color:#2b5cff;font-weight:600}.lp button:disabled{opacity:.45}
.lp .bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 8px}
.lp .pal{display:inline-flex;flex-wrap:wrap;border:1px solid var(--ln);border-radius:8px;overflow:hidden}.lp .pal button{border:0;border-radius:0;border-right:1px solid var(--ln);background:#1c1342}
.lp .pal select{border:0;border-radius:0;max-width:9em}.lp .pal button:last-child{border-right:0}.lp .pal button.on{background:#2b5cff;color:#fff;box-shadow:none}
.lp > .info{padding:3px 10px 6px;font-size:12px;max-height:5.5em;overflow:auto;flex:0 0 auto}.lp .bar.t{border-bottom:1px solid var(--ln)}.lp .bar.b{border-top:1px solid var(--ln)}
.lp .tm{font-variant-numeric:tabular-nums;min-width:92px;color:var(--dim)}.lp input[type=range].sc{flex:1 1 160px;min-width:100px;accent-color:#6aa7ff}
.lp .cvw{position:relative;flex:1 1 auto;min-height:120px;background:var(--bg);touch-action:none}.lp canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.lp .more{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center}.lp .more[hidden]{display:none}
.lp .info{color:var(--dim);flex:1 1 200px;min-height:1.3em}.lp .info b{color:var(--ink)}
.lp .mk{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:4px 8px;border-top:1px solid var(--ln)}.lp .mk[hidden]{display:none}
.lp .mk input{flex:1 1 180px;min-width:0;padding:5px 8px;border-radius:7px;border:1px solid #6a5acd;background:#120a2e;color:#fff;font:13px system-ui}
.lp .st{color:var(--dim);font-size:12px}.lp .ok{color:var(--ok)}.lp .bad{color:var(--bad)}.lp .warn{color:var(--warn)}
.lpm .mrow{border-bottom:1px solid #241a52;padding:5px 2px;font:13px system-ui;color:#e8e4ff}.lpm .mrow .h{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.lpm .mrow .h span{color:#8b84b8;font-size:12px}.lpm .mrow .rp{background:#14402f;border-radius:6px;padding:4px 8px;margin-top:4px;color:#c9ffe9}
.lpm button{font:12px system-ui;padding:2px 8px;border-radius:7px;border:1px solid #3b2f73;background:#241a52;color:#e8e4ff;min-height:26px}
.lpm button:hover{filter:brightness(1.18);box-shadow:0 0 0 2px rgba(120,170,255,.35);cursor:pointer}.lpm .done{opacity:.75}
@media (max-width:600px){.lp .tm{min-width:70px}.lp button{padding:3px 7px}.lp .tl{display:none}.lp > .info{max-height:3em}}`;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hm = t => { try { return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // marks: the page's db collection when there is one, else this device
  let dbP; function getDb() { if (dbP === undefined) dbP = (typeof window !== "undefined" && window.claude && window.claude.use)
    ? Promise.race([window.claude.use("db").catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]) : Promise.resolve(null); return dbP; }
  function dbStore(col) { col = col || "marks"; const LK = "lp:marks:" + col;
    return { async list() { const db = await getDb(); if (!db) return lsGet(LK, []);
        try { return (await db.collection(col).get()).docs.map(d => JSON.parse(JSON.stringify(Object.assign({ id: d.id }, d.data())))); } catch (e) { return lsGet(LK, []); } },
      async put(m) { const db = await getDb(); m = JSON.parse(JSON.stringify(m));
        if (db) try { await db.collection(col).doc(m.id).set(m); return "saved"; } catch (e) {}
        const a = lsGet(LK, []).filter(q => q.id !== m.id); a.push(m); lsSet(LK, a); return "saved on this device only"; },
      async del(id) { const db = await getDb(); if (db) try { await db.collection(col).doc(id).delete(); } catch (e) {} lsSet(LK, lsGet(LK, []).filter(q => q.id !== id)); } }; }
  // work in progress (Evgeni 2026-12-03: "we never refresh a working on layout forever"): every edit, the time and the view are
  // kept per page key + layout name, on this device at once and in the db collection "lpwork", and put back on every load,
  // so a republish or a refresh never wipes what he is working on. Cleared only by his ↺ discard or the page's keep.
  function workStore(col) { col = col || "lpwork"; const LK = id => "lp:work:" + id;
    return { async get(id) { const loc = lsGet(LK(id), null); const db = await getDb(); let rem = null;
        if (db) try { const d = await db.collection(col).doc(id).get(); rem = d && d.exists !== false && d.data ? JSON.parse(JSON.stringify(d.data() || null)) : null; } catch (e) {}
        return [loc, rem].filter(Boolean).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")))[0] || null; },
      async put(id, w, local) { lsSet(LK(id), w); if (local) return; const db = await getDb(); if (db) try { await db.collection(col).doc(id).set(JSON.parse(JSON.stringify(w))); } catch (e) {} },
      async del(id) { try { localStorage.removeItem(LK(id)); } catch (e) {} const db = await getDb(); if (db) try { await db.collection(col).doc(id).delete(); } catch (e) {} } }; }
  const isDone = m => !!(m && m.reply && m.replyAt && (!m.at || m.replyAt >= m.at));

  // the tools under the layout, in order: [key, label, tooltip]; old names (look / edit) still work
  const PALETTE = [["move", "✋ move", "drag to move around, wheel to zoom, click: what is there"], ["mark", "📍 mark", "click the layout to pin a note for Claude"],
    ["block", "⬛ block", "click or drag to place blocks"], ["spike", "▲ spike", "click or drag to place spikes"], ["orb", "● orb", "a yellow orb"],
    ["blue", "● blue", "a blue orb"], ["pad", "▬ pad", "a yellow pad"], ["dblock", "🧊 slide block", "a block the wave can slide on: click or drag (over empty cells or existing blocks); it gets a D block on its open top / bottom"], ["portal", "🌀 portal", "click to place the portal picked in the list beside it"], ["erase", "🧽 erase", "click or drag over things to erase them"], ["end", "✂ end", "click where the level should end: everything after that column is cut (↶ undo brings it back)"]];
  const TOOLNAME = { look: "move", edit: "block", remove: "erase" };
  const PAINT = { block: 1, spike: 1, orb: 1, blue: 1, pad: 1, dblock: 1, portal: 1, erase: 1 };
  function mount(el, opts) { opts = opts || {};
    const GD = opts.GD || root.GD, doc = el.ownerDocument;
    if (!doc.getElementById("lp-css")) { const st = doc.createElement("style"); st.id = "lp-css"; st.textContent = CSS; doc.head.appendChild(st); }
    const KEY = "lp:" + (opts.key || "default"), V = Object.assign({ path: true, press: true, follow: true, speed: 1, tool: "move" }, lsGet(KEY, {}));
    V.path = V.press = V.follow = true; V.speed = 1; V.tool = TOOLNAME[V.tool] || (PALETTE.some(p => p[0] === V.tool) ? V.tool : "move");
    const save = () => lsSet(KEY, { tool: V.tool === "you" ? "move" : V.tool, portal: V.portal, auto: !!V.auto });
    // a plain editor (Evgeni 2026-12-03: "i just want a normal layout editor, with a path and easy way to mark erase and iterate"):
    // play + scrub on top, the layout with its path in the middle, ONE row of tools under it; the tool you pick is what a
    // click (or a drag) does: move pans, mark pins a note, block / spike / orb / pad paint cells, erase rubs them out;
    // the right (or middle) mouse button drags the view with any tool; every stroke re-checks the path at once
    el.innerHTML = `<div class="lp">
  <div class="bar t"><button class="lp-main" data-a="play" title="play / pause (Space)">▶ play</button><span class="tm" data-r="tm">0.00 s</span>
    <input type="range" class="sc" data-r="sc" min="0" max="1" step="1" value="0" title="drag to any moment">
    <button data-a="fitH" title="fit the layout's height">⤢<span class="tl"> fit</span></button></div>
  <div class="cvw"><canvas></canvas></div>
  <div class="mk" data-r="mk" hidden><span class="st" data-r="mkAt"></span><input data-r="mkNote" placeholder="what to change here (saves as you type)"><button data-a="mkDel" title="delete this mark">🗑</button><span class="st" data-r="mkSt"></span></div>
  <div class="bar b"><span class="pal">${PALETTE.map(([k, n, tt]) => `<button data-a="tool:${k}" title="${tt}">${n.replace(/ (.*)$/, '<span class="tl"> $1</span>')}</button>`).join("")}<select data-r="portal" title="which portal the 🌀 tool places">${PORTALS.map(([id, n]) => `<option value="${id}">${n}</option>`).join("")}</select></span>
    <button data-a="undo" title="undo (Ctrl+Z)">↶ undo</button>
    <button data-a="discard" hidden title="drop your edits on this layout and go back to it as built">↺<span class="tl"> start over</span></button>
    <button data-a="tool:you" title="play it yourself: hold the button / Space; a death goes back 2 s">🎮<span class="tl"> try it</span></button>
    <button data-a="solve" title="let the solver find a path (a few seconds); it replaces the plan">🧭<span class="tl"> find a path</span></button><button data-a="auto" title="solve by itself after every edit that breaks the path (off by default)">auto: off</button></div>
  <div class="info" data-r="info"></div></div>`;
    const q = s => el.querySelector(`[data-r="${s}"]`), btn = a => el.querySelector(`[data-a="${a}"]`), cv = el.querySelector("canvas"), cx = cv.getContext("2d");
    let seeking = false, E = null, P = null, LV = null, t = 0, playing = false, last = 0, raf = 0, undo = [], edited = false, MARKS = [], MKE = null, mkT = null, lastKey = 0;
    let you = null;   // live play: {s, held, snaps: [[tick, state]], deaths: [{x,y}], att}
    const work = opts.work || workStore(opts.workCol || "lpwork"); let wT = null, wvT = null, restored = false;
    const wid = () => E ? ((opts.key || "default") + "__" + (E.workId || E.id || E.name || "layout")).replace(/[^\w.-]+/g, "_").slice(0, 200) : null;
    function workDoc() { return { name: E && E.name, level: edited ? levelString() : null, events: P && P.events, edited, t: t / TPS, view: LV && { x0: LV.x0, y0: LV.y0, s: LV.s }, at: new Date().toISOString() }; }
    // edits go to the db within a second; time and view only on this device (cheap, often)
    function saveWork(now) { if (!E || !P || seeking === "restore") return; const id = wid();
      if (now === "edit") { clearTimeout(wT); wT = setTimeout(() => { wT = null; work.put(id, workDoc(), false); }, 600); }
      clearTimeout(wvT); wvT = setTimeout(() => { if (E && wid() === id) work.put(id, workDoc(), true); }, 800); }
    function showDiscard() { const b = btn("discard"); if (b) b.hidden = !edited; }
    const store = opts.store || dbStore(opts.marks || "marks"), H = opts.hooks || {}, ev = {};
    const emit = (k, a) => (ev[k] || []).forEach(f => { try { f(a); } catch (e) {} });
    const info = h => { q("info").innerHTML = h; };

    function setTool(k) { k = TOOLNAME[k] || k; if (V.tool === "you" && k !== "you") stopYou(); V.tool = k; save();
      for (const b of el.querySelectorAll("[data-a^='tool:']")) b.classList.toggle("on", b.dataset.a === "tool:" + k);
      if (k !== "mark") closeMark(); if (k === "you") startYou();
      cv.style.cursor = k === "move" ? "grab" : "crosshair"; draw(); }
    // ---- loading: build when required, then one replay ----
    // entries of one `group` (tools/genstages.js: the stages of one piece) keep the view between them, so a stage compares in place
    async function load(entry) { const keepLV = entry && E && entry.group && entry.group === E.group && LV ? Object.assign({}, LV) : null;
      stop(); stopYou(); closeMark(); E = entry || null; P = null; LV = null; t = 0; undo = []; edited = false; draw();
      if (!E) return;
      let lvl = core.toLevel(GD, E);
      if (!lvl && typeof E.gdlvl === "string") try { const d = await core.decodeGdlvl(GD, E.gdlvl); lvl = GD.parseLevel(d.level); E.name = E.name || d.name; } catch (e) { info(`<span class="bad">could not read this .gdlvl: ${esc(e.message)}</span>`); return; }
      if (!lvl && typeof E.build === "function") { info("building…"); draw("building this layout…");
        try { const b = await E.build(); if (E !== entry) return; Object.assign(E, b); lvl = core.toLevel(GD, b); } catch (e) { info(`<span class="bad">build failed: ${esc(e.message)}</span>`); draw("build failed"); return; } }
      if (!lvl) { info(E.ask ? "not built yet" : "nothing to show"); draw(E.ask ? "not built yet: " + E.ask : "no layout"); emit("load", { entry: E, ok: false }); return; }
      P = { level: lvl, events: core.eventsOf(E.events || E.plan || E.solution) }; restored = false;
      const w = opts.keepWork === false ? null : await work.get(wid()); if (E !== entry) return;
      const stale = w && w.at && E.workSince && String(w.at) < String(E.workSince);   // a host that opens a newer kept version passes its time: older work never lands on it
      if (w && w.edited && w.level && !stale) try { P.level = GD.parseLevel(w.level); P.level = { header: P.level.header, objects: attach(GD, P.level.objects) }; if (w.events) P.events = core.eventsOf(w.events); edited = true; restored = true; } catch (e) {}
      await recheck(true); if (keepLV && LV && !(w && w.view)) { Object.assign(LV, keepLV); draw(); }
      if (w) { if (w.view && LV && isFinite(w.view.s) && w.view.s > 0) { Object.assign(LV, w.view); } if (isFinite(w.t)) { seeking = "restore"; try { setT(w.t * TPS); } finally { seeking = false; } } draw(); }
      if (restored) info(q("info").innerHTML + ` · <span class="warn">your edits are back (${esc(hm(w.at))})</span> · ↺ discard to drop them`);
      showDiscard(); await loadMarks(); emit("load", { entry: E, ok: true, restored }); }
    async function discardWork() { if (!E) return; const id = wid(); clearTimeout(wT); clearTimeout(wvT); await work.del(id); const en = E; E = null; await load(en); info(q("info").innerHTML + " · ↺ your edits were dropped"); emit("discard", en); }
    async function clearWork() { if (!E) return; clearTimeout(wT); clearTimeout(wvT); await work.del(wid()); }
    async function recheck(fit) { if (!P) return; const t0 = performance.now(); Object.assign(P, core.prepare(GD, P.level, P.events)); const ms = Math.round(performance.now() - t0);
      const R = P.run; q("sc").max = String(R.ticks); t = Math.min(t, R.ticks); if (fit || !LV) fitView(!!(E && E.fit === "all"));   // an entry with fit: "all" opens on its whole length   // an edit keeps the view and its zoom as they are (Evgeni 2026-12-03: "everytime i place it reset zoom")
      const presses = P.events.filter(e => e.type === "press").length;
      info(`<b>${esc(E.name || "layout")}</b> · ${R.seconds.toFixed(1)} s · ${presses} press${presses === 1 ? "" : "es"} · ` + (R.ok ? `<span class="ok">the path clears ✓</span>` : R.deaths.length
        ? `<span class="bad">the path dies at ${R.deaths.length} spot${R.deaths.length > 1 ? "s" : ""} (✕)</span>` : "") + ` <span class="st">${ms} ms</span>`);
      const sb = btn("solve"); if (sb) { sb.hidden = false; sb.innerHTML = R.ok ? '🧭<span class="tl"> solve again</span>' : '🧭<span class="tl"> find a path</span>'; }
      emit("check", { ok: R.ok, deaths: R.deaths, seconds: R.seconds, edited }); draw(); }

    // ---- the view ----
    function bounds() { const R = P.run; let x0 = 1e9, x1 = -1e9, y0 = 0, y1 = 150;
      for (const o of P.level.objects) { if (!isPlay(GD, o)) continue; x0 = Math.min(x0, o.x - 30); x1 = Math.max(x1, o.x + 30); y1 = Math.max(y1, o.y + 30); y0 = Math.min(y0, o.y - 30); }
      for (let i = 0; i < R.xs.length; i += 16) { x0 = Math.min(x0, R.xs[i] - 60); x1 = Math.max(x1, R.xs[i] + 60); y1 = Math.max(y1, R.ys[i] + 30); }
      return { x0, x1, y0: y0 - 15, y1: y1 + 15 }; }
    function fitView(all) { if (!P) return; const b = bounds(), W = cv.clientWidth || 600, Hh = cv.clientHeight || 300;
      const s = all ? Math.min(W / (b.x1 - b.x0), Hh / (b.y1 - b.y0)) : Hh / (b.y1 - b.y0);
      LV = { s, x0: all ? b.x0 - (W / s - (b.x1 - b.x0)) / 2 : (P.run.xs[Math.round(t)] || b.x0) - W * 0.3 / s, y0: b.y0 - (Hh / s - (b.y1 - b.y0)) / 2 }; draw(); }
    // the whole gameplay height (floor to roof, the path too) always fits on screen (Evgeni 2026-12-03: "when we have gameplay
    // on a screen we always want the whole thingy on our screen"): on load and a restored view (never an edit, never a resize) the view
    // zooms out (keeping its place along the level) if any of it is cut; a wheel zoom in stays until the next of those
    function fitHeight() { if (!P || !LV) return; const b = bounds(), W = cv.clientWidth || 600, Hh = cv.clientHeight || 300, top = LV.y0 + Hh / LV.s;
      if (b.y0 >= LV.y0 - 1 && b.y1 <= top + 1) return; const s = Math.min(LV.s, Hh / (b.y1 - b.y0)), mid = LV.x0 + W / 2 / LV.s;
      LV.s = s; LV.x0 = mid - W / 2 / s; LV.y0 = b.y0 - (Hh / s - (b.y1 - b.y0)) / 2; }
    function zoom(f, mx, my) { if (!LV) return; const W = cv.clientWidth, Hh = cv.clientHeight; mx = mx == null ? W / 2 : mx; my = my == null ? Hh / 2 : my;
      const wx = LV.x0 + mx / LV.s, wy = LV.y0 + (Hh - my) / LV.s; LV.s *= f; LV.x0 = wx - mx / LV.s; LV.y0 = wy - (Hh - my) / LV.s; draw(); }
    const toW = (mx, my) => [LV.x0 + mx / LV.s, LV.y0 + (cv.clientHeight - my) / LV.s];

    function draw(msg) { if (P && !msg) saveWork();
      const dpr = Math.min(2, (root.devicePixelRatio || 1)), W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = "#0b0620"; cx.fillRect(0, 0, W, Hh);
      if (!P || !LV) { cx.fillStyle = "#8b84b8"; cx.font = "14px system-ui"; cx.fillText(typeof msg === "string" ? msg : E ? "…" : "no layout loaded", 14, 26); return; }
      const R = P.run, s = LV.s, X = x => (x - LV.x0) * s, Y = y => Hh - (y - LV.y0) * s, xa = LV.x0 - 60, xb = LV.x0 + W / s + 60;
      // host bands (sections, joins)
      for (const b of (H.bands && H.bands()) || []) { const a = X(b.x0), c = X(b.x1); if (c < 0 || a > W) continue; cx.fillStyle = (b.color || "#6aa7ff") + (b.sel ? "30" : "14"); cx.fillRect(a, 0, c - a, Hh);
        if (b.sel) { cx.strokeStyle = "#ffd24d"; cx.lineWidth = 2; cx.strokeRect(a + 1, 1, c - a - 2, Hh - 2); }
        if (b.label) { cx.save(); cx.beginPath(); cx.rect(a, 0, c - a, Hh); cx.clip(); cx.fillStyle = b.color || "#8b84b8"; cx.font = b.join ? "11px system-ui" : "bold 13px system-ui"; cx.fillText(b.label, Math.max(a, 0) + 5, b.join ? Hh - 6 : 16); cx.restore(); } }
      // host lines (a song's beats, bars, hits): [{x, color, w, label}] by the run, drawn full height under the level
      for (const l of (H.lines && H.lines(R)) || []) { const u = X(l.x); if (u < -2 || u > W + 2) continue; cx.fillStyle = l.color || "rgba(255,255,255,.12)"; cx.fillRect(Math.round(u - (l.w || 1) / 2), 0, l.w || 1, Hh);
        if (l.label) { cx.font = "11px system-ui"; cx.fillText(l.label, u + 3, Hh - 6); } }
      // the grid, only while editing
      if (PAINT[V.tool] && s > 0.25) { cx.strokeStyle = "rgba(106,167,255,.09)"; cx.lineWidth = 1; cx.beginPath();
        for (let x = Math.floor(LV.x0 / 30) * 30; x < xb; x += 30) { cx.moveTo(X(x), 0); cx.lineTo(X(x), Hh); }
        for (let y = Math.floor(LV.y0 / 30) * 30; Y(y) > 0; y += 30) { cx.moveTo(0, Y(y)); cx.lineTo(W, Y(y)); } cx.stroke(); }
      cx.strokeStyle = "#3b2f73"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(0, Y(0)); cx.lineTo(W, Y(0)); cx.stroke();
      // FLAT DECO (tools/smoothfly.js's curved walls, 2026-12-12): plain squares (211) stretched / turned, in their channel's colour
      // from the header, under the play; the hidden hitbox objects (key 135, GD never draws them) only faintly (key H shows them)
      { const LK = GD.LOOK, cols = P.level._cols || (P.level._cols = LK && LK.headerColours ? LK.headerColours(P.level.header) : {});
        if (P.level._flatOf !== P.level.objects) { P.level._flatOf = P.level.objects; P.level._flat = null; }
        const decos = P.level._flat || (P.level._flat = P.level.objects.filter(o => o.id === 211).sort((a, b) => (+(a.props && a.props["24"]) || 0) - (+(b.props && b.props["24"]) || 0)));
        for (const o of decos) { const pr = o.props || {}, sx = (+pr["32"] || 1) * (+pr["128"] || 1), sy = (+pr["32"] || 1) * (+pr["129"] || 1), r = Math.max(sx, sy) * 15;
          if (o.x + r < xa || o.x - r > xb) continue; const c = cols[+pr["21"]] || [60, 70, 120];
          cx.save(); cx.translate(X(o.x), Y(o.y)); cx.rotate((o.rot || 0) * Math.PI / 180); cx.scale(s, -s); cx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; cx.fillRect(-15 * sx - 0.3, -15 * sy - 0.3, 30 * sx + 0.6, 30 * sy + 0.6); cx.restore(); } }
      for (const o of P.level.objects) { if (o.x < xa || o.x > xb) continue; const d = GD.objInfo(o.id); if (!d || d.kind === "decoration" || d.kind === "trigger") continue;
        const hid = o.props && o.props["135"] === "1"; if (hid && !V.hb) cx.globalAlpha = 0.06; drawObj(o, d, X(o.x), Y(o.y), s); cx.globalAlpha = 1; if (hid) continue;
        if (PORTAL_KIND[d.kind] && s > 0.35) { cx.font = "bold 11px system-ui"; cx.textAlign = "center"; cx.fillStyle = d.color || "#fff"; cx.fillText(portalName(o.id, d), X(o.x), Y(o.y + 40 * (+(o.props && o.props["129"]) || 1) * (+(o.props && o.props["32"]) || 1) + 12)); } }   // which portal it is
      // the path: green where the plan flies, orange dashed where the run went on past an unsolved spot
      if (V.path) { cx.lineWidth = 2; let seg = -1; cx.beginPath();
        for (let i = 0; i < R.xs.length; i += 2) { const px = R.xs[i]; if (px < xa - 200 || px > xb + 200) { if (seg >= 0) { cx.stroke(); cx.beginPath(); seg = -1; } continue; }
          const g = R.ghost[i]; if (g !== seg) { if (seg >= 0) { cx.lineTo(X(px), Y(R.ys[i])); cx.stroke(); cx.beginPath(); } cx.setLineDash(g ? [5, 5] : []); cx.strokeStyle = g ? "#ff9a3d" : "#3dffb0"; seg = g; cx.moveTo(X(px), Y(R.ys[i])); }
          else cx.lineTo(X(px), Y(R.ys[i])); }
        cx.stroke(); cx.setLineDash([]); }
      if (V.press) { const ring = H.pressRing ? H.pressRing() : null;
        for (let i = 0; i < P.events.length; i++) { const e = P.events[i]; if (e.type !== "press" || R.xs[e.tick] == null) continue; const px = R.xs[e.tick]; if (px < xa || px > xb) continue;
          const rel = P.events.find((q, k) => k > i && q.type === "release"), t1 = rel ? rel.tick : e.tick + 1;
          if (t1 - e.tick > 12) { cx.strokeStyle = "rgba(255,255,255,.7)"; cx.lineWidth = 4; cx.beginPath(); for (let k = e.tick; k <= Math.min(t1, R.ticks); k += 2) k === e.tick ? cx.moveTo(X(R.xs[k]), Y(R.ys[k])) : cx.lineTo(X(R.xs[k]), Y(R.ys[k])); cx.stroke(); }
          cx.beginPath(); cx.arc(X(px), Y(R.ys[e.tick]), 4, 0, 7); cx.fillStyle = (H.pressColor && H.pressColor(e.tick)) || "#fff"; cx.fill();
          if (ring && ring.has(e.tick)) { cx.beginPath(); cx.arc(X(px), Y(R.ys[e.tick]), 8, 0, 7); cx.strokeStyle = "#ff9a3d"; cx.lineWidth = 2; cx.stroke(); } } }
      for (const g of (H.rings && H.rings()) || []) { if (g.x < xa || g.x > xb) continue; const u = X(g.x), v = Y(g.y), rr = Math.max(9, (g.r || 22) * s);
        cx.strokeStyle = g.color || "#ffd23d"; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(u, v, rr, 0, 7); cx.stroke(); if (g.label) { cx.fillStyle = g.color || "#ffd23d"; cx.font = "bold 11px system-ui"; cx.fillText(g.label, u + rr + 2, v - rr + 4); } }
      // unsolved spots
      for (const d of R.deaths) { if (d.x < xa || d.x > xb) continue; const u = X(d.x), v = Y(d.y); cx.strokeStyle = "#ff5b82"; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(u - 7, v - 7); cx.lineTo(u + 7, v + 7); cx.moveTo(u + 7, v - 7); cx.lineTo(u - 7, v + 7); cx.stroke();
        cx.fillStyle = "#ff5b82"; cx.font = "bold 11px system-ui"; cx.fillText("not solved", u + 9, v - 8); }
      if (you) for (const d of you.deaths) { if (d.x < xa || d.x > xb) continue; cx.strokeStyle = "rgba(255,91,130,.6)"; cx.lineWidth = 2; const u = X(d.x), v = Y(d.y); cx.beginPath(); cx.moveTo(u - 5, v - 5); cx.lineTo(u + 5, v + 5); cx.moveTo(u + 5, v - 5); cx.lineTo(u - 5, v + 5); cx.stroke(); }
      // marks
      for (const m of MARKS) { if (m.x < xa || m.x > xb) continue; const u = X(m.x), v = Y(m.y), on = MKE && MKE.id === m.id; cx.fillStyle = isDone(m) ? "#3dffb0" : on ? "#fff" : "#ffe14d"; cx.strokeStyle = "#120a2e"; cx.lineWidth = 1.5;
        cx.beginPath(); cx.arc(u, v - 12, 6, 0, 7); cx.fill(); cx.stroke(); cx.beginPath(); cx.moveTo(u - 3, v - 8); cx.lineTo(u, v); cx.lineTo(u + 3, v - 8); cx.fill(); }
      // the player: the replay's or yours
      const pl = you ? pos(GD, you.s) : [R.xs[Math.round(t)], R.ys[Math.round(t)]], gm = you ? null : R.ghost[Math.round(t)];
      if (pl[0] != null) drawIcon(pl, gm, you, R, t, X, Y, s);
      emit("draw", { t: t / TPS, x: pl[0], y: pl[1], you: !!you, ghost: !!gm, up: you ? you.s.grav < 0 : !!(R.st && R.st[Math.round(t)] && R.st[Math.round(t)][0] < 0), x0: LV.x0, x1: LV.x0 + W / s, y0: LV.y0, y1: LV.y0 + Hh / s });   // a host view that follows this one (the snow editor's 3D view)
      if (gm && !you) { cx.fillStyle = "rgba(255,154,61,.9)"; cx.font = "bold 12px system-ui"; cx.fillText("not solved here: playing on", 10, Hh - 10); }
      if (edited) { cx.fillStyle = "#ffd24d"; cx.font = "bold 12px system-ui"; cx.fillText("edited", W - 56, 16); } }
    // the player as the game's mode icon (lib/look.js, as the viewer draws it: cube, ship, ball, ufo, wave, robot, spider,
    // swing; upside down and mini too); a page without look.js gets the plain square. Evgeni 2026-12-03: "why i see still the
    // ugly small ball and not the actual gameplays"
    function drawIcon(pl, gm, you, R, t, X, Y, s) { const u = X(pl[0]), v = Y(pl[1]), L = GD.LOOK;
      if (L && L.drawPlayer) { let ps;
        if (you) ps = Object.assign({}, you.s, { x: pl[0], y: pl[1], dead: false });
        else { const k = Math.round(t), q = (R.st && R.st[k]) || [1, 0, 0, 0]; ps = { x: pl[0], y: pl[1], mode: R.modes[R.mode[k]] || "cube", grav: q[0], mini: !!q[1], rot: q[2], vy: q[3], tick: k }; }
        const view = { sx: X, sy: Y, scale: s }, local = (o, fn) => { cx.save(); cx.translate(X(o.x), Y(o.y)); cx.rotate((o.rot || 0) * Math.PI / 180);
          cx.scale(s * (o.flipX ? -1 : 1), -s * (o.flipY ? -1 : 1)); fn(); cx.restore(); };
        if (gm) cx.globalAlpha = 0.55;
        try { L.drawPlayer(cx, view, ps, false, local, 10); cx.globalAlpha = 1; return; } catch (e) { cx.globalAlpha = 1; } }
      const z = Math.max(7, 15 * s); cx.fillStyle = gm ? "#ff9a3d" : you ? "#6aa7ff" : "#3dffb0"; cx.strokeStyle = "#0b0620"; cx.lineWidth = 2;
      cx.fillRect(u - z, v - z, 2 * z, 2 * z); cx.strokeRect(u - z, v - z, 2 * z, 2 * z); }
    function drawObj(o, d, u, v, s) { const P = o.props || {}, sc0 = +P["32"] || 1, scx = sc0 * (+P["128"] || 1), scy = sc0 * (+P["129"] || 1), sc = Math.min(scx, scy);
      // keys 128 / 129 stretch an object (a gate portal over a corridor): drawn as the sim sees it (Evgeni 2026-12-04: a 3.2x gravity portal drawn small looked missed)
      cx.save(); cx.translate(u, v); cx.rotate((o.rot || 0) * Math.PI / 180); cx.scale(s * scx * (o.flipX ? -1 : 1), -s * scy * (o.flipY ? -1 : 1)); cx.lineWidth = 1.5 / (s * sc);
      if (d.kind === "solid") { const hb = d.hit || { w: 30, h: 30 }; cx.fillStyle = "#1e2a63"; cx.strokeStyle = "#5b8fff"; cx.fillRect(-hb.w / 2, -hb.h / 2, hb.w, hb.h); cx.strokeRect(-hb.w / 2, -hb.h / 2, hb.w, hb.h); }
      else if (d.kind === "slope") { const hw = (d.hit && d.hit.w || 30) / 2, hh = (d.hit && d.hit.h || 30) / 2; cx.beginPath(); cx.moveTo(-hw, -hh); cx.lineTo(hw, -hh); cx.lineTo(hw, hh); cx.closePath(); cx.fillStyle = "#1e2a63"; cx.fill(); cx.strokeStyle = "#5b8fff"; cx.stroke(); }
      else if (d.kind === "hazard" && d.shape === "saw") { cx.beginPath(); cx.arc(0, 0, d.r || (d.hit ? d.hit.w / 2 : 15), 0, 7); cx.fillStyle = "rgba(255,59,107,.25)"; cx.fill(); cx.strokeStyle = "#ff3b6b"; cx.stroke(); }
      else if (d.kind === "hazard" && d.shape === "box") { const hb = d.hit; cx.fillStyle = "rgba(255,59,107,.5)"; cx.fillRect((hb.ox || 0) - hb.w / 2, (hb.oy || 0) - hb.h / 2, hb.w, hb.h); }
      else if (d.kind === "hazard") { const top = d.shape === "smallspike" ? 0 : d.shape === "midspike" ? 4 : 15; cx.beginPath(); cx.moveTo(-14, -15); cx.lineTo(14, -15); cx.lineTo(0, top); cx.closePath(); cx.fillStyle = "rgba(255,59,107,.35)"; cx.fill(); cx.strokeStyle = "#ff3b6b"; cx.stroke(); }
      else if (d.kind === "orb") { cx.beginPath(); cx.arc(0, 0, 12, 0, 7); cx.strokeStyle = d.color || (o.id === 84 ? "#4dc3ff" : "#ffe14d"); cx.lineWidth = 3 / (s * sc); cx.stroke(); }
      else if (d.kind === "pad") { cx.beginPath(); cx.ellipse(0, -12, 13, 4, 0, 0, 7); cx.fillStyle = d.color || "#ffe14d"; cx.fill(); }
      else if (d.kind === "modifier" && o.id === 1755) { cx.fillStyle = "rgba(90,220,255,.18)"; cx.fillRect(-15, -15, 30, 30); cx.strokeStyle = "#5adcff"; cx.lineWidth = 2 / (s * sc);   // a slide tile: icy waves
        cx.beginPath(); for (const yy of [-6, 6]) { cx.moveTo(-11, yy); cx.bezierCurveTo(-5, yy + 5, 0, yy - 5, 5, yy); cx.bezierCurveTo(8, yy + 3, 10, yy + 2, 11, yy); } cx.stroke(); }
      else if (["mode", "gravity", "size", "speed", "dual", "teleport"].includes(d.kind)) { cx.beginPath(); cx.ellipse(0, 0, 10, 40, 0, 0, 7); cx.strokeStyle = d.color || "#fff"; cx.lineWidth = 3 / (s * sc); cx.stroke(); }
      else { cx.fillStyle = "rgba(255,255,255,.15)"; cx.fillRect(-12, -12, 24, 24); }
      cx.restore(); }

    // ---- playback: never on its own; it plays through unsolved spots ----
    function setT(v) { if (!P) return; t = Math.max(0, Math.min(P.run.ticks, v)); q("sc").value = String(Math.round(t)); q("tm").textContent = (t / TPS).toFixed(2) + " s";
      if (LV && ((V.follow && (playing || scrubbing)) || seeking)) { const W = cv.clientWidth, px = P.run.xs[Math.round(t)]; if (px < LV.x0 + W * 0.15 / LV.s || px > LV.x0 + W * 0.7 / LV.s) LV.x0 = px - W * 0.3 / LV.s; } draw(); }
    function play() { if (!P || you) return; if (t >= P.run.ticks) t = 0; playing = true; btn("play").textContent = "⏸ pause"; last = performance.now(); raf = requestAnimationFrame(tick); emit("play", true); }
    function stop() { playing = false; cancelAnimationFrame(raf); const b = btn("play"); if (b) b.textContent = "▶ play"; emit("play", false); }
    function tick(now) { if (!playing) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; setT(t + dt * TPS * V.speed); if (t >= P.run.ticks) { stop(); return; } raf = requestAnimationFrame(tick); }
    let scrubbing = false;
    q("sc").addEventListener("input", () => { scrubbing = true; setT(+q("sc").value); scrubbing = false; });

    // ---- you play: the same physics live; a death goes back 2 s ----
    function startYou() { if (!P) { setTool("move"); return; } stop(); const w = P.w; let s = GD.startState(w); const tk = Math.round(t);
      // start from the replay's moment when it is on the plan (replay the plan to it), else from the start
      if (tk > 0 && !P.run.ghost[tk]) { const R = core.runThrough(GD, w, P.events.filter(e => e.tick < tk), { maxTicks: tk }); if (!R.deaths.length) { s = GD.startState(w); const evm = new Map(P.events.map(e => [e.tick, e.type])); let held = false;
        while (s.tick < tk && !s.dead) { const e = evm.get(s.tick); let press = false; if (e === "press") { press = true; held = true; } if (e === "release") held = false; GD.step(w, s, { press, held }); } if (s.dead) s = GD.startState(w); } }
      you = { s, held: false, fresh: false, snaps: [[s.tick, core.copyState(s)]], deaths: [], att: 1, acc: 0 }; last = performance.now(); raf = requestAnimationFrame(youTick); }
    function stopYou() { if (!you) return; you = null; cancelAnimationFrame(raf); draw(); }
    function youTick(now) { if (!you) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; you.acc += dt * TPS;
      while (you.acc >= 1) { you.acc -= 1; const s = you.s; GD.step(P.w, s, { press: you.fresh, held: you.held }); you.fresh = false;
        if (s.tick % 60 === 0) { you.snaps.push([s.tick, core.copyState(s)]); if (you.snaps.length > 40) you.snaps.shift(); }
        if (s.dead) { const [x, y] = pos(GD, s); you.deaths.push({ x, y }); you.att++; const back = you.snaps.filter(q => q[0] <= s.tick - 2 * TPS).pop() || you.snaps[0]; you.s = core.copyState(back[1]); you.acc = 0; info(`🎮 attempt ${you.att} · died (${esc(s.why || "")}) · back 2 s`); break; }
        if (s.done) { info(`🎮 <span class="ok">cleared</span> in ${you.att} attempt${you.att > 1 ? "s" : ""}`); you.held = false; const yy = you; you = null; draw(); emit("you", { cleared: true, attempts: yy.att }); setTool("look"); return; } }
      const [px] = pos(GD, you.s), W = cv.clientWidth; if (LV) LV.x0 = px - W * 0.3 / LV.s; draw(); raf = requestAnimationFrame(youTick); }
    const press = d => { if (!you) return; if (d && !you.held) you.fresh = true; you.held = d; };

    // ---- marks ----
    async function loadMarks() { const all = await store.list(); MARKS = all.filter(m => !m.deleted && E && m.level === E.name); renderMarks(); draw(); }
    function tAtX(wx) { const R = P.run; let best = 0, bd = 1e9; for (let i = 0; i < R.xs.length; i += 2) { const d = Math.abs(R.xs[i] - wx); if (d < bd) { bd = d; best = i; } } return +(best / TPS).toFixed(3); }
    function openMark(wx, wy) { const near = MARKS.find(m => Math.hypot(m.x - wx, m.y - wy) < 20 / LV.s + 10);
      MKE = near ? Object.assign({}, near) : { id: uid(), level: E.name, file: E.file || "", t: tAtX(wx), x: +wx.toFixed(1), y: +wy.toFixed(1), note: "", view: "layout", made: new Date().toISOString() };
      q("mk").hidden = false; q("mkAt").textContent = `${MKE.t.toFixed(2)} s · block ${(MKE.x / 30).toFixed(1)}, row ${(MKE.y / 30).toFixed(1)}`; q("mkNote").value = MKE.note || ""; q("mkSt").textContent = near ? "editing a mark" : "";
      q("mkNote").focus(); draw(); }
    function closeMark() { MKE = null; const m = q("mk"); if (m) m.hidden = true; }
    async function saveMark() { if (!MKE) return; MKE.note = q("mkNote").value; if (!MKE.note.trim()) return; MKE.at = new Date().toISOString();
      const k = MARKS.findIndex(m => m.id === MKE.id), m = Object.assign({}, k >= 0 ? MARKS[k] : {}, MKE); if (k >= 0) MARKS[k] = m; else MARKS.push(m);
      q("mkSt").textContent = await store.put(m); renderMarks(); draw(); }
    q("mkNote").addEventListener("input", () => { lastKey = Date.now(); clearTimeout(mkT); q("mkSt").textContent = "…"; mkT = setTimeout(saveMark, 600); });
    q("mkNote").addEventListener("keydown", e => { if (e.key === "Enter") { clearTimeout(mkT); saveMark(); } e.stopPropagation(); });
    btn("mkDel").onclick = async () => { if (!MKE) return; clearTimeout(mkT); await store.del(MKE.id); MARKS = MARKS.filter(m => m.id !== MKE.id); closeMark(); renderMarks(); draw(); };
    // the list goes where the host puts it (its own scrolling panel, so the layout stays in view)
    let listEl = null;
    function renderMarks() { if (!listEl) return; const ms = MARKS.slice().sort((a, b) => a.t - b.t);
      listEl.innerHTML = `<div class="lpm">${ms.length ? ms.map((m, i) => { const dn = isDone(m);
        return `<div class="mrow${dn ? " done" : ""}"><div class="h"><b>${i + 1}</b><span>${(+m.t).toFixed(2)} s · block ${(m.x / 30).toFixed(1)}</span>${dn ? "<b style='color:#3dffb0'>✓ done</b>" : m.sentAt && m.sentAt >= (m.at || "") ? "<span>sent</span>" : "<span>new</span>"}
          <button data-go="${esc(m.id)}" title="go there">→</button>${dn || m.reply ? `<button data-rm="${esc(m.id)}" title="remove your note and this answer">🗑 remove</button>` : ""}</div>${esc(m.note)}${m.reply ? `<div class="rp">${esc(m.reply)} <span style="color:#8b84b8">Claude ${hm(m.replyAt)}</span></div>` : ""}</div>`; }).join("") : `<div class="st" style="color:#8b84b8;padding:6px 2px">no marks on this layout: 📍 mark, then tap the layout</div>`}</div>`; }
    function bindList(node) { listEl = node; renderMarks();
      node.addEventListener("click", async e => { const g = e.target.closest("[data-go]"), r = e.target.closest("[data-rm]");
        if (g) { const m = MARKS.find(x => x.id === g.dataset.go); if (m) { setT(m.t * TPS); if (LV) LV.x0 = m.x - cv.clientWidth * 0.4 / LV.s; draw(); } }
        if (r) { await store.del(r.dataset.rm); MARKS = MARKS.filter(x => x.id !== r.dataset.rm); renderMarks(); draw(); } }); }
    // 📨 only what is new or changed since it was sent
    async function sendMarks(extra) { const list = MARKS.filter(m => m.note && m.note.trim() && !isDone(m) && !(m.sentAt && m.sentAt >= (m.at || ""))); if (!list.length && !extra) return "nothing new to send";
      const wait = 6500 - (Date.now() - lastKey); if (wait > 0) { await new Promise(r => setTimeout(r, wait)); }
      const CM = root.claude && root.claude.use ? await root.claude.use("comments").catch(() => null) : null; if (!CM || !CM.sendToClaude) return "no link to Claude here: open this page in the Claude app";
      const text = (extra ? extra + "\n" : "") + (list.length ? `📍 marks on ${E.name} (layout player; db collection "marks"):\n` + list.map(m => `- ${(+m.t).toFixed(2)} s, block ${(m.x / 30).toFixed(1)}, row ${(m.y / 30).toFixed(1)}: ${m.note.trim()} [id ${m.id}]`).join("\n") : "");
      try { const can = CM.canSendToClaude ? await CM.canSendToClaude() : "available"; if (can !== "available") return can === "no_session" ? "not sent: no Claude session can take it right now" : "not sent here (" + can + ")";
        await CM.sendToClaude({ anchor: await CM.anchorFor(el), text: text.slice(0, 4000) }); } catch (x) { return "not sent (" + (x && (x.code || x.message) || x) + "): try again in a few seconds"; }
      const at = new Date().toISOString(); for (const m of list) { m.sentAt = at; await store.put(m); } renderMarks(); return `sent ✓ ${hm(at)}`; }
    setInterval(async () => { if (!E || doc.activeElement === q("mkNote")) return; const before = JSON.stringify(MARKS); await loadMarks(); if (JSON.stringify(MARKS) !== before) emit("marks", MARKS); }, 30000);

    // ---- edits on the grid ----
    // 🧭: the page's own solver replaces the plan with its path. It also runs BY ITSELF a moment after every edit that leaves the
    // plan dying (Evgeni 2026-12-03: "just tell me when this is solved"): "solving…", then "solved ✓ N presses" or where it is closed
    let solveT = null;
    async function solveNow(auto) { const b = btn("solve"); if (!P || (b && b.disabled)) return; if (b) b.disabled = true; info((auto ? "the path dies after your edit · " : "") + "🧭 solving…"); await new Promise(r => setTimeout(r, 30));
      if (!P) { if (b) b.disabled = false; return; }
      try {

        const sr = core.solveKeep(GD, P.level, P.events, opts.solveMs || 15000), evs = sr.events ? core.simplify(GD, P.level, sr.events, 1500) : null;   // fewest inputs: slides, not zigzags
        if (evs) { P.events = core.eventsOf(evs); await recheck(false); if (edited) saveWork("edit"); info(q("info").innerHTML + ` · 🧭 solved ✓ ${P.events.filter(e => e.type === "press").length} presses` + (sr.kept ? `, your path kept up to ${(sr.kept / TPS).toFixed(1)} s` : ": the solver's path")); emit("solved", P.events); }
        else if (sr.trail && P) {   // no full path: show the furthest run the solver found, up to its ✕ (Evgeni: "at least for the first jump into the portal")
          P.events = core.eventsOf(sr.trail); await recheck(false); if (edited) saveWork("edit"); emit("solved", P.events);
          const at = sr.dieAt ? `column ${Math.floor(sr.dieAt.x / 30)}` : "the start", k = sr.killer ? ` (${(GD.objInfo(sr.killer.id) || {}).name || "an object"} at column ${Math.floor(sr.killer.x / 30)}, row ${Math.floor(sr.killer.y / 30)})` : "";
          info(`<span class="bad">🧭 ${sr.none ? "no way through" : "no full path yet (ran out of time)"}: the furthest run gets to ${at}${k}</span>, shown up to its ✕. ${sr.none ? "Open a gap or move a hazard there" : "🧭 again to search longer"}`); }
        else if (sr.none) { const at = sr.dieAt ? `column ${Math.floor(sr.dieAt.x / 30)}` : "the start", k = sr.killer ? ` (${(GD.objInfo(sr.killer.id) || {}).name || "an object"} at column ${Math.floor(sr.killer.x / 30)}, row ${Math.floor(sr.killer.y / 30)})` : "";
          info(`<span class="bad">🧭 no way through: every path dies by ${at}${k}</span>. The layout is closed there: open a gap or move a hazard, then 🧭 again`); }
        else info(`<span class="bad">🧭 the solver ran out of time (${((opts.solveMs || 15000) / 1000).toFixed(0)} s)</span>, no proof it is closed; the ✕ spots show where the plan dies`);
      } finally { if (b) b.disabled = false; } }   // 🧭 always comes back on, whatever the solve did (it once stayed grey: Evgeni 2026-12-04)
    const autoSolve = () => { clearTimeout(solveT); if (!V.auto || opts.autoSolve === false || !P || P.run.ok) return; solveT = setTimeout(() => { solveT = null; if (P && !P.run.ok && !stroke) solveNow(true); }, 500); };
    async function doEdit(objects, what) { undo.push(P.level.objects); if (undo.length > 50) undo.shift(); P.level = { header: P.level.header, objects }; edited = true; await recheck(false); info(q("info").innerHTML + ` · <span class="warn">${esc(what)}</span>`); showDiscard(); saveWork("edit"); emit("edit", levelString()); autoSolve(); }
    function levelString() { return P ? GD.serializeLevel(P.level) : null; }
    { const ps = q("portal"); if (ps) { if (V.portal) ps.value = String(V.portal); V.portal = +ps.value; ps.onchange = () => { V.portal = +ps.value; save(); setTool("portal"); }; } }
    { const ab = btn("auto"), sa = () => { ab.textContent = V.auto ? "auto: on" : "auto: off"; ab.classList.toggle("on", !!V.auto); };
      if (ab) { sa(); ab.onclick = () => { V.auto = !V.auto; save(); sa(); if (!V.auto) clearTimeout(solveT); }; } }
    btn("undo").onclick = async () => { if (!undo.length) return; P.level = { header: P.level.header, objects: undo.pop() }; edited = undo.length > 0 || restored; await recheck(false); showDiscard(); saveWork("edit"); emit("edit", levelString()); };

    // ---- pointer: pan / pinch / tap; marks, edits and you-play by tool ----
    // a stroke: every cell the pointer goes over while a paint tool is down is placed / erased at once
    // on screen; the path is re-checked once, when the button comes up, and the stroke is ONE undo step
    const PT = new Map(); let drag = null, pinch = null, moved = 0, stroke = null;
    const paintAt = (mx, my) => { if (!stroke || !P || !LV) return; const [wx, wy] = toW(mx, my), key = Math.floor(wx / 30) + ":" + Math.floor(wy / 30);
      if (stroke.cells.has(key) || (stroke.tool === "portal" && stroke.n)) return; stroke.cells.add(key);   // a portal: one per click
      const before = P.level.objects, after = stroke.tool === "erase" ? core.remove(GD, before, wx, wy) : core.place(GD, before, stroke.tool, wx, wy, stroke.tool === "portal" ? +V.portal || 13 : 0);
      if (after !== before) { P.level = { header: P.level.header, objects: after }; stroke.n++; draw(); } };
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); PT.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = 0;
      if (V.tool === "you") { press(true); return; }
      if (PT.size === 1) { drag = { x: e.offsetX, y: e.offsetY, lv: Object.assign({}, LV), pan: e.button === 1 || e.button === 2 || V.tool === "move" };
        const tool = PAINT[V.tool] && e.button === 0 ? V.tool : null;
        if (tool && P && LV) { stroke = { tool, cells: new Set(), n: 0, before: P.level.objects }; drag.pan = false; paintAt(e.offsetX, e.offsetY); } }
      if (PT.size === 2) { const [a, b] = [...PT.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, lv: Object.assign({}, LV) }; drag = null;
        if (stroke) { P.level = { header: P.level.header, objects: stroke.before }; stroke = null; draw(); } } });
    cv.addEventListener("pointermove", e => { if (!LV || !PT.has(e.pointerId)) return; PT.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); const Hh = cv.clientHeight;
      if (pinch && PT.size === 2) { const [a, b] = [...PT.values()], f = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.d), l = pinch.lv, wx = l.x0 + pinch.m.x / l.s, wy = l.y0 + (Hh - pinch.m.y) / l.s;
        LV.s = l.s * f; LV.x0 = wx - pinch.m.x / LV.s; LV.y0 = wy - (Hh - pinch.m.y) / LV.s; moved = 99; draw(); return; }
      if (stroke) { paintAt(e.offsetX, e.offsetY); return; }
      if (drag) { const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy)); if (!drag.pan) return; LV.x0 = drag.lv.x0 - dx / LV.s; LV.y0 = drag.lv.y0 + dy / LV.s; draw(); } });
    const up = e => { PT.delete(e.pointerId); if (PT.size < 2) pinch = null; if (V.tool === "you") { press(false); return; }
      if (stroke) { const st = stroke; stroke = null; drag = null; if (st.n) { const now = P.level.objects; P.level = { header: P.level.header, objects: st.before };
          doEdit(now, st.tool === "erase" ? `erased ${st.n}` : st.tool === "portal" ? `placed a ${((GD.objInfo(+V.portal || 13) || {}).name || "portal")}` : `placed ${st.n} ${core.TOOLS[st.tool].name}${st.n > 1 ? "s" : ""}`); } return; }
      if (drag && P && LV && moved < 6) { const [wx, wy] = toW(e.offsetX, e.offsetY);
        if (V.tool === "mark") openMark(wx, wy);
        else if (V.tool === "end") { const cut = (Math.floor(wx / 30) + 1) * 30, keep = P.level.objects.filter(o => o.x < cut), n = P.level.objects.length - keep.length;   // ✂ end (Evgeni 2026-12-04: "maybe a control of 'end' would help")
          if (n) doEdit(keep, `level ends at block ${cut / 30}: cut ${n}`); else info("nothing after block " + cut / 30); }
        else if (V.tool === "move") { const r = Math.max(30, 14 / LV.s), lines = (H.explain ? H.explain(wx, wy, r) : []).concat(core.describe(GD, P, wx, wy, r));
          info(`block ${(wx / 30).toFixed(1)}, row ${(wy / 30).toFixed(1)}: ` + esc(lines.join(" · ") || "empty space")); }
        emit("tap", { x: wx, y: wy, tool: V.tool }); }
      if (!PT.size) drag = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { if (!LV) return; e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { LV.x0 += e.deltaX / LV.s; draw(); return; } zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
    doc.addEventListener("keydown", e => { const tg = e.target, typing = tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.tagName === "SELECT" || tg.isContentEditable); if (typing || !el.isConnected) return;
      if (V.tool === "you" && (e.key === " " || e.key === "ArrowUp")) { e.preventDefault(); if (!e.repeat) press(true); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { e.preventDefault(); btn("undo").click(); return; }
      if (e.key === "Escape" && V.tool !== "move") { setTool("move"); return; }   // back to look / pan: a tool picked by mistake costs one key
      if (e.key === "h" || e.key === "H") { V.hb = !V.hb; draw(); return; }   // the hidden hitbox objects in full
      if (e.key === " ") { e.preventDefault(); playing ? stop() : play(); } else if (e.key === "ArrowRight") setT(t + TPS); else if (e.key === "ArrowLeft") setT(t - TPS); });
    doc.addEventListener("keyup", e => { if (V.tool === "you" && (e.key === " " || e.key === "ArrowUp")) press(false); });

    el.addEventListener("click", async e => { const b = e.target.closest("[data-a]"); if (!b || !el.contains(b)) return; const a = b.dataset.a;
      if (a === "play") playing ? stop() : play();
      else if (a === "fitH") fitView(false);
      else if (a.startsWith("tool:")) setTool(a === "tool:you" && V.tool === "you" ? "move" : a.slice(5));
      else if (a === "discard") discardWork();
      else if (a === "solve") solveNow(false); });
    // a resize (a mark box opening under the canvas, the window) never zooms: the scale stays, the middle of the view stays put
    // (Evgeni 2026-12-03: "if i place a mark it zooms out. these zoom reset are super annoying")
    let cvW = cv.clientWidth, cvH = cv.clientHeight;
    const onResize = () => { const W = cv.clientWidth, Hh = cv.clientHeight; if (LV && cvW && cvH) { LV.x0 += (cvW - W) / 2 / LV.s; LV.y0 += (cvH - Hh) / 2 / LV.s; } cvW = W; cvH = Hh; draw(); };
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(onResize).observe(cv); else root.addEventListener("resize", onResize);
    setTool(V.tool === "you" ? "move" : V.tool);

    return { load, draw, clearWork, discardWork, fit: fitView, play, pause: stop, seek: s => { seeking = true; try { setT(s * TPS); } finally { seeking = false; } }, recheck, sendMarks, bindList, levelString,
      get state() { return { t: t / TPS, playing, edited, run: P && P.run, events: P && P.events, entry: E, marks: MARKS.slice(), tool: V.tool, view: LV && Object.assign({}, LV) }; },
      setEvents(evs) { if (P) { P.events = core.eventsOf(evs); return recheck(false); } },
      setTool, on(k, f) { (ev[k] = ev[k] || []).push(f); return this; } };
  }

  const LP = { core, mount, dbStore, isDone, CSS };
  if (typeof module !== "undefined" && module.exports) module.exports = LP; else root.LayoutPlayer = LP;
})(typeof window !== "undefined" ? window : this);
