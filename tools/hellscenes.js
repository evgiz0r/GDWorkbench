// tools/hellscenes.js -- the places behind the play in the living forge (tools/forgedeco.js), another one in every part of the level.
// usage: node tools/hellscenes.js list      (the scenes, one line each)
//        require("./hellscenes.js").place(ctx) -> { notes }      (forgedeco.js calls it; ctx below)
//
// Evgeni 2026-12-22 on Hellgate 1:34 v25: "need more background deco variation". v25 had ONE place, volcanoes and hammer foundries,
// from the first second to the last; only its colours changed. Now each part of the level is somewhere else in the same hell, and
// each place has its own thing that moves. A scene = two parallax layers of flat silhouettes (far, near) with a few lit pieces.
// The change of place: at the section's portal the old place sinks into the lava lake and the new one comes up out of it (what hangs
// from above is pulled up and let down), over SWAP beats, while the colours turn. Nothing pops, nothing fades half through.
// Rules (his): nothing that reads as a hazard, an orb or a saw (no discs, no rings, no gears); no plain slabs; silhouettes weaker than
// the structures; uneven, never mirrored or evenly repeated. A part longer than SPLIT_S seconds gets a second place halfway.
// A new scene = one function below + its line in DOC + a place in ORDER.
"use strict";
const SPLIT_S = 9.5, SWAP = 4, DROP = 500, Y0 = -112;
const DOC = {
  forge: "volcanoes with lava running down; foundries whose hammers stamp on the bars",
  city: "a burnt city, its windows lighting in turn; a crane swinging its hook",
  castle: "a fortress with towers and hanging banners; its portcullis goes up and down",
  cages: "needle rocks; cages swinging on long chains from above",
  cave: "a cavern: stalactites above, crystals and stalagmites below, a slow lava fall",
  serpent: "low crags; a long finned serpent swimming through the lake",
  skulls: "horned skulls as big as hills, their jaws dropping on the bar; ribs standing in the lava",
  falls: "table cliffs with wide lava falls streaming down",
  oilfield: "derricks with flares; pumps nodding on the beat",
  viaduct: "a long viaduct over the lake; ore trains with molten loads crossing it",
  cathedral: "a black cathedral with lit lancet windows; bells swinging in a colonnade",
  gate: "hell's gates, horned and leaning, a slit of light between their doors that opens on the bars; chains across",
  forest: "a burnt forest: bare forked trees, embers glowing in their trunks, creaking in the wind",
  islands: "torn rocks floating over the lake, roots and lava dripping off them, each rising and sinking in its own time",
  wrecks: "ships gone down in the lake, broken masts and torn sails, rolling on the swell",
  colossus: "stone kings waist deep in the lava; one of them lifts his hammer and lets it fall",
  dragon: "crags with a dragon circling over them, its wings beating on the beat",
  crystals: "leaning shards of black glass, lit down one side; some push up out of the ground on the bars",
  stairs: "broken stairways climbing to nowhere between pillars; lamps on chains swinging over them",
  volcano: "one great broken cone with a river of fire down its side, throwing molten rocks in arcs; basalt columns",
  graves: "a hill of leaning gravestones and crosses under a family vault; lanterns swinging on their posts",
  arena: "the ring of a ruined arena, one to three storeys of arches still up; torn standards in the wind",
  ropeway: "pit heads on slag heaps; a rope on pylons carrying buckets of molten ore past",
  storm: "needle rocks with iron rods; a forked bolt strikes one of them on the bars",
  hands: "hands as big as houses reaching out of the lake; their fingers curl on the bars",
};
// calm and loud alternate; the last part ends under the volcanoes it began with
const ORDER = ["forge", "forest", "castle", "crystals", "city", "islands", "gate", "serpent", "falls", "cathedral", "colossus", "cages", "viaduct", "dragon", "oilfield", "stairs", "skulls", "wrecks", "cave",
  "volcano", "graves", "ropeway", "hands", "arena", "storm", "castle", "islands", "forest", "crystals", "dragon", "city", "colossus", "falls", "gate", "volcano", "serpent", "arena", "skulls", "forge"];

// the sky and the farthest range behind each place
const AIR = { forge: "smoke", city: "clouds", castle: "rays", cages: "storm", cave: "rays", serpent: "clouds", skulls: "flames", falls: "rays", oilfield: "smoke", viaduct: "clouds", cathedral: "flames", gate: "rays", forest: "storm", islands: "clouds", wrecks: "clouds", colossus: "flames", dragon: "clouds", crystals: "rays", stairs: "smoke", volcano: "smoke", graves: "clouds", arena: "rays", ropeway: "clouds", storm: "storm", hands: "flames" };
const BACK = { forge: "mesas", city: "spires", castle: "peaks", cages: "arches", cave: "peaks", serpent: "peaks", skulls: "dunes", falls: "mesas", oilfield: "dunes", viaduct: "peaks", cathedral: "spires", gate: "spires", forest: "dunes", islands: "peaks", wrecks: "dunes", colossus: "mesas", dragon: "arches", crystals: "mesas", stairs: "arches", volcano: "dunes", graves: "peaks", arena: "mesas", ropeway: "mesas", storm: "peaks", hands: "spires" };

function place(ctx) {
  const { out, T, grp, tri, quad, box, CH, P, secs, yAt, tOfX, xOfT, beats, endX, tEnd } = ctx, notes = [];
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(ctx.seed || 11), R = (a, b) => a + rnd() * (b - a);
  // the parts: a section, or half of a long one (cut on a bar)
  const parts = [];
  for (const s of secs) { const a = Math.max(0, tOfX(Math.max(s.x0, 0))), b = tOfX(Math.min(s.x1, endX)), bs = beats.filter(t => t > a + 3 && t < b - 3);
    if (b - a > SPLIT_S && bs.length > 8) { const m = bs[Math.round(bs.length / 8) * 4] || bs[bs.length >> 1]; parts.push({ a, b: m, x0: s.x0, x1: xOfT(m) }, { a: m, b, x0: xOfT(m), x1: s.x1 }); } else parts.push({ a, b, x0: s.x0, x1: s.x1 }); }
  // nothing may stand past the level's end (GD ends a level at its furthest object): a short last part stays where the one before is
  while (parts.length > 1 && endX - parts[parts.length - 1].x0 < 1900) { const e = parts.pop(), q = parts[parts.length - 1]; q.b = e.b; q.x1 = e.x1; }
  const names = ctx.scenes && ctx.scenes.length ? ctx.scenes : ORDER;
  parts.forEach((p, i) => { p.name = ctx.sceneOf ? ctx.sceneOf(p.a) : names[i % names.length]; if (ctx.sceneOf) { if (!SCENES[p.name]) throw new Error("hellscenes: no place " + p.name); return; } if (i && p.name === parts[i - 1].name) p.name = names[(i + 1) % names.length]; });
  let count = 0;
  parts.forEach((p, i) => {
    const n0 = out.length, last = i === parts.length - 1, sw = P * SWAP;
    // locked to the player from a little before the place comes up until it is gone again: only then does it move at all
    const tA = i ? Math.max(0.02, p.a - P) : 0, tB = last ? tEnd + 30 : p.b + sw + 0.3, X = i ? xOfT(tA) : 0, L = (last ? endX : xOfT(p.b + sw)) - X;
    const up = grp(), hang = grp(), far = grp(), near = grp(), back = grp();   // up: stands in the lake; hang: comes from above
    out.push(T.lockPlayer(Math.max(1, X), back, tB - tA, { modX: 0.95 }), T.lockPlayer(Math.max(1, X), far, tB - tA, { modX: 0.9 }), T.lockPlayer(Math.max(1, X), near, tB - tA, { modX: 0.74 }));
    const W = CH.LAMP, lay = (g, z, C, CL, mod) => { const wrap = gs => { const h = gs && gs.includes("hang"), e = (gs || []).filter(q => q !== "hang"); return { gs: [g, h ? hang : up].concat(e), dy: up0 + (i ? (h ? DROP : -DROP) : 0) }; }, sh = (q, dy) => [q[0], q[1] + dy];
      return { C, CL, W, x0: X - 400, x1: X + 780 + (1 - mod) * L,
        q: (a, b, c, d, ch, zo, gs) => { const w = wrap(gs); quad(sh(a, w.dy), sh(b, w.dy), sh(c, w.dy), sh(d, w.dy), ch, z, zo, w.gs); },
        t: (a, b, c, ch, zo, gs) => { const w = wrap(gs); tri([sh(a, w.dy), sh(b, w.dy), sh(c, w.dy)], ch, z, zo, w.gs); },
        p: (pts, ch, zo, gs) => { const w = wrap(gs), v = pts.map(u => sh(u, w.dy)); let k = 1; for (; k + 2 < v.length; k += 2) quad(v[0], v[k], v[k + 1], v[k + 2], ch, z, zo, w.gs); if (k + 1 < v.length) tri([v[0], v[k], v[k + 1]], ch, z, zo, w.gs); },   // any convex shape
        b: (x, y, w0, h, ch, zo, gs, a) => { const w = wrap(gs); for (let k = 0, m = Math.ceil(w0 / 149); k < m; k++) for (let j = 0, v = Math.ceil(h / 149); j < v; j++) box(x - w0 / 2 + (k + 0.5) * w0 / m, y - h / 2 + (j + 0.5) * h / v + w.dy, w0 / m + (m > 1 ? 1 : 0), h / v + (v > 1 ? 1 : 0), ch, z, zo, Object.assign({ groups: w.gs }, a || {})); },
        bar: (a, b, th, ch, zo, gs) => { const w = wrap(gs), l = Math.hypot(b[0] - a[0], b[1] - a[1]); box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + w.dy, l, th, ch, z, zo, { rot: -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, groups: w.gs }); },
        pivot: (x, y, gs) => { const w = wrap(gs), g2 = grp(); box(x, y + w.dy, 3, 3, C, z, 0, { groups: w.gs.concat(g2) }); return g2; } }; };
    // how high the camera stands in this part: the place is lifted with it, so that a high part doesn't look over its roofs
    const ys = []; for (let t = p.a + 0.3; t < p.b; t += 0.1) ys.push(yAt(xOfT(t))); ys.sort((a, b) => a - b); const up0 = p.lift = Math.round(Math.max(0, Math.min(175, (ys[ys.length >> 2] || 0) - 92)));
    const S = { yAt, lift: up0, K: lay(back, "B5", CH.BACK, CH.BACKLIT, 0.95), F: lay(far, "B4", CH.FAR, CH.FARLIT, 0.9), N: lay(near, "B3", CH.MID, CH.MIDLIT, 0.74), R, rnd, P, T, grp, out, CH, xOfT,
      hot: ctx.sceneOf ? CH.LAMP : CH.MOLT2, X,
      // bars (every 4th beat), and beats, while this place is up
      on: every => beats.filter((t, k) => k % every === 0 && t > tA + (i ? sw * 0.5 : 0) && t < Math.min(tB - 0.2, tEnd - 0.2)), tA, tB };
    BACKS[p.back = BACK[p.name] || "peaks"](S); SCENES[p.name](S); mist(S); const fl = FLOCK[p.name]; if (fl) { flock(S, fl); p.back += " + flock"; }
    // its sky: fades over two beats into the next one
    const air = grp(), ag = grp(); out.push(T.lockPlayer(Math.max(1, X), ag, tB - tA, { modX: 0.96 })); if (i) out.push(T.alpha(-10 - i, air, 0, 0), T.alpha(xOfT(p.a), air, 1, P * 2)); if (!last) out.push(T.alpha(xOfT(p.b), air, 0, P * 2.5));
    AIRS[p.air = AIR[p.name]]({ t: (a, b, c, ch, zo, gs = []) => { const u = v => [v[0], v[1] + up0]; tri([u(a), u(b), u(c)], ch, "B5", zo, [air, ag].concat(gs)); }, q: (a, b, c, d, ch, zo, gs = []) => { const u = v => [v[0], v[1] + up0]; quad(u(a), u(b), u(c), u(d), ch, "B5", zo, [air, ag].concat(gs)); },
      b: (x0, x1, y0, y1, ch, zo) => { const n = Math.ceil((x1 - x0) / 146), m = Math.ceil((y1 - y0) / 146); for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) box(x0 + (k + 0.5) * (x1 - x0) / n, up0 + y0 + (j + 0.5) * (y1 - y0) / m, (x1 - x0) / n + 1, (y1 - y0) / m + 1, ch, "B5", zo, { groups: [air, ag] }); },
      x0: X - 420, x1: X + 800 + 0.04 * L, R, rnd, CH, T, P, out, xOfT, grp, on: S.on, secs: tB - tA, X });
    if (i) { const x = Math.max(2, xOfT(p.a)); out.push(T.move(x, up, 0, DROP, sw, 15), T.move(x, hang, 0, -DROP, sw, 15)); }
    if (!last) { const x = xOfT(p.b); out.push(T.move(x, up, 0, -DROP, sw, 14), T.move(x, hang, 0, DROP, sw, 14)); }
    p.n = out.length - n0; count += p.n;
  });
  notes.push(`places: ${parts.map(p => `${p.a.toFixed(0)} s ${p.name} / ${p.air}${p.lift ? " +" + p.lift : ""} (${p.n})`).join(", ")}; ${count} objects`);
  return { notes, parts };
}

