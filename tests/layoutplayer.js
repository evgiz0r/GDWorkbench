// node tests/layoutplayer.js [--no-page] -- the shared layout player (lib/layoutplayer.js, LAYOUTPLAYER.md) and its page
// (tools/layoutpage.js). Core in node: a combo that clears runs clean; a plan that dies is played THROUGH (deaths marked, the
// run reaches the end); grid edits; describe. The page headless at 1366x768 and a phone: no page scroll, never autoplays,
// ▶ plays past an unsolved spot without restarting, the scrub bar moves, a 📍 mark saves and lists, an ✏ edit re-checks,
// the side list scrolls while the layout stays put. Muted (it has no sound).
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http");
const { GD } = require("../tools/io.js"), LP = require("../lib/layoutplayer.js"), C = require("../lib/combo.js"), SJ = require("../lib/scenejoin.js"), PR = require("../lib/planreplay.js");
const log = console.log; let SG; console.log = () => {}; try { SG = require("../tools/sectiongen.js"); } finally { console.log = log; }
let fails = 0; const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };

// ---- core ----
console.log = () => {}; let c; try { c = C.build(SG.make("opencube", { cols: 40, seed: 3, tier: "normal" }), SG.make("flappy", { cols: 40, seed: 5, tier: "normal" }), { GD, SJ, PR }); } finally { console.log = log; }
const lvl = { header: c.header, objects: c.objects };
const P = LP.core.prepare(GD, lvl, c.events);
check(P.run.ok && P.run.deaths.length === 0 && P.run.done, `a combo whose plan clears runs clean (${P.run.seconds.toFixed(1)} s)`);
const P0 = LP.core.prepare(GD, lvl, []);
check(!P0.run.ok && P0.run.deaths.length > 0 && P0.run.done, `no presses: played THROUGH ${P0.run.deaths.length} unsolved spot(s) to the end (${P0.run.seconds.toFixed(1)} s)`);
check(P0.run.ghost.some(g => g) && P0.run.xs[P0.run.ticks] > P0.run.xs[0] + 300, "the part after a death is flagged (drawn dashed) and the run goes on");
const n0 = lvl.objects.length, o1 = LP.core.place(GD, lvl.objects, "block", 15 * 30 + 3, 4 * 30 + 3);
check(o1.length === n0 + 1 && o1.some(o => o.id === 1 && o.x === 465 && o.y === 135), "place: a block snaps to its grid cell");
check(LP.core.place(GD, o1, "spike", 465, 135).filter(o => o.x === 465 && o.y === 135).length === 1, "place: one thing per cell (a spike replaces the block)");
{ // spikes hang from roofs: a block above and nothing below -> upside down; take the roof away -> upright again
  const base = [{ id: 1, x: 615, y: 165, rot: 0, flipX: false, flipY: false, props: {} }];
  const h = LP.core.place(GD, base, "spike", 615, 135), hs = h.find(o => o.id === 8);
  check(hs && hs.rot === 180, "attach: a spike placed under a block hangs upside down");
  const g = LP.core.place(GD, [], "spike", 615, 15).find(o => o.id === 8);
  check(g && g.rot === 0, "attach: a spike on the ground stands up");
  const un = LP.core.remove(GD, h, 615, 165).find(o => o.id === 8);
  check(un && un.rot === 0, "attach: the roof taken away, the ground holds it: it stands up");
  const fl = LP.core.place(GD, h.filter(o => o.id !== 1), "block", 615, 105).find(o => o.id === 8);
  check(fl && fl.rot === 0, "attach: a block put under a hanging spike turns it upright"); }
{ // portals: placed from the dropdown's id, a tall one replaces what is in its 3 cells, erased by a click anywhere on it
  const ship = LP.core.place(GD, [{ id: 1, x: 315, y: 135, rot: 0, flipX: false, flipY: false, props: {} }], "portal", 315, 105, 13);
  check(ship.length === 1 && ship[0].id === 13 && ship[0].y === 105, "portal: a ship portal from the list, the block in its cells goes");
  check(LP.core.remove(GD, ship, 316, 130).length === 0, "portal: erased by a click on its top end");
  { const flat = [{ id: 1, x: 15, y: -15, rot: 0, flipX: false, flipY: false, props: {} }];   // a placed portal acts: every mode portal turns the run into its mode
    const bad = LP.core.PORTALS.filter(([id]) => (GD.objInfo(id) || {}).kind === "mode").filter(([id, n]) => { const o = LP.core.place(GD, [], "portal", 10 * 30 + 15, 45, id);
      const R = LP.core.prepare(GD, { header: lvl.header, objects: o }, []).run; return !R.modes.includes(n); }).map(q => q[1]);
    check(!bad.length, "portal: a placed mode portal changes the run's mode" + (bad.length ? " (not: " + bad.join(", ") + ")" : "")); }
  check(LP.core.PORTALS.every(([id]) => GD.objInfo(id)), `portal: every dropdown entry is a known object (${LP.core.PORTALS.length})`); }
{ // the roof a few rows up still holds it when it is nearer than the floor (Snow Games: roof row 9, floor row 0)
  const roof = Array.from({ length: 3 }, (_, k) => ({ id: 1, x: 15 + k * 30, y: 285, rot: 0, flipX: false, flipY: false, props: {} }));
  const a7 = LP.core.place(GD, roof, "spike", 45, 225).find(o => o.id === 8), a2 = LP.core.place(GD, roof, "spike", 45, 75).find(o => o.id === 8);
  check(a7 && a7.rot === 180, "attach: a spike 2 rows under a roof (nearer than the floor) hangs");
  check(a2 && a2.rot === 0, "attach: a spike nearer the floor than the roof stands"); }
