#!/usr/bin/env node
// node tools/desktopchaos.js [--vet [i/n]] [--plan] [--out x.gdlvl]    -> levels/gdlm_126_desktop_chaos.gdlvl + .planned.json
//
// GDLM 126 Desktop chaos (DESKTOP.md; Evgeni 2026-12-23 picked it out of the four samples of CONCEPTS.md): he is a file that got loose on
// somebody's computer, the mouse pointer is after him, and every program turns him into what it handles. Desktop and pop-ups (cube), the drawing
// program (wave), copying (cube, dashes), the mail (ship), the scanner (spider), UNDO throws him back the other way into the bin (ball), REDO
// up again into the music player (UFO), a loading wheel that turns under him (cube), the crash at double speed (wave), the chat (robot), and home.
// play() plans every press on the beat of the song (lib/beatplan.js), layout() folds the strip at UNDO and REDO (lib/foldplan.js) and puts the
// killing edges round it, tools/desktoplook.js draws it.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js"), CK = require("./conceptkit.js"), { Fold } = require("../lib/foldplan.js"), { O, HIDE, saw } = BP;
const SONG = CK.songAt("547615", 48), per = SONG.period, Y0 = 330, B = 30, row = r => Y0 + r * B;
const BASE = "levels/gdlm_126_desktop_chaos.gdlvl";
const S = { POP: 16, TRAY: [76.75, 77.75], SPLIT: [78, 84], JUNK: [88.75, 90], PLAYKEY: [138.75, 139.75],  PAINT: 32, COPY: 54, MAIL: 72, SCAN: 96, UNDO: 112.6, TRASH: 107, BALL: 118.2, REDO: 129, MUSIC: 129.8, UFO: 134.3, WAIT: 144, CRASH: 160, CHAT: 176, STOP: 192, END: 204 };

