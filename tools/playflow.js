// node tools/playflow.js [level.gdlvl | c<id> | official:N ...] [--new] [--mains] [--jobs 3] [--out local/playflow] [--write]
//   -- how a level PLAYS over time, in numbers: how often something changes, how long a section lasts, how a mode is moved,
//   how dashes / joins / the camera treat the player. Same measures for real levels and ours, so they can sit side by side.
//   Evgeni 2026-12-23: "go over levels to see what others do ... mainly even new ones"; "less in the difficulty, but the
//   gameplay and the variety and the speed of changes".
//   --new    the 2.2-era levels in local/community (id > 97M)      --mains  official levels in local/official_NN.json
//   --dir D --src NAME   every .gdlvl in a folder, as a group of that name (e.g. local/showcase as "showcase")
//   --sum a.jsonl b.jsonl [--write]   the table of runs already made
//   --write  the aggregates (numbers only, no level data) -> knowledge/levels/play_flow.json
//
// Two halves per level:
//   layout   needs no route: portals, zooms, dash orbs read from left to right, seconds by the speed portals met on the way
//            (a level that teleports back or turns is read as laid out, so its times are approximate)
//   route    with a route that still plays on today's physics: only as far as it plays. A route from the solver tells what
//            the level ASKS (sweeps, heights, changes); its hold lengths and press times are the solver's, not a person's.
// Streams one line per level to <out>/results.jsonl; <out>/summary.md is rewritten after each one. Light: a few s a level.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), TPS = 240, B = 30;
const V = [251.16, 311.58, 387.42, 468, 576];                      // units a second at 0.5x .. 4x
const CHANGE = { mode: 1, gravity: 1, speed: 1, size: 1, dual: 1 };
const VIEW_W = 569, AHEAD = 0.63;                                  // view width at zoom 1; share of it right of the player
const r2 = x => x == null || !isFinite(x) ? null : +x.toFixed(2);
const q = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const med = a => q(a, 0.5), num = (v, d) => v == null || v === "" || isNaN(+v) ? d : +v;

// seconds at world x, from the level's start speed and the speed portals in x order
const field = (h, k) => typeof h === "string" ? (new RegExp("(?:^|,)" + k + ",([^,]*)").exec(h) || [])[1] : h && h[k];
function clock(w, header) {
  const KA4 = { 0: 1, 1: 0, 2: 2, 3: 3, 4: 4 }, sp = w.items.filter(i => i.kind === "speed").sort((a, b) => a.x0 - b.x0);
  const seg = [{ x: 0, t: 0, v: V[KA4[+field(header, "kA4") || 0] ?? 1] }];   // the header is GD's own string: until 2027-01-01 it was read as an object, so every level counted as starting at 1x
  for (const p of sp) { const l = seg[seg.length - 1]; if (p.x0 <= l.x) { l.v = V[p.d.speed]; continue; }
    seg.push({ x: p.x0, t: l.t + (p.x0 - l.x) / l.v, v: V[p.d.speed] }); }
  const at = x => { let a = seg[0]; for (const s of seg) { if (s.x > x) break; a = s; } return a; };
  return { t: x => { const a = at(x); return a.t + (Math.max(0, x) - a.x) / a.v; }, v: x => at(x).v };
}