check(LP.core.remove(GD, o1, 466, 136).length === n0, "remove: the nearest gameplay object goes");
// the 🧊 slide tool: a D block (1755) on a block's free top / bottom; the wave held into those bottoms slides instead of dying
{ const S = o => Object.assign({ rot: 0, flipX: false, flipY: false, props: {} }, o); const run = d => { let o = [S({ id: 660, x: 45, y: 15 })];
    for (let c = 1; c < 30; c++) o.push(S({ id: 1, x: c * 30 + 15, y: 105 }));
    if (d) for (let c = 1; c < 30; c++) o = LP.core.place(GD, o, "dblock", c * 30 + 15, 105);
    return { o, P: LP.core.prepare(GD, { objects: o }, [{ tick: 1, type: "press" }]) }; };
  const a = run(false), b = run(true);
  check(b.o.filter(o => o.id === 1755).length === 58 && b.o.filter(o => o.id === 1).length === 29, "slide block over blocks: a D tile on each block's free top and bottom, the blocks kept");
  { const e = LP.core.place(GD, [], "dblock", 315, 105); check(e.filter(o => o.id === 1).length === 1 && e.filter(o => o.id === 1755).length === 2, "slide block on empty space: a block + a D tile above and below"); }
  check(a.P.run.deaths.length > 0 && b.P.run.deaths.length === 0, `slide tool: the wave dies on the bare block bottoms (${a.P.run.deaths.length}) and slides on the armed ones (0)`); }