// a swing about a pivot: to one side and back, the first half-swing from the middle
function swing(S, g, pivot, deg, every, phase = 0) { const { T, P, out, xOfT } = S; let k = 0; for (const t of S.on(every)) { const d = k === 0 ? deg / 2 : deg, s = (k + phase) % 2 ? -1 : 1; out.push(T.rotate(xOfT(t), g, d * s, P * every - 0.03, { centre: pivot, ease: 13 })); k++; } }
// places with little going on in the air get a flock of bats going by, every few bars, high or low over the lake
const FLOCK = { graves: 214, forest: 226, cathedral: 244, cave: 214, castle: 244, crystals: 220, stairs: 214, arena: 216, falls: 234, storm: 214, wrecks: 226, islands: 244, city: 244, gate: 236 };
// (never at the height of the play: a dark bat among the spikes reads as one more hazard)
function flock(S, low) { const { N, R, P, T, out, xOfT, grp } = S; S.on(16).slice(0, 4).forEach((t, n) => { const ys = []; for (let k = 2; k < 13; k += 0.5) if (t + k * P < S.tB) ys.push(S.yAt(xOfT(t + k * P))); ys.sort((a, b) => a - b); const y0 = Math.max(low, (ys[Math.floor(ys.length * 0.7)] || 0) + 92 - S.lift), at = xOfT(t + P * 2), left = n % 2, runT = P * 11, g = grp(), w = [grp(), grp()], x0 = N.x0 + 400 + (left ? -330 : 640) + 0.26 * (at - S.X), m = 5;
    for (let i = 0; i < m; i++) { const s = R(1, 1.6), x = x0 + (left ? -1 : 1) * i * R(34, 52), y = y0 + R(-26, 26) + i % 3 * 9; N.q([x - 4 * s, y + 5 * s], [x, y - 9 * s], [x + 4 * s, y + 5 * s], [x, y + 2 * s], N.C, 0, [g]);   // body with two ears; each wing one torn sail, turning about its own middle
      for (const e of [-1, 1]) N.q([x + e * 2 * s, y + 3 * s], [x + e * 13 * s, y + 12 * s], [x + e * 22 * s, y + 1 * s], [x + e * 10 * s, y - 1 * s], N.C, 0, [g, w[e < 0 ? 0 : 1]]); }
    out.push(T.move(at, g, left ? 1180 : -1180, 0, runT, 0)); for (let k = 0; k < 11; k++) { const X = xOfT(t + (2 + k) * P); if (t + (4 + k) * P > S.tB) break; w.forEach((q, e) => out.push(T.move(X + e, q, 0, k % 2 ? 9 : -9, P * 0.92, 13))); out.push(T.move(X + 2, g, 0, k % 4 < 2 ? 11 : -11, P * 0.95, 13)); } }); }
// long torn sheets of mist low over the lake in every place, sliding to and fro behind what stands there
function mist(S) { const { F, R, P, T, out, xOfT, grp } = S, g = [grp(), grp()]; [[F, 58, 300, 0], [F, 104, 380, 1]].forEach(([Q, y, st, k]) => { for (let x = Q.x0; x < Q.x1; x += st * R(0.7, 1.3)) { const w = R(130, 240), h = R(4, 8), Y = y + R(-14, 16); Q.q([x, Y], [x + w * 0.3, Y + h], [x + w, Y + h * 0.4], [x + w * 0.62, Y - h * 0.7], Q.CL, 0, [g[k]]); } });
  S.on(8).forEach((t, n) => g.forEach((q, k) => out.push(T.move(xOfT(t) + 5 + k, q, (n + k) % 2 ? 62 : -62, 0, P * 8 - 0.03, 13)))); }
// an uneven ridge line along a layer's foot
function ridge(S, Q, h0, h1, step, ch, zo) { let h = S.R(h0, h1); for (let x = Q.x0; x < Q.x1; ) { const w = S.R(step * 0.6, step * 1.4), n = S.R(h0, h1); Q.q([x - 1, Y0], [x - 1, h], [x + w, n], [x + w, Y0], ch, zo); x += w; h = n; } }

