// tools/wallworks.js -- WORKS INSIDE THE WALLS: machines running in long cut-aways through big structures (used by tools/forgedeco.js).
// usage: node tools/wallworks.js list          (the kinds)      act key "works": ["carts", "auger"] | false (default: two kinds by the act's skin)
//
// Evgeni 2026-12-23: "In the flying, I think the structures are still a bit too empty. I would like something to happen in them ... the thing
// on the structures are just blank colors and nothing else". A cut-away is a tunnel as long as the wall has room for, leaning the way the
// wall leans, its mouths slanted (no framed window), and something travels or stamps in it on the beat from one end to the other.
// Rules: only where the whole of it lies inside the structure, clear of the outline; darker than the hazards; nothing round, no teeth.
"use strict";
const KINDS = { carts: "ore carts with glowing ore on a rail, a cart's length on every beat", hammers: "ingots stepping on a belt, hammers stamping them on the beat", auger: "a feeding screw, turning without a stop",
  flow: "a channel of molten metal, crests running along it", links: "a heavy chain drawn through, a link on every beat", press: "blocks closing on hot billets from both sides, neighbours by turns" };
const PAIR = { strata: ["carts", "flow", "links"], hatch: ["auger", "press", "carts"], circuit: ["press", "links", "auger"], arrows: ["flow", "hammers", "links"], flute: ["hammers", "links", "flow"], facet: ["links", "carts", "press"], vein: ["flow", "hammers", "auger"], louvre: ["auger", "carts", "hammers"] };
const STEP = { carts: 44, hammers: 42, auger: 34, flow: 38, links: 36, press: 48 };   // the way a piece travels on a beat; every tunnel is a whole number of them long, so all of a kind near each other move as one group
const H = 21, END = 17, ANG = [0, 13, -13, 26, -26, 38, -38], CHUNK = 1600;