const k = o1.findIndex(o => o.id === 1 && o.x === 465 && o.y === 135), o2 = LP.core.slide(o1, k, 2, -1);
check(o2[k].x === 525 && o2[k].y === 105 && o1[k].x === 465, "slide: by whole cells, on a copy");
check(LP.core.describe(GD, P0, P0.run.deaths[0].x, P0.run.deaths[0].y, 30).some(s => /not solved/.test(s)), "describe: an unsolved spot says so");
// a wall of spikes over the whole height: the solver must say "no way through" (proved), not "ran out of time"
{ const wall = lvl.objects.concat(Array.from({ length: 12 }, (_, r) => ({ id: 8, x: 20 * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} })));
  const sr = LP.core.solveWhy(GD, { header: lvl.header, objects: wall }, 6000);
  check(!sr.events && sr.none && sr.dieAt && sr.dieAt.x < 20 * 30 + 30, `solveWhy: a closed layout is proved closed (dies by column ${sr.dieAt && Math.floor(sr.dieAt.x / 30)})`);
  const far = sr.trail && LP.core.prepare(GD, { header: lvl.header, objects: wall }, sr.trail).run;
  check(far && far.deaths.length && Math.abs(far.deaths[0].x - sr.dieAt.x) < 31, `solveWhy: a closed layout still gives its furthest run (${sr.trail && sr.trail.length} events, replayed to x ${far && far.deaths[0] && Math.round(far.deaths[0].x)})`); }
// 🧭 after an edit late in the level keeps the plan before it (Evgeni 2026-12-03: "it always resolves from the start even if i
// changed nothing in the first 30 sec"): a spike on the path near its end, solveKeep -> the same presses up to a bit before the first spot it dies
{ const K = require("../levels/snow_games_sketch.kept.json"), e0 = K, Lk = GD.parseLevel(e0.level), ev0 = e0.events;
  const R0 = LP.core.prepare(GD, Lk, ev0).run, i = Math.floor(R0.xs.length * 0.85), sx = Math.floor(R0.xs[i] / 30) * 30 + 15, sy = Math.floor(R0.ys[i] / 30) * 30 + 15;
  const L2 = { header: Lk.header, objects: Lk.objects.concat([{ id: 8, x: sx, y: sy, rot: 0, flipX: false, flipY: false, props: {} }]) };
  const t0 = Date.now(), r = LP.core.solveKeep(GD, L2, ev0, 8000), same = r.events && ev0.filter(e => e.tick < r.kept).every((e, j) => r.events[j].tick === e.tick && r.events[j].type === e.type);
  const d0 = Math.min(R0.deaths.length ? R0.deaths[0].tick : 1e9, i);
  check(r.events && r.kept >= d0 - 1920 && r.kept > 240 && same && LP.core.prepare(GD, L2, r.events).run.ok, `solveKeep: a late edit keeps the plan up to ${r.kept ? (r.kept / 240).toFixed(1) : "?"} s and solves the rest (${Date.now() - t0} ms)`); }
// simplify: a zigzag through a slide corridor becomes holds (fewer presses, gets as far)
{ const S = o => Object.assign({ rot: 0, flipX: false, flipY: false, props: {} }, o); let o = [S({ id: 660, x: 45, y: 75 })];
  for (let c = 3; c < 40; c++) { o.push(S({ id: 1, x: c * 30 + 15, y: 15 })); o.push(S({ id: 1, x: c * 30 + 15, y: 165 })); }
  for (let c = 3; c < 40; c++) { o = LP.core.place(GD, o, "dblock", c * 30 + 15, 15); o = LP.core.place(GD, o, "dblock", c * 30 + 15, 165); }
  const zz = []; for (let k = 0; k < 40; k++) zz.push({ tick: 10 + k * 12, type: k % 2 ? "release" : "press" });
  const L = { objects: o }, z0 = LP.core.prepare(GD, L, zz).run, e2 = LP.core.simplify(GD, L, zz, 3000), z1 = LP.core.prepare(GD, L, e2).run;
  check(e2.length < zz.length / 2 && z1.deaths.length <= z0.deaths.length && (z1.deaths[0] ? z1.deaths[0].x : 1e9) >= (z0.deaths[0] ? z0.deaths[0].x : 1e9), `simplify: a zigzag in a slide corridor -> ${e2.length} inputs (was ${zz.length}), as far`); }