function layout(GD, L, w) {
  const C = clock(w, L.header), T = C.t(w.endX), out = { secs: r2(T) };
  // portals of one kind and setting within 2 blocks are one event (stacks, both halves of a wall)
  const val = i => i.kind === "mode" ? i.d.mode : i.kind === "gravity" ? i.d.grav || "flip" : i.kind === "speed" ? i.d.speed : i.kind === "size" ? !!i.d.mini : i.d.name;
  const ev = [], ports = w.items.filter(i => CHANGE[i.kind] && i.x0 > 30).sort((a, b) => a.x0 - b.x0);
  for (const p of ports) { const k = p.kind + val(p); if (ev.some(e => e.k === k && p.x0 - e.x < 60)) continue; ev.push({ k, kind: p.kind, v: val(p), x: p.x0, t: C.t(p.x0) }); }
  const n = {}; for (const e of ev) n[e.kind] = (n[e.kind] || 0) + 1;
  out.per10 = {}; for (const k in CHANGE) out.per10[k] = r2((n[k] || 0) / T * 10);
  const modes = ev.filter(e => e.kind === "mode"), secs = [], zt0 = L.objects.filter(o => o.id === 1913 && o.x > 0).map(o => C.t(o.x));
  // inside a section (0.35 s+ from any mode change) per 10 s, and what comes together with a mode change
  out.inside = {}; for (const k of ["gravity", "speed", "size"]) out.inside[k] = r2(ev.filter(e => e.kind === k && !modes.some(m => Math.abs(m.t - e.t) < 0.35)).length / T * 10);
  out.with = { n: modes.length, alone: 0, zoom: 0, gravity: 0, speed: 0, size: 0 };
  for (const m of modes) { let any = false; for (const k of ["gravity", "speed", "size"]) if (ev.some(e => e.kind === k && Math.abs(m.t - e.t) < 0.35)) { out.with[k]++; any = true; }
    if (zt0.some(t => Math.abs(t - m.t) < 0.5)) { out.with.zoom++; any = true; } if (!any) out.with.alone++; }
  for (let i = 0; i <= modes.length; i++) { const a = i ? modes[i - 1].t : 0, b = i < modes.length ? modes[i].t : T; if (b - a > 0.05) secs.push(b - a); }
  out.section = { n: secs.length, med: r2(med(secs)), p90: r2(q(secs, 0.9)) };
  out.modes = [...new Set(modes.map(m => m.v))].length;
  // zoom: triggers met by x; spawned / touched ones only counted
  const z = L.objects.filter(o => o.id === 1913), own = z.filter(o => o.props[62] !== "1" && o.props[11] !== "1" && o.x > -1e4)
    .map(o => ({ t: C.t(o.x), z: num(o.props[371], 1) || 1, d: num(o.props[10], 0) })).filter(e => e.t < T).sort((a, b) => a.t - b.t);
  let zt = 0, wide = 0, tight = 0, last = 0, cur = 1;
  for (const e of own.concat({ t: T, z: 0 })) { const d = Math.max(0, e.t - last); zt += d * cur; if (cur < 0.95) wide += d; if (cur > 1.05) tight += d; last = Math.max(last, e.t); cur = e.z; }
  out.zoom = { n: z.length, byX: own.length, mean: r2(zt / T), wide: r2(wide / T), tight: r2(tight / T), min: own.length ? r2(Math.min(...own.map(e => e.z))) : 1, ease: r2(med(own.map(e => e.d))) };
  out.camera = { static: L.objects.filter(o => o.id === 1914).length, offset: L.objects.filter(o => o.id === 1916).length, rotate: L.objects.filter(o => o.id === 2015).length };
  const d = w.items.filter(i => i.kind === "orb" && /dash/.test(i.d.name));
  out.dash = { n: d.length, angles: d.map(i => Math.round(((-(i.o.rot || 0) % 360) + 540) % 360 - 180)).slice(0, 60) };
  const orb = {}; w.items.filter(i => i.kind === "orb").forEach(i => orb[i.d.name] = (orb[i.d.name] || 0) + 1); out.orbs = orb;
  out._clock = C; out._zoom = own; return out;
}

