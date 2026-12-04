// node tests/snoweditor.js [--no-page] -- the Snow Games editor (tools/snoweditor.js, lib/snow3d.js): his ball hike is a top-view
// section, the hiker's heading turns smoothly, and the page shows the 3D view above the layout player and redraws it on a
// seek and on an edit (Evgeni 2026-12-03: "a proper layout editor together with the 3d view on top of it").
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http");
const { GD } = require("../tools/io.js");
const S3 = require("../lib/snow3d.js"), LPL = require("../lib/layoutplayer.js"), SE = require("../tools/snoweditor.js");
let bad = 0; const check = (ok, m) => { console.log((ok ? "ok   " : "FAIL ") + m); if (!ok) bad++; };
const done = () => { console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0); };
const e = SE.entry(), lvl = GD.parseLevel(e.level), S = S3.sections(GD, lvl);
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
  // the editor's skis: the direction of movement within 0.1 s of a turn (Evgeni 2026-12-04: "the skis always point to the direction of the movement")
  const f = S3.headings({ xs, ys, ghost: new Uint8Array(960) }, { win: 0.05, rate: 1440, ease: 0.5 }), want = Math.atan2(1.5, 2.6);
  check(Math.abs(f[100]) < 1e-3 && Math.abs(f[480 + 24] - want) < 0.05 && Math.abs(f[900] - want) < 0.01, `the skis follow the movement (${(f[504] * 180 / Math.PI).toFixed(1)} deg 0.1 s after the turn, the path ${(want * 180 / Math.PI).toFixed(1)})`); }
