// node tests/snow3d.js -- lib/snow3d.js, the ski levels' 3D look (tools/snowgd.js builds it in GD): the ball hike is a top-view section,
// the skier's heading turns smoothly, crowd and tree colours read on the snow, every hidden spike lies on a drawn wall.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("../tools/io.js");
const S3 = require("../lib/snow3d.js");
let bad = 0; const check = (ok, m) => { console.log((ok ? "ok   " : "FAIL ") + m); if (!ok) bad++; };
const done = () => { console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0); };
const lvl = readGdlvl(path.join(__dirname, "../levels/gdlm_snow_games.gdlvl")).level, S = S3.sections(GD, lvl);
check(S.length >= 3 && S.some(s => s.view === "top" && s.mode === "ball"), `sections: ${S.map(s => s.mode + "/" + s.view).join(" ")}`);
{ const TC = require("../tools/textcover.js"), { readGdlvl } = require("../tools/io.js"), f = require("path").join(__dirname, "../levels/gdlm_snow_games_3d.gdlvl");   // the 3 2 1 GO words are not under the board (GD sorts z per sheet: Evgeni 2026-12-04 "we dont see the numbers 3-2-1 in the game")
  if (require("fs").existsSync(f)) { const lv = readGdlvl(f).level, hid = TC.check(lv).concat(TC.covered(lv)).filter(q => /^(3|2|1|GO)$/.test(q.text)); check(!hid.length, `3D build: count words shown (${hid.length} hidden)`); } }
// nothing a spectator, a flower or a tree shows is snow-white on the snow (Evgeni 2026-12-04: "some people have white stuff which are hidden
// in the snow"): every colour a crowd / flora / tree part uses stays 10%+ darker than the snow, but for parts drawn over another body (the sign board sits in its dark frame, signFr)
{ const L = h => { const n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }, ON_BODY = new Set(["scarf1", "snowCap", "eye", "sign"]);
  const used = new Set(); for (let v = 0; v < 400; v++) { for (const k of ["stand", "sit", "sign", "dog"]) for (const back of [false, true]) S3.crowdParts(k, v * 7919, back).forEach(q => used.add(q.c));
    for (const k of ["fir", "snowfir", "round", "birch", "autumn"]) S3.treeParts(k, v * 7919, 1.5).forEach(q => used.add(q.c));
    for (const k of ["flower", "grass", "patch", "rock"]) S3.floraParts(k, v * 7919, false, false).forEach(q => used.add(q.c)); }
  const white = [...used].filter(c => S3.CROWD_COL[c] && !ON_BODY.has(c) && L(S3.CROWD_COL[c]) > 0.9 * L("#f4f9ff"));
  check(!white.length, `crowd / flora / tree colours read on the snow (${white.join(", ") || "none snow-white"})`); }
const top = S.find(s => s.view === "top"); check(top && top.roof > top.floor + 2, `the ball hike's banks: floor row ${top && top.floor}, roof row ${top && top.roof}`);
{ const xs = [], ys = []; for (let i = 0; i < 960; i++) { xs.push(i * 2.6); ys.push(150 + (i < 480 ? 0 : (i - 480) * 1.5)); }   // straight, then a turn
  const h = S3.headings({ xs, ys, ghost: new Uint8Array(960) }), step = Math.max(...Array.from(h).slice(1).map((a, i) => Math.abs(a - h[i])));
  check(Math.abs(h[100]) < 1e-3 && h[900] > 0.4 && step <= Math.PI * 240 / 180 / 240 + 1e-6, `the heading turns smoothly toward the route (max ${(step * 240 * 180 / Math.PI).toFixed(0)} deg/s, ends at ${(h[900] * 180 / Math.PI).toFixed(0)} deg)`);
  // the skis: the direction of movement within 0.1 s of a turn (Evgeni 2026-12-04: "the skis always point to the direction of the movement")
  const f = S3.headings({ xs, ys, ghost: new Uint8Array(960) }, { win: 0.05, rate: 1440, ease: 0.5 }), want = Math.atan2(1.5, 2.6);
  check(Math.abs(f[100]) < 1e-3 && Math.abs(f[480 + 24] - want) < 0.05 && Math.abs(f[900] - want) < 0.01, `the skis follow the movement (${(f[504] * 180 / Math.PI).toFixed(1)} deg 0.1 s after the turn, the path ${(want * 180 / Math.PI).toFixed(1)})`); }
{ // every hidden spike lies on a drawn wall (Evgeni 2026-12-04: "i keep dying to air" in the ship: a spammed cluster's outer spikes were
  // up to a cell off the run's mean spine, hidden and drawn nowhere); a spread cluster here and the shipped level
  const near = (r, h) => Math.min(...r.segs.map(([A, Bq]) => { const dx = Bq.x - A.x, dy = Bq.y - A.y, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((h.x - A.x) * dx + (h.y - A.y) * dy) / L)); return Math.hypot(h.x - A.x - t * dx, h.y - A.y - t * dy); }), ...r.posts.map(q => Math.hypot(h.x - q.x, h.y - q.y)));
  const offs = hz => { const H = S3.hazRuns(hz, null, "boards"); let n = 0; for (const r of H.runs) if (r.style !== "flags") for (const k of r.m) if (near(r, hz[k]) > 8) n++; return n; };
  const blob = []; for (let c = 0; c < 6; c++) for (let rr = 0; rr < 1 + (c % 3); rr++) blob.push({ x: c * 30 + 15, y: rr * 30 + 15, mode: "ship" });
  check(offs(blob) === 0, `a spread spike cluster: every spike on a drawn wall (${offs(blob)} off)`);
  const lf = path.join(__dirname, "../levels/gdlm_snow_games.gdlvl");
  if (fs.existsSync(lf)) { const L = require("../tools/io.js").readGdlvl(lf).level, hz = L.objects.filter(o => [8, 39, 103, 392].includes(o.id)).map(o => ({ x: o.x, y: o.y, mode: S3.sectionAt(S3.sections(GD, L), o.x).mode }));
    check(offs(hz) === 0, `Snow Games: every hidden spike on a drawn wall or post (${offs(hz)} off)`); } }
done();