function route(GD, w, events, lay) {
  const r = GD.run(w, events), P = r.path; if (!P.length) return null;
  const last = r.done ? P.length - 1 : Math.max(0, P.length - 120), T = last / TPS;
  const ev = events.filter(e => e && e.tick <= last).sort((a, b) => a.tick - b.tick), taps = [];
  let open = null; for (const e of ev) { if (e.type === "release") { if (open) { open.up = e.tick; open = null; } } else if (!open) taps.push(open = { t: e.tick, up: last }); }
  const out = { done: r.done, reached: r2(GD.progressX(P[last]) / w.endX), secs: r2(T), inputs: taps.length, pps: r2(taps.length / T) };
  // changes the player really goes through
  const ch = []; let gaps = [];
  for (let i = 1; i <= last; i++) { const a = P[i - 1], b = P[i];
    if (a.mode !== b.mode) ch.push([i, "mode"]); if (a.sp !== b.sp) ch.push([i, "speed"]);
    if (!!a.mini !== !!b.mini) ch.push([i, "size"]); if (!!a.dual !== !!b.dual) ch.push([i, "dual"]);
    if (a.grav !== b.grav && !/ball|spider|swing/.test(b.mode)) ch.push([i, "gravity"]); }
  const cn = {}; ch.forEach(c => cn[c[1]] = (cn[c[1]] || 0) + 1);
  out.per10 = {}; for (const k in CHANGE) out.per10[k] = r2((cn[k] || 0) / T * 10);
  const when = [0].concat(ch.map(c => c[0]), last); for (let i = 1; i < when.length; i++) if (when[i] - when[i - 1] > 24) gaps.push((when[i] - when[i - 1]) / TPS);
  out.same = { med: r2(med(gaps)), max: r2(Math.max(0, ...gaps)), long: when.slice(1).map((x, i) => ({ t: r2(when[i] / TPS), secs: r2((x - when[i]) / TPS) })).filter(g => g.secs > 12) };           // seconds between two changes of any kind
  // stretches of one mode
  const st = []; for (let i = 0; i <= last; i++) { const s = P[i], c = st[st.length - 1]; if (!c || c.mode !== s.mode) st.push({ mode: s.mode, a: i, b: i }); else c.b = i; }
  out.stretches = st.filter(s => s.b - s.a >= TPS).map(s => stretch(GD, P, s, taps));
  // runs: how long the player keeps one mode, one size and one speed, with the clicks in it (tools/flowcheck.js SHORT, BACK)
  const runsOf = (kind, key) => { const o = []; for (let i = 0; i <= last; i++) { const k = key(P[i]), c = o[o.length - 1]; if (!c || c.is !== k) o.push({ kind, is: k, mode: P[i].mode, a: i, b: i }); else c.b = i; }
    return o.map((x, i) => ({ kind, is: x.is, mode: x.mode, t: r2(x.a / TPS), secs: r2((x.b - x.a) / TPS), clicks: taps.filter(q => q.t >= x.a && q.t <= x.b).length, edge: !i || i === o.length - 1 })); };
  out.runs = [...runsOf("mode", q => q.mode), ...runsOf("size", q => q.mini ? "mini" : "normal"), ...runsOf("speed", q => q.sp)];
  out.turns = ch.filter(c => c[1] === "gravity").map(c => ({ t: r2(c[0] / TPS), clicks: taps.filter(q => q.t >= c[0]).length }));
  // joins: no-press time before and after each mode change
  out.joins = st.slice(1).map((s, i) => { const b = taps.filter(t => t.t < s.a).pop(), a = taps.find(t => t.t >= s.a);
    return a && b ? { from: st[i].mode, to: s.mode, before: r2((s.a - b.t) / TPS), after: r2((a.t - s.a) / TPS) } : null; }).filter(Boolean);
  // dashes: how the player gets to one, how long it lasts, what comes after
  out.dashes = [];
  for (let i = 1; i <= last; i++) if (P[i].dashing && !P[i - 1].dashing) { let e = i; while (e < last && P[e].dashing) e++;
    let g = i - 1; while (g > 0 && !P[g].grounded) g--; let l = e; while (l < last && !P[l].grounded && l - e < 480) l++;
    const n = taps.find(t => t.t > i), p = taps.filter(t => t.t < i - 2).pop(), a = GD.worldXY(P[i]), b = GD.worldXY(P[e]);
    const cz = zoomAt(lay, i / TPS), v = V[P[i].sp] || V[1];
    const R = releaseRoom(GD, w, ev, i, e);
    out.dashes.push({ relEarly: R && R.early, relLate: R && R.late, t: r2(i / TPS), mode: P[i].mode, secs: r2((e - i) / TPS), blocks: r2(Math.hypot(b[0] - a[0], b[1] - a[1]) / B), rise: r2((b[1] - a[1]) / B), air: r2((i - g) / TPS),
      lead: p ? r2((i - p.t) / TPS) : null, next: n ? r2((n.t - e) / TPS) : null, land: r2((l - e) / TPS), endSeen: (b[0] - a[0]) < VIEW_W * AHEAD / cz, ahead: r2(VIEW_W * AHEAD / cz / v) }); i = e; }
  // energy: presses + changes in tenths of the level, the top tenth against the median one
  const e10 = new Array(10).fill(0); taps.forEach(t => e10[Math.min(9, Math.floor(t.t / last * 10))]++); ch.forEach(c => e10[Math.min(9, Math.floor(c[0] / last * 10))]++);
  out.energy = e10.map(x => r2(x / (T / 10)));
  if (r.done && taps.length) out.ends = { first: r2(taps[0].t / TPS), tail: r2((last - taps[taps.length - 1].t) / TPS) };
  return out;
}
// ms the button may be let go before / after the planned release of a dash and the player still lives 0.25 s on, with no other
// input (up to 300 early, 500 late); null when the dash ends by itself (S block, wall), not by the release
function releaseRoom(GD, w, ev, from, to) {
  const pr = ev.filter(e => e.type !== "release" && e.tick <= from).pop(), re = pr && ev.find(e => e.type === "release" && e.tick > pr.tick);
  if (!re || Math.abs(re.tick - to) > 3) return null;
  const head = ev.filter(e => e.tick <= pr.tick), live = t => { const p = GD.run(w, head.concat({ tick: t, type: "release" })).path; return p.length - 1 >= Math.max(t, to) + 60; };
  let a = 0, b = 0; while (a < 72 && re.tick - a - 4 > pr.tick && live(re.tick - a - 4)) a += 4; while (b < 120 && live(re.tick + b + 4)) b += 4;
  return { early: Math.round(a / TPS * 1000), late: Math.round(b / TPS * 1000) };
}
const zoomAt = (lay, t) => { let z = 1; for (const e of lay._zoom || []) { if (e.t > t) break; z = e.z; } return z; };

