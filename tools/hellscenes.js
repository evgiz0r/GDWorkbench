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
const SPLIT_S = 9.5, SWAP = 4, DROP = 460, Y0 = -80;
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
};
// calm and loud alternate; the last part ends under the volcanoes it began with
const ORDER = ["forge", "city", "castle", "cages", "cave", "serpent", "skulls", "falls", "oilfield", "viaduct", "cathedral", "castle", "serpent", "forge"];

// the sky behind each place (Evgeni's "more variation": the same three stripes stood behind the whole level)
const AIR = { forge: "bands", city: "smoke", castle: "clouds", cages: "shafts", cave: "bands", serpent: "clouds", skulls: "flames", falls: "shafts", oilfield: "smoke", viaduct: "clouds", cathedral: "flames" };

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
  parts.forEach((p, i) => { p.name = names[i % names.length]; if (i && p.name === parts[i - 1].name) p.name = names[(i + 1) % names.length]; });
  let count = 0;
  parts.forEach((p, i) => {
    const n0 = out.length, last = i === parts.length - 1, sw = P * SWAP;
    // locked to the player from a little before the place comes up until it is gone again: only then does it move at all
    const tA = i ? Math.max(0.02, p.a - P) : 0, tB = last ? tEnd + 30 : p.b + sw + 0.3, X = i ? xOfT(tA) : 0, L = (last ? endX : xOfT(p.b + sw)) - X;
    const up = grp(), hang = grp(), far = grp(), near = grp();   // up: stands in the lake; hang: comes from above
    out.push(T.lockPlayer(Math.max(1, X), far, tB - tA, { modX: 0.9 }), T.lockPlayer(Math.max(1, X), near, tB - tA, { modX: 0.74 }));
    const lay = (g, z, C, CL, mod) => { const wrap = gs => { const h = gs && gs.includes("hang"), e = (gs || []).filter(q => q !== "hang"); return { gs: [g, h ? hang : up].concat(e), dy: up0 + (i ? (h ? DROP : -DROP) : 0) }; }, sh = (q, dy) => [q[0], q[1] + dy];
      return { C, CL, x0: X - 400, x1: X + 780 + (1 - mod) * L,
        q: (a, b, c, d, ch, zo, gs) => { const w = wrap(gs); quad(sh(a, w.dy), sh(b, w.dy), sh(c, w.dy), sh(d, w.dy), ch, z, zo, w.gs); },
        t: (a, b, c, ch, zo, gs) => { const w = wrap(gs); tri([sh(a, w.dy), sh(b, w.dy), sh(c, w.dy)], ch, z, zo, w.gs); },
        b: (x, y, w0, h, ch, zo, gs, a) => { const w = wrap(gs); for (let k = 0, m = Math.ceil(w0 / 149); k < m; k++) for (let j = 0, v = Math.ceil(h / 149); j < v; j++) box(x - w0 / 2 + (k + 0.5) * w0 / m, y - h / 2 + (j + 0.5) * h / v + w.dy, w0 / m + (m > 1 ? 1 : 0), h / v + (v > 1 ? 1 : 0), ch, z, zo, Object.assign({ groups: w.gs }, a || {})); },
        bar: (a, b, th, ch, zo, gs) => { const w = wrap(gs), l = Math.hypot(b[0] - a[0], b[1] - a[1]); box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + w.dy, l, th, ch, z, zo, { rot: -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, groups: w.gs }); },
        pivot: (x, y, gs) => { const w = wrap(gs), g2 = grp(); box(x, y + w.dy, 3, 3, C, z, 0, { groups: w.gs.concat(g2) }); return g2; } }; };
    // how high the camera stands in this part: the place is lifted with it, so that a high part doesn't look over its roofs
    const ys = []; for (let t = p.a + 0.3; t < p.b; t += 0.1) ys.push(yAt(xOfT(t))); ys.sort((a, b) => a - b); const up0 = p.lift = Math.round(Math.max(0, Math.min(140, (ys[ys.length >> 2] || 0) - 125)));
    const S = { F: lay(far, "B4", CH.FAR, CH.FARLIT, 0.9), N: lay(near, "B3", CH.MID, CH.MIDLIT, 0.74), R, rnd, P, T, grp, out, CH, xOfT,
      hot: CH.MOLT2, X,
      // bars (every 4th beat), and beats, while this place is up
      on: every => beats.filter((t, k) => k % every === 0 && t > tA + (i ? sw * 0.5 : 0) && t < Math.min(tB - 0.2, tEnd - 0.2)), tA, tB };
    SCENES[p.name](S);
    // its sky: fades over two beats into the next one
    const air = grp(), ag = grp(); out.push(T.lockPlayer(Math.max(1, X), ag, tB - tA, { modX: 0.96 })); if (i) out.push(T.alpha(-10 - i, air, 0, 0), T.alpha(xOfT(p.a), air, 1, P * 2)); if (!last) out.push(T.alpha(xOfT(p.b), air, 0, P * 2.5));
    AIRS[p.air = AIR[p.name]]({ q: (a, b, c, d, ch, zo, gs = []) => { const u = v => [v[0], v[1] + up0]; quad(u(a), u(b), u(c), u(d), ch, "B5", zo, [air, ag].concat(gs)); },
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
// an uneven ridge line along a layer's foot
function ridge(S, Q, h0, h1, step, ch, zo) { let h = S.R(h0, h1); for (let x = Q.x0; x < Q.x1; ) { const w = S.R(step * 0.6, step * 1.4), n = S.R(h0, h1); Q.q([x - 1, Y0], [x - 1, h], [x + w, n], [x + w, Y0], ch, zo); x += w; h = n; } }

const SCENES = {
  forge(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    for (let x = F.x0; x < F.x1; x += R(250, 370)) { const w = R(210, 300), h = R(175, 265), y0 = -60, t = R(26, 40), cx = x + R(-15, 15), yt = y0 + h;
      F.q([x - w, y0], [cx - t, yt], [cx + t, yt], [x + w, y0], F.C, 1); F.q([cx - t, yt], [cx - t + 7, yt - 9], [cx + t - 7, yt - 9], [cx + t, yt], F.CL, 3);
      let px = cx + (rnd() - 0.5) * t, py = yt - 6; const dir = rnd() < 0.5 ? -1 : 1;
      for (let k = 0; k < 5; k++) { const nx = px + dir * R(8, 34) * (k % 2 ? 1 : 0.35), ny = py - R(24, 40); F.q([px - 3.2 + k * 0.4, py], [px + 3.2 - k * 0.4, py], [nx + 2.8 - k * 0.4, ny - 1], [nx - 2.8 + k * 0.4, ny - 1], F.CL, 2); px = nx; py = ny; } }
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
      const cols = w > 58 ? 3 : 2, g = A[k++ % 3]; for (let r = 0; r < 5; r++) for (let c = 0; c < cols; c++) { const y = top - 20 - r * 26; if (y < 20 || rnd() < 0.45) continue; F.b(x + w * (c + 1) / (cols + 1), y, 6, 11, F.CL, 2, [g]); }
      x += w + R(2, 22); }
    S.on(4).forEach((t, n) => { const x = xOfT(t); out.push(T.alpha(x, A[n % 3], 0.12, P * 0.7), T.alpha(x, A[(n + 1) % 3], 1, P * 0.7)); });
    ridge(S, N, -30, 26, 60, N.C, 1);
    for (let x = N.x0 + 120; x < N.x1; x += R(420, 560)) { const h = R(190, 235), jib = R(130, 170), g = grp(), hx = x - jib * 0.72;   // the crane
      N.b(x, (Y0 + h) / 2, 12, h - Y0, N.C, 1); N.bar([x - jib, h], [x + 62, h], 10, N.C, 1); N.bar([x, h + 38], [x - jib + 8, h + 3], 3, N.C, 1); N.bar([x, h + 38], [x + 56, h + 3], 3, N.C, 1); N.b(x, h + 20, 9, 40, N.C, 1); N.b(x + 50, h - 12, 24, 20, N.C, 1); N.b(x - 13, h - 14, 17, 17, N.CL, 2);
      const pv = N.pivot(hx, h - 4); N.b(hx, h - 48, 3, 88, N.C, 0, [g]); N.q([hx - 15, h - 118], [hx - 9, h - 92], [hx + 9, h - 92], [hx + 15, h - 118], N.C, 1, [g]); N.b(hx, h - 116, 22, 4, N.CL, 2, [g]); swing(S, g, pv, 22, 4); }
  },

  castle(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S;
    const cren = (Q, x, w, y, ch, zo) => { const n = Math.max(2, Math.round(w / 18)); for (let k = 0; k < n; k++) Q.b(x - w / 2 + (k + 0.5) * w / n, y + 5, w / n * 0.55, 11, ch, zo); };
    for (let x = F.x0; x < F.x1; x += R(330, 420)) { const h = R(200, 260), w = R(56, 70);   // a keep with two unlike towers
      F.b(x, (Y0 + h) / 2, w, h - Y0, F.C, 1); cren(F, x, w + 8, h + 4, F.C, 1); F.b(x, h, w + 8, 9, F.C, 1);
      const a = x - R(66, 84), ha = h - R(30, 60), b = x + R(60, 76), hb = h - R(70, 100); F.b(a, (Y0 + ha) / 2, 34, ha - Y0, F.C, 1); F.t([a - 24, ha - 1], [a + 24, ha - 1], [a, ha + R(46, 70)], F.C, 1); F.b(b, (Y0 + hb) / 2, 44, hb - Y0, F.C, 1); cren(F, b, 50, hb, F.C, 1);
      F.b(x + 100 + 50, (Y0 + 70) / 2, 190, 70 - Y0, F.C, 1); cren(F, x + 150, 190, 70, F.C, 1);
      for (const [wx, wy] of [[x - 13, h - 34], [x + 12, h - 62], [a, ha - 26], [b + 4, hb - 30]]) { F.b(wx, wy, 7, 15, F.CL, 2); F.t([wx - 3.5, wy + 7], [wx + 3.5, wy + 7], [wx, wy + 13], F.CL, 2); } }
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
      N.q([x - 8, y - h / 2 + 3], [x - 5, y - h / 2 + 24], [x + 6, y - h / 2 + 24], [x + 9, y - h / 2 + 3], N.CL, 0, H); swing(S, g, pv, R(5, 9), 4, k); }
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
    for (let x = N.x0; x < N.x1; x += R(330, 450)) { const w = R(150, 210), t = R(130, 190), f = R(34, 50), fx = x + R(-20, 20);   // a cliff split by its fall
      N.q([x - w / 2 - 34, Y0], [x - w / 2, t], [fx - f / 2 + 2, t - 6], [fx - f / 2 + 2, Y0], N.C, 2); N.q([fx + f / 2 - 2, Y0], [fx + f / 2 - 2, t - 4], [x + w / 2, t + 14], [x + w / 2 + 26, Y0], N.C, 2);
      N.q([x - w / 2 - 14, t * 0.4], [x - w / 2 - 6, t * 0.4 + 26], [x - w / 2 + 34, t * 0.4 + 12], [x - w / 2 + 26, t * 0.4 - 2], N.CL, 3); fall(S, N, fx, t - 12, f); } },

  oilfield(S) { const { F, N, R, rnd, P, T, out, xOfT, grp } = S, fl = [grp(), grp()]; let k = 0;
    ridge(S, F, -20, 40, 90, F.C, 0);
    for (let x = F.x0; x < F.x1; x += R(105, 200), k++) { const h = R(150, 245), w = h * 0.17, at = y => w * (1 - 0.8 * (y - Y0) / (h - Y0));   // a derrick: two legs, braces, a flare
      F.bar([x - w, Y0], [x - w * 0.2, h], 6, F.C, 1); F.bar([x + w, Y0], [x + w * 0.2, h], 6, F.C, 1); F.b(x, h + 3, w * 0.9, 8, F.C, 1);
      for (let q = 0; q < 4; q++) { const a = Y0 + (h - Y0) * (0.3 + q * 0.17), b = a + (h - Y0) * 0.17; F.bar([x - at(a), a], [x + at(b), b], 3.4, F.C, 1); F.bar([x + at(a), a], [x - at(b), b], 3.4, F.C, 1); }
      if (k % 2) { F.t([x - 8, h + 6], [x + 7, h + 6], [x + 14, h + 44], F.CL, 2, [fl[(k >> 1) % 2]]); F.t([x - 6, h + 6], [x + 3, h + 6], [x - 5, h + 30], F.CL, 2, [fl[(k >> 1) % 2]]); } }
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
      for (let q = 0; q < 5; q++) lancet(F, x + 2 + q * 29, 44, 10, h - 92 + (q === 2 ? 16 : 0), F.CL, 2); lancet(F, x - 40, h - 12, 11, 26, F.CL, 2); lancet(F, x + 160, h - 52, 9, 22, F.CL, 2); }
    let k = 0; const top = 214; for (let x = N.x0; x < N.x1; x += 176, k++) { const w = 12;   // the colonnade before it, a bell in most of its arches
      N.b(x, (Y0 + top - 60) / 2, w * 2, top - 60 - Y0, N.C, 1); N.b(x, top - 64, w * 2 + 12, 8, N.CL, 2); N.b(x, -30, w * 2 + 14, 40, N.C, 1);
      for (const s of [-1, 1]) { N.q([x + s * (w - 6), top - 60], [x + s * (w - 6), top + 12], [x + s * 50, top + 12], [x + s * 44, top - 14], N.C, 1); N.q([x + s * 44, top - 14], [x + s * 49, top + 12], [x + s * 89, top + 12], [x + s * 89, top + 4], N.C, 1); } N.b(x + 88, top + 22, 177, 22, N.C, 1);
      if (rnd() < 0.72) { const g = grp(), bx = x + 88, by = top + 6, d = R(24, 46), s = R(0.85, 1.15), pv = N.pivot(bx, by); N.b(bx, by - d / 2, 4, d, N.C, 0, [g]); const y = by - d; N.q([bx - 9 * s, y], [bx + 9 * s, y], [bx + 15 * s, y - 24 * s], [bx - 15 * s, y - 24 * s], N.CL, 3, [g]); N.q([bx - 15 * s, y - 23 * s], [bx + 15 * s, y - 23 * s], [bx + 23 * s, y - 38 * s], [bx - 23 * s, y - 38 * s], N.CL, 3, [g]); N.b(bx, y - 42 * s, 9, 10, N.C, 2, [g]); swing(S, g, pv, 34, 2, k); } } },
};
const AIRS = {
  // three flat steps up from the horizon, cut at uneven heights
  bands(A) { [[A.CH.SKY1, 350], [A.CH.SKY2, 235], [A.CH.SKY3, 140]].forEach(([c, h], i) => A.b(A.x0, A.x1, -120, h, c, -99 + i)); },
  // long torn cloud banks, the higher ones darker, drifting against each other
  clouds(A) { const g = [A.grp(), A.grp()]; A.b(A.x0, A.x1, -120, 150, A.CH.SKY3, -97); A.b(A.x0, A.x1, 148, 215, A.CH.SKY2, -98);
    [[370, A.CH.SKY1, 0], [285, A.CH.SKY2, 1], [205, A.CH.SKY2, 0], [150, A.CH.SKY1, 1], [440, A.CH.SKY2, 1]].forEach(([y, ch, d], k) => { for (let x = A.x0 - 120 + A.R(0, 200); x < A.x1 + 100; x += A.R(330, 520)) { const w = A.R(170, 270), h = A.R(16, 30), y0 = y + A.R(-14, 14), u = [g[d]];
      A.q([x, y0], [x + w * 0.25, y0 + h], [x + w * 0.7, y0 + h * 0.8], [x + w, y0 + 3], ch, -96 + k, u); A.q([x + w * 0.12, y0 + 1], [x + w * 0.9, y0 + 3], [x + w * 0.62, y0 - h * 0.7], [x + w * 0.35, y0 - h * 0.5], ch, -96 + k, u); A.q([x + w * 0.4, y0 + h * 0.6], [x + w * 0.52, y0 + h * 1.9], [x + w * 0.74, y0 + h * 1.6], [x + w * 0.86, y0 + h * 0.4], ch, -96 + k, u); } });
    g.forEach((q, k) => A.out.push(A.T.move(A.X + 2, q, (k ? -1 : 1) * 9 * A.secs, 0, A.secs, 0))); },
  // wide slanting shafts of light up from the lake
  shafts(A) { A.b(A.x0, A.x1, -120, 95, A.CH.SKY3, -95); for (let x = A.x0; x < A.x1; x += A.R(190, 300)) { const w = A.R(46, 100), l = A.R(120, 200); A.q([x, 60], [x + l, 520], [x + l + w * 1.7, 520], [x + w, 60], A.CH.SKY1, -99); if (A.rnd() < 0.7) A.q([x + w * 0.25, 60], [x + w * 0.25 + l * 0.62, 350], [x + w * 0.25 + l * 0.62 + w * 0.5, 350], [x + w * 0.7, 60], A.CH.SKY2, -98); }
    let h = 140; for (let x = A.x0; x < A.x1; ) { const w = A.R(90, 180), n = A.R(110, 190); A.q([x - 1, 60], [x - 1, h], [x + w, n], [x + w, 60], A.CH.SKY2, -96); x += w; h = n; } },
  // columns of smoke leaning with the wind, torn open to the light
  smoke(A) { A.b(A.x0, A.x1, -120, 175, A.CH.SKY3, -97); A.b(A.x0, A.x1, 173, 265, A.CH.SKY2, -98); for (let x = A.x0 - 100; x < A.x1; x += A.R(210, 330)) { let px = x, w = A.R(14, 24), y = 20; const ch = A.rnd() < 0.5 ? A.CH.SKY1 : A.CH.SKY; for (let k = 0; k < 6; k++) { const nx = px + A.R(16, 58), nw = w * A.R(1.12, 1.42), ny = y + A.R(66, 92); A.q([px - w, y - 1], [nx - nw, ny], [nx + nw, ny], [px + w, y - 1], ch, -96); px = nx; w = nw; y = ny; } } },
  // the whole horizon burning: two uneven rows of tongues, one leaning each way as the bars go by
  flames(A) { const g = [A.grp(), A.grp()]; A.b(A.x0, A.x1, -120, 70, A.CH.SKY3, -95);
    [[A.CH.SKY1, 150, 390, 150, -99], [A.CH.SKY2, 90, 290, 110, -98], [A.CH.SKY3, 60, 170, 80, -97]].forEach(([ch, lo, hi, st, zo], k) => { for (let x = A.x0; x < A.x1; x += st * A.R(0.6, 1)) { const h = A.R(lo, hi), w = st * A.R(0.75, 1.15), l = A.R(-0.2, 0.5) * w; A.q([x - w, -60], [x - w * 0.5 + l * 0.2, h * 0.5], [x + l, h], [x + w * 0.45 + l * 0.4, h * 0.42], ch, zo, [g[k % 2]]); A.q([x - w, -60], [x + w * 0.45 + l * 0.4, h * 0.42], [x + w * 0.7, h * 0.1], [x + w, -60], ch, zo, [g[k % 2]]); } });
    A.on(4).forEach((t, n) => g.forEach((q, k) => A.out.push(A.T.move(A.xOfT(t), q, (n + k) % 2 ? 26 : -26, 0, A.P * 4 - 0.03, 13)))); },
};
const CHOT = S => S.hot;
// a wide lava fall: a lit stream with darker ripples sliding down it, one ripple step a beat; its top hidden behind the cliff's lip
function fall(S, Q, x, top, w, gs) { const { T, P, out, xOfT, grp } = S, g = grp(), ST = 46, G = (gs || []).concat(g);
  Q.b(x, (Y0 + top) / 2, w, top - Y0, S.hot, 0, gs); Q.b(x, top + 15, w + 14, 34, Q.C, 6, gs);
  for (let y = Y0; y < top + 6; y += ST) { const j = S.R(-3, 3); Q.q([x - w / 2 + 2, y + 8], [x + j, y - 4], [x + j, y + 6], [x - w / 2 + 2, y + 17], Q.CL, 1, G); Q.q([x + j, y - 4], [x + w / 2 - 2, y + 9], [x + w / 2 - 2, y + 17], [x + j, y + 6], Q.CL, 1, G); }
  S.on(1).forEach((t, n) => { const X = xOfT(t); if (n) out.push(T.move(X - 3, g, 0, ST, 0)); out.push(T.move(X, g, 0, -ST, P - 0.03, 0)); }); }
// a rib bent over, thick at the foot
function rib(S, Q, x, h, ch) { const p = [[0, Y0, 9], [-10, h * 0.45, 8], [-2, h * 0.8, 6], [20, h, 3]]; for (let k = 0; k + 1 < p.length; k++) { const [ax, ay, aw] = p[k], [bx, by, bw] = p[k + 1]; Q.q([x + ax - aw, ay], [x + bx - bw, by], [x + bx + bw, by], [x + ax + aw, ay], ch, 1); } }

module.exports = { place, SCENES, DOC, ORDER };
if (require.main === module) { for (const [k, d] of Object.entries(DOC)) console.log(k.padEnd(10), d); console.log("\norder: " + ORDER.join(" ")); }