function play() {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "desktop chaos" }), mark = {}, on = () => Math.round((P.on().y - Y0) / B * 2) / 2, step = n => { if (process.env.PLAN) console.log(n, "beat", P.beatNow().toFixed(2), "row", ((P.state().y - Y0) / B).toFixed(1), P.state().mode); mark[n] = P.path.length; };
  const G = (y, s, e, q = {}) => P.ground(s.map(([b, w, a]) => a && a.y != null ? [b, w, { ...a, y: a.y + y }] : [b, w, a]), e, { base: Y0, ...q });
  // over a gate: something to come to rest on for a player who comes through it with the button down
  const roof = (r, a, b) => { const g = P.gates.filter(q => !q.speed).pop(); P.pad(g.x + a, g.x + b, row(r), -1, { b: g.b }); };
  // the desktop, then the pop-ups: three steps up and an orb, twice, as the drums do
  G(0, [[4, "jump", { y: 1 }], [5.5, "jump", { y: 0 }], [7, "jump", { y: 1.5 }], [8.5, "jump", { y: 1.5, spikes: 1 }], [10, "fall", { y: 0 }], [11, "jump", { y: 1 }], [12.5, "jump", { y: 2 }], [14, "jump", { y: 2, spikes: 1 }],
    [16, "jump", { y: 3 }], [17, "jump", { y: 4 }], [18, "jump", { y: 5 }], [19, "jump"], [19.6, "yellow", { y: 6 }], [21.5, "jump", { y: 4 }], [23, "jump", { y: 4 }], [24, "jump", { y: 5 }], [25, "jump", { y: 6 }], [26, "jump"], [26.6, "yellow", { y: 7 }], [28.5, "jump", { y: 7, spikes: 1 }], [30.4, "jump", { y: 8 }]], S.PAINT); step("desk");
  // the drawing program: a phrase of the drop (0, 0.75, 2, 3) and its answer, a breath along the ruler while the page turns to night, then both again from below
  const legs = (b, up, ls) => ls.map(l => { b = +(b + l).toFixed(3); const q = [b, up ? "u" : "d"]; up = !up; return q; });
  P.gate("wave", S.PAINT, { slide: 33.1, tall: 5 }); P.wave([[33.1, "s"], ...legs(33.1, true, [0.9, 1, 1, 0.75, 1.25, 1, 1, 0.5, 0.5, 1, 1, 0.5]), [44, "s"], ...legs(44, true, [1, 0.75, 1.25, 1, 0.5, 0.5, 1, 1, 1, 1.3]), [S.COPY - 0.1, "s"]]); P.setOn(P.pads[P.pads.length - 1]); step("paint");
  // copying: he is the file, twice through a bar that fills behind him
  P.gate("cube", S.COPY, { tall: 5 }); P.upTo(P.tickOf(S.COPY) + 25); let y = on();
  G(y, [[55, "jump", { y: 0, spikes: 1 }], [56, "jump"], [56.7, "dash", { hold: 2.6, y: 0 }], [60.5, "jump", { y: 1 }], [61.5, "jump", { y: 2 }], [62.5, "mini"], [63.6, "jump"], [64.25, "dash", { hold: 2.6, y: 2 }], [67.4, "jump", { y: 2.5 }], [68.2, "jump", { y: 3 }], [69.05, "jump", { y: 3, spikes: 1 }], [69.9, "big"], [71, "jump", { y: 3, spikes: 1 }]], S.MAIL); step("copy");
  // the mail: a hall with stamps hanging into it, a landing on the tray, a way that splits round the filter (inbox or spam), then the junk at double speed
  // (rows of the way, and of the trays in `lands`, counted from where he is when a flight starts)
  const line = (way, q = {}) => { const y0 = P.state().y; return Object.assign({ way: way.map(([b, r]) => [b, y0 + r * B]), tol: 26, amp: 210, gap: 0.5 }, q, q.lands ? { lands: q.lands.map(([a, c, r, gap]) => [a, c, y0 + r * B - 15, gap]) } : {}); };
  const air = (kind, b1, way, q) => P.fly(kind, b1, line(way, q)), split = (kind, b1, main, other, q) => P.fork(kind, b1, line(main, { endY: 3, endV: 1, ...q }), line(other, { endY: 3, endV: 1, ...q }));
  P.gate("ship", S.MAIL, { floor: 90, tall: 5 });
  air("ship", 78, [[72, 0.3], [73.5, 3.6], [75, 0.3], [76.6, 2], [78, 2]], { hall: true, lands: [[76.75, 77.75, 2, 92]] }); step("tray");
  split("ship", 84, [[78, 0], [79.3, 2.6], [80.4, 3.6], [81.6, 3.6], [82.8, 2], [84, 0]], [[78, 0], [79.3, -2.6], [80.4, -3.6], [81.6, -3.6], [82.8, -2], [84, 0]]); step("filter"); P.speed("2x", 84.2);
  air("ship", S.SCAN, [[84, 0], [85.5, 3.4], [87, -0.6], [88.4, 2.4], [90, 2.4], [91.5, 5], [93, 1.2], [94.4, 4], [96, 3]], { hall: true, lands: [[88.75, 90, 2.4, 96]] }); step("mail");
  // the scanner: he is the bug
  y = Math.round((P.state().y - 40 - Y0) / B * 2) / 2; P.setOn(P.pad(P.state().x - 20, P.state().x + 330, row(y), 1, { b: S.SCAN })); P.gate("spider", S.SCAN, { tall: 5 }); P.speed("1x", S.SCAN + 0.3); roof(y + 5, -50, 130);
  G(y, [[97.5, "jump", { y: 5 }], [98.5, "jump", { y: 1 }], [100, "jump", { y: 4.5 }], [101, "jump", { y: 0 }], [102, "jump", { y: 3.5 }], [103, "jump", { y: 0 }], [104.5, "jump", { y: 5 }], [105.5, "jump", { y: 0 }]], S.TRASH); step("scan");
  // UNDO throws him back the way he came, one floor higher: a ball on its way to the bin
  P.gate("cube", S.TRASH, { tall: 5 }); G(y, [[108.4, "jump", { y: 1 }], [109.6, "jump", { y: 1 }], [110.8, "jump", { y: 0, spikes: 1 }], [112, "bigpad"], [112.72, "pad", { y: 9.5 }], [114.2, "jump", { y: 9.5, spikes: 1 }], [115.4, "jump", { y: 9.5, spikes: 1 }], [116.6, "jump", { y: 10.5 }]], S.BALL); step("undo"); P.gate("ball", S.BALL, { tall: 5 }); const t = on(); roof(t + 4.5, 10, 190);
  G(t, [[119.2, "jump", { y: 4.5 }], [120.2, "jump", { y: 0.5 }], [121.2, "jump", { y: 5 }], [122.2, "jump", { y: 1 }], [123.1, "jump", { y: 4 }], [124, "jump", { y: 0 }], [125, "jump", { y: 4.5 }], [126, "jump", { y: 0.5 }]], 126.7); step("trash");
  // REDO, and up again: the music player, a hop over every bar
  P.gate("cube", 126.7, { tall: 5 }); y = on(); G(y, [[127.4, "jump", { y: 1 }], [128.4, "bigpad"], [129.12, "pad", { y: 9.5 }], [130.6, "jump", { y: 9.5, spikes: 1 }], [131.8, "jump", { y: 10.5 }], [133, "jump", { y: 9.5 }]], S.UFO); step("redo"); P.gate("ufo", S.UFO, { floor: 60, tall: 5 });
  air("ufo", S.WAIT, [[134.3, 0.8], [135.6, 4], [137.2, 0.6], [138.6, 2], [140, 2], [141.6, 4.4], [143.6, 2]], { tol: 30, gap: 1, hall: true, lands: [[138.75, 139.75, 2, 80]] }); step("music");
  // PLEASE WAIT: the segments of a loading wheel that turns under him
  y = Math.round((P.state().y - 40 - Y0) / B * 2) / 2; P.setOn(P.pad(P.state().x - 20, P.state().x + 330, row(y), 1, { b: S.WAIT })); P.wheel = row(y); P.gate("cube", S.WAIT, { tall: 5 });
  G(y, [[145.5, "jump", { y: 1 }], [147, "jump", { y: 0 }], [148.5, "jump", { y: 1 }], [149.6, "jump", { y: 1, spikes: 1 }], [151, "fall", { y: 0 }], [152, "jump", { y: 0, spikes: 1 }], [153, "jump", { y: 1 }], [154, "jump", { y: 2 }], [155, "jump", { y: 3 }], [156, "jump", { y: 3, spikes: 1 }], [157.2, "fall", { y: 1 }], [158.5, "jump", { y: 1, spikes: 1 }]], S.CRASH); step("wait");
  // the crash: the drawing's phrase again, faster, through windows that leave trails
  // (half way he rides a falling window for a moment; behind it the walls stand back and windows hang into the way)
  P.gate("wave", S.CRASH, { slide: 161, tall: 5 }); P.speed("2x", 160.4); P.wave([[161, "s"], ...legs(161, true, [0.75, 0.75, 0.75, 0.75, 1, 1, 0.75, 1, 0.5, 0.5]), [169.25, "s"], ...legs(169.25, true, [0.75, 0.75, 1, 1, 1, 0.75, 0.5, 0.75]), [S.CHAT - 0.1, "s"]]); P.setOn(P.pads[P.pads.length - 1]); P.halls.push({ x0: P.path[P.tickOf(169.4)].x, x1: P.path[P.tickOf(174.9)].x, reach: 190 }); step("crash");
  P.gate("robot", S.CHAT, { tall: 5 }); P.upTo(P.tickOf(S.CHAT) + 25); y = on();
  G(y, [[177.5, "jump", { y: 1, hold: 0.3 }], [179, "jump", { y: 2.5, hold: 0.5 }], [180.6, "jump", { y: 3, hold: 0.3 }], [181.8, "jump", { y: 3, spikes: 1, hold: 0.3 }], [183.2, "jump", { y: 5.5, hold: 0.5 }], [184.7, "jump", { y: 6, hold: 0.3 }], [186, "jump", { y: 7, hold: 0.3 }], [187.4, "jump", { y: 9, hold: 0.5 }], [189, "jump", { y: 9, spikes: 2, hold: 0.5 }], [190.5, "jump", { y: 8, hold: 0.3 }]], S.STOP); step("chat");
  P.gate("cube", S.STOP, { tall: 5 }); P.speed("1x", S.STOP + 0.2); y = on(); G(y, [[193, "jump", { y: 0, spikes: 1 }], [194.2, "jump", { y: 0, spikes: 1 }], [198.8, "jump", { y: 0, spikes: 1 }]], S.END, { tail: 700 }); P.upTo(P.tickOf(S.END)); step("end"); P.mark = mark;
  return P;
}

