// node tests/workbench_page.js -- the workbench viewer (WORKBENCH.md) plays what was checked, in the real page (headless), ~15 s:
// 1. putRow refuses a route that dies and a level with no route (--ghost lets the second in), and writes nothing
// 2. a row that clears goes in with its engine (the lib/ it was checked with)
// 3. the page plays a row on ITS engine, not on the page's own older lib/ (2026-12-23: Night Slalom died in the viewer, not here)
// 4. the newest version dies (put by an older tool): the page opens the one before it and says so
// 5. an engine file whose text is not what its name says is not run
// 6. the volume slider: per level, kept after a reload
// 7. game + layout: both pictures drawn at the same moment, dragging the layout moves both, kept after a reload, a --both link opens in it
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), zlib = require("zlib"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wbpage-")), DIR = path.join(tmp, "workbench"); process.env.GDLM_WORKBENCH_DIR = DIR;
const W = require("../tools/workbench.js");
const level = "kA4,0;1,8,2,615,3,15;1,1,2,1215,3,-15;", tap = t => [{ tick: t, type: "press" }, { tick: t + 2, type: "release" }];
const good = [...Array(500).keys()].find(t => W.check({ level, solution: { events: tap(t) } }).ok);   // a jump over the one spike
assert(good > 0, "a tap clears the test level");
const row = (events, made) => ({ name: "t", level, made, updated: made, solution: events ? { events } : undefined });
const put = (base, r, o) => { try { return W.putRow(r, base, "test", o); } catch (e) { assert.strictEqual(e.code, "DIES", e.stack); return null; } };
(async () => {
  try {
    assert.strictEqual(put("a", row(tap(1), "2026-12-23T00:00:00Z")), null, "a dying route is refused");
    assert.strictEqual(put("a", row(null, "2026-12-23T00:00:00Z")), null, "no route is refused");
    assert(!fs.existsSync(path.join(DIR, "levels", "a")), "a refused version leaves nothing behind");
    assert(put("ghost", row(null, "2026-12-23T00:00:00Z"), { ghost: true }), "--ghost lets a layout with no route in");
    const f = put("b", row(tap(good), "2026-12-23T00:00:00Z")); assert(f && /^[0-9a-f]{16}$/.test(W.readRow(f).engine), "a good one goes in with its engine");
    const raw = (base, r) => { const d = path.join(DIR, "levels", base); fs.mkdirSync(d, { recursive: true }); W.writeRow(path.join(d, W.stampOf(r.made) + "__test.json.gz"), r); };
    raw("b", row(tap(1), "2026-12-23T01:00:00Z"));   // newer, dies, no engine: an older tool's put
    raw("c", Object.assign(row(tap(good), "2026-12-23T00:00:00Z"), { engine: "0123456789abcdef" })); fs.writeFileSync(path.join(DIR, "engines", "0123456789abcdef.js.gz"), zlib.gzipSync("globalThis.HACKED = 1;"));
    let chromium; try { ({ chromium } = require("playwright")); } catch (e) { console.log("ok workbench page (no playwright here: the page itself not tested)"); return; }
    // the page as published long ago: its own lib/ has a cube that can't jump
    const html = fs.readFileSync(W.build(path.join(tmp, "out")), "utf8").replace("/* lib/scene.js */", "/* lib/scene.js */\n{ const run = GD.run; GD.run = (w, ev, ...a) => run(w, [], ...a); }");
    const b = await chromium.launch(), pg = await b.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message));
    await pg.exposeFunction("fsList", p => { const out = [], base = path.join(tmp, p); if (!fs.existsSync(base)) return null; const go = d => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, x.name); out.push({ path: path.relative(tmp, q), isDirectory: x.isDirectory(), size: 0 }); if (x.isDirectory()) go(q); } }; go(base); return out; });
    await pg.exposeFunction("fsRead", p => fs.readFileSync(path.join(tmp, p)).toString("base64"));
    await pg.addInitScript(() => { const files = { list: async ({ path }) => { const e = await window.fsList(path); if (!e) throw Object.assign(new Error("no"), { code: "not_found" }); return { entries: e }; },
      read: async (p, { offset }) => { const s = atob(await window.fsRead(p)), u = Uint8Array.from(s, c => c.charCodeAt(0)); return { bytes: u.slice(offset), size: u.length }; } };
      window.claude = { use: async n => n === "files" ? files : null }; });
    await pg.route("https://wb.test/", r => r.fulfill({ contentType: "text/html", body: html })); await pg.goto("https://wb.test/");
    await pg.waitForFunction(() => st.levels.size === 3);
    // 8. a level with a name of its own in GD is listed and found by it, the others by their file name
    W.nameIt("c", "Clear Name"); W.nameIt("ghost", "GDLM 9 ghost"); const names = await pg.evaluate(async () => { await window.scan(); const say = () => [...document.querySelectorAll("#list .t")].map(e => e.textContent).sort().join(); const all = say(); document.getElementById("q").value = "clear n"; window.renderList(); const one = say(); document.getElementById("q").value = ""; window.renderList(); return [all, one]; });
    assert.deepStrictEqual(names, ["Clear Name,t,t", "Clear Name"], "the list shows a level's own name");
    const open = async base => pg.evaluate(async x => { await open(x); return { t: st.L && st.L.death, path: st.curPath, note: document.getElementById("lvNote").textContent, msg: document.getElementById("msg").textContent, hacked: !!window.HACKED }; }, base);
    const B = await open("b"); assert(!B.t && /T000000__/.test(B.path) && /does not play to the end yet/.test(B.note), "the page skips a newest version that dies: " + JSON.stringify(B));
    const C = await open("c"); assert(!C.hacked && C.t && /__test/.test(C.path), "a changed engine file is not run (the page's own lib/ plays it): " + JSON.stringify(C));
    const G = await open("ghost"); assert(G.t && G.t.noRoute, "a ghost layout still opens");
    // the volume slider: in the bar without opening ⋯, kept per level, the last one used for a level never set, back after a reload
    const slide = v => pg.locator("#vol").fill(String(v)), vol = () => pg.evaluate(() => [+document.getElementById("vol").value, Math.round(audio.volume * 100)]);
    assert(await pg.locator("#vol").isVisible(), "the slider is in the bar");
    await open("b"); assert.deepStrictEqual(await vol(), [50, 25]); await slide(20); assert.deepStrictEqual(await vol(), [20, 4]);
    await open("c"); assert.deepStrictEqual(await vol(), [20, 4], "a level never set: the last volume"); await slide(80); await open("b"); assert.deepStrictEqual(await vol(), [20, 4], "each level keeps its own");
    await pg.click("#bMute"); assert(await pg.evaluate(() => st.mute)); await slide(30); assert(!await pg.evaluate(() => st.mute), "moving the slider turns the sound back on");
    // game + layout
    const pane = () => pg.evaluate(() => { draw(); const seen = c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 404) s.add(d[i] + "," + d[i + 1] + "," + d[i + 2]); return s.size; };
      const a = cv.getBoundingClientRect(), b = lay.getBoundingClientRect(), p = st.L.path[st.k]; return { k: st.k, game: a.height, lay: b.height, apart: b.height > 0 && b.top >= a.bottom - 2, drawn: b.height ? seen(lay) : 0, him: b.height ? Math.abs(p.x - st.lv.cx) * st.lv.scale < st.lv.W / 2 : null }; });
    const one = await pane(); assert.strictEqual(one.lay, 0, "off until asked for"); await pg.click("#bSplit"); const two = await pane();
    assert(two.apart && two.lay > 100 && two.game > two.lay && two.drawn > 3 && two.him, "the layout is drawn under the game, with him in it: " + JSON.stringify(two));
    const box = await pg.locator("#lay").boundingBox(), go = async dx => { await pg.mouse.move(box.x + 500, box.y + 60); await pg.mouse.down(); await pg.mouse.move(box.x + 500 + dx, box.y + 60, { steps: 5 }); await pg.mouse.up(); };
    await go(-200); const later = await pane(); assert(later.k > two.k + 20 && await pg.evaluate(() => st.follow), "dragging the layout moves the moment, the game goes along: " + JSON.stringify(later));
    await go(200); assert(Math.abs((await pane()).k - two.k) < 30, "and back");
    if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
    await pg.reload(); await pg.waitForFunction(() => st.levels.size === 3); await open("b"); assert.deepStrictEqual(await vol(), [30, 9], "kept after a reload"); assert((await pane()).apart, "game + layout kept after a reload");
    await pg.keyboard.press("s"); assert.strictEqual((await pane()).lay, 0, "S takes it away");
    await pg.goto("about:blank"); await pg.goto("https://wb.test/#b--t0.5--both"); await pg.waitForFunction(() => st.L); const L = await pane(); assert(L.apart && L.k === 120, "a --both link opens in it: " + JSON.stringify(L));
    assert.deepStrictEqual(errs, []); await b.close();
    console.log("ok workbench page: dying replays refused, each version plays on the engine it was checked with");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
