// The layout fitter: a whiteboard sketch (lib/sketch.js, DRAW.md) -> a layout that plays with the user's own clicks.
// The drawing is intent, not geometry ("its not 1:1 ... it has to be redone properly, or reporting the user something
// is off", the user, 2026-11-24). Two passes, both written back into a COPY of the sketch so the board can show them:
//
//  1. tidy (reading the drawing):
//     - a ground line with things under it (orbs, pads, portals, spikes, a lower ground) is a CEILING: blocks above the
//       line, 2 thick; otherwise a FLOOR filled down to the ground;
//     - heights snap to whole blocks and columns to the block grid; a one-column wobble is smoothed; a climb of one
//       block that was drawn as a slope becomes a 45-degree slope, and a floor that starts one block above the ground
//       gets a ramp in (a freehand line never starts exactly on the ground);
//     - spikes within 2 blocks of a floor stand on it, of a ceiling hang from it; a free flat spike line gets a row of
//       blocks behind it and points to where the play is (the orbs, portals, the other spike line of a corridor);
//     - pads go onto the surface under (or over) them; jump marks keep only their x (their height means nothing);
//     - in wave and ship parts a jump mark toggles hold / release (a tap means "turn here").
//  2. fit by replay (the user's clicks stay; the level moves around them, beat-first like tools/hitbuild.js):
//     the marks are replayed; portals the path misses are moved onto it, an orb with a mark next to it goes where the
//     player is at that press; at a death the least change that gets further is kept, in this order: nudge the
//     nearest mark (up to 2 blocks), a mark that is not needed (a pad already jumps) removed, a jump added where none
//     was marked, the spike or block that killed removed. Every change is listed with its spot: "~" adjusted, "x" a
//     piece of the drawing that could not stay as drawn.
//
//   const F = require("../lib/sketchfit.js")     // browser: GD.SKETCHFIT (after sketch.js and physics.js)
//   const r = F.fit(sketch, { maxRounds, theme })  -> { sketch: fitted copy, changes: [{x, mark, text}], clear, dieX, why,
//                                               events, presses, level: convert() of the fitted sketch, rounds }
// Pure JS (node and browser). Test: node tests/sketchfit.js. Tool: node tools/sketch.js <id> --fit.
(function (OUT) {
  "use strict";
  const NODE = typeof module !== "undefined" && module.exports === OUT;
  const G = NODE ? Object.assign({}, require("./gd.js"), require("./objects.js"), require("./physics.js")) : OUT;
  const SK = NODE ? require("./sketch.js") : OUT.SKETCH;
  const RD = NODE ? require("./sketchread.js") : OUT.SKETCHREAD;   // reading the design first (SKETCHBOARD.md "Reading the design")
  const INK = NODE ? require("./sketchink.js") : OUT.SKETCHINK;   // his freehand pen read as blocks / hazards / path (SKETCHBOARD.md "Reading the freehand pen")
  // themes: a kit that dresses the fitted level (gameplay untouched). Picked by opts.theme, sk.theme, or a theme's word in the
  // sketch's name or its written notes ("prison escape" -> prison). A built sketch's look goes here as a kit, never into one level.
  const THEMES = { prison: { words: /\bprison|\bjail|\bcell block/i, kit: () => NODE ? require("../tools/prisonkit.js") : OUT.PRISONKIT } };
  function themeOf(sk, opts) {
    const want = opts && opts.theme !== undefined ? opts.theme : sk.theme; if (want === false || want === "none") return null;
    if (want) return THEMES[want] ? want : null;
    const said = [sk.name || ""].concat((sk.items || []).filter(it => it.text).map(it => it.text)).join(" ");
    return Object.keys(THEMES).find(k => THEMES[k].words.test(said)) || null;
  }
  function dressTheme(lv, theme) {
    const kit = theme && THEMES[theme].kit(); if (!kit || !kit.dress || !lv) return lv;
    const objects = kit.dress(lv);
    return Object.assign({}, lv, { objects, theme, levelStr: G.serializeLevel({ header: lv.header, objects }) });
  }
  const B = 30, snap = y => Math.round(y / B) * B, colOf = x => Math.floor(x / B), cx = c => c * B + 15;
  const clone = o => JSON.parse(JSON.stringify(o));
  const isPortal = w => /^(portal|grav|size|speed|dual):/.test(w), isOrb = w => /^orb:/.test(w), isPad = w => /^pad:/.test(w);
  const yAt = (pts, x) => SK.topAt(pts, Math.max(pts[0][0], Math.min(pts[pts.length - 1][0], x)));
  const span = pts => { const xs = pts.map(p => p[0]); return [Math.min(...xs), Math.max(...xs)]; };
  // 📌 a piece the user pinned (or moved by hand while 🧩 was on) is never moved, lowered or taken out by the fitter
  const pinned = it => !!(it && it.pin);
  // the one-tap choices on a change: plain data ops on the user's own sketch (apply() below), item = index in sk.items
  const C = {
    take: (label, ops) => ({ label: label || "✓ take it", ops }),
    pin: i => ({ label: "📌 keep mine", ops: [{ op: "pin", item: i }] }),
    press: (x, label) => ({ label: label || "+ jump here", ops: [{ op: "press", x: +x.toFixed(1) }] }),
    note: (x, y, text) => ({ label: "✎ Claude fixes it", ops: [{ op: "note", x: +x.toFixed(1), y: +(y || 90).toFixed(1), text }] }),
  };

  // ---- 1. tidy ----
  function tidy(sk, changes) {
    const items = sk.items, ground = items.filter(it => it.k === "stroke" && it.pen === "ground" && !SK.isLoop(it.pts));
    const spikeLines = items.filter(it => it.k === "stroke" && it.pen === "spikes" && !SK.isLoop(it.pts));
    const stamps = items.filter(it => it.k === "stamp" && !/^prop:/.test(it.what));
    for (const g of ground) g.pts = g.pts.slice().sort((a, b) => a[0] - b[0]);
    // floors and ceilings
    for (const g of ground) {
      const [a, b] = span(g.pts); let under = 0;
      for (const s of stamps) if (s.x > a && s.x < b && s.y < yAt(g.pts, s.x) - 20 && s.y > yAt(g.pts, s.x) - 400) under++;
      for (const l of spikeLines) for (const p of l.pts) if (p[0] > a && p[0] < b && p[1] < yAt(g.pts, p[0]) - 25 && p[1] > yAt(g.pts, p[0]) - 400) { under++; break; }
      for (const h of ground) if (h !== g) { const [c, d] = span(h.pts), m = (Math.max(a, c) + Math.min(b, d)) / 2;
        if (Math.min(b, d) - Math.max(a, c) > 45 && yAt(h.pts, m) < yAt(g.pts, m) - 60) under++; }
      g.role = under ? "ceiling" : "floor";
    }
    // per column: floor tops and ceiling bottoms
    const floorTop = new Map(), ceilBot = new Map();
    const setTop = (c, t) => { if (!floorTop.has(c) || floorTop.get(c) < t) floorTop.set(c, t); };
    for (const g of ground) {
      const [a, b] = span(g.pts), c0 = colOf(a + 8), c1 = colOf(b - 8), cols = [];
      for (let c = c0; c <= c1; c++) cols.push({ c, y: snap(yAt(g.pts, cx(c))), raw: yAt(g.pts, cx(c)) });
      for (let i = 1; i + 1 < cols.length; i++)   // a one-column wobble
        if (cols[i - 1].y === cols[i + 1].y && cols[i].y !== cols[i - 1].y && Math.abs(cols[i].y - cols[i - 1].y) <= B) cols[i].y = cols[i - 1].y;
      const built = [];
      if (g.role === "ceiling") {
        for (const k of cols) { const bot = Math.max(B, k.y); built.push({ id: 1, x: cx(k.c), y: bot + 15 }, { id: 1, x: cx(k.c), y: bot + 45 }); ceilBot.set(k.c, Math.min(ceilBot.has(k.c) ? ceilBot.get(k.c) : 1e9, bot)); }
      } else {
        const fill = (c, top) => { for (let y = top - 15; y > 0; y -= B) built.push({ id: 1, x: cx(c), y }); };
        cols.forEach((k, i) => {
          const prev = i ? cols[i - 1].y : (floorTop.get(k.c - 1) || 0), d = k.y - prev;
          const rise = yAt(g.pts, cx(k.c) + 15) - yAt(g.pts, cx(k.c) - 15), wide = yAt(g.pts, cx(k.c) + 45) - yAt(g.pts, cx(k.c) - 45);
          const gentle = Math.abs(rise) <= 33 && Math.abs(wide) <= 99;   // drawn at 45 degrees or less: a slope; steeper: a wall
          k.y = Math.max(0, k.y);
          if (d === B && (gentle || i === 0)) {                                  // a 45-degree slope (or the ramp in)
            built.push({ id: 1338, x: cx(k.c), y: prev + 15 }); fill(k.c, prev);
            if (i === 0) changes.push({ x: cx(k.c), mark: "~", text: "the ground line starts a block up: a ramp in" });
          } else if (d === -B && gentle && i) { built.push({ id: 1338, x: cx(k.c), y: k.y + 15, flipX: true }); fill(k.c, k.y); }
          else fill(k.c, k.y);
          setTop(k.c, k.y);
        });
      }
      g.built = built; g.cols = cols.map(k => [k.c, k.y]);
    }
    // portals: standing on the floor under them (or hanging from the ceiling over them) when drawn near one. A portal of
    // a mode with a band (ship, UFO, wave, swing 10 blocks, ball 8, spider 9: lib/physics.js BAND, GD's own rule) sets the
    // floor and ceiling from its height; it goes as high as a player on the floor still touches, so the band starts on
    // that floor, and a ceiling drawn above the band comes down to it (the player could never reach it in GD)
    const BAND = { ship: 300, ufo: 300, wave: 300, swing: 300, ball: 240, spider: 270 };
    const portals = stamps.filter(s => isPortal(s.what) && !/^speed:/.test(s.what)).sort((a, b) => a.x - b.x);
    for (const s of portals) {
      const c = colOf(s.x), h = G.objInfo(SK.STAMPS[s.what]).hit, half = h ? h.h / 2 : 43, mode = /^portal:/.test(s.what) && s.what.slice(7);
      const ft = floorTop.has(c) ? floorTop.get(c) : 0, cb = ceilBot.get(c), y0 = s.y;
      if (pinned(s)) continue;
      if (cb != null && cb - s.y < s.y - ft && cb - s.y < 150) s.y = cb - half; else if (s.y - ft < 150) s.y = ft + (BAND[mode] ? 60 : half);
      if (Math.abs(s.y - y0) > 12) changes.push({ x: s.x, mark: "~", item: s._i, text: `${s.what} put ${s.y > y0 ? "up" : "down"} ${(Math.abs(s.y - y0) / B).toFixed(1)} blocks, onto the path by the ${s.y > (cb || 1e9) - 100 ? "ceiling" : "floor"}`,
        choices: [C.take(null, [{ op: "move", item: s._i, x: s.x, y: s.y }]), C.pin(s._i)] });
    }
    portals.filter(s => /^portal:/.test(s.what)).forEach((p, i, ms) => {
      const H = BAND[p.what.slice(7)]; if (!H) return;
      const x1 = i + 1 < ms.length ? ms[i + 1].x : Infinity, bf = Math.max(0, Math.floor((p.y - H / 2) / B) * B), top = bf + H;
      for (const g of ground) if (g.role === "ceiling" && !pinned(g)) {
        let moved = 0, at = null;
        for (const k of g.cols) { const x = cx(k[0]); if (x < p.x || x >= x1 || k[1] <= top) continue;
          const d = k[1] - top; for (const b of g.built) if (b.x === x) b.y -= d; moved = Math.max(moved, d); at = at == null ? x : at; k[1] = top; ceilBot.set(k[0], top); }
        if (moved) changes.push({ x: at, mark: "~", item: g._i, text: `the ceiling over the ${p.what.slice(7)} part comes down ${(moved / B).toFixed(0)} blocks to ${top}: in GD a ${p.what.slice(7)} portal gives a band of ${H / B} blocks from where it stands (${bf} to ${top}), anything higher is out of reach`,
          choices: [C.take("✓ lower my line", [{ op: "lower", item: g._i, x0: p.x, x1: x1 === Infinity ? 1e9 : x1, top }]), C.pin(g._i)] });
      }
    });
    // spikes
    let based = 0, attached = 0;
    for (const l of spikeLines) {
      const built = [], seen = new Set(), pts = l.pts;
      const [a, b] = span(pts), cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      // where the play is, for a free line: the nearest thing above or below it
      let best = null;
      for (const s of stamps) if (s.x > a - 60 && s.x < b + 60 && Math.abs(s.y - cy) < 400 && (!best || Math.abs(s.y - cy) < Math.abs(best))) best = s.y - cy;
      for (const o of spikeLines) if (o !== l) { const [c, d] = span(o.pts); if (Math.min(b, d) - Math.max(a, c) > 30) { const oy = o.pts.reduce((s, p) => s + p[1], 0) / o.pts.length; if (Math.abs(oy - cy) < 300 && (!best || Math.abs(oy - cy) < Math.abs(best))) best = oy - cy; } }
      const up = best == null || best > 0;
      for (const p of SK.walk(SK.simplify(pts, 3), B, 15)) {
        const c = colOf(p.x), ft = floorTop.has(c) ? floorTop.get(c) : 0, cb = ceilBot.get(c), flat = Math.abs(p.dy) < 0.45;
        if (p.y - ft > -20 && p.y - ft < 60) { if (!seen.has(c)) { seen.add(c); built.push({ id: 8, x: cx(c), y: ft + 15 }); attached++; } continue; }
        if (cb != null && cb - p.y > -20 && cb - p.y < 60) { if (!seen.has(c)) { seen.add(c); built.push({ id: 8, x: cx(c), y: cb - 15, rot: 180 }); attached++; } continue; }
        if (flat) {
          if (seen.has(c)) continue; seen.add(c); const base = snap(p.y);
          if (up) { built.push({ id: 8, x: cx(c), y: base + 15 }, { id: 1, x: cx(c), y: base - 15 }); setTop(c, base); }
          else { built.push({ id: 8, x: cx(c), y: base - 15, rot: 180 }, { id: 1, x: cx(c), y: base + 15 }); }
          based++; continue;
        }
        // a slanted free line (a corridor wall): the spike turned to it, pointing to the play side
        let nx = -p.dy, ny = p.dx; if ((ny > 0) !== up) { nx = -nx; ny = -ny; }
        const rot = Math.round(Math.atan2(nx, ny) * 180 / Math.PI), r = rot * Math.PI / 180;
        built.push({ id: 8, x: +(p.x + Math.sin(r) * 15).toFixed(1), y: +(p.y + Math.cos(r) * 15).toFixed(1), rot: (rot + 360) % 360 });
      }
      l.built = built;
    }
    if (based) changes.push({ x: null, mark: "~", text: based + " floating spikes got a block under them (spikes stand on something in GD)" });
    // pads onto a surface
    for (const s of stamps) if (isPad(s.what) && !pinned(s)) {
      const c = colOf(s.x), ft = floorTop.has(c) ? floorTop.get(c) : 0, cb = ceilBot.get(c);
      if (cb != null && cb - s.y < s.y - ft) { s.y = cb - 15; s.flipY = true; } else s.y = ft + 15;
      s.x = cx(c);
    }
    // marks: only x matters
    for (const it of items) if (it.k === "press") it.y = null;
    return { floorTop, ceilBot };
  }

  // ---- the marks as inputs: taps in cube / ball / spider ..., toggles in wave and ship ----
  function modeAt(sk) {
    const ps = sk.items.filter(it => it.k === "stamp" && /^portal:/.test(it.what) && !it.off).map(it => ({ x: it.x, m: it.what.slice(7) })).sort((a, b) => a.x - b.x);
    return x => { let m = "cube"; for (const p of ps) if (p.x <= x) m = p.m; return m; };
  }
  function events(sk) {
    const TPS = G.PHYS.TPS, mode = modeAt(sk), ev = [], tick = x => Math.max(0, Math.round(SK.xToTime(sk, x) * TPS));
    const marks = sk.items.filter(it => it.k === "press").sort((a, b) => a.x - b.x);
    const portals = sk.items.filter(it => it.k === "stamp" && /^portal:/.test(it.what) && !it.off).map(it => it.x).sort((a, b) => a - b);
    let holding = false;
    for (const m of marks) {
      const fly = /^(wave|ship|swing)$/.test(mode(m.x));
      if (fly) {
        const t = tick(m.x);
        if (!holding) { ev.push({ tick: t, type: "press" }); holding = true; }
        else { ev.push({ tick: t, type: "release" }); holding = false; }
        const nextPortal = portals.find(p => p > m.x), nextMark = marks.find(o => o.x > m.x);
        if (holding && nextPortal != null && (!nextMark || nextMark.x > nextPortal)) { ev.push({ tick: tick(nextPortal) - 1, type: "release" }); holding = false; }
        continue;
      }
      const t = tick(m.x);
      if (m.x1 != null && m.x1 > m.x + 6) ev.push({ tick: t, type: "press" }, { tick: Math.max(t + 1, tick(m.x1)), type: "release" });
      else ev.push({ tick: t, type: "press" }, { tick: t + 1, type: "release" });
    }
    ev.sort((a, b) => a.tick - b.tick || (a.type === "release" ? -1 : 1));
    return ev.filter((e, i) => !(ev[i + 1] && ev[i + 1].tick === e.tick));
  }

  // ---- 2. fit by replay ----
  function play(sk) {
    const lv = SK.convert(sk), w = G.makeWorld(lv.play, lv.header), ev = events(sk), r = G.run(w, ev);
    const clear = !!(r.done || (!r.dead && r.end.x >= w.endX - 5));
    return { lv, w, ev, r, clear, x: clear ? Infinity : r.end.x };
  }
  // the marks' exact ticks: a beam search, mark by mark. Each mark may move up to R ticks (about 1.5 blocks at 1x) or
  // be left out (costly); between marks nothing is pressed. In wave / ship a mark toggles hold; leaving those modes lets go.
  const FLY = { wave: 1, ship: 1 };
  const cl = s => { const c = { ...s }; c.used = s.used.slice(); return c; };
  function timing(w, nominal, opts) {
    const R = opts.R || 40, STEP = opts.step || 2, K = opts.beam || 14, SKIP = 400, max = Math.ceil((w.endX / (G.SPEEDS[0].x * 60) + 5) * G.PHYS.TPS);
    let far = null;
    // his drawn path is THE route (Evgeni 2026-12-14): every 8 ticks off his line costs PW per block off, so of the timings
    // that clear, the one that runs along what he drew wins (landing on the floor he drew, not the one under it)
    const PY = opts.pathY || null, PW = opts.pathW || 4;
    // the drawn portals: a plan that goes past one without taking it costs as much as leaving out a mark
    const PORT = w.objects.map(o => ({ o, d: G.objInfo(o.id) })).filter(p => p.d.kind === "mode" || p.d.kind === "gravity")
      .map(p => ({ x: p.o.x, mode: p.d.kind === "mode" ? p.d.mode : null, grav: p.d.kind === "gravity" ? p.d.grav : null })).sort((a, b) => a.x - b.x);
    const passPortals = n => { while (n.pi < PORT.length && n.s.x > PORT[n.pi].x + 20) { const p = PORT[n.pi++];
      if (p.mode ? n.s.mode !== p.mode : n.s.grav !== p.grav) n.dev += 400; } };
    const idle = n => { // one tick with nothing pressed
      if (n.held && !FLY[n.s.mode]) { n.held = false; n.ev.push({ tick: n.s.tick, type: "release" }); }
      if (n.hu && n.s.tick >= n.hu) { n.hu = 0; n.ev.push({ tick: n.s.tick, type: "release" }); }   // the end of a robot's hold
      G.step(w, n.s, { press: false, held: n.held || !!n.hu }); passPortals(n);
      if (PY && (n.s.tick & 7) === 0) { const py = PY(n.s.x); if (py != null) n.dev += PW * Math.min(Math.abs(n.s.y - py), 120) / B; }
      if (n.s.dead && (!far || n.s.x > far.x)) far = { x: n.s.x, y: n.s.y, why: n.s.why, killer: n.s.killer, tick: n.s.tick, ev: n.ev.slice() };
      return !n.s.dead;
    };
    const until = (n, t) => { while (n.s.tick < t && !n.s.done) if (!idle(n)) return false; return true; };
    const press = (n, L) => {
      const t = n.s.tick;
      if (L > 1 && !FLY[n.s.mode]) { n.ev.push({ tick: t, type: "press" }); n.hu = t + L; G.step(w, n.s, { press: true, held: true }); }
      else if (FLY[n.s.mode]) { n.held = !n.held; n.ev.push({ tick: t, type: n.held ? "press" : "release" }); G.step(w, n.s, { press: n.held, held: n.held }); }
      else { n.ev.push({ tick: t, type: "press" }, { tick: t + 1, type: "release" }); G.step(w, n.s, { press: true, held: true }); }
      if (n.s.dead && (!far || n.s.x > far.x)) far = { x: n.s.x, y: n.s.y, why: n.s.why, killer: n.s.killer, tick: n.s.tick, ev: n.ev.slice() };
      return !n.s.dead;
    };
    const key = n => [Math.round(n.s.y), Math.round(n.s.vy * 2), n.s.grav, n.s.mode, n.held ? 1 : 0, n.hu ? n.hu - n.s.tick : 0, n.s.used.join(".")].join(":");
    let beam = [{ s: G.startState(w), held: false, ev: [], dev: 0, skipped: [] }], prev = beam;
    for (let i = 0; i < nominal.length; i++) {
      const T = nominal[i], lo = Math.max(0, T - R), hi = T + R, nextLo = i + 1 < nominal.length ? Math.max(0, nominal[i + 1] - R) : max, cand = [];
      for (const n0 of beam) {
        const n = { s: cl(n0.s), held: n0.held, hu: n0.hu || 0, pi: n0.pi || 0, ev: n0.ev.slice(), dev: n0.dev, skipped: n0.skipped };
        if (!until(n, lo)) continue;
        for (let t = Math.max(lo, n.s.tick); t <= hi && !n.s.done; t++) {
          if ((t - lo) % STEP === 0) for (const L of n.s.mode === "robot" ? [1, 15, 30, 45] : [1]) {   // a robot jumps higher the longer it is held
            const b = { s: cl(n.s), held: n.held, hu: 0, pi: n.pi, ev: n.ev.slice(), dev: n.dev + Math.abs(t - T) + (L > 1 ? 3 : 0), skipped: n.skipped }; if (press(b, L)) cand.push(b); }
          if (!idle(n)) break;
        }
        if (!n.s.dead) cand.push({ s: n.s, held: n.held, hu: n.hu, pi: n.pi, ev: n.ev, dev: n.dev + SKIP, skipped: n.skipped.concat([i]) });
      }
      const alive = [];
      for (const c of cand) if (until(c, Math.max(nextLo, c.s.tick))) alive.push(c);
      alive.sort((a, b) => a.dev - b.dev);
      const seen = new Set(); beam = [];
      for (const c of alive) { const k = key(c); if (seen.has(k)) continue; seen.add(k); beam.push(c); if (beam.length >= K) break; }
      if (!beam.length) return { ok: false, far, stage: i, best: prev[0] ? prev[0].ev : [] };
      prev = beam;
    }
    for (const n of beam) { while (!n.s.done && !n.s.dead && n.s.tick < max) idle(n); if (n.s.done || (!n.s.dead && n.s.x >= w.endX - 5)) return { ok: true, events: n.ev, skipped: n.skipped, dev: n.dev, far }; }
    return { ok: false, far, stage: nominal.length, best: beam[0] ? beam[0].ev : [] };
  }

  // the 〰 path pen (the sketch board, SKETCHBOARD.md): where the drawn player path starts to climb is a jump. Only where
  // no "click here" mark is within a block and a half; the fitter then moves / drops / adds marks as with drawn ones.
  function pathPresses(sk) {
    const out = [], have = sk.items.filter(it => it.k === "press").map(it => it.x);
    for (const it of sk.items) {
      if (it.k !== "stroke" || it.pen !== "path" || !it.pts || it.pts.length < 2 || it.mode) continue;   // a flown trail: followFly
      const pts = it.pts[0][0] <= it.pts[it.pts.length - 1][0] ? it.pts : it.pts.slice().reverse(), rs = [];
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 5));
        for (let j = 1; j <= n; j++) rs.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n]); }
      let i = 0;
      while (i < rs.length - 1) {
        // a climb: rising at least 0.35 per unit for 20+ units and 30+ units in all
        let j = i; while (j + 1 < rs.length && rs[j + 1][1] - rs[j][1] >= 0.35 * Math.max(0.5, rs[j + 1][0] - rs[j][0]) && rs[j + 1][0] > rs[j][0] - 1) j++;
        if (j > i && rs[j][0] - rs[i][0] >= 12 && rs[j][1] - rs[i][1] >= 30) {
          const x = +rs[i][0].toFixed(1); if (!have.concat(out).some(h => Math.abs(h - x) < 45)) out.push(x); i = j;
        } else i++;
      }
      // an orb his trail runs through (within a block of it) is taken: a press there, and no jump read off the climb it
      // makes (a blue orb's flip between floor and roof is drawn as the trail crossing over: his prison corridor)
      for (const o of sk.items) {
        if (o.k !== "stamp" || !isOrb(o.what) || o.off) continue;
        let d = 1e9; for (const p of rs) d = Math.min(d, Math.hypot(p[0] - o.x, p[1] - o.y));
        if (d > 40) continue;
        for (let k = out.length - 1; k >= 0; k--) if (Math.abs(out[k] - o.x) < 50) out.splice(k, 1);
        const x = +(o.x - 6).toFixed(1); if (!have.concat(out).some(h => Math.abs(h - x) < 20)) out.push(x);
      }
    }
    return out.sort((a, b) => a - b);
  }
  // a trail read as flown (sketchink: it.mode "ufo"): the player flown along it in the real physics, a tap each time it
  // sinks under the trail and is falling, at least 10 ticks apart; the taps become marks the timing rounds then polish
  // a trail read as flown (sketchink: it.mode "ufo"): the player flown along it in the real physics, a tap each time it
  // sinks under the trail and is falling; a few tap styles (how far ahead it looks, how low it lets itself sink, how
  // often it taps) are tried and the one that gets furthest along his line is kept; its taps become marks the timing
  // rounds then polish
  function followFly(sk, changes, events) {
    const trails = sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.mode && it.pts && it.pts.length > 1)
      .map(it => Object.assign(it.pts.slice().sort((a, b) => a[0] - b[0]), { mode: it.mode }));
    if (!trails.length) return 0;
    const lv = SK.convert(sk), w = G.makeWorld(lv.play, lv.header);
    const ty = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [a, b] = [pts[i - 1], pts[i]], f = (x - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; } return null; };
    const xEnd = Math.max(...trails.map(p => p[p.length - 1][0]));
    const evAt = new Map(); for (const e of events || []) {   // as G.run reads them: a number = a tap (press, release next tick)
      if (typeof e === "number") { evAt.set(e, "press"); if (!evAt.has(e + 1)) evAt.set(e + 1, "release"); } else evAt.set(e.tick, e.type); }
    const fly = (lead, band, gap) => {
      const s = G.startState(w), taps = []; let last = -99, held = false;
      while (!s.dead && !s.done && s.x < xEnd + 30 && s.tick < 240 * 120) {
        let press = false;
        const pts = trails.find(p => p.mode === s.mode && s.x >= p[0][0] - 60 && s.x <= p[p.length - 1][0]);
        if (!pts) {   // the route the timing found so far, up to the flown trail
          const e = evAt.get(s.tick); if (e === "press") { press = true; held = true; } else if (e === "release") held = false;   // as G.run does it
          G.step(w, s, { press, held }); continue; }
        const want = ty(pts, Math.min(pts[pts.length - 1][0], s.x + lead));
        if (s.mode === "ufo") {   // a tap when it sinks under the line and falls
          held = false;
          if (want != null && s.y < want - band && s.vy < 0 && s.tick - last >= gap) { press = true; last = s.tick; taps.push({ x: +s.x.toFixed(1), y: s.y }); }
          G.step(w, s, { press, held: press }); continue; }
        // ship / wave: held while under the line, let go over it (a mark at each change)
        const want2 = want == null ? held : held ? s.y < want + band / 3 : s.y < want - band / 3;
        if (want2 !== held && s.tick - last >= Math.max(2, gap >> 2)) { held = want2; press = held; last = s.tick; taps.push({ x: +s.x.toFixed(1), y: s.y }); }
        G.step(w, s, { press, held });
      }
      return { taps, x: s.x, ok: !s.dead };
    };
    let best = null;
    for (const lead of [20, 35, 10, 50]) for (const band of [12, 6, 18]) for (const gap of [24, 30, 18]) {
      const r = fly(lead, band, gap); if (!best || r.x > best.x) best = r; if (r.ok) break; }
    const n = best.taps.length;
    if (!n) return 0;
    for (const it of sk.items) if (it.k === "press" && !it.fly && trails.some(p => it.x > p[0][0] - 30 && it.x < p[p.length - 1][0])) it.x = -1e6;   // cube marks inside the flight go
    for (const t of best.taps) sk.items.push({ k: "press", x: t.x, y: t.y, fromPath: true, fly: true });
    changes.push({ x: trails[0][0][0], mark: "~", text: `${n} ${trails[0].mode === "ufo" ? "UFO taps" : trails[0].mode + " holds and lets go"} flown along your trail${best.ok ? "" : ` (it gets to block ${(best.x / B).toFixed(1)} of ${(xEnd / B).toFixed(0)})`}` });
    return n;
  }
  // his drawn 〰 path as a height along x (the player's centre), or null where he drew none
  function pathLine(sk) {
    const segs = [];
    for (const it of sk.items) if (it.k === "stroke" && it.pen === "path" && it.pts && it.pts.length > 1) {
      const pts = it.pts.slice().sort((a, b) => a[0] - b[0]); for (let i = 1; i < pts.length; i++) if (pts[i][0] > pts[i - 1][0]) segs.push([pts[i - 1], pts[i]]); }
    if (!segs.length) return null;
    return x => { let best = null; for (const [a, b] of segs) if (x >= a[0] && x <= b[0]) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (best == null || Math.abs(y) < Math.abs(best)) best = y; } return best; };
  }
  // floating-structure play sealed (Evgeni 2026-12-14: "it should be completely blocked by spikes from top and bottom (if i
  // fall up or down i die) cant use the ground or floor ... we can even make it hidden"): a row of hidden kill spikes on
  // GD's ground under the structures and one a row over the highest structure / path, from his first floating structure to
  // his last one. Columns a structure fills to the ground, and spots his path comes within 1.5 blocks of, stay open.
  // Only for a sketch with a drawn path and 2+ floating structures and no floor of his own; sk.seal / opts.seal false = off.
  function sealPlay(sk, changes) {
    if (sk.seal === false || sk.items.some(it => it.k === "seal")) return 0;
    const py = pathLine(sk); if (!py) return 0;
    const own = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "ground") && it.ink !== "seal");
    if (own.some(it => it.pen === "ground" && it.ink !== "ramp" && it.role !== "ceiling")) return 0;   // he drew a floor: the floor is his
    const lv = SK.convert(sk), sol = lv.play.filter(o => { const k = G.objInfo(o.id).kind; return (k === "solid" || k === "slope") && o.y < 880; });
    const isl = sol.filter(o => !(o.src && o.src.ink === "ramp"));
    if (own.filter(it => it.ink !== "ramp").length < 2 || isl.length < 4) return 0;
    const ramp = sol.filter(o => o.src && o.src.ink === "ramp"), x0 = Math.max(Math.min(...isl.map(o => o.x)) - 15, ramp.length ? Math.max(...ramp.map(o => o.x)) + 15 : -1e9);
    const x1 = Math.max(...isl.map(o => o.x)) + 15;
    let top = Math.max(...isl.map(o => o.y + 15));
    for (let x = x0; x <= x1; x += 15) { const y = py(x); if (y != null) top = Math.max(top, y + 15); }
    const floorY = 15, roofY = Math.ceil((top + 45) / B) * B + 15;
    const filled = x => sol.some(o => Math.abs(o.x - x) < 15 && o.y - 15 < 31);
    const near = (x, y) => { for (let dx = -30; dx <= 30; dx += 15) { const p = py(x + dx); if (p != null && Math.abs(p - y) < 45) return true; } return false; };
    const floor = [], roof = [];
    for (let x = Math.floor(x0 / B) * B + 15; x <= x1; x += B) {
      if (!filled(x) && !near(x, floorY)) floor.push(x);
      if (!near(x, roofY) && !sol.some(o => Math.abs(o.x - x) < 15 && Math.abs(o.y - roofY) < 30)) roof.push(x);
    }
    if (floor.length) sk.items.push({ k: "seal", y: floorY, cells: floor });
    if (roof.length) sk.items.push({ k: "seal", y: roofY, roof: true, cells: roof });
    if (floor.length + roof.length) changes.push({ x: x0, mark: "≡", text: `sealed: hidden kill spikes on the ground under your structures (${floor.length} blocks) and over them at row ${((roofY - 15) / B).toFixed(0)} (${roof.length} blocks), from block ${(x0 / B).toFixed(0)} to ${(x1 / B).toFixed(0)}, so the ground and the sky can't be played` });
    return floor.length + roof.length;
  }
  function fit(sk0, opts) {
    opts = opts || {};
    let sk = clone(sk0); const changes = [], found = [];
    if (opts.ink !== false && INK) {
      const ik = INK.read(sk); sk = ik.sketch;
      for (const f of ik.found) { found.push(f); changes.push({ x: f.x, mark: "✍", text: f.text.replace(/^✍ /u, "") }); } }
    if (opts.read !== false && RD) {   // repeats, rhythm, mirrors and clean placement read before anything is built
      const rd = RD.read(sk); sk = rd.sketch;
      for (const f of rd.found) { found.push(f); changes.push({ x: f.x, mark: "≡", text: f.text.replace(/^[🔁🪞] /u, "") }); } }
    sk.items.forEach((it, i) => { it._i = i; });
    for (const x of pathPresses(sk)) { sk.items.push({ k: "press", x, y: 90, fromPath: true });
      changes.push({ x, mark: "~", text: `a jump read from the drawn path at block ${(x / B).toFixed(1)}` }); }   // the user's own index: the choices act on sk0.items[i]
    tidy(sk, changes);
    if (opts.seal !== false) sealPlay(sk, changes);
    // his drawn path is the route: the timing follows it, and the fitter never takes his spikes / blocks / stamps out or
    // moves his orbs to make it clear (it stops and says where instead); opts.strict false = the old free fitter
    const PL = pathLine(sk), strict = !!PL && opts.strict !== false;
    if (PL) opts = Object.assign({}, opts, { pathY: PL });
    const TPS = G.PHYS.TPS, tickOf = x => Math.round(SK.xToTime(sk, x) * TPS), xOfTick = t => SK.timeToX(sk, t / TPS);
    const marks = () => sk.items.filter(it => it.k === "press").sort((a, b) => a.x - b.x);
    let rounds = 0, res = null, lv = null, removed = 0, flown = false; const claimed = new Set();
    const MAX = opts.maxRounds || 25, MAXREMOVE = opts.maxRemove || 8;
    // a mode or gravity portal the path goes past without touching: it moves onto the path (a portal is drawn to be
    // taken; one the player misses means nothing in the level)
    const pullPortal = (path, fx) => { for (const p of sk.items.filter(it => it.k === "stamp" && !it.off && !pinned(it) && !claimed.has(it) && isPortal(it.what) && !/^speed:/.test(it.what) && it.x < fx).sort((a, b) => a.x - b.x)) {
      const q = path.find(st => st.x >= p.x); claimed.add(p); if (!q) continue;
      const want = /^portal:/.test(p.what) ? p.what.slice(7) : null, got = path.find(st => st.x >= p.x + 20);
      const taken = got && (want ? got.mode === want : got.grav === (p.what === "grav:up" ? -1 : 1));
      if (taken || Math.abs(q.y - p.y) < 8 || Math.abs(q.y - p.y) > 120) continue;   // more than 4 blocks off: the path is wrong, not the portal
      changes.push({ x: p.x, mark: "~", item: p._i, text: `${p.what} moved ${(Math.abs(q.y - p.y) / B).toFixed(1)} blocks ${q.y > p.y ? "up" : "down"} onto the path (the player went ${q.y > p.y ? "over" : "under"} it)`,
        choices: [C.take(null, [{ op: "move", item: p._i, x: p.x, y: Math.round(q.y) }]), C.pin(p._i)] });
      p.y = Math.round(q.y); return true;
    } return false; };
    while (rounds++ < MAX) {
      lv = SK.convert(sk); const w = G.makeWorld(lv.play, lv.header), ms = marks();
      res = timing(w, ms.map(m => tickOf(m.x)), opts);
      if (res.ok) {
        // report what the timing did to the marks
        ms.forEach((m, i) => { if (res.skipped.includes(i)) changes.push({ x: m.x, mark: "~", item: m._i, text: `your mark at block ${(m.x / B).toFixed(1)} is not needed (left out)`,
          choices: m._i == null ? [] : [{ label: "🗑 remove it", ops: [{ op: "delete", item: m._i }] }] }); });
        if (opts.fly !== false && !flown) { flown = true;   // a trail read as flown: fly it along his line, then time again
          const before = marks().length;
          for (const m of ms) if (res.skipped.includes(ms.indexOf(m)) && !m.fly) m.x = -1e6;
          sk.items = sk.items.filter(it => !(it.k === "press" && it.x < -1e5));
          if (followFly(sk, changes, res.events)) { sk.items = sk.items.filter(it => !(it.k === "press" && it.x < -1e5)); continue; }
          void before; }
        // a drawn portal the clearing route goes past: it moves onto the route and the timing runs again
        { const path = G.run(w, res.events).path; if (pullPortal(path, 1e9)) continue; }
        break;
      }
      // nothing gets through with the marks: change the drawing at the death, the least first
      const f = res.far; if (!f) break;
      // a death inside a trail read as flown: fly it first (the cube's marks cannot get through what he drew for the UFO)
      const flyX = Math.min(...sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.mode && it.pts).map(it => Math.min(...it.pts.map(p => p[0]))));
      if (opts.fly !== false && !flown && f.x >= flyX - 60) { flown = true;
        if (followFly(sk, changes, f.ev || res.best)) { sk.items = sk.items.filter(it => !(it.k === "press" && it.x < -1e5)); continue; } }
      // an orb next to a mark the player passes by: it goes where the player is at that press (one orb per mark; an orb
      // more than 4 blocks off is left: then the drawing means something else)
      const path = G.run(w, res.best).path; let pulled = false;
      if (!strict) for (const m of ms) {
        const orb = sk.items.filter(it => it.k === "stamp" && isOrb(it.what) && !it.off && !pinned(it) && !claimed.has(it) && it.x > m.x - 40 && it.x < m.x + 120)
          .sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
        if (!orb || tickOf(m.x) >= path.length) continue;
        let st = null, d = 1e9;   // the path's closest pass by the orb (before the mark's press changes it)
        for (let t = Math.max(0, tickOf(m.x) - 80); t < Math.min(path.length, tickOf(m.x) + 80); t++) { const q = path[t], e = Math.hypot(q.x + 6 - orb.x, q.y - orb.y); if (e < d) { d = e; st = q; } }
        if (!st || d > 120) continue;
        claimed.add(orb);
        if (d > 12) {
          const ch = { x: orb.x, mark: "~", item: orb._i, text: `${orb.what} moved ${(d / B).toFixed(1)} blocks onto the path, your mark with it` };
          orb.x = Math.round(st.x + 6); orb.y = Math.round(st.y); m.x = +st.x.toFixed(1); pulled = true;
          ch.choices = [C.take(null, [{ op: "move", item: orb._i, x: orb.x, y: orb.y }].concat(m._i != null ? [{ op: "move", item: m._i, x: m.x }] : [{ op: "press", x: m.x }])), C.pin(orb._i)];
          changes.push(ch); break;
        }
      }
      if (pulled) continue;
      if (pullPortal(path, f.x)) continue;
      const near = ms.filter(m => m.x > f.x - 160 && m.x < f.x + 20).length;
      const kill = f.killer, src = kill && kill.src;
      const addedNear = sk.items.some(it => it.k === "press" && it.added && Math.abs(it.x - f.x) < 100);
      if (!near || !addedNear && (f.why === "spike" || f.why === "block")) {   // a jump the drawing needs but nobody marked (the timing search places it)
        const x = xOfTick(f.tick - 30); sk.items.push({ k: "press", x: +x.toFixed(1), y: null, added: true });
        changes.push({ x, mark: "~", text: `a jump added at block ${(x / B).toFixed(1)} (for the ${f.why || "hit"} at ${(f.x / B).toFixed(1)})`, choices: [C.press(x, "✓ keep this jump")] });
        continue;
      }
      const stuck = (text, extra) => changes.push({ x: f.x, mark: "x", text, choices: [C.press(xOfTick(f.tick - 30), "+ jump before it")].concat(extra || [], [C.note(f.x, f.y, text)]) });
      if (++removed > MAXREMOVE) { stuck(`stopped here: no timing of your marks gets past the ${f.why || "hit"} at block ${(f.x / B).toFixed(1)}; change the drawing here (or tell Claude what you meant)`); break; }
      if (kill && kill.id !== 8 && G.objInfo(kill.id).kind !== "hazard") {   // a wall: never eaten block by block
        stuck(`stopped here: a wall at block ${(f.x / B).toFixed(1)} your marks can't get over (a lower step, a portal, an orb or a pad would)`); break; }
      if (strict && src && (src.built || src.k === "stamp")) { stuck(`stopped here: your drawn path runs into the ${f.why || "hit"} at block ${(f.x / B).toFixed(1)}; your drawing stays as it is (move the path or the piece, or tell Claude what you meant)`); break; }
      if (pinned(src)) { stuck(`stopped here: your 📌 ${src.what || src.pen} at block ${(f.x / B).toFixed(1)} stays, and no timing of your marks gets past it`, [{ label: "unpin it", ops: [{ op: "unpin", item: src._i }] }]); break; }
      if (src && src.built) {
        const i = src.built.findIndex(b => b.id === kill.id && Math.abs(b.x - kill.x) < 0.5 && Math.abs(b.y - kill.y) < 0.5);
        if (i >= 0) { src.built.splice(i, 1); changes.push({ x: kill.x, mark: "x", item: src._i, text: `${kill.id === 8 ? "a spike" : "a block"} at block ${(kill.x / B).toFixed(1)} taken out: no timing of your marks gets past it`,
          choices: [C.press(xOfTick(f.tick - 30), "+ jump before it"), C.pin(src._i), C.note(kill.x, kill.y, "a spike here the marks could not get past: make it work")] }); continue; }
      }
      if (src && src.k === "stamp") { src.off = true; changes.push({ x: src.x, mark: "x", item: src._i, text: `${src.what} at block ${(src.x / B).toFixed(1)} taken out: no timing of your marks gets past it`,
        choices: [C.take("🗑 take it out", [{ op: "delete", item: src._i }]), C.press(xOfTick(f.tick - 30), "+ jump before it"), C.pin(src._i)] }); continue; }
      break;
    }
    if (res && res.ok && opts.vary !== false) { const v = varyHazards(sk, res.events, changes); if (v) lv = v; }
    const ok = !!(res && res.ok), ev = ok ? res.events : (res && res.best) || [];   // not clear: the furthest partial plan, so the path shows up to the stop
    if (!ok && res && res.far && !changes.some(c => /^stopped here/.test(c.text))) { const t = `stopped here: no timing of your marks gets past the ${res.far.why || "hit"} at block ${(res.far.x / B).toFixed(1)}; change the drawing here (or tell Claude what you meant)`;
      changes.push({ x: res.far.x, mark: "x", text: t, choices: [C.press(xOfTick(res.far.tick - 30), "+ jump before it"), C.note(res.far.x, res.far.y, t)] }); }
    for (const it of sk.items) delete it._i;
    const theme = themeOf(sk0, opts);
    if (theme) { lv = dressTheme(lv, theme); changes.push({ x: 0, mark: "≡", text: `dressed as ${theme} (the ${theme} kit: walls, blocks, hazards drawn in its look; gameplay unchanged)` }); }
    return { sketch: sk, changes, found, theme, clear: ok, dieX: ok ? null : res && res.far && res.far.x, why: ok ? "" : res && res.far && res.far.why, events: ev, presses: ev.filter(e => e.type === "press").length, level: lv, rounds };
  }

  // a choice's ops on the user's own sketch (in place): move / pin / unpin / press / delete / note / lower; deletes last,
  // highest index first, so the indices of the others hold
  // ---- 3. the spikes pen means "a hazard" (the user, 2026-11-25: "when i mark spikes, i actually just mean a hazard ...
  // spikes, ground that kills you, saws"). Once the marks clear it, runs of floor / ceiling spikes take turns being
  // spikes, kill-ground (GD's ground thorns, id 9, as RobTop's pits use them) and saws half sunk in the surface; a run
  // keeps its new kind only if the same presses still clear the level, else it stays spikes. A line the user pinned, or
  // set to spikes only (it.hazard = "spikes"), is never changed.
  const KINDS = ["spike", "ground", "saw"];
  function hazardRuns(built) {
    const sp = built.map((b, i) => ({ b, i })).filter(o => o.b.id === 8 && ((o.b.rot || 0) % 180 === 0)).sort((p, q) => (p.b.rot || 0) - (q.b.rot || 0) || p.b.y - q.b.y || p.b.x - q.b.x);
    const runs = []; let cur = null;
    for (const o of sp) { if (cur && (o.b.rot || 0) === (cur[0].b.rot || 0) && Math.abs(o.b.y - cur[0].b.y) < 0.5 && Math.abs(o.b.x - cur[cur.length - 1].b.x - B) < 0.5) cur.push(o); else runs.push(cur = [o]); }
    return runs.sort((p, q) => p[0].b.x - q[0].b.x);
  }
  function asKind(run, kind) {
    const down = (run[0].b.rot || 0) === 180, base = run[0].b.y + (down ? 15 : -15), dir = down ? -1 : 1, out = [];
    if (kind === "ground") for (const o of run) out.push({ id: 9, x: o.b.x, y: base + 2 * dir, rot: down ? 180 : 0 });
    else if (kind === "saw") for (let i = 0; i < run.length; i += 2) {
      const pair = run[i + 1]; if (pair) out.push({ id: 89, x: (run[i].b.x + pair.b.x) / 2, y: base }); else out.push({ id: 98, x: run[i].b.x, y: base + 6 * dir });
    }
    return out;
  }
  function varyHazards(sk, ev, changes) {
    const lines = sk.items.filter(it => it.k === "stroke" && it.pen === "spikes" && it.built && !pinned(it) && it.hazard !== "spikes");
    let k = 0, lv = null; const got = { ground: 0, saw: 0 }, changed = [];
    for (const l of lines) for (const run of hazardRuns(l.built)) {
      const kind = KINDS[k++ % KINDS.length]; if (kind === "spike") continue;
      const keep = l.built, drop = new Set(run.map(o => o.i));
      l.built = keep.filter((b, i) => !drop.has(i)).concat(asKind(run, kind));
      const t = SK.convert(sk), w = G.makeWorld(t.play, t.header), r = G.run(w, ev);
      if (r.done || (!r.dead && r.end.x >= w.endX - 5)) { got[kind]++; lv = t; if (!changed.includes(l)) changed.push(l); } else l.built = keep;
    }
    if (got.ground + got.saw) changes.push({ x: null, mark: "~", item: changed.length === 1 ? changed[0]._i : undefined,
      text: `your spikes became a mix of hazards: ${[got.ground && got.ground + " stretch" + (got.ground > 1 ? "es" : "") + " of kill-ground", got.saw && got.saw + " with saws"].filter(Boolean).join(", ")} (the rest stay spikes; your marks still clear it)`,
      choices: [{ label: "▲ spikes only", ops: changed.filter(l => l._i != null).map(l => ({ op: "set", item: l._i, key: "hazard", value: "spikes" })) }] });
    return lv;
  }

  function apply(sk, ops) {
    const del = [];
    for (const o of ops) {
      const it = o.item != null ? sk.items[o.item] : null;
      if (o.op === "move" && it) { if (o.x != null) it.x = o.x; if (o.y != null && it.k !== "press") it.y = o.y; }
      else if (o.op === "pin" && it) it.pin = true;
      else if (o.op === "set" && it && /^(hazard)$/.test(o.key)) { if (o.value == null) delete it[o.key]; else it[o.key] = o.value; }
      else if (o.op === "unpin" && it) delete it.pin;
      else if (o.op === "press") { if (!sk.items.some(m => m.k === "press" && Math.abs(m.x - o.x) < 6)) sk.items.push({ k: "press", x: o.x, y: 90 }); }
      else if (o.op === "delete" && it) del.push(o.item);
      else if (o.op === "note") sk.items.push({ k: "stroke", pen: "note", pts: [[o.x - 20, (o.y || 90) + 40], [o.x + 20, (o.y || 90) + 40]], text: o.text || "" });
      else if (o.op === "lower" && it && it.pts) it.pts = it.pts.map(p => p[0] >= o.x0 && p[0] < o.x1 && p[1] > o.top ? [p[0], o.top] : p);
    }
    for (const i of del.sort((a, b) => b - a)) sk.items.splice(i, 1);
    return sk;
  }

  OUT.SKETCHFIT = { fit, tidy, events, apply, pathPresses, pathLine, sealPlay };
  if (NODE) Object.assign(OUT, OUT.SKETCHFIT);
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