// every place he can be in beats b0..b1: the plan, and each press there up to 80 ms early or late, followed until two entries on
function reach(P, b0, b1) {
  const w = P.world(), E = P.events, T0 = P.tickOf(b0), T1 = P.tickOf(b1), out = P.path.slice(T0, T1).map(p => [p.x, p.y]), base = GD.startState(w); let j0 = 0, h0 = false; base.used = [];
  while (base.tick < T0) { let pr = false; while (j0 < E.length && E[j0].tick === base.tick) { h0 = E[j0].type === "press"; pr = h0; j0++; } GD.step(w, base, { press: pr, held: h0 }); }
  E.forEach((e, i) => { if (e.type !== "press" || e.tick < T0 + 24 || e.tick > T1) return; const tap = E[i + 1] && E[i + 1].tick - e.tick <= 14, n = E[i + 2], till = Math.min(P.path.length, n ? n.tick + 24 : 1e9);
    for (const d of [-20, -10, 10, 20]) { const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a), q = { ...base, used: base.used.slice() }; let j = j0, h = h0;
      while (q.tick < till && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick === q.tick) { h = ev[j].type === "press"; pr = h; j++; } const py = q.y; GD.step(w, q, { press: pr, held: h }); if (q.tick < e.tick - 21 || q.dead) continue; out.push([q.x, q.y]); if (Math.abs(q.y - py) > 40) for (let y = Math.min(q.y, py); y < Math.max(q.y, py); y += 24) out.push([q.x, y]); } } });
  return out;
}