const SCENES = {
  forge(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(250, 370)) { const w = R(210, 300), h = R(175, 265), y0 = -60, t = R(26, 40), cx = x + R(-15, 15), yt = y0 + h;
      F.q([x - w, y0], [cx - t, yt], [cx + t, yt], [x + w, y0], F.C, 1); F.q([cx - t, yt], [cx - t + 7, yt - 9], [cx + t - 7, yt - 9], [cx + t, yt], F.W, 3);
      let px = cx + (rnd() - 0.5) * t, py = yt - 6; const dir = rnd() < 0.5 ? -1 : 1;
      for (let k = 0; k < 5; k++) { const nx = px + dir * R(8, 34) * (k % 2 ? 1 : 0.35), ny = py - R(24, 40); F.q([px - 3.2 + k * 0.4, py], [px + 3.2 - k * 0.4, py], [nx + 2.8 - k * 0.4, ny - 1], [nx - 2.8 + k * 0.4, ny - 1], F.W, 2); px = nx; py = ny; } }
    const ham = [grp(), grp()]; let i = 0;
    for (let x = N.x0; x < N.x1; x += R(300, 390), i++) { const h1 = R(150, 210), h2 = R(110, 160), B = (dx, y, w, h, ch, zo, g) => N.b(x + dx, y, w, h, ch, zo, g);
      N.q([x - 74, Y0], [x - 66, h1], [x - 44, h1], [x - 34, Y0], N.C, 1); B(-55, h1 + 4, 30, 9, N.CL, 2); N.q([x - 34, Y0], [x - 28, h2], [x - 10, h2], [x - 2, Y0], N.C, 1); B(-19, h2 + 4, 24, 8, N.CL, 2);
      const gh = 170, hg = [ham[i % 2]]; B(34, Y0 + gh / 2, 9, gh, N.C, 1); B(122, Y0 + gh / 2, 9, gh, N.C, 1); B(78, Y0 + gh, 108, 14, N.C, 1);
      B(78, 70, 5, 60, N.C, 0, hg); N.q([x + 58, 60], [x + 98, 60], [x + 92, 34], [x + 64, 34], N.C, 2, hg); B(78, 36, 27, 4, N.CL, 3, hg); B(78, 0, 44, 12, N.CL, 2); N.q([x + 50, Y0], [x + 62, -5], [x + 94, -5], [x + 106, Y0], N.C, 1); }
    S.on(2).forEach((t, n) => { const h = ham[n % 2]; out.push(T.move(xOfT(t) - 4, h, 0, -26, P * 0.16, 14), T.move(xOfT(t + P * 0.6), h, 0, 26, P * 2.6, 13)); }); },

  city(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S, A = [grp(), grp(), grp()]; let k = 0;
    for (let x = F.x0; x < F.x1;) { const w = R(38, 78), h = R(70, 265), kind = rnd(), top = Y0 + h + 60;
      F.b(x + w / 2, (Y0 + top) / 2, w, top - Y0, F.C, 1);
      if (kind < 0.35) F.t([x, top - 1], [x + w, top - 1], [x + w * (rnd() < 0.5 ? 0.1 : 0.9), top + R(24, 60)], F.C, 1);   // a broken roof
      else if (kind < 0.6) { F.b(x + w * 0.5, top + 10, w * 0.55, 22, F.C, 1); F.b(x + w * 0.5, top + 36, 4, 34, F.C, 1); }        // set back, a mast
      const cols = w > 58 ? 3 : 2, g = A[k++ % 3]; for (let r = 0; r < 5; r++) for (let c = 0; c < cols; c++) { const y = top - 20 - r * 26; if (y < 20 || rnd() < 0.45) continue; F.b(x + w * (c + 1) / (cols + 1), y, 6, 11, F.W, 2, [g]); }
      x += w + R(2, 22); }
    S.on(4).forEach((t, n) => { const x = xOfT(t); out.push(T.alpha(x, A[n % 3], 0.12, P * 0.7), T.alpha(x, A[(n + 1) % 3], 1, P * 0.7)); });
    ridge(S, N, -30, 26, 60, N.C, 1);
    for (let x = N.x0 + 120; x < N.x1; x += R(420, 560)) { const h = R(190, 235), jib = R(130, 170), g = grp(), hx = x - jib * 0.72;   // the crane
      N.b(x, (Y0 + h) / 2, 12, h - Y0, N.C, 1); N.bar([x - jib, h], [x + 62, h], 10, N.C, 1); N.bar([x, h + 38], [x - jib + 8, h + 3], 3, N.C, 1); N.bar([x, h + 38], [x + 56, h + 3], 3, N.C, 1); N.b(x, h + 20, 9, 40, N.C, 1); N.b(x + 50, h - 12, 24, 20, N.C, 1); N.b(x - 13, h - 14, 17, 17, N.W, 2);
      const pv = N.pivot(hx, h - 4); N.b(hx, h - 48, 3, 88, N.C, 0, [g]); N.q([hx - 15, h - 118], [hx - 9, h - 92], [hx + 9, h - 92], [hx + 15, h - 118], N.C, 1, [g]); N.b(hx, h - 116, 22, 4, N.CL, 2, [g]); swing(S, g, pv, 22, 4); }
  },

  castle(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const cren = (Q, x, w, y, ch, zo) => { const n = Math.max(2, Math.round(w / 18)); for (let k = 0; k < n; k++) Q.b(x - w / 2 + (k + 0.5) * w / n, y + 5, w / n * 0.55, 11, ch, zo); };
    for (let x = F.x0; x < F.x1; x += R(330, 420)) { const h = R(200, 260), w = R(56, 70);   // a keep with two unlike towers
      F.b(x, (Y0 + h) / 2, w, h - Y0, F.C, 1); cren(F, x, w + 8, h + 4, F.C, 1); F.b(x, h, w + 8, 9, F.C, 1);
      const a = x - R(66, 84), ha = h - R(30, 60), b = x + R(60, 76), hb = h - R(70, 100); F.b(a, (Y0 + ha) / 2, 34, ha - Y0, F.C, 1); F.t([a - 24, ha - 1], [a + 24, ha - 1], [a, ha + R(46, 70)], F.C, 1); F.b(b, (Y0 + hb) / 2, 44, hb - Y0, F.C, 1); cren(F, b, 50, hb, F.C, 1);
      F.b(x + 100 + 50, (Y0 + 70) / 2, 190, 70 - Y0, F.C, 1); cren(F, x + 150, 190, 70, F.C, 1);
      for (const [wx, wy] of [[x - 13, h - 34], [x + 12, h - 62], [a, ha - 26], [b + 4, hb - 30]]) { F.b(wx, wy, 7, 15, F.W, 2); F.t([wx - 3.5, wy + 7], [wx + 3.5, wy + 7], [wx, wy + 13], F.W, 2); } }
    let k = 0; for (let x = N.x0; x < N.x1; x += R(330, 420), k++) { const h = R(120, 150), g = grp();   // the wall, its gate, two banners
      N.b(x - 120, (Y0 + h - 34) / 2, 150, h - 34 - Y0, N.C, 1); cren(N, x - 120, 150, h - 34, N.C, 1); for (const s of [-1, 1]) { N.b(x + s * 38, (Y0 + h) / 2, 28, h - Y0, N.C, 2); cren(N, x + s * 38, 34, h, N.C, 2); } N.b(x, h - 22, 52, 34, N.C, 1);
      for (let q = -1; q <= 1; q++) N.b(x + q * 14, 24, 4, 92, N.CL, 0, [g]); for (let q = 0; q < 3; q++) N.b(x, -4 + q * 28, 46, 4, N.CL, 0, [g]);
      S.on(8).forEach((t, n) => { out.push(T.move(xOfT(t), g, 0, n % 2 ? -52 : 52, n % 2 ? P * 0.7 : P * 5, n % 2 ? 14 : 13)); });
      for (const dx of [-160, -96]) { const bn = grp(), bx = x + dx + R(-8, 8), pv = N.pivot(bx, h - 40); N.q([bx - 10, h - 44], [bx + 10, h - 44], [bx + 9, h - 96], [bx - 9, h - 96], N.CL, 3, [bn]); N.t([bx - 9, h - 95], [bx, h - 95], [bx - 7, h - 112], N.CL, 3, [bn]); N.t([bx, h - 95], [bx + 9, h - 95], [bx + 7, h - 112], N.CL, 3, [bn]); swing(S, bn, pv, dx < -120 ? 13 : 9, 4, k); } } },

  cages(S) { const { F, N, R, rnd, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(64, 130)) { const h = R(60, 250), w = R(26, 52), l = R(-20, 20); F.q([x - w, Y0], [x + l - 5, h], [x + l + 4, h - 7], [x + w, Y0], F.C, 1); if (h > 150) F.q([x + l - 5, h], [x + l + 4, h - 7], [x + l + 11, h - 66], [x + l + 3, h - 50], F.CL, 2); }
    let k = 0; for (let x = N.x0 + 60; x < N.x1; x += R(165, 270), k++) { const y = R(165, 262), g = grp(), w = R(20, 27), h = w * 2.1, top = 640, H = ["hang", g];   // a cage: roof, floor, bars, somebody's lamp in it
      const pv = N.pivot(x, top, ["hang"]); N.b(x, (top + y + h / 2 + 10) / 2, 4, top - y - h / 2 - 10, N.C, 0, H); for (let c = 0; c < 9; c++) N.b(x, y + h / 2 + 24 + c * 26, 9, 12, N.C, 1, H);
      N.q([x - w, y + h / 2], [x - 4, y + h / 2 + 14], [x + 4, y + h / 2 + 14], [x + w, y + h / 2], N.C, 1, H); N.b(x, y - h / 2, w * 2, 7, N.C, 1, H); for (let q = 0; q < 5; q++) N.b(x - w + 2 + q * (2 * w - 4) / 4, y, 3.4, h, N.C, 1, H);
      N.q([x - 8, y - h / 2 + 3], [x - 5, y - h / 2 + 24], [x + 6, y - h / 2 + 24], [x + 9, y - h / 2 + 3], N.W, 0, H); swing(S, g, pv, R(5, 9), 4, k); }
    ridge(S, N, -40, 22, 70, N.C, 1); },

  cave(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const tooth = (Q, x, w, y0, y1, ch, zo, gs) => { const l = R(-10, 10), m = (y0 * 0.45 + y1 * 0.55); Q.q([x - w, y0], [x - w * 0.42 + l, m], [x + w * 0.42 + l, m], [x + w, y0], ch, zo, gs); Q.t([x - w * 0.42 + l, m], [x + w * 0.42 + l, m], [x + l * 1.5, y1], ch, zo, gs); };
    F.b((F.x0 + F.x1) / 2, 470, F.x1 - F.x0, 210, F.C, 0, ["hang"]); for (let x = F.x0; x < F.x1; x += R(40, 88)) tooth(F, x, R(24, 46), 372, R(215, 335), F.C, 1, ["hang"]);
    for (let x = F.x0; x < F.x1; x += R(110, 200)) tooth(F, x, R(36, 60), Y0, R(60, 150), F.C, 1);
    N.b((N.x0 + N.x1) / 2, 520, N.x1 - N.x0, 180, N.C, 0, ["hang"]); for (let x = N.x0; x < N.x1; x += R(90, 190)) tooth(N, x, R(30, 58), 438, R(270, 370), N.C, 1, ["hang"]);
    for (let x = N.x0; x < N.x1; x += R(170, 280)) { tooth(N, x, R(34, 56), Y0, R(40, 105), N.C, 1);   // and crystals leaning out beside it
      const cx = x + R(56, 80), n = 3; for (let k = 0; k < n; k++) { const a = (k - 1) * 0.42 + R(-0.1, 0.1), l = R(50, 96) * (k === 1 ? 1.15 : 0.8), w = 8, ux = Math.sin(a), uy = Math.cos(a), px = uy * w, py = -ux * w, bx = cx + (k - 1) * 9, by = -34;
        N.q([bx - px, by - py], [bx - px + ux * l, by - py + uy * l], [bx + px + ux * l * 0.92, by + py + uy * l * 0.92], [bx + px, by + py], k === 1 ? N.CL : N.C, 2 + k); N.t([bx - px + ux * l, by - py + uy * l], [bx + px + ux * l * 0.92, by + py + uy * l * 0.92], [bx + ux * (l + 16), by + uy * (l + 16)], k === 1 ? N.CL : N.C, 2 + k); } }
    for (let x = F.x0 + 260; x < F.x1; x += R(420, 520)) fall(S, F, x, 380, R(20, 28), ["hang"]); },

  serpent(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(120, 210)) { const h = R(50, 170), w = R(50, 95), l = R(-30, 30); F.q([x - w, Y0], [x + l - 16, h - R(6, 22)], [x + l + 12, h], [x + w, Y0], F.C, 1); F.q([x + l + 12, h], [x + l + 2, h - 4], [x + w * 0.45, Y0 + 40], [x + w, Y0], F.CL, 2); }
    // the serpent: humps of its body in and out of the lake, fins along the back, the head reared up; it swims against the play
    const g = grp(), x0 = N.x0 + 560 + (N.x1 - N.x0 - 1180) * 0.45, humps = [[0, 66, 118], [205, 84, 98], [410, 72, 82], [600, 54, 60]];
    for (const [dx, r, h] of humps) { const n = 9, pt = (k, d) => { const a = Math.PI * (1 - k / n); return [x0 + dx + Math.cos(a) * (r + d), -34 + Math.sin(a) * (h + d)]; };
      for (let k = 0; k < n; k++) { N.q(pt(k, -15), pt(k, 15), pt(k + 1, 15), pt(k + 1, -15), N.C, 2, [g]); if (k > 0 && k < n - 1) { const a = pt(k, 13), b = pt(k + 1, 13), m = pt(k + 0.9, 34); N.t(a, b, m, N.CL, 1, [g]); } } }
    { const sx = x0 - 118, nk = [[sx + 8, -60, 17], [sx - 14, 30, 16], [sx - 22, 96, 14], [sx - 6, 150, 13], [sx - 22, 182, 14]]; for (let k = 0; k + 1 < nk.length; k++) { const [ax, ay, aw] = nk[k], [bx, by, bw] = nk[k + 1]; N.q([ax - aw, ay], [bx - bw, by], [bx + bw, by], [ax + aw, ay], N.C, 2, [g]); if (k) N.t([ax + aw - 2, ay], [bx + bw - 2, by], [(ax + bx) / 2 + aw + 16, (ay + by) / 2 + 12], N.CL, 1, [g]); }
      const hx = sx - 26, hy = 190; N.q([hx + 20, hy - 14], [hx + 24, hy + 14], [hx - 20, hy + 16], [hx - 26, hy - 4], N.C, 3, [g]); N.q([hx - 18, hy + 15], [hx - 25, hy - 3], [hx - 74, hy - 6], [hx - 70, hy + 4], N.C, 3, [g]); N.q([hx + 6, hy - 13], [hx - 24, hy - 10], [hx - 64, hy - 28], [hx - 58, hy - 33], N.C, 3, [g]);
      N.t([hx + 22, hy + 12], [hx + 2, hy + 15], [hx + 50, hy + 44], N.C, 3, [g]); N.q([hx - 16, hy + 8], [hx - 4, hy + 9], [hx - 6, hy + 3], [hx - 14, hy + 2], CHOT(S), 5, [g]); }
    S.on(4).forEach((t, n) => { out.push(T.move(xOfT(t), g, 0, n % 2 ? -24 : 24, P * 4 - 0.03, 13), T.move(xOfT(t) + 1, g, 26, 0, P * 4 - 0.03, 0)); });
    ridge(S, N, -46, -4, 80, N.C, 1); },

  skulls(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S, jaw = [grp(), grp()]; let k = 0;
    for (let x = F.x0 + 40; x < F.x1; x += R(290, 370), k++) { const s = R(0.92, 1.2), y = R(48, 72), g = [jaw[k % 2]], p = (a, b) => [x + a * s, y + b * s], C = F.C, h = CHOT(S);
      F.q(p(-70, 20), p(-58, 92), p(-8, 118), p(0, 20), C, 1); F.q(p(0, 20), p(-8, 118), p(46, 104), p(72, 40), C, 1); F.q(p(-70, 21), p(72, 41), p(58, -12), p(-56, -16), C, 1);     // the cranium, a little askew
      F.q(p(-56, 86), p(-80, 104), p(-112, 160), p(-66, 116), C, 1); F.t(p(-112, 159), p(-80, 104), p(-100, 196), C, 1); F.q(p(44, 100), p(70, 78), p(104, 128), p(76, 118), C, 1); F.t(p(76, 118), p(104, 127), p(112, 172), C, 1);       // horns
      F.q(p(-48, 44), p(-18, 34), p(-20, 14), p(-42, 20), h, 3); F.q(p(16, 34), p(48, 48), p(44, 24), p(20, 14), h, 3); F.t(p(-7, 8), p(7, 9), p(1, 25), h, 3);
      for (let q = 0; q < 6; q++) F.q(p(-44 + q * 16, -12), p(-32 + q * 16, -12), p(-34 + q * 16, -30), p(-42 + q * 16, -30), C, 2);
      F.q(p(-52, -36), p(-46, -34), p(-38, -72), p(-44, -78), C, 1, g); F.q(p(56, -32), p(48, -34), p(36, -72), p(44, -78), C, 1, g); F.q(p(-48, -44), p(50, -42), p(36, -80), p(-40, -80), C, 1, g); F.b(x + 2 * s, y - 38 * s, 84 * s, 7, h, 0, g); F.b(x, y - 110, 130 * s, 130, C, 0); }
    S.on(4).forEach((t, n) => { const j = jaw[n % 2], x = xOfT(t); out.push(T.move(x, j, 0, -15, P * 0.35, 14), T.move(xOfT(t + P * 1.2), j, 0, 15, P * 2.4, 13)); });
    for (let x = N.x0; x < N.x1; x += R(380, 520)) { const m = 4 + Math.floor(rnd() * 2); for (let q = 0; q < m; q++) rib(S, N, x + q * 38, R(112, 128) - Math.abs(q - 1.6) * 20, q % 2 ? N.C : N.CL); }
    ridge(S, N, -48, 2, 80, N.C, 3); },

  falls(S) { const { F, N, R, rnd, grp } = S;
    let h = R(120, 200); for (let x = F.x0; x < F.x1;) { const w = R(90, 190), n = R(80, 250); F.q([x, Y0], [x + 8, n], [x + w - 10, n - R(0, 10)], [x + w, Y0], F.C, 1); F.q([x + 8, n], [x + w - 10, n - 6], [x + w - 16, n - 14], [x + 14, n - 9], F.CL, 2); x += w - 6; h = n; }
    for (let x = N.x0; x < N.x1; x += R(330, 450)) { const w = R(150, 200), t = R(130, 178), f = R(30, 44), fx = x + R(-20, 20), l = x - w / 2, r = x + w / 2;   // a cliff split by its fall: stepped shoulders, layers of rock, the right faces lit
      N.p([[l - 40, Y0], [l - 30, t * 0.34], [l - 12, t * 0.42], [l - 6, t * 0.8], [l + 14, t], [fx - f / 2 + 2, t + 8], [fx - f / 2 + 2, Y0]], N.C, 2); N.p([[fx + f / 2 - 2, Y0], [fx + f / 2 - 2, t + 14], [r - 22, t + 26], [r - 4, t * 0.92], [r + 4, t * 0.5], [r + 24, t * 0.38], [r + 34, Y0]], N.C, 2);
      N.q([l + 14, t], [fx - f / 2 + 2, t + 8], [fx - f / 2 + 2, t + 2], [l + 12, t - 7], N.CL, 3); N.q([r - 22, t + 26], [r - 4, t * 0.92], [r - 12, t * 0.84], [r - 27, t + 17], N.CL, 3); N.q([r - 4, t * 0.92], [r + 4, t * 0.5], [r - 5, t * 0.48], [r - 12, t * 0.84], N.CL, 3); N.q([r + 24, t * 0.38], [r + 34, Y0], [r + 22, Y0], [r + 14, t * 0.35], N.CL, 3); N.q([fx - f / 2 - 9, t - 2], [fx - f / 2 + 2, t + 2], [fx - f / 2 + 2, Y0], [fx - f / 2 - 13, Y0], N.CL, 3);
      for (const [u, v, q] of [[-0.86, 0.62, 0.3], [-0.6, 0.26, 0.36], [0.46, 0.64, 0.34], [0.62, 0.2, 0.4]]) { const y = t * v, a = x + u * w / 2, b = a + q * w / 2; N.q([a, y], [b, y + R(3, 8)], [b - 5, y - 2], [a + 7, y - 6], N.CL, 3); }
      fall(S, N, fx, t - 6, f); } },

  oilfield(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S, fl = [grp(), grp()]; let k = 0;
    ridge(S, F, -20, 40, 90, F.C, 0);
    for (let x = F.x0; x < F.x1; x += R(105, 200), k++) { const h = R(150, 245), w = h * 0.17, at = y => w * (1 - 0.8 * (y - Y0) / (h - Y0));   // a derrick: two legs, braces, a flare
      F.bar([x - w, Y0], [x - w * 0.2, h], 6, F.C, 1); F.bar([x + w, Y0], [x + w * 0.2, h], 6, F.C, 1); F.b(x, h + 3, w * 0.9, 8, F.C, 1);
      for (let q = 0; q < 4; q++) { const a = Y0 + (h - Y0) * (0.3 + q * 0.17), b = a + (h - Y0) * 0.17; F.bar([x - at(a), a], [x + at(b), b], 3.4, F.C, 1); F.bar([x + at(a), a], [x - at(b), b], 3.4, F.C, 1); }
      if (k % 2) { F.t([x - 8, h + 6], [x + 7, h + 6], [x + 14, h + 44], F.W, 2, [fl[(k >> 1) % 2]]); F.t([x - 6, h + 6], [x + 3, h + 6], [x - 5, h + 30], F.W, 2, [fl[(k >> 1) % 2]]); } }
    S.on(1).forEach((t, n) => { const g = fl[n % 2]; out.push(T.move(xOfT(t), g, 0, -13, P * 0.3, 0), T.move(xOfT(t + P * 0.35), g, 0, 13, P * 0.6, 0)); });
    let i = 0; for (let x = N.x0; x < N.x1; x += R(270, 350), i++) { const g = grp(), y = R(62, 84), pv = N.pivot(x, y);   // a pump: post, beam with its horse head, the crank block
      N.q([x - 26, Y0], [x - 4, y + 4], [x + 4, y + 4], [x + 26, Y0], N.C, 1); N.bar([x - 74, y + 6], [x + 72, y + 6], 13, N.C, 2, [g]); N.q([x - 72, y + 24], [x - 92, y + 6], [x - 88, y - 26], [x - 70, y - 10], N.C, 2, [g]); N.q([x + 54, y + 14], [x + 82, y + 14], [x + 84, y - 22], [x + 58, y - 22], N.C, 2, [g]); N.bar([x - 60, y + 11], [x + 46, y + 11], 3, N.CL, 3, [g]); N.b(x + 71, y - 20, 22, 4, N.CL, 3, [g]);
      N.b(x - 82, (Y0 + y) / 2 - 30, 3, y - Y0 - 40, N.C, 1); N.b(x + 4, -36, 170, 30, N.C, 1); N.b(x + 44, 4, 44, 60, N.C, 1); swing(S, g, pv, 26, 2, i); } },

  viaduct(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(100, 190)) { const h = R(110, 270), w = R(90, 150), l = R(-24, 24); F.q([x - w, Y0], [x + l - 6, h], [x + l + 10, h - 12], [x + w, Y0], F.C, 1); F.q([x + l - 6, h], [x + l + 10, h - 12], [x + l + 22, h - 60], [x + l - 14, h - 44], F.CL, 2); }
    const deck = 118, SP = 132; let k = 0; for (let x = N.x0; x < N.x1 + SP; x += SP, k++) { const w = 17;   // piers, pointed arches between them, the deck and its rail
      N.q([x - w - 5, Y0], [x - w + 2, deck - 40], [x + w - 2, deck - 40], [x + w + 5, Y0], N.C, 1); for (const s of [-1, 1]) { N.q([x + s * (w - 3), deck - 42], [x + s * (w - 3), deck], [x + s * 34, deck], [x + s * 34, deck - 17], N.C, 1); N.q([x + s * 33, deck - 17], [x + s * 33, deck], [x + s * (SP / 2 + 1), deck], [x + s * (SP / 2 + 1), deck - 7], N.C, 1); }
      N.b(x + SP / 2, deck + 4, SP + 1, 13, N.C, 1); N.b(x + SP / 2, deck + 9.5, SP + 1, 3, N.CL, 2); if (k % 3 === 1) { N.b(x, deck + 34, 4, 52, N.C, 1); N.b(x + 9, deck + 58, 20, 5, N.C, 1); N.b(x + 15, deck + 51, 9, 8, N.CL, 2); } }
    // the trains: one every 8 beats from the right, at a steady run, the wagons heaped with molten ore
    const DX = 1500, runT = P * 14; S.on(8).forEach((t, n) => { const g = grp(), at = xOfT(t), y = deck + 11, base = N.x0 + 1160 + 0.26 * (at - S.X);   // starts just past the right edge, wherever the layer has slid to
      if (n > 5) return; for (let q = 0; q < 5; q++) { const x = base + q * 58; if (q === 0) { N.q([x - 26, y + 3], [x - 22, y + 24], [x + 22, y + 34], [x + 24, y + 3], N.C, 1, [g]); N.b(x - 12, y + 32, 9, 20, N.C, 1, [g]); N.b(x + 12, y + 24, 13, 9, CHOT(S), 2, [g]); }
        else { N.q([x - 20, y + 3], [x - 25, y + 22], [x + 25, y + 22], [x + 20, y + 3], N.C, 1, [g]); N.q([x - 22, y + 21], [x - 8, y + 31], [x + 10, y + 29], [x + 22, y + 21], CHOT(S), 0, [g]); } N.b(x + 29, y + 7, 12, 3, N.C, 0, [g]); }
      out.push(T.move(at, g, -DX, 0, runT, 0)); }); },

  cathedral(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const lancet = (Q, x, y, w, h, ch, zo) => { Q.b(x, y + h / 2, w, h, ch, zo); Q.t([x - w / 2, y + h - 0.5], [x + w / 2, y + h - 0.5], [x, y + h + w * 1.1], ch, zo); };
    for (let x = F.x0 + 60; x < F.x1; x += R(330, 410)) { const h = R(130, 160);   // nave, one tall spire and one broken one
      F.b(x + 60, (Y0 + h - 20) / 2, 170, h - 20 - Y0, F.C, 1); F.t([x - 26, h - 21], [x + 146, h - 21], [x + 66, h + 40], F.C, 1); F.b(x - 40, (Y0 + h + 40) / 2, 46, h + 40 - Y0, F.C, 1); F.t([x - 66, h + 39], [x - 14, h + 39], [x - 38, h + 150], F.C, 1); F.b(x + 160, (Y0 + h) / 2, 36, h - Y0, F.C, 1); F.t([x + 142, h - 1], [x + 178, h - 1], [x + 148, h + 38], F.C, 1);
      for (let q = 0; q < 5; q++) lancet(F, x + 2 + q * 29, 44, 10, h - 92 + (q === 2 ? 16 : 0), F.W, 2); lancet(F, x - 40, h - 12, 11, 26, F.W, 2); lancet(F, x + 160, h - 52, 9, 22, F.W, 2); }
    let k = 0; const top = 214; for (let x = N.x0; x < N.x1; x += 176, k++) { const w = 12;   // the colonnade before it, a bell in most of its arches
      N.b(x, (Y0 + top - 60) / 2, w * 2, top - 60 - Y0, N.C, 1); N.b(x, top - 64, w * 2 + 12, 8, N.CL, 2); N.b(x, -30, w * 2 + 14, 40, N.C, 1);
      for (const s of [-1, 1]) { N.q([x + s * (w - 6), top - 60], [x + s * (w - 6), top + 12], [x + s * 50, top + 12], [x + s * 44, top - 14], N.C, 1); N.q([x + s * 44, top - 14], [x + s * 49, top + 12], [x + s * 89, top + 12], [x + s * 89, top + 4], N.C, 1); } N.b(x + 88, top + 22, 177, 22, N.C, 1);
      if (rnd() < 0.72) { const g = grp(), bx = x + 88, by = top + 6, d = R(24, 46), s = R(0.85, 1.15), pv = N.pivot(bx, by); N.b(bx, by - d / 2, 4, d, N.C, 0, [g]); const y = by - d; N.q([bx - 9 * s, y], [bx + 9 * s, y], [bx + 15 * s, y - 24 * s], [bx - 15 * s, y - 24 * s], N.CL, 3, [g]); N.q([bx - 15 * s, y - 23 * s], [bx + 15 * s, y - 23 * s], [bx + 23 * s, y - 38 * s], [bx - 23 * s, y - 38 * s], N.CL, 3, [g]); N.b(bx, y - 42 * s, 9, 10, N.C, 2, [g]); swing(S, g, pv, 34, 2, k); } } },

  gate(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S, dr = [grp(), grp()];
    for (let x = F.x0 + 90; x < F.x1; x += R(430, 520)) { const h = R(168, 190), s = 74, C = F.C;   // two pylons leaning in, a lintel like a brow, a horn on each side
      F.q([x - s - 34, Y0], [x - s - 14, h], [x - s + 26, h - 6], [x - s + 30, Y0], C, 2); F.q([x + s - 30, Y0], [x + s - 24, h - 2], [x + s + 20, h - 14], [x + s + 40, Y0], C, 2);
      F.q([x - s + 22, Y0], [x - s + 18, h - 8], [x - s + 26, h - 8], [x - s + 30, Y0], F.CL, 3); F.q([x + s + 28, Y0], [x + s + 10, h - 14], [x + s + 20, h - 14], [x + s + 40, Y0], F.CL, 3);
      F.p([[x - s - 30, h - 10], [x - s - 36, h + 18], [x - 6, h + 40], [x + s + 38, h + 10], [x + s + 28, h - 22]], C, 4); F.q([x - s - 34, h + 11], [x - s - 36, h + 18], [x - 6, h + 40], [x - 4, h + 32], F.CL, 5);
      F.q([x - s - 32, h + 14], [x - s - 6, h + 24], [x - s - 34, h + 66], [x - s - 58, h + 58], C, 3); F.t([x - s - 58, h + 57], [x - s - 34, h + 66], [x - s - 46, h + 108], C, 3); F.q([x + s + 2, h + 18], [x + s + 34, h + 8], [x + s + 64, h + 40], [x + s + 44, h + 54], C, 3); F.t([x + s + 44, h + 54], [x + s + 64, h + 40], [x + s + 76, h + 92], C, 3);
      F.b(x, (Y0 + h - 30) / 2, 96, h - 30 - Y0, F.W, 0);   // the light behind the doors
      for (const d of [-1, 1]) { const g = [dr[d < 0 ? 0 : 1]], e = x + d * 27; F.b(e, (Y0 + h - 8) / 2, 54, h - 8 - Y0, C, 1, g); F.b(x + d * 3, (Y0 + h - 8) / 2, 3, h - 8 - Y0, F.CL, 1.5, g); for (const y of [44, 92, 140]) F.b(e + d * 2, y, 38, 5, F.CL, 1.5, g); } }
    S.on(4).forEach((t, n) => { const w = n % 2 ? -13 : 13; out.push(T.move(xOfT(t), dr[1], w, 0, n % 2 ? P * 3.4 : P * 0.7, n % 2 ? 13 : 14), T.move(xOfT(t), dr[0], -w, 0, n % 2 ? P * 3.4 : P * 0.7, n % 2 ? 13 : 14)); });
    ridge(S, N, -30, 24, 70, N.C, 1); let px = N.x0; for (let x = N.x0 + 70; x < N.x1; x += R(210, 300)) { const h = R(96, 176), w = R(13, 19);   // broken posts, a heavy chain slung from one to the next
      N.q([x - w, Y0], [x - w * 0.7, h], [x + w * 0.5, h + R(8, 20)], [x + w, Y0], N.C, 2); N.q([x + w * 0.4, Y0], [x + w * 0.1, h + 4], [x + w * 0.5, h + 8], [x + w, Y0], N.CL, 3);
      if (px > N.x0) { const m = 14, d = x - px; for (let k = 0; k < m; k++) { const f = u => [px + d * u, 88 - 150 * u * (1 - u)]; N.bar(f((k - 0.05) / m), f((k + 1.05) / m), k % 2 ? 4 : 9, N.C, 1); } } px = x; } },

  forest(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    // a bare tree: a bent trunk, forks that fork again; limbs are tapered quads
    const tree = (Q, x, h, w, gs, em) => { const limb = (a, b, wa, wb, zo, g) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; Q.q([a[0] - nx * wa, a[1] - ny * wa], [b[0] - nx * wb, b[1] - ny * wb], [b[0] + nx * wb, b[1] + ny * wb], [a[0] + nx * wa, a[1] + ny * wa], Q.C, zo, g); };
      const l = R(-22, 22), m = [x + l * 0.5, Y0 + (h - Y0) * 0.45], k = [x + l, Y0 + (h - Y0) * 0.68]; limb([x, Y0], m, w * 1.35, w, 2); limb(m, k, w, w * 0.72, 2); if (em) Q.q([x + w * 0.2, Y0 + (h - Y0) * 0.2], [m[0] - 2, m[1] - 8], [m[0] + 3, m[1] - 14], [x + w * 0.6, Y0 + (h - Y0) * 0.22], Q.W, 3);
      for (const s of [-1, 1]) { const a = R(0.5, 0.95) * s, L = (h - k[1]) * R(0.7, 0.95), e = [k[0] + Math.sin(a) * L, k[1] + Math.cos(a) * L]; limb(k, e, w * 0.62, w * 0.34, 2, gs);
        for (const q of [-0.55, 0.45]) { const b = a + q, L2 = L * R(0.5, 0.75), z = [e[0] + Math.sin(b) * L2, e[1] + Math.cos(b) * L2]; limb([e[0] - Math.sin(a) * 3, e[1] - Math.cos(a) * 3], z, w * 0.36, 1, 2, gs); } }
      const f = [m[0], m[1] + 6], b = R(0.8, 1.15) * (rnd() < 0.5 ? -1 : 1), L3 = R(34, 60); limb(f, [f[0] + Math.sin(b) * L3, f[1] + Math.cos(b) * L3], w * 0.5, 1.2, 1); return k; };
    for (let x = F.x0; x < F.x1; x += R(66, 130)) tree(F, x, R(150, 270), R(5, 9)); ridge(S, F, -16, 34, 80, F.C, 1);
    let i = 0; for (let x = N.x0 + 40; x < N.x1; x += R(210, 320), i++) { const g = grp(), k = tree(N, x, R(215, 290), R(11, 16), [g], true), pv = N.pivot(k[0], k[1]); swing(S, g, pv, 5, 4, i); } ridge(S, N, -44, 10, 70, N.C, 3); },

  islands(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const rock = (Q, x, y, w, d, g, lit) => { const gs = [g], a = [x - w, y], b = [x - w * 0.72, y + 9], c = [x + w * 0.66, y + 11], e = [x + w, y + 1], n = 4, un = [[x + w * 0.62, y - d * 0.42], [x + w * 0.2, y - d], [x - w * 0.18, y - d * 0.62], [x - w * 0.6, y - d * 0.5]];
      Q.p([a, b, c, e, un[0], un[1], un[2], un[3]], Q.C, 2, gs); Q.q(b, c, [x + w * 0.6, y + 5], [x - w * 0.66, y + 4], Q.CL, 3, gs); Q.q(e, un[0], un[1], [x + w * 0.34, y - d * 0.36], Q.CL, 3, gs);
      for (let k = 0; k < n; k++) { const rx = x - w * 0.6 + k * w * 0.36 + R(-6, 6), l = R(16, 44); Q.t([rx - 2.5, y - d * 0.36], [rx + 2.5, y - d * 0.36], [rx + R(-7, 7), y - d * 0.5 - l], Q.C, 1, gs); }
      if (lit) { const lx = x - w * 0.34; Q.q([lx - 5, y + 9], [lx + 7, y + 9], [lx + 3, y - d * 0.6 - 30], [lx - 1, y - d * 0.6 - 46], Q.W, 4, gs); } };
    const bob = (g, a, ev, k) => S.on(ev).forEach((t, n) => out.push(T.move(xOfT(t), g, 0, (n + k) % 2 ? -a : a, P * ev - 0.03, 13)));
    let k = 0; for (let x = F.x0 + 30; x < F.x1; x += R(150, 230), k++) { const g = grp(), y = R(96, 250), w = R(34, 62); rock(F, x, y, w, R(40, 74), g, k % 3 === 0); bob(g, R(7, 12), 4, k); if (rnd() < 0.55) { F.b(x - w * 0.2, y + 26, 12, 40, F.C, 2, [g]); F.t([x - w * 0.2 - 10, y + 45], [x - w * 0.2 + 10, y + 45], [x - w * 0.2 + 2, y + 68], F.C, 2, [g]); F.b(x - w * 0.2, y + 34, 4, 9, F.W, 3, [g]); } }
    for (let x = N.x0 + 80; x < N.x1; x += R(330, 460), k++) { const g = grp(), y = R(150, 215), w = R(78, 112); rock(N, x, y, w, R(70, 104), g, true); bob(g, R(11, 16), 8, k); N.q([x + w * 0.2, y + 8], [x + w * 0.26, y + 52], [x + w * 0.4, y + 40], [x + w * 0.46, y + 8], N.C, 2, [g]); N.q([x + w * 0.02, y + 8], [x + w * 0.06, y + 26], [x + w * 0.16, y + 30], [x + w * 0.2, y + 8], N.C, 2, [g]); }
    ridge(S, N, -60, -8, 90, N.C, 1); },

  wrecks(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const ship = (Q, x, y, s, g, d) => { const gs = [g], p = (a, b) => [x + a * s * d, y + b * s];
      Q.p([p(-96, 34), p(-70, -40), p(58, -44), p(88, 6), p(112, 42), p(40, 16), p(-40, 12)], Q.C, 2, gs); Q.q(p(-96, 34), p(-92, 25), p(-40, 4), p(-40, 12), Q.CL, 3, gs); Q.q(p(-40, 12), p(-40, 4), p(40, 8), p(40, 16), Q.CL, 3, gs); Q.q(p(40, 16), p(40, 8), p(98, 24), p(112, 42), Q.CL, 3, gs); Q.q(p(-96, 34), p(-98, 60), p(-62, 48), p(-56, 16), Q.C, 2, gs); for (const u of [-84, -72]) Q.b(p(u, 40)[0], p(u, 40)[1], 6 * s, 7 * s, Q.W, 4, gs);
      for (const [mx, h, tl] of [[-28, 168, 6], [36, 118, -10]]) { Q.q(p(mx - 4, 8), p(mx + tl - 2, h), p(mx + tl + 2, h), p(mx + 4, 8), Q.C, 1, gs); const y1 = h - 22, y0 = h * 0.42; Q.bar(p(mx - 40 + tl, y1), p(mx + 40 + tl, y1 + 5), 4 * s, Q.C, 1, gs);   // yard and a torn sail
        Q.q(p(mx - 36 + tl, y1), p(mx + 4 + tl, y1 + 2), p(mx + 10, y0 + 18), p(mx - 30, y0), Q.CL, 0, gs); Q.t(p(mx + 4 + tl, y1 + 2), p(mx + 36 + tl, y1 + 4), p(mx + 10, y0 + 18), Q.CL, 0, gs); Q.t(p(mx + 36 + tl, y1 + 4), p(mx + 20, y0 + 40), p(mx + 32, y0 + 14), Q.CL, 0, gs); }
      Q.bar(p(100, 34), p(146, 66), 4 * s, Q.C, 1, gs); Q.bar(p(-22, 160), p(-88, 56), 1.8, Q.C, 1, gs); Q.bar(p(26, 112), p(128, 54), 1.8, Q.C, 1, gs); };
    let k = 0; for (let x = F.x0 + 60; x < F.x1; x += R(290, 400), k++) { const g = grp(), pv = F.pivot(x, 20); ship(F, x, 74, R(0.72, 0.95), g, rnd() < 0.5 ? 1 : -1); swing(S, g, pv, R(5, 9), 4, k); } ridge(S, F, 6, 36, 90, F.C, 3);
    for (let x = N.x0 + 160; x < N.x1; x += R(560, 700), k++) { const g = grp(), pv = N.pivot(x, 0); ship(N, x, 62, 1.15, g, k % 2 ? 1 : -1); swing(S, g, pv, 7, 8, k); }
    for (let x = N.x0; x < N.x1; x += R(90, 190)) { const h = R(20, 92), l = R(-34, 34); N.q([x - 7, Y0], [x + l - 4, h], [x + l + 3, h + R(6, 14)], [x + 7, Y0], N.C, 3); } ridge(S, N, -40, 0, 80, N.C, 4); },

  colossus(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S; let k = 0; const arms = [grp(), grp()];
    for (let x = F.x0 + 90; x < F.x1; x += R(330, 410), k++) { const s = R(0.8, 1.16), d = rnd() < 0.4 ? -1 : 1, g = [arms[k % 2]], y = 20, p = (a, b) => [x + a * s * d, y + b * s], C = F.C;   // a king from the waist up: chest, cloak, helm with a broken crown
      F.p([p(-58, -140), p(-66, 62), p(-46, 118), p(-8, 130), p(40, 122), p(66, 88), p(62, -140)], C, 2); F.q(p(40, 121), p(66, 88), p(62, -140), p(48, -140), F.CL, 3); F.q(p(-20, 124), p(-16, 150), p(18, 150), p(20, 124), C, 2);
      F.p([p(-26, 146), p(-30, 186), p(-12, 204), p(16, 204), p(30, 184), p(24, 144), p(2, 134)], C, 3); for (const [a, h] of [[-26, 30], [-9, 18], [8, 36], [22, 20]]) F.t(p(a - 7, 196), p(a + 8, 196), p(a + (a < 0 ? -4 : 5), 200 + h), C, 3); F.q(p(17, 203), p(30, 184), p(24, 144), p(18, 142), F.CL, 4);
      F.q(p(-19, 176), p(-4, 170), p(-5, 164), p(-17, 168), F.W, 4); F.q(p(4, 170), p(16, 176), p(14, 168), p(5, 164), F.W, 4); F.p([p(-40, 100), p(-6, 60), p(34, 96), p(30, 84), p(-6, 44), p(-40, 86)], F.CL, 3);
      F.q(p(-62, 116), p(-84, 96), p(-88, 26), p(-62, 20), C, 3); F.q(p(-88, 30), p(-62, 24), p(-30, -6), p(-48, -24), C, 4);   // one arm folded on a sword
      F.q(p(54, 112), p(78, 104), p(96, 52), p(74, 44), C, 3, g); F.q(p(74, 60), p(96, 54), p(110, 122), p(94, 126), C, 3, g); F.bar(p(100, 40), p(104, 214), 7 * s, C, 2, g); F.q(p(74, 206), p(76, 244), p(134, 240), p(136, 202), C, 4, g); F.q(p(124, 203), p(122, 241), p(134, 240), p(136, 202), F.CL, 5, g); }
    S.on(8).forEach((t, n) => { const g = arms[n % 2]; out.push(T.move(xOfT(t), g, 0, 24, P * 4, 13), T.move(xOfT(t + P * 7.6) - 2, g, 0, -24, P * 0.4, 14)); });
    ridge(S, F, 0, 40, 70, F.C, 5); for (let x = N.x0; x < N.x1; x += R(170, 290)) { const h = R(60, 150), w = R(16, 26), b = R(-8, 8); N.q([x - w, Y0], [x - w + 3 + b, h], [x + w - 4 + b, h - R(8, 26)], [x + w, Y0], N.C, 2); N.q([x + w - 7, Y0], [x + w - 11 + b, h - 26], [x + w - 5 + b, h - 26], [x + w, Y0], N.CL, 3); N.b(x + b * 0.6, h * 0.55, w * 2 + 9, 8, N.C, 3); } ridge(S, N, -40, 14, 80, N.C, 4); },

  dragon(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(90, 180)) { const h = R(70, 200), w = R(46, 82), l = R(-20, 26); F.p([[x + l - 7, h - R(6, 20)], [x + l + 6, h], [x + w * 0.6, h * 0.36], [x + w, Y0], [x - w, Y0], [x - w * 0.62, h * 0.3]], F.C, 1); F.q([x + l + 6, h], [x + w * 0.6, h * 0.36], [x + w * 0.3, h * 0.2], [x + l - 1, h * 0.62], F.CL, 2); }
    // the dragon: it flies with the play, high up, rising and falling; two wings turning at the shoulder on each beat
    const g = grp(), wf = grp(), wb = grp(), bx = N.x0 + 640 + (N.x1 - N.x0 - 1180) * 0.5, by = 178, p = (a, b) => [bx + a, by + b], G = [g], C = N.C;
    N.p([p(-46, -4), p(-34, 14), p(8, 17), p(44, 8), p(52, -4), p(14, -16), p(-28, -16)], C, 5, G); N.q(p(-40, -12), p(-20, -15), p(14, -15), p(46, -6), N.CL, 6, G);
    N.q(p(-44, 8), p(-38, -8), p(-82, 10), p(-80, 24), C, 5, G); N.q(p(-80, 24), p(-82, 10), p(-106, 6), p(-104, 20), C, 5, G); N.q(p(-102, 21), p(-106, 4), p(-142, 0), p(-140, 8), C, 6, G); N.t(p(-108, 4), p(-136, -4), p(-104, -5), C, 6, G); N.t(p(-100, 20), p(-90, 16), p(-78, 42), C, 6, G); N.t(p(-94, 20), p(-84, 18), p(-66, 34), C, 6, G); N.q(p(-118, 13), p(-109, 15), p(-111, 10), p(-117, 9), N.W, 7, G);   // neck, jaws, horns, eye
    { const tl = [[48, 2, 8], [86, -10, 6], [122, -4, 4.5], [156, 14, 3]]; for (let k = 0; k + 1 < tl.length; k++) { const [ax, ay, aw] = tl[k], [cx, cy, cw] = tl[k + 1]; N.q(p(ax, ay - aw), p(cx, cy - cw), p(cx, cy + cw), p(ax, ay + aw), C, 5, G); } N.q(p(152, 14), p(176, 34), p(186, 18), p(170, 6), C, 5, G); } N.q(p(20, -12), p(34, -8), p(44, -32), p(36, -34), C, 4, G);
    const wing = (sx, w, ch, zo, kx) => { const a = p(sx, 10), W = [g, w], q = (u, v) => [a[0] + u * kx, a[1] + v], wr = [-20, 72], E = [[96, 118], [58, 70], [88, 52], [48, 32], [62, 6], [22, -2], [0, 0]];   // the arm, the long finger, a scalloped sail
      N.q(q(-8, 0), q(-26, 68), q(-15, 76), q(8, 2), C, zo + 1, W); N.q(q(-26, 68), q(96, 121), q(97, 117), q(-15, 66), C, zo + 1, W); for (let k = 0; k + 1 < E.length; k++) N.t(q(...wr), q(...E[k]), q(...E[k + 1]), ch, zo, W); N.bar(q(-18, 70), q(86, 52), 2.6, C, zo + 1, W); N.bar(q(-18, 68), q(60, 8), 2.6, C, zo + 1, W); const pv = grp(); const n0 = out.length; N.b(a[0], a[1], 3, 3, C, 0, [g]); for (let i = n0; i < out.length; i++) { const v = out[i]; v.props[57] += "." + pv; } return pv; };
    const p1 = wing(-6, wf, N.CL, 7, 1), p2 = wing(4, wb, N.C, 2, 0.8);
    S.on(2).forEach((t, n) => { const x = xOfT(t), x2 = xOfT(t + P * 0.7); out.push(T.rotate(x, wf, 74, P * 0.6, { centre: p1, ease: 14 }), T.rotate(x2, wf, -74, P * 1.25, { centre: p1, ease: 13 }), T.rotate(x, wb, 58, P * 0.6, { centre: p2, ease: 14 }), T.rotate(x2, wb, -58, P * 1.25, { centre: p2, ease: 13 }), T.move(x, g, 0, 13, P * 0.65, 15), T.move(x2, g, 0, -13, P * 1.2, 14)); });
    S.on(8).forEach((t, n) => out.push(T.move(xOfT(t), g, n % 2 ? 74 : -74, 0, P * 8 - 0.03, 13)));
    ridge(S, N, -34, 40, 90, N.C, 1); for (let x = N.x0; x < N.x1; x += R(260, 400)) { const h = R(80, 140), w = R(34, 52); N.p([[x - 5, h], [x + 9, h - 8], [x + w, Y0], [x - w, Y0], [x - w * 0.5, h * 0.4]], N.C, 2); N.q([x - 5, h], [x + 9, h - 8], [x + w, Y0], [x + w - 13, Y0], N.CL, 3); } },

  crystals(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const shard = (Q, x, a, l, w, zo, gs) => { const ux = Math.sin(a), uy = Math.cos(a), at = (u, v) => [x + ux * v + uy * u, Y0 + uy * v - ux * u], c = R(0.76, 0.88); Q.p([at(-w, 0), at(-w, l * c), at(-w * 0.1, l), at(w, l * (c - 0.1)), at(w, 0)], Q.C, zo, gs); Q.q(at(w * 0.24, 0), at(w * 0.24, l * (c - 0.02)), at(w, l * (c - 0.1)), at(w, 0), Q.CL, zo + 1, gs); Q.t(at(-w * 0.1, l), at(w * 0.24, l * (c - 0.02)), at(w, l * (c - 0.1)), Q.CL, zo + 1, gs); Q.t(at(-w, l * c), at(-w * 0.1, l), at(w * 0.24, l * (c - 0.02)), Q.CL, zo + 1, gs); };
    for (let x = F.x0; x < F.x1; x += R(150, 240)) { const n = 3 + Math.floor(rnd() * 3), b = R(-0.24, 0.24); for (let k = 0; k < n; k++) shard(F, x + (k - n / 2) * R(20, 30), b + (k - n / 2) * R(0.12, 0.22), R(290, 400) * (k === 1 ? 1 : 0.76), R(13, 23), 1 + k * 2); } ridge(S, F, -20, 26, 70, F.C, 14);
    const gs = [grp(), grp(), grp()]; let i = 0; for (let x = N.x0 + 60; x < N.x1; x += R(180, 270), i++) { const g = [gs[i % 3]]; shard(N, x, R(-0.45, 0.45), R(225, 310), R(16, 24), 1, g); shard(N, x + R(28, 46), R(-0.1, 0.6), R(170, 230), R(10, 16), 4, g); if (rnd() < 0.6) shard(N, x - R(26, 42), R(-0.6, -0.15), R(165, 215), R(9, 14), 4, g); } ridge(S, N, -40, 12, 80, N.C, 8);
    S.on(4).forEach((t, n) => { const g = gs[n % 3], x = xOfT(t); out.push(T.move(x, g, 0, 34, P * 0.3, 15), T.move(xOfT(t + P * 1.6), g, 0, -34, P * 5, 13)); }); },

  stairs(S) { const { F, N, R, rnd, grp } = S;
    for (let x = F.x0 + 20; x < F.x1; x += R(330, 430)) { const d = rnd() < 0.5 ? 1 : -1, n = 8, y0 = R(20, 50), sw = 21, sh = 17, X = k => x + d * (k - n / 2) * sw;   // a flight on a slanting back, broken off at the top
      for (let k = 0; k < n; k++) { const y = y0 + k * sh; F.b(X(k), y, sw + 1, sh + 1, F.C, 2); F.b(X(k), y + sh / 2 - 1.5, sw + 1, 3.4, F.CL, 3); } F.q([X(-0.5), y0 - sh / 2], [X(n - 0.5), y0 + (n - 0.5) * sh], [X(n - 0.7), y0 + (n - 2.6) * sh], [X(1), y0 - sh * 1.7], F.C, 1);
      F.q([X(1) - 12, Y0], [X(1) - 8, y0], [X(1) + 10, y0], [X(1) + 14, Y0], F.C, 1); const tp = y0 + (n - 1.6) * sh; F.q([X(n - 1.6) - 11, Y0], [X(n - 1.6) - 7, tp], [X(n - 1.6) + 7, tp], [X(n - 1.6) + 11, Y0], F.C, 1); F.b(X(n - 1.6), 58, 25, 6, F.CL, 2); }
    for (let x = F.x0 + 160; x < F.x1; x += R(210, 330)) { const h = R(150, 260); F.b(x, (Y0 + h) / 2, 20, h - Y0, F.C, 1); F.b(x + 7, (Y0 + h) / 2, 5, h - Y0, F.CL, 2); F.q([x - 17, h - 1], [x - 20, h + 12], [x + 16, h + 17], [x + 17, h - 1], F.C, 2); }
    let k = 0; for (let x = N.x0 + 90; x < N.x1; x += R(200, 310), k++) { const y = R(176, 256), g = grp(), H = ["hang", g], pv = N.pivot(x, 640, ["hang"]);   // a lamp: chain, hood, flame behind two bars
      N.b(x, (640 + y + 34) / 2, 3.6, 606 - y, N.C, 0, H); N.q([x - 20, y + 16], [x - 5, y + 36], [x + 5, y + 36], [x + 20, y + 16], N.C, 2, H); N.b(x, y, 26, 34, N.W, 1, H); for (const q of [-13, 0, 13]) N.b(x + q, y, 3.4, 34, N.C, 2, H); N.q([x - 17, y - 16], [x + 17, y - 16], [x + 7, y - 28], [x - 7, y - 28], N.C, 2, H); swing(S, g, pv, R(3, 6), 4, k); }
    ridge(S, N, -40, 26, 74, N.C, 1); for (let x = N.x0 + 200; x < N.x1; x += R(300, 460)) { const h = R(80, 150); N.b(x, (Y0 + h) / 2, 34, h - Y0, N.C, 2); N.b(x + 13, (Y0 + h) / 2, 7, h - Y0, N.CL, 3); N.q([x - 24, h - 1], [x - 27, h + 16], [x + 22, h + 8], [x + 24, h - 1], N.C, 3); } },
  volcano(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S; let k = 0;
    for (let x = F.x0 + 190; x < F.x1 + 200; x += R(560, 680), k++) { const h = R(205, 250), w = R(250, 310), c = R(34, 46), A = [x - c, h], B = [x + c, h - 16], m = [x + c * 0.2, h - 30];
      F.p([A, [x - c * 0.3, h - 14], m, B, [x + w * 0.42, h * 0.36], [x + w, Y0], [x - w, Y0], [x - w * 0.46, h * 0.4]], F.C, 2); F.q(B, [x + w * 0.42, h * 0.36], [x + w * 0.26, h * 0.3], [x + c * 0.5, h - 34], F.CL, 3); F.q([x + w * 0.42, h * 0.36], [x + w, Y0], [x + w * 0.62, Y0], [x + w * 0.26, h * 0.3], F.CL, 3);
      F.q([x - c * 0.9, h - 2], [x - c * 0.3, h - 13], m, [x - c * 0.2, h - 46], F.W, 4); let px = x - c * 0.2, py = h - 40, pw = 9; for (let q = 0; q < 6; q++) { const nx = px + R(-26, 12), ny = py - R(34, 50), nw = Math.max(3, pw + R(-3, 2)); F.q([px - pw, py + 3], [px + pw, py + 3], [nx + nw, ny], [nx - nw, ny], F.W, 4); px = nx; py = ny; pw = nw; }   // the river down its side
      // what it throws: three molten rocks a bar, each in an arc of its own
      for (let q = 0; q < 3; q++) { const g = grp(), s = [9, 6.5, 5][q], bx = x + R(-14, 14), by = h - 34; F.p([[bx - s, by], [bx - s * 0.3, by + s], [bx + s, by + s * 0.4], [bx + s * 0.5, by - s * 0.9]], F.W, 1, [g]);
        S.on(8).forEach((t, n) => { const d = (n + k) % 2 ? 4 : 0, u = t + (d + q * 0.7) * P, up = R(66, 120) * (1 - q * 0.14), dx = [-1, 1, 0.5][q] * R(70, 130), X = xOfT(u); if (u + P * 3.8 > S.tB) return; out.push(T.move(X, g, dx, 0, P * 3.2, 0), T.move(X + 1, g, 0, up, P * 1.2, 15), T.move(xOfT(u + P * 1.22), g, 0, -up - 180, P * 1.9, 14), T.move(xOfT(u + P * 3.4), g, -dx, 180, 0)); }); } }
    for (let x = F.x0 - 60 + R(0, 60); x < F.x1; x += R(230, 330)) { const h = R(92, 160), w = R(90, 150), l = R(-20, 20); F.p([[x + l - 12, h], [x + l + 14, h - 9], [x + w * 0.46, h * 0.36], [x + w, Y0], [x - w, Y0], [x - w * 0.5, h * 0.42]], F.C, 0); F.q([x + l + 14, h - 9], [x + w * 0.46, h * 0.36], [x + w * 0.2, h * 0.3], [x + l + 5, h - 18], F.CL, 1); F.q([x + l - 9, h - 1], [x + l + 11, h - 9], [x + l + 6, h - 34], [x + l - 1, h - 30], F.W, 1); }   // its lesser sisters
    for (let x = N.x0; x < N.x1; x += R(150, 250)) { let cx = x; const n = 3 + Math.floor(rnd() * 3); for (let q = 0; q < n; q++) { const w = R(17, 27), h = R(34, 74) + (q === 1 ? R(26, 60) : 0); N.b(cx + w / 2, (Y0 + h) / 2, w, h - Y0, N.C, 1); N.q([cx, h - 1], [cx + 4, h + 6], [cx + w - 2, h + 4], [cx + w, h - 1], N.C, 2); N.b(cx + w - 3, (Y0 + h) / 2, 4, h - Y0, N.CL, 2); cx += w + 1; } } ridge(S, N, -44, 8, 90, N.C, 3); },

  graves(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    ridge(S, F, 46, 92, 130, F.C, 3); for (let x = F.x0 + 70; x < F.x1; x += R(300, 420)) { const h = R(150, 180), w = 62;   // a family vault on the hill, its door ajar
      F.b(x, (40 + h) / 2, w * 2, h - 40, F.C, 1); F.q([x - w - 14, h - 1], [x - 4, h + 44], [x + 10, h + 44], [x + w + 14, h - 1], F.C, 1); F.q([x + 10, h + 44], [x + w + 14, h - 1], [x + w, h - 1], [x + 2, h + 36], F.CL, 2); for (const d of [-0.8, -0.42, 0.42, 0.8]) F.b(x + d * w, (50 + h) / 2, 9, h - 54, F.CL, 2); F.q([x - 14, 60], [x - 14, h - 26], [x + 4, h - 20], [x + 4, 60], F.W, 2); F.b(x + 3, h + 62, 5, 38, F.C, 1); F.b(x + 3, h + 68, 22, 5, F.C, 1); }
    let k = 0; for (let x = N.x0; x < N.x1; x += R(62, 112), k++) { const r = rnd(), l = R(-9, 9), h = R(52, 92), w = R(19, 27);
      if (r < 0.5) { N.p([[x - w, Y0], [x - w + l, h - 12], [x - w * 0.5 + l, h + 3], [x + w * 0.4 + l, h + 5], [x + w + l, h - 9], [x + w, Y0]], N.C, 2); N.q([x + w + l - 6, h - 6], [x + w + l, h - 9], [x + w, Y0], [x + w - 6, Y0], N.CL, 3); N.b(x + l * 0.8 - 2, h - 24, w, 4, N.CL, 3); N.b(x + l * 0.7 - 4, h - 34, w * 0.66, 3.5, N.CL, 3); }
      else if (r < 0.78) { const H = h + R(26, 52); N.bar([x, Y0], [x + l * 1.6, H], 10, N.C, 2); N.bar([x + l * 1.1 - 21, H - 27 + l * 0.3], [x + l * 1.1 + 21, H - 25 - l * 0.6], 9, N.C, 2); N.bar([x + 4, Y0], [x + l * 1.6 + 4, H - 1], 2.6, N.CL, 3); }
      else { const H = R(118, 140), g = grp(), X = x + 24, y = H - 12, pv = N.pivot(X, y); N.b(x, (Y0 + H) / 2, 7, H - Y0, N.C, 2); N.b(x + 12, H, 30, 5, N.C, 2); N.b(x + 6, H - 11, 3, 20, N.C, 2, undefined, { rot: 40 }); N.b(X, y - 6, 2.5, 14, N.C, 2, [g]); N.q([X - 9, y - 14], [X + 9, y - 14], [X + 12, y - 36], [X - 12, y - 36], S.hot, 3, [g]); N.b(X, y - 13, 24, 4, N.C, 4, [g]); N.b(X, y - 37, 27, 4, N.C, 4, [g]); N.b(X, y - 25, 3, 22, N.C, 4, [g]); swing(S, g, pv, 22, 2, k); } }
    ridge(S, N, -30, 20, 80, N.C, 4); },

  arena(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const SP = 62; let h = 200; for (let x = F.x0, k = 0; x < F.x1; x += SP, k++) { const t = rnd() < 0.24 ? 1 : rnd() < 0.3 ? 2 : 3;   // the ring of arches, one, two or three storeys of it still up
      for (let q = 0; q < t; q++) { const y = Y0 + 78 + q * 74, b = q ? y - 4 : Y0; F.b(x, (b + y + 70) / 2, 15, y + 70 - b, F.C, 1); F.b(x + SP / 2, y + 63, SP + 1, 15, F.C, 1); F.b(x + SP / 2, y + 69, SP + 1, 4, F.CL, 2); F.q([x + 7, y + 38], [x + 7, y + 56], [x + SP * 0.42, y + 56], [x + 18, y + 51], F.C, 1); F.q([x + SP - 7, y + 38], [x + SP - 7, y + 56], [x + SP * 0.58, y + 56], [x + SP - 18, y + 51], F.C, 1); if (rnd() < 0.34) F.b(x + SP / 2, y + 22, SP - 14, 68, F.W, 0); }
      const y = Y0 + 78 + t * 74; if (rnd() < 0.7) F.q([x - 7, y - 5], [x - 5, y + R(6, 30)], [x + R(8, 20), y + R(2, 12)], [x + R(28, 50), y - 5], F.C, 1); }
    let k = 0; for (let x = N.x0; x < N.x1; x += R(150, 250), k++) { const H = R(178, 236), l = R(-7, 7), g = grp(), pv = N.pivot(x + l + 4, H - 6), w = R(40, 56), L = R(84, 122), d = rnd() < 0.5 ? 1 : -1; N.bar([x, Y0], [x + l, H + 16], 7, N.C, 3); N.t([x + l - 7, H + 14], [x + l + 7, H + 14], [x + l, H + 36], N.CL, 4); N.b(x + l + d * w / 2, H - 4, w + 12, 5, N.C, 4);   // torn standards on leaning poles
      const a = x + l + d * 6, b = x + l + d * (w + 2); N.q([a, H - 6], [b, H - 6], [b - d * 2, H - L * 0.8], [a, H - L], N.CL, 2, [g]); N.t([a, H - L + 1], [a + d * w * 0.42, H - L * 0.93], [a + d * w * 0.16, H - L - 24], N.CL, 2, [g]); N.t([a + d * w * 0.5, H - L * 0.9], [b - d * 2, H - L * 0.8 + 1], [b - d * 8, H - L - 8], N.CL, 2, [g]); N.q([a + d * w * 0.3, H - 22], [a + d * w * 0.5, H - L * 0.42], [a + d * w * 0.36, H - L * 0.66], [a + d * w * 0.16, H - L * 0.4], S.hot, 3, [g]); swing(S, g, pv, 9, 2, k); }
    ridge(S, N, -20, 34, 60, N.C, 4); },

  ropeway(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(300, 390)) { const h = R(190, 235); F.q([x - 170, Y0], [x - 34, R(66, 96)], [x + 30, R(70, 90)], [x + 150, Y0], F.C, 1); F.q([x + 6, 82], [x + 30, 78], [x + 150, Y0], [x + 108, Y0], F.CL, 2);   // slag heaps, a pit head over each
      const X = x + 110; F.bar([X - 34, Y0], [X - 7, h], 9, F.C, 3); F.bar([X + 34, Y0], [X + 7, h], 9, F.C, 3); F.bar([X + 80, Y0], [X + 8, h - 10], 7, F.C, 3); for (let q = 0; q < 3; q++) { const y = 20 + q * 52, w = 25 - q * 5.5; F.b(X, y, w * 2, 5, F.C, 3); F.bar([X - w, y], [X + w - 5, y + 52], 4, F.C, 3); } F.b(X, h + 4, 44, 12, F.C, 4); F.b(X, h + 9, 44, 3, F.CL, 5); F.b(X - 52, 16, 60, 74, F.C, 3); F.q([X - 86, 52], [X - 60, 74], [X - 24, 62], [X - 20, 52], F.C, 3); F.b(X - 60, 26, 12, 16, F.W, 4); F.b(X - 40, 26, 12, 16, F.W, 4); }
    const SP = 300, top = 206, sag = 30; for (let x = N.x0; x < N.x1 + SP; x += SP) { N.q([x - 26, Y0], [x - 9, top], [x + 9, top], [x + 26, Y0], N.C, 1); N.q([x + 9, Y0], [x + 3, top], [x + 9, top], [x + 26, Y0], N.CL, 2); N.b(x, top + 4, 62, 9, N.C, 3); N.b(x, 80, 46, 7, N.C, 2);   // pylons; the rope sags between them
      const n = 6; for (let q = 0; q < n; q++) { const f = u => top + 6 - sag * 4 * (u / n) * (1 - u / n); N.bar([x + q * SP / n, f(q)], [x + (q + 1) * SP / n, f(q + 1)], 3, N.C, 3); } }
    // the buckets: a steady run from the right, heaped with molten ore, dipping with the rope
    const V = 74 / P / 2, D = 230; let k = 0; for (let x = N.x0 + 40; x < N.x1 + V * (S.tB - S.tA) * 0.6; x += D * R(0.85, 1.2), k++) { if (k > 16) break; const g = grp(), y = top - 12, far = Math.max(0, x - N.x1); x -= far;   // one still to come from past the part's end is built inside it and put in its place as the level starts
      N.b(x, y - 8, 3.4, 26, N.C, 3, [g]); N.q([x - 22, y - 22], [x + 22, y - 22], [x + 15, y - 48], [x - 15, y - 48], N.C, 4, [g]); N.q([x + 13, y - 22], [x + 22, y - 22], [x + 15, y - 48], [x + 8, y - 48], N.CL, 5, [g]); N.q([x - 19, y - 23], [x - 7, y - 12], [x + 9, y - 14], [x + 19, y - 23], S.hot, 3, [g]);
      x += far; if (far) out.push(T.move(-12, g, far, 0, 0)); out.push(T.move(Math.max(2, S.X + 2), g, -V * (S.tB - S.tA), 0, S.tB - S.tA, 0)); S.on(2).forEach((t, n) => out.push(T.move(xOfT(t), g, 0, (n + k) % 2 ? 9 : -9, P * 2 - 0.03, 13))); }
    ridge(S, N, -46, 6, 100, N.C, 4); },

  storm(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S; const tips = [];
    for (let x = F.x0; x < F.x1; x += R(76, 150)) { const h = R(80, 200), w = R(26, 48), l = R(-16, 16); F.p([[x - w, Y0], [x - w * 0.4 + l * 0.5, h * 0.55], [x + l - 3, h], [x + l + 3, h - 3], [x + w * 0.5 + l * 0.4, h * 0.5], [x + w, Y0]], F.C, 2); F.q([x + l, h - 2], [x + w * 0.5 + l * 0.4, h * 0.5], [x + w, Y0], [x + w * 0.56, Y0], F.CL, 3); F.b(x + l, h + 15, 2.6, 34, F.C, 2); if (h > 130) tips.push([x + l, h + 30]); }
    // lightning: a forked bolt down to one of the rods on every other bar, there and gone again
    const near = u => tips.filter(p => p[0] > S.X + 40 + 0.1 * u && p[0] < S.X + 430 + 0.1 * u); S.on(4).forEach((t, n) => { const c = near(xOfT(t) - S.X); if (!c.length || n > 9) return; const g = grp(), [tx, ty] = c[Math.floor(rnd() * c.length)]; let x = tx, y = ty, w = 1.6;
      for (let q = 0; y < 420 && q < 9; q++) { const nx = x + (q % 2 ? -1 : 1) * R(12, 34), ny = y + R(26, 44), nw = w + 0.7; F.q([x - w, y], [x + w, y], [nx + nw, ny + 3], [nx - nw, ny - 3], F.W, 1, [g]); if (q === 2 || q === 4) { const s = q === 2 ? 1 : -1; F.q([nx - 2, ny], [nx + 2, ny], [nx + s * 34 + 1, ny - 30], [nx + s * 34 - 1, ny - 30], F.W, 1, [g]); F.t([nx + s * 33, ny - 31], [nx + s * 35, ny - 28], [nx + s * 46, ny - 66], F.W, 1, [g]); } x = nx; y = ny; w = nw; }
      out.push(T.alpha(-12, g, 0, 0), T.alpha(xOfT(t), g, 1, 0.02), T.alpha(xOfT(t + 0.07), g, 0.35, 0.03), T.alpha(xOfT(t + 0.13), g, 1, 0.02), T.alpha(xOfT(t + 0.18), g, 0, P * 0.9)); });
    for (let x = N.x0; x < N.x1; x += R(190, 320)) { const h = R(70, 128), w = R(70, 110); N.p([[x - w, Y0], [x - w * 0.7, h * 0.5], [x - w * 0.16, h], [x + w * 0.24, h - 8], [x + w * 0.62, h * 0.4], [x + w, Y0]], N.C, 2); N.q([x + w * 0.24, h - 8], [x + w * 0.62, h * 0.4], [x + w * 0.4, h * 0.36], [x + w * 0.06, h - 12], N.CL, 3); const sx = x + w * R(-0.1, 0.1), l = R(-14, 14); N.bar([sx, h - 8], [sx + l, h + 74], 6, N.C, 1); N.bar([sx + l * 0.5, h + 32], [sx + l * 0.5 + 30, h + 58], 4, N.C, 1); N.bar([sx + l * 0.3, h + 18], [sx + l * 0.3 - 26, h + 46], 4, N.C, 1); }
    ridge(S, N, -40, 12, 70, N.C, 4); },

  hands(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S; ridge(S, F, 20, 76, 90, F.C, 5);
    const hand = (Q, x, y, s, d, gs, C, CL) => { const p = (a, b) => [x + a * s * d, y + b * s], lim = (a, b, w0, w1, col, zo, g) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; Q.q([a[0] - nx * w0, a[1] - ny * w0], [b[0] - nx * w1, b[1] - ny * w1], [b[0] + nx * w1, b[1] + ny * w1], [a[0] + nx * w0, a[1] + ny * w0], col, zo, g); };
      Q.q(p(-15, Y0 - y), p(-12, 6), p(13, 4), p(19, Y0 - y), C, 1); Q.p([p(-15, 2), p(-20, 30), p(-13, 50), p(18, 48), p(22, 24), p(14, 0)], C, 2); Q.q(p(14, 1), p(22, 24), p(18, 48), p(10, 46), CL, 3);
      [[-15, 46, -26, 78, -20, 102], [-5, 50, -9, 88, -3, 114], [5, 50, 8, 86, 13, 110], [15, 46, 24, 74, 26, 94]].forEach(([a, b, c, e, f, h], k) => { lim(p(a, b - 6), p(c, e), 5.6 * s, 4.4 * s, C, 2); const g = gs[k % gs.length]; lim(p(c, e - 3), p(f, h), 4.4 * s, 2 * s, C, 2, [g]); Q.b(...p(c, e), 9 * s, 8 * s, C, 3); });   // the last joints move
      lim(p(-17, 18), p(-36, 40), 6 * s, 4.4 * s, C, 2); lim(p(-36, 38), p(-35, 60), 4.4 * s, 2 * s, C, 2); };
    const cl = [grp(), grp()]; for (let x = F.x0 + 60; x < F.x1; x += R(230, 330)) hand(F, x, R(30, 70), R(1.05, 1.4), rnd() < 0.5 ? 1 : -1, cl, F.C, F.CL);
    let k = 0; const up = [grp(), grp(), grp()]; for (let x = N.x0; x < N.x1; x += R(170, 260), k++) { const g = up[k % 3], s = R(0.62, 0.84), Q = Object.assign({}, N, { q: (a, b, c, d, ch, zo, e) => N.q(a, b, c, d, ch, zo, [g].concat(e || [])), p: (v, ch, zo, e) => N.p(v, ch, zo, [g].concat(e || [])), b: (a, b, c, d, ch, zo, e) => N.b(a, b, c, d, ch, zo, [g].concat(e || [])) }); hand(Q, x, R(4, 26), s, rnd() < 0.5 ? 1 : -1, cl, N.C, N.CL); }
    S.on(4).forEach((t, n) => { cl.forEach((g, q) => out.push(T.move(xOfT(t) + q, g, 0, (n + q) % 2 ? 7 : -7, P * (n % 2 ? 3.6 : 0.8), 13))); out.push(T.move(xOfT(t) + 3, up[n % 3], 0, 34, P * 1.6, 15), T.move(xOfT(t + P * 5.5), up[n % 3], 0, -34, P * 3, 13)); }); ridge(S, N, -34, 14, 80, N.C, 6); },
};
// the farthest range, in the haze: low contrast, one lit face to each rock
const BACKS = {
  peaks(S) { const { K, R, rnd } = S; for (let x = K.x0; x < K.x1; x += R(80, 170)) { const h = R(80, 215), w = R(75, 135), l = R(-24, 24), s = R(0.3, 0.55), top = [x + l, h], fl = [x + l - w * s, Y0 + (h - Y0) * R(0.5, 0.62)], fr = [x + l + w * 0.42, Y0 + (h - Y0) * R(0.48, 0.66)];
      K.p([top, fr, [x + w, Y0], [x - w, Y0], fl], K.C, 50); const m = [x + l + w * 0.1, Y0 + (h - Y0) * 0.6]; K.q(top, fr, [x + l + w * 0.3, Y0 + (h - Y0) * 0.36], m, K.CL, 51); if (rnd() < 0.6) K.t(m, [x + l + w * 0.3, Y0 + (h - Y0) * 0.36], [x + l + w * 0.02, Y0 + (h - Y0) * 0.3], K.CL, 51); } },
  spires(S) { const { K, R, rnd } = S; for (let x = K.x0; x < K.x1; ) { const w = R(16, 46), h = R(60, 190); K.b(x + w / 2, (Y0 + h) / 2, w, h - Y0, K.C, 50); K.b(x + w - 2.5, (Y0 + h) / 2, 5, h - Y0, K.CL, 51); const r = rnd(); if (r < 0.45) K.t([x, h - 1], [x + w, h - 1], [x + w * R(0.3, 0.8), h + R(26, 74)], K.C, 50); else if (r < 0.7) K.q([x, h - 1], [x + w, h - 1], [x + w, h + 8], [x + 3, h + R(18, 34)], K.C, 50); x += w + (rnd() < 0.3 ? R(24, 70) : R(1, 9)); } ridge(S, K, 20, 52, 90, K.C, 50); },
  mesas(S) { const { K, R, rnd } = S; for (let x = K.x0; x < K.x1; x += R(70, 150)) { const w = R(70, 170), h = R(56, 190), c = R(8, 18); K.q([x, Y0], [x + c, h], [x + w - c, h - R(0, 5)], [x + w + 14, Y0], K.C, 50); K.q([x + w - c - 9, h - 4], [x + w - c, h - 4], [x + w + 12, Y0], [x + w - 12, Y0], K.CL, 51); K.b(x + w * 0.4, h - 13 - R(0, 20), w * R(0.25, 0.5), 3.5, K.CL, 51); if (rnd() < 0.35) K.q([x + w * 0.3, h - 2], [x + w * 0.36, h + 26], [x + w * 0.56, h + 22], [x + w * 0.62, h - 2], K.C, 50); } },
  dunes(S) { const { K, R } = S; for (let k = 0; k < 2; k++) for (let x = K.x0 - 60; x < K.x1; x += R(180, 290)) { const w = R(200, 300), h = (k ? 40 : 84) + R(0, 46), t = x + w * R(0.55, 0.72); K.p([[t, h], [x + w, Y0], [x - 20, Y0], [x + (t - x) * 0.42, Y0 + (h - Y0) * 0.62], [x + (t - x) * 0.78, Y0 + (h - Y0) * 0.92]], k ? K.C : K.CL, k ? 52 : 50); K.q([t, h], [x + w, Y0], [x + w - 46, Y0], [t - 5, h - 9], K.CL, k ? 53 : 51); } },
  arches(S) { const { K, R, rnd } = S; ridge(S, K, 24, 74, 100, K.C, 50); for (let x = K.x0 + R(0, 120); x < K.x1; x += R(230, 340)) { const s = R(60, 88), h = R(120, 196), w = R(24, 36), l = R(-14, 14);   // a rock arch, thick on one foot
      const o = [[-s - w, Y0], [-s - w * 0.6, h * 0.55], [-s * 0.5, h * 0.92 + 6], [s * 0.3 + l, h + 12], [s + w * 0.5, h * 0.62], [s + w * 1.5, Y0]], n = [[-s, Y0], [-s * 0.86, h * 0.42], [-s * 0.42, h * 0.74], [s * 0.2 + l, h * 0.8], [s * 0.78, h * 0.46], [s * 0.94, Y0]];
      for (let k = 0; k < 5; k++) { K.q([x + o[k][0], o[k][1]], [x + o[k + 1][0], o[k + 1][1]], [x + n[k + 1][0], n[k + 1][1]], [x + n[k][0], n[k][1]], K.C, 50); if (k > 1) K.q([x + o[k][0], o[k][1]], [x + o[k + 1][0], o[k + 1][1]], [x + o[k + 1][0] - 7, o[k + 1][1] - 3], [x + o[k][0] - 3, o[k][1] - 8], K.CL, 51); } } },
};
// what hangs in the sky over each place, drawn with the sky's own steps (SK 0 its top .. 13 the horizon)
const AIRS = {
  // long torn cloud banks: dark bodies, their undersides lit by the fire below, two decks drifting apart
  clouds(A) { const g = [A.grp(), A.grp()], C = k => A.CH.SK + k;
    [[318, 1, 7, 0, 1.25], [262, 2, 8, 1, 1], [206, 4, 10, 0, 0.8], [158, 7, 12, 1, 0.62]].forEach(([y, d, l, u, z], k) => { for (let x = A.x0 - 160 + A.R(0, 200); x < A.x1 + 120; x += A.R(260, 460)) { const w = A.R(190, 330) * z, h = A.R(17, 27) * z, y0 = y + A.R(-13, 13), G = [g[u]], zo = -80 + k * 3;
      A.q([x, y0], [x + w * 0.2, y0 + h * 0.8], [x + w * 0.82, y0 + h * 0.62], [x + w, y0 + 1], C(d), zo, G); A.q([x + w * 0.16, y0 + h * 0.6], [x + w * 0.3, y0 + h * 1.7], [x + w * 0.46, y0 + h * 1.9], [x + w * 0.6, y0 + h * 0.6], C(d), zo, G); A.q([x + w * 0.5, y0 + h * 0.5], [x + w * 0.6, y0 + h * 1.25], [x + w * 0.72, y0 + h * 1.2], [x + w * 0.86, y0 + h * 0.4], C(d), zo, G);
      A.q([x, y0 + 0.5], [x + w, y0 + 1], [x + w * 0.8, y0 - 4.5 * z], [x + w * 0.24, y0 - 6 * z], C(l), zo + 1, G); A.q([x + w * 0.3, y0 - 4 * z], [x + w * 0.74, y0 - 4 * z], [x + w * 0.62, y0 - 9.5 * z], [x + w * 0.42, y0 - 9 * z], C(l), zo + 1, G); } });
    g.forEach((q, k) => A.out.push(A.T.move(A.X + 2, q, (k ? -1 : 1) * 9 * A.secs, 0, A.secs, 0))); },
  // rays fanning up from a fire below the horizon, uneven, turning slowly
  rays(A) { const g = A.grp(), cx = A.X + 330, cy = -30; let a = 14; while (a < 168) { const w = A.R(3, 9), l = 620, p = (u, r) => [cx + Math.cos(u * Math.PI / 180) * r, cy + Math.sin(u * Math.PI / 180) * r]; A.t(p(a, 70), p(a, l), p(a + w, l), A.CH.LIGHT, -60, [g]); if (A.rnd() < 0.5) A.t(p(a - w * 0.4, 70), p(a + w * 0.2, l), p(a + w * 1.9, l), A.CH.LIGHT, -61, [g]); a += w + A.R(7, 20); }
    A.on(8).forEach((t, n) => A.out.push(A.T.move(A.xOfT(t), g, n % 2 ? 46 : -46, 0, A.P * 8 - 0.03, 13))); },
  // columns of smoke leaning with the wind, one side of each lit
  smoke(A) { for (let x = A.x0 - 100; x < A.x1; x += A.R(190, 330)) { let px = x, w = A.R(9, 17), y = 40; for (let k = 0; k < 6; k++) { const nx = px + A.R(14, 46), nw = w * A.R(1.14, 1.42), ny = y + A.R(52, 74), d = A.CH.SK + Math.max(0, 7 - k); A.q([px - w, y - 1], [nx - nw, ny], [nx + nw, ny], [px + w, y - 1], d, -70); A.q([px + w * 0.45, y - 1], [nx + nw * 0.4, ny], [nx + nw, ny], [px + w, y - 1], A.CH.SK + Math.max(1, 11 - k), -69); px = nx; w = nw; y = ny; } } },
  // a storm's ceiling: heavy folds hanging down, slanting rain in the light under them
  storm(A) { const g = A.grp(); for (let k = 0; k < 3; k++) for (let x = A.x0 - 60; x < A.x1; x += A.R(110, 190)) { const w = A.R(120, 210), y = 300 - k * 4 + A.R(-26, 22) + (2 - k) * -26; A.q([x - w * 0.6, 430], [x - w * 0.34, y + 14], [x + w * 0.3, y], [x + w * 0.62, 430], A.CH.SK + (2 - k), -78 + k * 2); A.q([x - w * 0.34, y + 15], [x + w * 0.3, y + 1], [x + w * 0.2, y - 5], [x - w * 0.2, y + 5], A.CH.SK + 7 - k, -77 + k * 2); }
    for (let x = A.x0; x < A.x1; x += A.R(46, 110)) { const w = A.R(8, 26); A.q([x, 20], [x + 92, 290], [x + 92 + w, 290], [x + w, 20], A.CH.LIGHT, -62, [g]); } A.on(4).forEach((t, n) => A.out.push(A.T.move(A.xOfT(t), g, n % 2 ? 30 : -30, 0, A.P * 4 - 0.03, 13))); },
  // the horizon burning: uneven tongues in the sky's lowest, brightest steps, leaning each way as the bars go by
  flames(A) { const g = [A.grp(), A.grp()];
    [[9, 120, 255, 120, -70], [12, 60, 160, 84, -68]].forEach(([c, lo, hi, st, zo], k) => { for (let x = A.x0; x < A.x1; x += st * A.R(0.6, 1)) { const h = A.R(lo, hi), w = st * A.R(0.6, 0.95), l = A.R(-0.1, 0.6) * w; A.q([x - w, -60], [x - w * 0.42 + l * 0.2, h * 0.5], [x + l, h], [x + w * 0.38 + l * 0.4, h * 0.42], A.CH.SK + c, zo, [g[k]]); A.q([x - w, -60], [x + w * 0.38 + l * 0.4, h * 0.42], [x + w * 0.7, h * 0.1], [x + w, -60], A.CH.SK + c, zo, [g[k]]); } });
    A.on(4).forEach((t, n) => g.forEach((q, k) => A.out.push(A.T.move(A.xOfT(t), q, (n + k) % 2 ? 26 : -26, 0, A.P * 4 - 0.03, 13)))); },
};
const CHOT = S => S.hot;
// a wide lava fall: a lit stream with darker ripples sliding down it, one ripple step a beat; its top hidden behind the cliff's lip
function fall(S, Q, x, top, w, gs) { const { T, P, out, xOfT, grp } = S, g = grp(), ST = 52, G = (gs || []).concat(g);
  Q.b(x, (Y0 + top) / 2, w, top - Y0, S.hot, 0, gs); Q.q([x - w / 2 - 12, top - 14], [x - w / 2 - 6, top + 14], [x - w * 0.12, top + 20], [x - w * 0.3, top - 6], Q.C, 6, gs); Q.q([x + w * 0.24, top - 2], [x + w * 0.04, top + 24], [x + w / 2 + 8, top + 18], [x + w / 2 + 14, top - 16], Q.C, 6, gs);   // two rocks grip the lip
  for (let y = Y0; y < top - 14; y += ST) [[-0.34, 0, 30], [-0.08, 21, 38], [0.2, 38, 26], [0.38, 9, 34]].forEach(([u, d, l]) => { const X = x + u * w, a = y + d; Q.q([X, a], [X - w * 0.05, a + l * 0.5], [X, a + l], [X + w * 0.05, a + l * 0.5], Q.CL, 1, G); });   // drawn-out streaks running down it
  S.on(1).forEach((t, n) => { const X = xOfT(t); if (n) out.push(T.move(X - 3, g, 0, ST, 0)); out.push(T.move(X, g, 0, -ST, P - 0.03, 0)); }); }
// a rib bent over, thick at the foot
function rib(S, Q, x, h, ch) { const p = [[0, Y0, 9], [-10, h * 0.45, 8], [-2, h * 0.8, 6], [20, h, 3]]; for (let k = 0; k + 1 < p.length; k++) { const [ax, ay, aw] = p[k], [bx, by, bw] = p[k + 1]; Q.q([x + ax - aw, ay], [x + bx - bw, by], [x + bx + bw, by], [x + ax + aw, ay], ch, 1); } }

module.exports = { place, SCENES, DOC, ORDER };
if (require.main === module) { for (const [k, d] of Object.entries(DOC)) console.log(k.padEnd(10), d); console.log("\norder: " + ORDER.join(" ")); }