(async () => {
  const gl = fs.readFileSync(path.join(__dirname, "..", "levels", "gdlm_44_hellgate.gdlvl"), "utf8"), d = await LP.core.decodeGdlvl(GD, gl);
  check(d.name === "GDLM 44 hellgate" && GD.parseLevel(d.level).objects.length > 100, "a .gdlvl decodes");
  if (process.argv.includes("--no-page")) return done();
  // ---- the page ----
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "lpage-")), J = path.join(out, "in.json");
  fs.writeFileSync(J, JSON.stringify([{ name: "test combo", level: GD.serializeLevel(lvl), events: c.events }, { name: "test no presses", level: GD.serializeLevel(lvl), events: [] }, { name: "test later", ask: "a 40 s ship section" }]));
  const LPG = require("../tools/layoutpage.js"), r = LPG.build(LPG.entriesOf(J), { out, key: "test" });
  check(Object.keys(r.pub.files).length === LPG.LIBS.length + 1 && r.pub.capabilities.db && r.pub.capabilities.comments, "the page build: 7 libs + layouts.js, db + comments");
  const srv = http.createServer((q, s) => { const f = path.join(out, decodeURIComponent(q.url.split("?")[0].split("#")[0]).replace(/\/$/, "/index.html"));
    fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".json") ? "application/json" : "text/html; charset=utf-8" }); s.end(b); }); }).listen(0);
  const port = srv.address().port, { chromium } = require("playwright"), b = await chromium.launch();
  try {
    for (const [w, h] of [[1366, 768], [390, 844]]) { const tag = `${w}x${h}:`;
      const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); p.on("pageerror", e => { console.log("page error: " + e.message); fails++; });
      await p.goto(`http://127.0.0.1:${port}/#test%20no%20presses`); await p.waitForFunction(() => window.LP && LP.state.run, null, { timeout: 30000 }); await p.waitForTimeout(1500);
      let s = await p.evaluate(() => ({ t: LP.state.t, playing: LP.state.playing, sh: document.documentElement.scrollHeight, ih: innerHeight, cv: document.querySelector("#lpView canvas").getBoundingClientRect().height, deaths: LP.state.run.deaths.length, ticks: LP.state.run.ticks }));
      check(s.t === 0 && !s.playing, `${tag} never plays by itself`);
      check(s.sh <= s.ih + 1 && s.cv >= 150, `${tag} no page scroll, the layout ${Math.round(s.cv)} px tall`);
      check(s.deaths > 0, `${tag} the unsolved spots are known (${s.deaths})`);
      { const sb = await p.evaluate(() => { const e = document.querySelector('[data-a="solve"]'); return e && !e.hidden && e.textContent; });
        check(sb && /find a path/.test(sb), `${tag} 🧭 is there and says "find a path" while the plan dies`); }
      if (w < 800) { await p.close(); continue; }
      const d0 = await p.evaluate(() => LP.state.run.deaths[0].tick / 240);
      await p.evaluate(t => LP.seek(t), Math.max(0, d0 - 0.3)); await p.click('[data-a="play"]'); await p.waitForTimeout(1500);
      s = await p.evaluate(() => ({ t: LP.state.t, playing: LP.state.playing }));
      check(s.playing && s.t > d0 + 0.3, `${tag} ▶ plays through an unsolved spot (at ${d0.toFixed(2)} s, now ${s.t.toFixed(2)} s) without restarting`);
      await p.keyboard.press(" "); s = await p.evaluate(() => LP.state.playing); check(!s, `${tag} Space pauses`);
      await p.evaluate(() => { const r = document.querySelector('[data-r="sc"]'); r.value = "960"; r.dispatchEvent(new Event("input")); });
      check(Math.abs((await p.evaluate(() => LP.state.t)) - 4) < 0.01, `${tag} the scrub bar moves the replay`);
      // a mark
      await p.click('[data-a="tool:mark"]'); const cb = await (await p.$("#lpView canvas")).boundingBox();
      await p.mouse.click(cb.x + cb.width * 0.5, cb.y + cb.height * 0.5); await p.fill('[data-r="mkNote"]', "test mark: too tight"); await p.keyboard.press("Enter"); await p.waitForTimeout(400);
      s = await p.evaluate(() => ({ n: LP.state.marks.length, list: document.getElementById("lpMarks").innerText }));
      check(s.n === 1 && /too tight/.test(s.list), `${tag} a 📍 mark saves (this device, no db here) and lists`);
      // an edit re-checks
      await p.click('[data-a="tool:block"]');
      const before = await p.evaluate(() => LP.state.run.deaths.length + ":" + LP.levelString().length);
      await p.mouse.click(cb.x + cb.width * 0.62, cb.y + cb.height * 0.6); await p.waitForTimeout(300);
      s = await p.evaluate(() => ({ e: LP.state.edited, key: LP.state.run.deaths.length + ":" + LP.levelString().length, keep: !document.getElementById("lpKeep").disabled }));
      check(s.e && s.key !== before && s.keep, `${tag} ✏ edit: a placed block re-checks the plan, 💾 keep lights up`);
      // work in progress survives a reload / republish (Evgeni 2026-12-03: "we never refresh a working on layout forever")
      await p.evaluate(() => LP.seek(3)); await p.waitForTimeout(1300);
      const kept = await p.evaluate(() => LP.levelString());
      await p.reload(); await p.waitForFunction(() => window.LP && LP.state.run, null, { timeout: 30000 }); await p.waitForTimeout(800);
      s = await p.evaluate(() => ({ e: LP.state.edited, lv: LP.levelString(), t: LP.state.t, disc: !document.querySelector('[data-a="discard"]').hidden, keep: !document.getElementById("lpKeep").disabled }));
      check(s.e && s.lv === kept && s.disc && s.keep, `${tag} a reload brings the edit back (edited, ↺ discard shown, 💾 keep lit)`);
      check(Math.abs(s.t - 3) < 0.05, `${tag} a reload keeps the moment (${s.t.toFixed(2)} s)`);
      await p.click('[data-a="discard"]'); await p.waitForTimeout(400);
      s = await p.evaluate(() => ({ e: LP.state.edited, lv: LP.levelString() }));
      check(!s.e && s.lv !== kept, `${tag} ↺ discard drops the edit`);
      await p.reload(); await p.waitForFunction(() => window.LP && LP.state.run, null, { timeout: 30000 }); await p.waitForTimeout(500);
      check(!(await p.evaluate(() => LP.state.edited)), `${tag} after ↺ discard a reload stays as built`);
      await p.click('[data-a="tool:block"]'); await p.mouse.click(cb.x + cb.width * 0.62, cb.y + cb.height * 0.6); await p.waitForTimeout(300);
      await p.click('[data-a="undo"]'); await p.waitForTimeout(200); check(!(await p.evaluate(() => LP.state.edited)), `${tag} ↶ undo`);
      // an edit that leaves the plan dying solves by itself ("just tell me when this is solved")
      { check(/auto: off/.test(await p.textContent('#lpView [data-a="auto"]')), `${tag} auto-solve is off by default`);
        await p.click('#lpView [data-a="auto"]'); await p.click('[data-a="tool:spike"]');
        const sp = await p.evaluate(() => { const R = LP.state.run, v = LP.state.view, c = document.querySelector("#lpView canvas"), H = c.clientHeight;   // a spike where the path runs
          for (let k = Math.floor(R.xs.length * 0.3); k < R.xs.length; k += 24) { const x = R.xs[k], y = R.ys[k]; if (y < 40) { const px = (x + 60 - v.x0) * v.s, py = H - (15 - v.y0) * v.s; if (px > 20 && px < c.clientWidth - 20) return [px, py]; } }
          return [c.clientWidth * 0.5, H - (15 - v.y0) * v.s]; });
        await p.mouse.click(cb.x + sp[0], cb.y + sp[1]);
        await p.waitForFunction(() => /solved ✓|no way through|ran out of time/.test(document.querySelector('#lpView [data-r="info"]').textContent), null, { timeout: 20000 }).catch(() => {});
        const it = await p.evaluate(() => ({ t: document.querySelector('#lpView [data-r="info"]').textContent, ok: LP.state.run.ok }));
        check(/solved ✓ \d+ presses/.test(it.t) && it.ok, `${tag} an edit with a dying plan solves by itself with auto on: "${it.t.slice(0, 90)}"`);
        await p.click('#lpView [data-a="auto"]');
        await p.click('[data-a="discard"]'); await p.waitForTimeout(400); }
      // a plain editor: a drag paints a row of blocks as ONE undo step, 🧽 erase rubs them out, a right drag moves the view
      { const n0 = await p.evaluate(() => LP.levelString().split(";").length), y = cb.y + cb.height * 0.35;
        await p.click('[data-a="tool:block"]'); await p.mouse.move(cb.x + cb.width * 0.4, y); await p.mouse.down();
        for (let k = 1; k <= 12; k++) await p.mouse.move(cb.x + cb.width * (0.4 + k * 0.02), y); await p.mouse.up(); await p.waitForTimeout(300);
        const n1 = await p.evaluate(() => LP.levelString().split(";").length); check(n1 - n0 >= 3, `${tag} a drag paints blocks (${n1 - n0})`);
        await p.click('[data-a="tool:erase"]'); await p.mouse.move(cb.x + cb.width * 0.4, y); await p.mouse.down();
        for (let k = 1; k <= 12; k++) await p.mouse.move(cb.x + cb.width * (0.4 + k * 0.02), y); await p.mouse.up(); await p.waitForTimeout(300);
        const n2 = await p.evaluate(() => LP.levelString().split(";").length); check(n2 <= n0, `${tag} 🧽 erase rubs the painted blocks out (${n1} -> ${n2})`);
        await p.click('[data-a="undo"]'); await p.waitForTimeout(200); check((await p.evaluate(() => LP.levelString().split(";").length)) === n1, `${tag} ↶ undo takes back a whole stroke`);
        await p.click('[data-a="tool:block"]'); const x0 = await p.evaluate(() => LP.state.view.x0), nR = await p.evaluate(() => LP.levelString().split(";").length);
        await p.mouse.move(cb.x + cb.width * 0.6, y); await p.mouse.down({ button: "right" }); await p.mouse.move(cb.x + cb.width * 0.4, y, { steps: 6 }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(200);
        const after = await p.evaluate(() => ({ x0: LP.state.view.x0, n: LP.levelString().split(";").length }));
        check(after.x0 > x0 + 10 && after.n === nR, `${tag} a right drag moves the view with any tool and edits nothing (x0 ${x0.toFixed(0)} -> ${after.x0.toFixed(0)})`);
        const b0 = await p.evaluate(() => (LP.levelString().match(/(^|;)1,47,/g) || []).length);
        await p.selectOption('#lpView [data-r="portal"]', "47"); await p.mouse.click(cb.x + cb.width * 0.5, y); await p.waitForTimeout(300);
        const pt = await p.evaluate(() => ({ tool: LP.state.tool, ball: (LP.levelString().match(/(^|;)1,47,/g) || []).length }));
        check(pt.tool === "portal" && pt.ball === b0 + 1, `${tag} 🌀 picking "ball" in the list arms the portal tool, a click places one (${pt.ball} ball portals now)`);
        await p.click('[data-a="fitH"]'); const sFit = await p.evaluate(() => LP.state.view.s);
        await p.mouse.move(cb.x + cb.width * 0.5, cb.y + cb.height * 0.5); for (let k = 0; k < 6; k++) { await p.mouse.wheel(0, -300); await p.waitForTimeout(40); }
        const sIn = await p.evaluate(() => LP.state.view.s); await p.click('[data-a="tool:block"]'); await p.mouse.click(cb.x + cb.width * 0.5, cb.y + cb.height * 0.5); await p.waitForTimeout(300);
        const sEd = await p.evaluate(() => LP.state.view.s);
        check(sIn > sFit * 1.3 && Math.abs(sEd - sIn) < sIn * 0.01, `${tag} zoomed in, an edit keeps the zoom (Evgeni 2026-12-03: "everytime i place it reset zoom") (${sFit.toFixed(2)} -> ${sIn.toFixed(2)} -> ${sEd.toFixed(2)})`);
        await p.click('[data-a="discard"]'); await p.waitForTimeout(400); }
      // the side list scrolls on its own; the layout stays put
      await p.evaluate(() => { const m = document.getElementById("lpMarks"); m.innerHTML += "<div style='height:2000px'></div>"; document.querySelector(".side").scrollTop = 800; });
      s = await p.evaluate(() => ({ top: document.querySelector("#lpView canvas").getBoundingClientRect().top, sh: document.documentElement.scrollHeight, ih: innerHeight }));
      check(s.sh <= s.ih + 1 && s.top < 200, `${tag} the side panel scrolls, the layout stays in view`);
      // a layout not built yet
      await p.selectOption("#lpPick", "2"); await p.waitForTimeout(300); check(await p.$("#lpAsk") !== null, `${tag} a layout not built yet offers 🔨 ask Claude to build it`);
      await p.close(); }
    // the layout lab (tools/genlab.js) runs on the same player: it never generates by itself (Evgeni 2026-12-03: "it still
    // generates when i refresh"); ⚡ makes a combo, loaded paused; a refresh brings that combo back without generating
    { const g = require("../tools/genlab.js").build({ out: path.join(out, "lab") }), p = await b.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
      check(g.pub.files["lib/layoutplayer.js"] && !g.pub.files["levels.js"], "the layout lab: built on the player, no viewer build");
      p.on("pageerror", e => { console.log("page error (lab): " + e.message); fails++; });
      await p.goto(`http://127.0.0.1:${port}/lab/`); await p.waitForFunction(() => /Generate/.test(document.getElementById("glSt").textContent), null, { timeout: 30000 }); await p.waitForTimeout(800);
      check(!(await p.evaluate(() => LAB_LP.state.run)) && /press ⚡ Generate/.test(await p.evaluate(() => document.getElementById("glSt").textContent)), "the layout lab: a first visit generates nothing by itself");
      await p.click("#glGo"); await p.waitForFunction(() => /done ·|no combo/.test(document.getElementById("glSt").textContent), null, { timeout: 120000 });
      const s = await p.evaluate(() => ({ st: document.getElementById("glSt").textContent, run: LAB_LP.state.run, playing: LAB_LP.state.playing, sh: document.documentElement.scrollHeight, ih: innerHeight, bands: document.getElementById("gl").scrollHeight > document.getElementById("gl").clientHeight }));
      check(/done/.test(s.st) && s.run && s.run.ok && !s.playing, `the layout lab: its first combo is in the player, the plan clears, paused (${s.st})`);
      check(s.sh <= s.ih + 1 && s.bands, "the layout lab: no page scroll, the bands scroll under the layout");
      const n0 = await p.evaluate(() => LAB_LP.state.run.ticks); await p.reload(); await p.waitForFunction(() => /last combo/.test(document.getElementById("glSt").textContent), null, { timeout: 30000 }); await p.waitForTimeout(800);
      const s2 = await p.evaluate(() => ({ st: document.getElementById("glSt").textContent, ticks: LAB_LP.state.run && LAB_LP.state.run.ticks, playing: LAB_LP.state.playing, cards: document.querySelectorAll("#glPerf .pc").length }));
      check(s2.ticks === n0 && !s2.playing && s2.cards > 2, `the layout lab: a refresh brings the last combo back with its cards, no generation (${s2.st})`);
      await p.close(); }
  } finally { await b.close(); srv.close(); fs.rmSync(out, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
function done() { console.log(fails ? `${fails} problem(s)` : "layoutplayer: all ok"); process.exit(fails ? 1 : 0); }