// ctx: { put, mark(q, x, y), T, grp, beats, xOfT, P, CH, x0, x1, inside(x, y): deep enough in the structure, yAt(x), kindsAt(x): [names] | null, z, zo, reach, groups: Map shared between calls }
// -> { taken(x, y, m), n: {kind: count}, list }
function works(ctx) {
  const { put, mark, grp, beats, xOfT, P, CH, inside, yAt, kindsAt, z } = ctx, T = ctx.T, zo0 = ctx.zo, reach = ctx.reach || 195, list = [], n = {}, G = ctx.groups;
  const ok = (x, y, a, L) => { const c = Math.cos(a), s = Math.sin(a); for (const v of [-H - 5, H + 5, 0]) for (let u = 0; ; u = Math.min(L, u + 14)) { if (!inside(x + c * u - s * v, y + s * u + c * v)) return false; if (u >= L) break; } return true; };
  const clash = (x, y, a, L) => list.some(w => { if (w.x1 < x - 30 || w.x0 > x + L * Math.cos(a) + 30) return false; for (let u = 0; u <= L; u += 20) if (near(w, x + Math.cos(a) * u, y + Math.sin(a) * u, H + 26)) return true; return false; });
  const near = (w, x, y, m) => { const dx = x - w.x, dy = y - w.y, u = dx * w.c + dy * w.s, v = -dx * w.s + dy * w.c; return u > -m && u < w.L + m && Math.abs(v) < H + m; };
  // one pass after another: the longest tunnel that fits from here, the ones near the play first; a second pass uses what room is left
  for (const pass of [0, 1]) for (let x = ctx.x0 + pass * 70; x < ctx.x1;) { let best = null; const ks = kindsAt(x + 90); if (!ks || !ks.length) { x += 60; continue; } const ym = yAt(x + 120);
    for (let y = Math.max(ctx.floor ?? -1e9, Math.round((ym - reach) / 15) * 15); y < ym + reach; y += 15) { if (!inside(x, y)) continue; for (const d of ANG) { const a = d * Math.PI / 180; if (!inside(x + Math.cos(a) * 180, y + Math.sin(a) * 180)) continue;
      let L = 0; for (const l of [190, 250, 320, 400, 480]) if (Math.abs(y + Math.sin(a) * l - yAt(x + l * Math.cos(a))) < reach && ok(x, y, a, l)) L = l; else break; if (!L || clash(x, y, a, L)) continue;
      const off = Math.abs(y + Math.sin(a) * L / 2 - yAt(x + L / 2)), sc = L - off * 0.9 - Math.abs(d) * 1.5; if (!best || sc > best.sc) best = { sc, x, y, a, L, d }; } }
    if (!best) { x += 30; continue; }
    const w = best, i = list.length, kind = ks[i % ks.length]; w.L = 2 * END + STEP[kind] * Math.floor((w.L - 2 * END) / STEP[kind]); Object.assign(w, { c: Math.cos(w.a), s: Math.sin(w.a), kind, i, x0: w.x, x1: w.x + w.L * Math.cos(w.a) }); list.push(w); draw(w); n[kind] = (n[kind] || 0) + 1; x = w.x1 + 80 + (i % 3) * 25; }

  // the groups: shared by what leans the same way within CHUNK units; the triggers run while it is in view
  function group(w, k, f) { const ch = Math.floor((w.x0 + w.x1) / 2 / CHUNK), key = ch + "|" + w.d + "|" + k; let e = G.get(key); if (!e) { e = { g: grp(), a: 1e9, b: -1e9, f }; G.set(key, e); } e.a = Math.min(e.a, w.x0); e.b = Math.max(e.b, w.x1); return [e.g]; }
  function draw(w) { const { x, y, c, s, L } = w, rot = -w.d, fw = (Object.keys(KINDS).indexOf(w.kind) + Math.floor((w.x0 + w.x1) / 2 / CHUNK)) % 2 ? -1 : 1, W = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const box = (u, v, l, h, ch, zo, g = [], r = 0) => { const p = W(u, v); mark(put(211, p[0], p[1], { ch, z, zo: zo0 + zo, sx: +(l / 30).toFixed(3), sy: +(h / 30).toFixed(3), rot: rot - r, groups: g }), x + c * L / 2, y + s * L / 2); };
    const run = (u0, u1, v, h, ch, zo) => { const m = Math.max(1, Math.ceil((u1 - u0) / 148)), l = (u1 - u0) / m; for (let i = 0; i < m; i++) box(u0 + (i + 0.5) * l, v, l + 0.6, h, ch, zo); };
    const tri = (t, ch, zo, g = []) => ctx.tri(t.map(p => W(p[0], p[1])), ch, z, zo0 + zo, g, q => mark(q, x + c * L / 2, y + s * L / 2));
    const mv = (k, du, dv, prog) => group(w, k, (e, t) => prog(T, e.g, t, du, dv, (g, a, b, u, v, d, ease) => T.move(Math.max(2, xOfT(a) + b), g, +(c0(w) * u - s0(w) * v).toFixed(3), +(s0(w) * u + c0(w) * v).toFixed(3), d, ease)));
    // travelling things: back by p unseen just before a beat, then a step of p to where they are built (or on without a stop): the way of a piece
    // is [u - p, u] to the right and [u, u + p] to the left, so both its ends lie under the mouths (the pieces outside the wall, 2026-12-23)
    const travel = (p, smooth) => mv("go" + p.toFixed(2) + (smooth ? "s" : "") + fw, 0, 0, (T, g, t, _, __, M) => smooth ? [M(g, t, -4, -p * fw, 0, 0), M(g, t, 0, p * fw, 0, P - 0.012)] : [M(g, t, -4, -p * fw, 0, 0), M(g, t + P * 0.16, 0, p * fw, 0, P * 0.56, 13)]);
    const items = (p, f) => { const N = Math.round((L - 2 * END) / p); for (let j = 0; j < N; j++) f(END + (fw > 0 ? j + 1 : j) * p, j); }, stay = (p, f) => { const N = Math.round((L - 2 * END) / p); for (let j = 1; j < N; j++) f(END + j * p, j); };
    const a0 = 30, a1 = L - 30; run(a0, a1, 0, H * 2, CH.SLOT, 0);
    if (w.kind === "carts") { const p = STEP.carts, g = travel(p); run(a0, a1, -7, 20, CH.WGLOW2, 1); run(a0, a1, -H + 4, 3, CH.WLIT, 2);
      items(p, u => { box(u, -5, 28, 13, CH.WIRON, 4, g); box(u, 2.5, 33, 4, CH.WLIT, 5, g); tri([[u - 12, 4], [u + 12, 4], [u + 3 * fw, 14]], CH.WGLOW, 3, g); for (const v of [-8, 8]) box(u + v, -13, 7, 6, CH.WLIT, 5, g); }); }
    else if (w.kind === "hammers") { const p = STEP.hammers, g = travel(p); run(a0, a1, -H + 5, 9, CH.WIRON, 1); items(p, u => box(u, -H + 14, 24, 8, CH.WGLOW, 2, g));
      const hit = k => mv("hit" + k, 0, 0, (T, g, t, _, __, M) => Math.abs(Math.round(t / P)) % 2 === k ? [M(g, t - P * 0.14, 0, 0, -12, P * 0.14, 14), M(g, t + P * 0.1, 0, 0, 12, P * 0.7, 13)] : []);
      stay(p, (u, j) => { const h = hit(j % 2); box(u, 14, 8, 22, CH.WIRON, 2, h); box(u, 9.5, 27, 11, CH.WLIT, 3, h); box(u, 4.5, 27, 2.6, CH.WGLOW, 4, h); }); run(a0, a1, H - 3, 6, CH.WIRON, 5); }
    else if (w.kind === "auger") { const p = STEP.auger, g = travel(p, true); run(a0, a1, 0, 9, CH.WIRON, 1); run(a0, a1, -H + 5, 9, CH.WGLOW2, 1); items(p, (u, j) => { box(u, 0, 2 * H / 0.87 - 7, 9, CH.WLIT, 3, g, 62 * fw); box(u + 7 * fw, 0, 2 * H / 0.87 - 9, 2.6, CH.WSKIN + j % 4, 3, g, 62 * fw); }); }
    else if (w.kind === "flow") { const p = STEP.flow, g = travel(p, true); run(a0, a1, -7, 2 * H - 16, CH.WGLOW2, 1); items(p, u => { const q = v => u + (v - 17) * fw; tri([[q(0), 5], [q(34), 5], [q(25), 15]], CH.WGLOW2, 1, g); tri([[q(2), 5], [q(25), 15], [q(25), 8]], CH.WGLOW, 2, g); box(q(14), -5, 20, 2.8, CH.WGLOW, 2, g); box(q(24), -14, 14, 2.6, CH.WGLOW, 2, g); }); }
    else if (w.kind === "links") { const p = STEP.links, g = travel(p); run(a0, a1, -H + 3, 6, CH.WIRON, 1); run(a0, a1, H - 3, 6, CH.WIRON, 1); items(p, u => { box(u, 0, p, 7, CH.WIRON, 3, g); box(u, 0, 24, 23, CH.WLIT, 2, g); box(u, 0, 12, 12, CH.WIRON, 2, g); box(u, 0, 14, 2.6, CH.WGLOW, 4, g); }); }
    else if (w.kind === "press") { const p = STEP.press, bite = (k, sg) => mv("bite" + k + sg, 0, 0, (T, g, t, _, __, M) => Math.abs(Math.round(t / P)) % 2 === k ? [M(g, t - P * 0.14, 0, 0, sg * 6, P * 0.14, 14), M(g, t + P * 0.12, 0, 0, -sg * 6, P * 0.8, 13)] : []); run(a0, a1, 0, 5, CH.WIRON, 1);
      stay(p, (u, j) => { box(u, 0, 32, 10, CH.WGLOW, 2); for (const sg of [1, -1]) { const g = bite(j % 2, -sg); box(u, sg * 17.5, 38, 12, CH.WLIT, 3, g); box(u, sg * 12.5, 38, 2.6, CH.WSKIN + j % 4, 4, g); } }); }
    // the mouths: the wall's own body over them, slanted, a lit lip; what moves goes in and comes out under it
    const V = H + 4, Q = (e, u, v) => e ? [L - u, -v] : [u, v];
    for (const e of [0, 1]) { tri([Q(e, 0, -V), Q(e, 0, V), Q(e, 62, V)], ctx.body, 7); tri([Q(e, 0, -V), Q(e, 62, V), Q(e, 34, -V)], ctx.body, 7); const a = Q(e, 34, -V), b = Q(e, 62, V); box((a[0] + b[0]) / 2, 0, Math.hypot(28, 2 * V), 3.2, CH.WLIT, 8, [], Math.atan2(2 * V, 28) * 180 / Math.PI); }
    run(34, L - 62, -V, 3.2, CH.WLIT, 8); run(62, L - 34, V, 3.2, CH.WLIT, 8); }
  function c0(w) { return Math.cos(w.d * Math.PI / 180); } function s0(w) { return Math.sin(w.d * Math.PI / 180); }
  return { taken: (x, y, m = 7) => list.some(w => x > w.x0 - 60 && x < w.x1 + 60 && near(w, x, y, m + (0))), n, list };
}
// the triggers of every group, once all works are placed
function triggers(G, beats, xOfT) { const out = []; for (const e of G.values()) for (const t of beats) { const x = xOfT(t); if (x < e.a - 600 || x > e.b + 320 || x < 8) continue; out.push(...e.f(e, t)); } return out; }
module.exports = { works, triggers, KINDS, PAIR };
if (require.main === module) for (const [k, v] of Object.entries(KINDS)) console.log("  " + k.padEnd(9) + v);