function stretch(GD, P, s, taps) {
  const secs = (s.b - s.a) / TPS, mine = taps.filter(t => t.t >= s.a && t.t <= s.b), ys = [], fly = /ship|ufo|wave|swing/.test(s.mode);
  let flat = 0; for (let i = s.a; i <= s.b; i++) { const y = GD.worldXY(P[i])[1] / B; if (i % 6 === 0) ys.push(y); if (i > s.a && Math.abs(P[i].y - P[i - 1].y) < 0.02 && !P[i].dashing) flat++; }
  // sweeps: height between one turning point and the next (over half a block)
  const turns = [ys[0]]; let dir = 0, ext = ys[0];
  for (const y of ys) { if (dir >= 0 && y > ext) ext = y, dir = dir || 1; else if (dir <= 0 && y < ext) ext = y, dir = dir || -1; else if (Math.abs(y - ext) > 0.5) { turns.push(ext); dir = y > ext ? 1 : -1; ext = y; } }
  turns.push(ext); const sw = turns.slice(1).map((y, i) => Math.abs(y - turns[i])).filter(x => x > 0.5);
  const hi = q(ys, 0.97), lo = q(ys, 0.03), holds = mine.map(t => (t.up - t.t) / TPS), offs = mine.slice(1).map((t, i) => (t.t - mine[i].up) / TPS);
  const band = P[s.a + 10] && P[s.a + 10].ceilY && P[s.a + 10].floorY != null ? (P[s.a + 10].ceilY - P[s.a + 10].floorY) / B : null;
  return { mode: s.mode, t: r2(s.a / TPS), secs: r2(secs), pps: r2(mine.length / secs), hold: r2(med(holds)), off: r2(med(offs)), heldShare: r2(holds.reduce((a, b) => a + b, 0) / secs),
    range: r2(hi - lo), band: r2(band), sweeps: r2(sw.length / secs), sweep: r2(med(sw)), sweepLo: r2(q(sw, 0.1)), sweepHi: r2(q(sw, 0.9)), short: sw.length ? r2(sw.filter(x => x <= 4).length / sw.length) : null,
    flat: r2(flat / (s.b - s.a)), mini: r2(P.slice(s.a, s.b).filter(x => x.mini).length / (s.b - s.a)), dual: r2(P.slice(s.a, s.b).filter(x => x.dual).length / (s.b - s.a)), sp: P[Math.floor((s.a + s.b) / 2)].sp, fly };
}

