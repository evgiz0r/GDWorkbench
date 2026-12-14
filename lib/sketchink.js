// Reading his FREEHAND pen: a sketch drawn only with the note pen (boxes, lines, red marks, dashed coloured trails), as
// Evgeni draws them (SKETCHBOARD.md "Reading the freehand pen"; his 2026-12-14 rule: "complete the whole scene coherently ...
// considering the paths, difficulty ... not sloping, keeping symmetry and thematic stuff"). Runs on a COPY before
// lib/sketchread.js tidies it and lib/sketchfit.js builds it (fit opts.ink: false = off). Only when the sketch has no play
// pens of its own (a sketch drawn with ground / blocks / spikes / path keeps its notes as notes).
//   white / grey strokes   structure: a closed box = a block area, an open line = a platform line (floor, roof, wall)
//   red strokes            hazard: spikes along the line (a red mark on a floor = spikes on it; a red bar between boxes = a gate)
//   a dashed trail         3+ short strokes of one other colour in a row = the path he means the player to take (the 〰 pen)
//   anything else          stays a note (written text always does)
// SCALE: his boxes are blocks. The median height of the small closed boxes is one block, so the whole sketch is scaled
// to it (clamped 1x-3x); with no boxes, 1x. Then the drawing is lifted so its lowest structure stands 2 blocks over GD's
// ground (his rule: no ground blocks, floating structures) and the trail's start is moved to x 90.
//
//   const I = require("../lib/sketchink.js");   // browser: GD.SKETCHINK (after sketch.js)
//   const r = I.read(sketch) -> { sketch: copy with real pens, found: [{kind, text, x}], scale }
// Pure JS (node and browser). Test: node tests/sketchink.js.
(function (OUT) {
  "use strict";
  const B = 30;
  const clone = o => JSON.parse(JSON.stringify(o));
  const PLAY = { ground: 1, platform: 1, spikes: 1, path: 1, auto: 1 };
  const len = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  const box = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  function rgb(c) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || "#fff")); if (!m) return [255, 255, 255];
    const h = m[1].length === 3 ? m[1].split("").map(d => d + d).join("") : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  // white / grey / black = structure; a red hue = hazard; any other saturated colour = a trail colour
  function kindOf(c) {
    const [r, g, b] = rgb(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.25) return "white";
    let h = 0; const d = mx - mn;
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    return h < 18 || h > 335 ? "red" : "trail";
  }
  function isLoop(pts) {
    if (pts.length < 4) return false;
    const L = len(pts), a = pts[0], b = pts[pts.length - 1];
    return L > 40 && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(14, L * 0.15);
  }

  function read(sk0) {
    const sk = clone(sk0), found = [];
    const items = sk.items || [];
    if (items.some(it => it.k === "press" || it.k === "stroke" && PLAY[it.pen])) return { sketch: sk, found, scale: 1 };
    const notes = items.filter(it => it.k === "stroke" && it.pen === "note" && it.pts && it.pts.length >= 2);
    if (!notes.length) return { sketch: sk, found, scale: 1 };

    // 1. trails: short strokes of one trail colour, each starting near where the last ended
    const used = new Set(), trails = [];
    const byCol = {};
    for (const it of notes) if (kindOf(it.col) === "trail" && len(it.pts) < 70) (byCol[it.col] = byCol[it.col] || []).push(it);
    for (const col of Object.keys(byCol)) {
      const ds = byCol[col].map(it => { const p = it.pts[0][0] <= it.pts[it.pts.length - 1][0] ? it.pts : it.pts.slice().reverse(); return { it, p }; })
        .sort((a, b) => a.p[0][0] - b.p[0][0]);
      let run = [];
      const flush = () => { if (run.length >= 3) { trails.push({ col, pts: [].concat(...run.map(d => d.p)), n: run.length }); run.forEach(d => used.add(d.it)); } run = []; };
      for (const d of ds) {
        const last = run[run.length - 1];
        if (last) { const e = last.p[last.p.length - 1], s = d.p[0]; if (Math.hypot(s[0] - e[0], s[1] - e[1]) > 90 || s[0] < e[0] - 30) flush(); }
        run.push(d);
      }
      flush();
    }
    // 2. structure and hazards
    const loops = notes.filter(it => !used.has(it) && kindOf(it.col) === "white" && isLoop(it.pts));
    const hs = loops.map(it => box(it.pts)).filter(b => b.y1 - b.y0 >= 8 && b.y1 - b.y0 <= 60 && b.x1 - b.x0 <= 200).map(b => b.y1 - b.y0).sort((a, b) => a - b);
    const scale = hs.length >= 3 ? Math.max(1, Math.min(3, B / hs[hs.length >> 1])) : 1;
    let nBox = 0, nLine = 0, nRed = 0;
    for (const it of notes) {
      if (used.has(it)) { it.drop = true; continue; }
      const k = kindOf(it.col);
      if (k === "white") { it.pen = "platform"; if (isLoop(it.pts)) nBox++; else nLine++; }
      else if (k === "red") { it.pen = "spikes"; nRed++; }
    }
    sk.items = items.filter(it => !it.drop);
    for (const t of trails) sk.items.push({ k: "stroke", pen: "path", col: t.col, pts: t.pts, ink: true });
    // 3. scale to blocks, lift off GD's ground, start at the trail
    const play = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "spikes"));
    const pys = [].concat(...play.map(it => it.pts.map(p => p[1])));
    const firstX = trails.length ? Math.min(...trails.map(t => t.pts[0][0])) : Math.min(...[].concat(...play.map(it => it.pts.map(p => p[0])), [0]));
    const y0 = pys.length ? Math.min(...pys) : 0;
    const X = x => Math.round((90 + (x - firstX) * scale) * 10) / 10, Y = y => Math.round((60 + (y - y0) * scale) * 10) / 10;
    for (const it of sk.items) {
      if (it.pts) it.pts = it.pts.map(p => [X(p[0]), Y(p[1])]);
      if (it.x != null) { it.x = X(it.x); if (it.y != null) it.y = Y(it.y); }
      if (it.x1 != null) it.x1 = X(it.x1);
    }
    // the way in: the player starts on GD's ground, so the floor under the trail's start gets a 45-degree ramp up to it
    // (as tools/startramp.js does for built levels), and everything moves right to make room for the ramp
    let ramp = null;
    if (trails.length) {
      const t0 = sk.items.filter(it => it.ink).map(it => it.pts[0]).sort((a, b) => a[0] - b[0])[0];
      const under = sk.items.filter(it => it.k === "stroke" && it.pen === "platform" && !isLoop(it.pts)).map(it => {
        const b = box(it.pts); return { it, b }; })
        .filter(o => o.b.x0 - 40 <= t0[0] && o.b.x1 >= t0[0] && o.b.y1 <= t0[1] + 10 && o.b.y1 - o.b.y0 < 20)
        .sort((a, b) => b.b.y1 - a.b.y1)[0];
      if (under && under.b.y1 > 40) {
        const h = Math.round(under.b.y1 / B) * B, x0 = Math.round(under.b.x0 / B) * B, dx = Math.max(0, h + 90 - x0);
        if (dx) for (const it of sk.items) { if (it.pts) it.pts = it.pts.map(p => [p[0] + dx, p[1]]); if (it.x != null) it.x += dx; if (it.x1 != null) it.x1 += dx; }
        sk.items.push({ k: "stroke", pen: "ground", col: "#ffffff", pts: [[x0 + dx - h - 60, 0], [x0 + dx - h, 0], [x0 + dx, h]], ink: "ramp" });
        ramp = { x: x0 + dx, h };
      }
    }
    // the mode per trail: a trail that climbs or drops 2+ blocks with no floor of its own under most of it (it weaves
    // through the structures, as his prison maze does) cannot be a cube's run: it becomes a UFO stretch (a portal where it
    // starts, back to the cube where it ends unless he drew a portal there), and fit() flies it along his trail (followFly)
    const modes = [], solids = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "ground")).map(it => box(it.pts));
    for (const it of sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.ink === true)) {
      const pts = it.pts.slice().sort((a, b) => a[0] - b[0]), ys = pts.map(p => p[1]);
      const onFloor = pts.filter(([x, y]) => solids.some(b => b.x0 - 10 <= x && b.x1 + 10 >= x && b.y1 <= y + 5 && b.y1 >= y - 45)).length / pts.length;
      const range = Math.max(...ys) - Math.min(...ys);
      if (range < 60 || onFloor > 0.6) continue;
      // orbs or pads on the trail: he climbs it by them (a cube's path), not by flying
      if (sk.items.some(o => o.k === "stamp" && /^(orb|pad):/.test(o.what) && pts.some(p => Math.hypot(p[0] - o.x, p[1] - o.y) < 75))) continue;
      const swings = Math.round(range / B);
      const a = pts[0], b = pts[pts.length - 1];
      const drawn = sk.items.find(s => s.k === "stamp" && /^portal:/.test(s.what) && Math.abs(s.x - a[0]) < 90);
      it.mode = drawn && /^portal:(ufo|ship|wave)$/.test(drawn.what) ? drawn.what.slice(7) : "ufo";   // his own portal there wins
      if (!drawn) sk.items.push({ k: "stamp", what: "portal:ufo", x: Math.round(a[0] - 15), y: Math.round(a[1]), ink: true });
      else if (!/^portal:(ufo|ship|wave)$/.test(drawn.what)) { delete it.mode; continue; }
      if (!sk.items.some(s => s.k === "stamp" && /^portal:/.test(s.what) && s.x > b[0] - 30 && s.x < b[0] + 240))
        sk.items.push({ k: "stamp", what: "portal:cube", x: Math.round(b[0] + 15), y: Math.round(b[1]), ink: true });
      modes.push({ x: a[0], x1: b[0], swings, mode: it.mode });
    }
    // doors: a red upright line his trail runs through is a locked cell door that slides up as the player comes
    // (PRISON.md "door maze": "the doors on his path open, and nothing pops: they slide"); convert() gives it a group and
    // a move trigger ahead of it. Red lines the trail passes by stay hazards.
    let nDoor = 0;
    const flown = sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.ink === true).map(it => it.pts.slice().sort((a, b) => a[0] - b[0]));
    const yOn = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x && pts[i - 1][0] <= x) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-6, b[0] - a[0]); } return null; };
    for (const it of sk.items.filter(it => it.k === "stroke" && it.pen === "spikes" && !isLoop(it.pts))) {
      const b = box(it.pts); if (b.y1 - b.y0 < 2 * (b.x1 - b.x0) || b.y1 - b.y0 < 25) continue;
      const cx = (b.x0 + b.x1) / 2;
      if (flown.some(pts => { const y = yOn(pts, cx); return y != null && y >= b.y0 - 12 && y <= b.y1 + 12; })) { it.door = true; nDoor++; }
    }
    sk.inkScale = scale;
    const at = ramp ? ramp.x : trails.length ? X(firstX) : 90;
    found.push({ kind: "ink", x: at, text: `✍ read your pen: ${nBox} boxes and ${nLine} lines as blocks, ${nRed} red marks as hazards${nDoor ? ` (${nDoor} of them doors your trail runs through: they slide open as you come)` : ""}, ${trails.length} dashed trail${trails.length === 1 ? "" : "s"} as the path${ramp ? `; a ramp up to your first floor (${(ramp.h / B).toFixed(0)} blocks up)` : ""}; scaled ${scale.toFixed(2)}x (a drawn box = one block high)` });
    for (const m of modes) found.push({ kind: "ink", x: m.x, text: `✍ your trail climbs and drops ${m.swings} blocks through the structures, from block ${(m.x / B).toFixed(0)} to ${(m.x1 / B).toFixed(0)}: flown as a ${m.mode === "ufo" ? "UFO" : m.mode} along it` });
    return { sketch: sk, found, scale };
  }
  OUT.SKETCHINK = { read, kindOf, isLoop };
  if (typeof module !== "undefined" && module.exports === OUT) Object.assign(module.exports, OUT.SKETCHINK);
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