if (process.argv.includes("--no-page")) done();
{ // every hidden spike lies on a drawn wall (Evgeni 2026-12-04: "i keep dying to air" in the ship: a spammed cluster's outer spikes were
  // up to a cell off the run's mean spine, hidden and drawn nowhere); a spread cluster here and the shipped level
  const near = (r, h) => Math.min(...r.segs.map(([A, Bq]) => { const dx = Bq.x - A.x, dy = Bq.y - A.y, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((h.x - A.x) * dx + (h.y - A.y) * dy) / L)); return Math.hypot(h.x - A.x - t * dx, h.y - A.y - t * dy); }), ...r.posts.map(q => Math.hypot(h.x - q.x, h.y - q.y)));
  const offs = hz => { const H = S3.hazRuns(hz, null, "boards"); let n = 0; for (const r of H.runs) if (r.style !== "flags") for (const k of r.m) if (near(r, hz[k]) > 8) n++; return n; };
  const blob = []; for (let c = 0; c < 6; c++) for (let rr = 0; rr < 1 + (c % 3); rr++) blob.push({ x: c * 30 + 15, y: rr * 30 + 15, mode: "ship" });
  check(offs(blob) === 0, `a spread spike cluster: every spike on a drawn wall (${offs(blob)} off)`);
  const lf = path.join(__dirname, "../levels/gdlm_snow_games.gdlvl");
  if (fs.existsSync(lf)) { const L = require("../tools/io.js").readGdlvl(lf).level, hz = L.objects.filter(o => [8, 39, 103, 392].includes(o.id)).map(o => ({ x: o.x, y: o.y, mode: S3.sectionAt(S3.sections(GD, L), o.x).mode }));
    check(offs(hz) === 0, `Snow Games: every hidden spike on a drawn wall or post (${offs(hz)} off)`); } }
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "snowed-")), r = SE.build(e, { out });
  check(r.pub.files["lib/snow3d.js"] && r.pub.capabilities.db && r.pub.capabilities.comments, "the page build: snow3d + the player, db + comments");
  { const pg = fs.readFileSync(path.join(out, "index.html"), "utf8");   // 2026-12-04 "you reset my layout": a build's own work id opened stale work on a republish
    check(/workId: "snow", workSince:/.test(pg) && !/E0\.workId/.test(pg), "one work id whatever the build bundles, and work older than the newest kept version is skipped"); }
  const srv = http.createServer((q, s) => { const f = path.join(out, decodeURIComponent(q.url.split("?")[0].split("#")[0]).replace(/\/$/, "/index.html"));
    fs.readFile(f, (er, b) => { if (er) { s.writeHead(404); s.end(); return; } s.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" }); s.end(b); }); }).listen(0);
  const { chromium } = require("playwright"), b = await chromium.launch();
  try {
    for (const [w, h] of [[1366, 768], [390, 844]]) { const tag = `${w}x${h}:`, p = await b.newPage({ viewport: { width: w, height: h } }); const errs = [];
      p.on("pageerror", x => errs.push(String(x)));
      await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.LP && LP.state.run, null, { timeout: 30000 }); await p.waitForTimeout(800);
      const px = () => p.evaluate(() => { const c = document.getElementById("sn3"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let hsh = 0, n = 0;
        for (let i = 0; i < d.length; i += 97) { hsh = (hsh * 31 + d[i]) | 0; if (d[i] < 120) n++; } return { hsh, dark: n, w: c.width }; });
      const s0 = await px(); check(s0.w > 0 && s0.dark > 20, `${tag} the 3D view draws (${s0.dark} dark samples)`);
      const lay = await p.evaluate(() => { const a = document.getElementById("sn3").getBoundingClientRect(), c = document.querySelector("#lpView canvas").getBoundingClientRect(); return { a: a.bottom, c: c.top, sh: document.documentElement.scrollHeight, ih: innerHeight }; });
      check(lay.a <= lay.c + 1 && lay.sh <= lay.ih + 1, `${tag} 3D on top of the editor, no page scroll`);
      check(!(await p.evaluate(() => !!document.querySelector("select#lpPick,#lpOpen"))), `${tag} no level picker`);
      await p.evaluate(() => LP.seek(6)); await p.waitForTimeout(200); const s1 = await px(); check(s1.hsh !== s0.hsh, `${tag} a seek moves the 3D view`);
      { // the GD view: the 16:9 game window, never stretched (Evgeni 2026-12-04: "lets have the real size of the window already, not stretched")
        const box = await p.evaluate(() => { const c = document.getElementById("sn3"), g = c.getContext("2d"), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data;
          const lb = (x, y) => { const i = (y * W + x) * 4; return d[i] === 14 && d[i + 1] === 23 && d[i + 2] === 38; };
          let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1; const my = H >> 1, mx = W >> 1;
          while (x0 < W && lb(x0, my)) x0++; while (x1 > 0 && lb(x1, my)) x1--; while (y0 < H && lb(mx, y0)) y0++; while (y1 > 0 && lb(mx, y1)) y1--;
          return { w: x1 - x0 + 1, h: y1 - y0 + 1 }; });
        check(Math.abs(box.w / box.h - 16 / 9) < 0.03, `${tag} the GD view is a 16:9 window (${box.w}x${box.h})`);
        check(!(await p.evaluate(() => !!document.querySelector("#snReal,#snBig"))), `${tag} no real-size / game-screen popup`); }
      await p.click('[data-a="tool:block"]'); const cb = await p.locator("#lpView canvas").boundingBox();
      const sp = await p.evaluate(() => { const R = LP.state.run, v = LP.state.view, c = document.querySelector("#lpView canvas"), H = c.clientHeight, k = Math.round(LP.state.t * 240);   // just ahead of the player, on its path
        const x = R.xs[k] + 75, y = R.ys[k]; return [(x - v.x0) * v.s, H - (y - v.y0) * v.s]; });
      await p.mouse.click(cb.x + sp[0], cb.y + sp[1]); await p.waitForTimeout(400);
      const s2 = await px(), ed = await p.evaluate(() => ({ e: LP.state.edited, keep: !document.getElementById("snKeep").disabled }));
      check(ed.e && ed.keep && s2.hsh !== s1.hsh, `${tag} an edit redraws the 3D view and can be kept (${JSON.stringify(ed)} ${s1.hsh === s2.hsh ? "same 3D" : ""})`);
      await p.waitForTimeout(1200); await p.keyboard.press("Escape"); check((await p.evaluate(() => LP.state.tool)) === "move", `${tag} Esc goes back to move`);
      { // a mark never zooms (Evgeni 2026-12-03: "if i place a mark it zooms out. these zoom reset are super annoying")
        await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.wheel(0, -400); await p.waitForTimeout(200);
        const z0 = await p.evaluate(() => LP.state.view.s); await p.click('[data-a="tool:mark"]'); await p.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.waitForTimeout(500);
        const z1 = await p.evaluate(() => LP.state.view.s); check(Math.abs(z1 - z0) < 1e-9, `${tag} placing a mark keeps the zoom (${z0.toFixed(3)} -> ${z1.toFixed(3)})`);
        await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
        // 🧭 is clickable again after a solve (a stray comment once left it greyed out for good: Evgeni 2026-12-04)
        await p.click('[data-a="solve"]'); await p.waitForFunction(() => !document.querySelector('[data-a="solve"]').disabled, null, { timeout: 30000 }).catch(() => {});
        check(await p.evaluate(() => !document.querySelector('[data-a="solve"]').disabled), `${tag} 🧭 is clickable again after a solve`); }
      await p.reload(); await p.waitForFunction(() => window.LP && LP.state.run, null, { timeout: 30000 }); await p.waitForTimeout(1200);
      check(await p.evaluate(() => LP.state.edited), `${tag} the edit is back after a reload`);
      await p.evaluate(() => LP.discardWork()); await p.waitForTimeout(300);
      check(!errs.length, `${tag} no page errors ${errs.slice(0, 2).join(" | ")}`); await p.close(); }
  } finally { await b.close(); srv.close(); }
  done();
})().catch(x => { console.error(x); process.exit(1); });