let SRC = "ours";
function load(key) {
  const { GD, readGdlvl } = require("./io.js"); let m, L, ev = null, name = key, src;
  const J = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { return null; } };
  if ((m = key.match(/^c(\d+)$/))) { const x = readGdlvl(path.join(ROOT, "local/community", m[1] + ".gdlvl")); L = x.level; name = x.name; src = "new";
    // several saved routes: the one that plays furthest on today's physics
    const c = [`local/difficulty/c${m[1]}.json`, `local/difficulty/c${m[1]}.clear.json`, `local/difficulty/c${m[1]}.part.json`].map(J).filter(j => j && j.events && j.events.length).map(j => j.events);
    if (c.length) { const w = GD.makeWorld(L.objects, L.header); ev = c.map(e => { const r = GD.run(w, e); return [r.done ? 1e9 : r.path.length, e]; }).sort((a, b) => b[0] - a[0])[0][1]; } }
  else if ((m = key.match(/^official:(\d+)$/))) { const o = J(`local/official_${m[1]}.json`); L = GD.parseLevel(o.level); src = "main";
    const r = require("../knowledge/mains/routes.json").levels.find(x => x.n === +m[1]); ev = r && r.events; name = r ? r.name : key; }
  else { const x = readGdlvl(key); L = x.level; name = x.name; src = SRC; const side = key.replace(/\.gdlvl$/, ".route.json");
    if (fs.existsSync(side)) ev = JSON.parse(fs.readFileSync(side, "utf8")).events; if (!ev) { const R = require("./shiproom.js").routeOf(x, key); ev = R && R.events; } }
  return { GD, L, ev, name, src };
}
function measure(key) {
  const { GD, L, ev, name, src } = load(key); if (field(L.header, "kA22") === "1") throw new Error("platformer level: no fixed flow");
  // no route: only the portals and orbs are read, so a 200k-object level takes a second instead of twenty
  const O = require("../lib/objects.js"), KEEP = /^(mode|gravity|speed|size|dual|orb)$/, has = ev && ev.length;
  const w = GD.makeWorld(has ? L.objects : L.objects.filter(o => { const d = O.objInfo(o.id); return d && KEEP.test(d.kind); }), L.header);
  if (!has) w.endX = L.objects.reduce((a, o) => Math.max(a, o.x), 0);
  const lay = layout(GD, L, w);
  const row = { key, name, src, layout: lay, route: ev && ev.length ? route(GD, w, ev, lay) : null };
  delete lay._clock; delete lay._zoom; return row;
}