// the level where it stands: folded at UNDO and REDO, dead pixels under and over him everywhere, and one shared shelf between two storeys
function layout() {
  const P = play(), F = new Fold(P, [S.UNDO, S.REDO]), E0 = BP.edges(P, { decks: "flown", ms: { wave: 62, ship: 120, ufo: 110 }, forkMs: { ship: 120 }, forkPad: { ship: 12 }, slack: { ship: { reach: 45, slack: 24 }, foot: { reach: 150, lo: 130, hi: 200 }, ufo: { reach: 55, slack: 40 } } }), last = P.path[P.path.length - 1], [xa, xb] = F.at;
  // the shelves: a little over half way between the highest thing of one storey and the lowest of the next, by world x
  const back = (X, k) => { const x0 = [0, xa, xb][k], d = k === 1 ? -1 : 1; return x0 + d * (X - F.x(x0 + (k ? 1 : 0), k)); }, flown = x => ["ship", "wave", "ufo", "swing"].includes(E0.modeAt(x));
  const at = (k, X) => P.pads.filter(p => { if (F.part((p.x0 + p.x1) / 2) !== k) return false; const a = F.x(p.x0, k), b = F.x(p.x1, k); return X > Math.min(a, b) - 200 && X < Math.max(a, b) + 200; }).map(p => p.y), memo = new Map();
  const shelfAt = (k, X) => { const lowTop = Math.max(...at(k, X)), up = at(k + 1, X), x = back(X, k + 1); if (!isFinite(lowTop)) return null; if (flown(x)) return E0.lo(x) - 48; return up.length ? lowTop + (Math.min(...up) - lowTop) * 0.57 : null; };
  const shelf = [0, 1].map(k => X => { const c = k * 1e6 + Math.round(X / 6); if (!memo.has(c)) memo.set(c, shelfAt(k, Math.round(X / 6) * 6)); return memo.get(c); }), X0 = F.x(xb, 1), X1 = F.x(xa, 0);
  // (a flown storey keeps the room it needs; the roof under it, saws and all, stays below)
  const clamp = (x, dir) => { const k = F.part(x), X = F.x(x, k), e = dir < 0 ? E0.lo(x) : E0.hi(x); if (X < X0 - 200 || X > X1 + 60) return e; const s = dir > 0 ? k < 2 && shelf[k](X) : k > 0 && !flown(x) && shelf[k - 1](X); return s ? dir > 0 ? Math.min(e, s) : Math.max(e, s) : e; };
  const E = { ...E0, lo: x => clamp(x, -1), hi: x => clamp(x, 1) }, near = (way, x, y, r) => way.some(p => Math.hypot(p[0] - x, p[1] - y) < 21 + r), turns = reach(P, 110, 134), way = turns.map(([x, y]) => [F.x(x), y]);
  const q = BP.solids(GD, P, E, { thorns: { r: 14, stalk: 7, gap: 150, out: 26, deck: 300 }, guards: { past: 1, r: 17, early: [24] }, free: (x, y, r) => !near(turns, x, y, r) });
  // a killing edge of one storey never stands where he passes on another
  // where he is thrown from storey to storey the shelf stops short, under the window he lands on: the way up is open and wide, with nothing hot beside it
  // (Evgeni 2026-12-27: "it looks like we are going into a hazard ... those red blocks we are passing in the middle")
  // and the whole window he lands on is one plain slab: the last jumps before the key pass close under it, so its underside may not kill either
  const shaft = [S.UNDO, S.REDO].map((b, i) => { let t = P.tickOf(b) + 20; while (!P.path[t].grounded) t++; const p = P.pads.find(p => P.path[t].x > p.x0 - 16 && P.path[t].x < p.x1 + 16 && Math.abs(P.path[t].y - 15 - p.y) < 4), X = F.x(F.at[i], i), e = F.x(p.x0) + (i ? 1 : -1) * 26, s = i ? 1 : -1, clear = Math.max(Math.abs(e - X), s * (F.x(p.x1) - X) - 20); return { X, e, c: X + s * clear, y0: P.kicks.filter(k => !k.air)[i].y + 40, y1: p.y - 30, far: clear }; });
  const open = o => shaft.some(h => o.y > h.y0 && o.y < h.y1 && o.x > Math.min(h.X, h.c) - (h.c > h.X ? 90 : 0) && o.x < Math.max(h.X, h.c) + (h.c < h.X ? 90 : 0));
  const objects = F.objects(q.objects).filter(o => String(o.id) !== "1705" || !open(o) && !near(way, o.x, o.y, BP.SAW_R * (+o.props["32"] || 1)));
  return { P, F, E, S, last, X0, X1, objects, guards: q.guards, thorns: q.thorns, header: P.header, events: P.events, path: F.path(), way, shelf, shaft, song: SONG, Y0 };
}