// one group's numbers: medians over levels (layout) and over stretches of a mode (route)
function agg(rows) {
  const L = rows.map(r => r.layout), out = { levels: rows.length }, m = f => r2(med(L.map(f).filter(x => x != null)));
  out.per10 = {}; for (const k in CHANGE) out.per10[k] = m(l => l.per10[k]);
  out.inside = {}; for (const k of ["gravity", "speed", "size"]) out.inside[k] = m(l => l.inside[k]); const IN = L.filter(l => l.section.n > 2).map(l => l.inside.gravity + l.inside.speed + l.inside.size); out.inside.all = r2(med(IN)); out.inside.p10 = r2(q(IN, 0.1)); out.inside.p25 = r2(q(IN, 0.25));
  out.with = {}; { const n = L.reduce((a, l) => a + l.with.n, 0) || 1; for (const k of ["alone", "zoom", "gravity", "speed", "size"]) out.with[k] = r2(L.reduce((a, l) => a + l.with[k], 0) / n); }
  out.changes10 = m(l => Object.values(l.per10).reduce((a, b) => a + b, 0)); out.sectionMed = m(l => l.section.med); out.sectionP90 = m(l => l.section.p90); out.modes = m(l => l.modes);
  out.zoomUsed = r2(L.filter(l => l.zoom.n).length / L.length); const Z = L.filter(l => l.zoom.byX); out.zoomMean = r2(med(Z.map(l => l.zoom.mean))); out.zoomWide = r2(med(Z.map(l => l.zoom.wide))); out.zoomMin = r2(med(Z.map(l => l.zoom.min))); out.zoomN = r2(med(Z.map(l => l.zoom.byX)));
  out.staticCam = r2(L.filter(l => l.camera.static).length / L.length); out.dashLevels = r2(L.filter(l => l.dash.n).length / L.length); out.dashN = r2(med(L.filter(l => l.dash.n).map(l => l.dash.n)));
  // only routes that press and get 15 s in say how a level is played
  const R = rows.map(r => r.route).filter(r => r && r.secs >= 15 && r.pps >= 0.3); out.routes = R.length; if (!R.length) return out;
  out.pps = r2(med(R.map(r => r.pps))); out.sameMed = r2(med(R.map(r => r.same.med))); out.sameMax = r2(med(R.map(r => r.same.max)));
  out.rChanges10 = r2(med(R.map(r => Object.values(r.per10).reduce((a, b) => a + b, 0))));
  const J = R.flatMap(r => r.joins); if (J.length) out.join = { n: J.length, before: r2(med(J.map(j => j.before))), after: r2(med(J.map(j => j.after))), gap: r2(med(J.map(j => j.before + j.after))), gapP90: r2(q(J.map(j => j.before + j.after), 0.9)) };
  const D = R.flatMap(r => r.dashes); if (D.length) { out.dash = { n: D.length }; for (const k of ["secs", "blocks", "air", "lead", "next", "land", "ahead", "relEarly", "relLate"]) out.dash[k] = r2(med(D.map(d => d[k]).filter(x => x != null))); out.dash.endSeen = r2(D.filter(d => d.endSeen).length / D.length); }
  out.peak = r2(med(R.map(r => { const s = r.energy.slice().sort((a, b) => a - b); return s[9] / Math.max(0.2, s[5]); }))); out.low = r2(med(R.map(r => { const s = r.energy.slice().sort((a, b) => a - b); return s[0] / Math.max(0.2, s[5]); })));
  const E = R.filter(r => r.ends); if (E.length) out.ends = { first: r2(med(E.map(r => r.ends.first))), tail: r2(med(E.map(r => r.ends.tail))) };
  out.byMode = {}; const S = R.flatMap(r => r.stretches);
  for (const mo of ["cube", "robot", "ball", "spider", "ship", "ufo", "wave", "swing"]) { const s = S.filter(x => x.mode === mo); if (!s.length) continue; const o = out.byMode[mo] = { n: s.length };
    for (const k of ["secs", "pps", "hold", "off", "heldShare", "range", "sweeps", "sweep", "sweepLo", "sweepHi", "short", "flat"]) o[k] = r2(med(s.map(x => x[k]).filter(x => x != null)));
    // the spread, for tools/flowcheck.js: stretches of 2 s+
    const l = s.filter(x => x.secs >= 2); o.spread = {}; for (const k of ["flat", "sweep", "sweeps"]) { const v = l.map(x => x[k]).filter(x => x != null); o.spread[k] = [0.1, 0.25, 0.5, 0.75, 0.9].map(p => r2(q(v, p))); } }
  return out;
}
const groups = rows => { const g = {}; for (const r of rows) (g[r.src] = g[r.src] || []).push(r); return g; };
function summary(rows, total) {
  const g = groups(rows), A = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, agg(v)])), keys = Object.keys(A), L = [`# Play flow -- ${rows.length} / ${total} levels`, "", `| measure (median) | ${keys.join(" | ")} |`, `|---|${keys.map(() => "---").join("|")}|`];
  const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" ? flat(v, p + k + ".") : [[p + k, v]]);
  const F = keys.map(k => Object.fromEntries(flat(A[k]))).map(o => Object.fromEntries(Object.entries(o).filter(([n]) => !n.includes(".spread.")))), names = [...new Set(F.flatMap(f => Object.keys(f)))];
  for (const n of names) L.push(`| ${n} | ${F.map(f => f[n] ?? "").join(" | ")} |`);
  return { A, md: L.join("\n") + "\n" };
}
module.exports = { measure, releaseRoom, layout, route, stretch, clock, agg, summary };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  if (a[0] === "--one") { SRC = a[2] || SRC; let row; try { row = measure(a[1]); } catch (e) { row = { key: a[1], error: String(e.message || e) }; } process.stdout.write(JSON.stringify(row)); return; }
  const save = rows => fs.writeFileSync(path.join(ROOT, "knowledge/levels/play_flow.json"), JSON.stringify({ at: new Date().toISOString().slice(0, 10), by: "tools/playflow.js", groups: summary(rows, rows.length).A, real: agg(rows.filter(r => !["ours", "showcase"].includes(r.src))) }, null, 1) + "\n");
  if (a[0] === "--sum") { const rows = a.slice(1).filter(f => /\.jsonl$/.test(f)).flatMap(f => fs.readFileSync(f, "utf8").trim().split("\n").map(x => JSON.parse(x))).filter(r => !r.error);
    console.log(summary(rows, rows.length).md); if (a.includes("--write")) save(rows); return; }
  const out = path.resolve(opt("--out", path.join(ROOT, "local/playflow"))), keys = a.filter((x, i) => !x.startsWith("--") && !["--out", "--jobs", "--dir", "--src"].includes(a[i - 1]));
  if (a.includes("--new")) for (const f of fs.readdirSync(path.join(ROOT, "local/community"))) { const m = f.match(/^(\d+)\.gdlvl$/); if (m && +m[1] > 97e6) keys.push("c" + m[1]); }
  if (a.includes("--mains")) for (const f of fs.readdirSync(path.join(ROOT, "local"))) { const m = f.match(/^official_(\d+)\.json$/); if (m) keys.push("official:" + +m[1]); }
  const dir = opt("--dir", null), src = opt("--src", "ours"); if (dir) for (const f of fs.readdirSync(dir)) if (/\.gdlvl$/.test(f)) keys.push(path.join(dir, f));
  if (!keys.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  fs.mkdirSync(out, { recursive: true }); const res = path.join(out, "results.jsonl"); fs.writeFileSync(res, ""); const rows = [], todo = keys.slice(), t0 = Date.now();
  // one process a level: a 200k-object level's memory goes back at once
  const next = () => { const k = todo.shift(); if (!k) { if (!--left) end(); return; } const t = Date.now();
    require("child_process").execFile(process.execPath, [__filename, "--one", k, src], { windowsHide: true, maxBuffer: 1 << 28, timeout: 120000 }, (e, so) => {
      let row; try { row = JSON.parse(so); } catch (x) { row = { key: k, error: e ? String(e.message).slice(0, 200) : "no output" }; }
      fs.appendFileSync(res, JSON.stringify(row) + "\n"); if (row.error) console.log(`!! ${k}: ${row.error}`); else { rows.push(row); fs.writeFileSync(path.join(out, "summary.md"), summary(rows, keys.length).md);
        console.log(`${rows.length}/${keys.length} ${row.name}: ${row.layout.secs} s, ${row.route ? "route " + Math.round(row.route.reached * 100) + "%" : "no route"} (${((Date.now() - t) / 1000).toFixed(1)} s)`); }
      next(); }); };
  let left = 0; const end = () => { const S = summary(rows, keys.length); console.log(S.md);
    if (a.includes("--write")) save(rows); };
  const J = Math.min(+opt("--jobs", 3), todo.length); left = J; for (let i = 0; i < J; i++) next();
}