module.exports = { play, layout, S, SONG, Y0 };
if (require.main === module) {
  if (process.argv.includes("--plan")) process.env.PLAN = "1";
  const L = layout(), b = t => (t / 240 - L.P.t0) / per, r = GD.run(GD.makeWorld(L.objects, L.header), L.events), e = r.path[r.path.length - 1]; if (L.P.tight) console.log("tight landings (beat, units over):", JSON.stringify(L.P.tight));
  console.log(r.done ? "clears" : `DIES at beat ${b(r.path.length).toFixed(2)} x ${Math.round(e.x)} row ${((e.y - Y0) / 30).toFixed(1)} ${r.why}`, L.objects.length, "objects", L.guards.length, "guards", L.thorns.length, "thorns", (L.path.length / 240).toFixed(1) + " s");
  if (process.argv.includes("--vet")) { // (i/n: a share of the presses, so n runs side by side do them all)
    const share = (process.argv[process.argv.indexOf("--vet") + 1] || "").split("/").map(Number), part = share.length === 2 ? share : null, v = BP.vet(GD, L.objects, L.header, L.events, { t0: L.P.t0, period: per, part }); console.log("skips", v.skips.join(" ") || "none", "| windows", v.wins.map(w => w.b + (w.up ? "u" : "") + ":" + w.ms).join(" "));
    const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), taps = L.events.filter(q => q.type === "press"), far = []; for (const t of taps) { const n = GD.run(w, L.events.filter(q => q.tick < t.tick).concat({ tick: t.tick, type: "press" })).path.length, m = taps.filter(q => q.tick > t.tick && q.tick < n - 20).length; if (m > 1) far.push(b(t.tick).toFixed(1) + ":" + m); } console.log("held from press: gets past", far.join(" ")); }
  if (process.argv.includes("--draw") || !process.argv.includes("--vet") && r.done) { const k = require("./desktoplook.js").draw(L), i = process.argv.indexOf("--out"); for (const o of L.objects) if (["1704", "36", "1333"].includes(String(o.id))) o.show = true; k.save(L.objects.filter(o => o.x <= L.path[L.path.length - 1].x), L.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true, tuck: true }); }
}
