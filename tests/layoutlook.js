// node tests/layoutlook.js -- the clean layout drawing (lib/layoutlook.js): what each object becomes, and that blocks side by side
// come out as one shape: no outline between them, one round them; a spike is a red triangle, deco is not drawn
const assert = require("assert");
const { GD } = require("../tools/io.js"), LL = require("../lib/layoutlook.js");
const kind = o => { const p = LL.piece(GD.parseLevel("kA4,0;" + o + ";").objects[0]); return p && p.t; };
assert.strictEqual(kind("1,1,2,45,3,15"), "solid"); assert.strictEqual(kind("1,1,2,45,3,15,121,1"), null, "a block with no touch is no part of the play");
assert.strictEqual(kind("1,8,2,45,3,15"), "kill"); assert.strictEqual(kind("1,211,2,45,3,15"), null, "deco is left out");
for (const id of [36, 35, 10, 201]) assert(kind(`1,${id},2,45,3,45`), "orb, pad, gate and speed gate are drawn: " + id);
// which orb goes off: a yellow orb over the start, pressed; a second one far above is passed by
{ const L = require("../lib/scene.js").prepare("kA4,0;1,36,2,195,3,75;1,36,2,195,3,225;1,1,2,1005,3,15;", [{ tick: 60, type: "press" }, { tick: 66, type: "release" }, { tick: 128, type: "press" }, { tick: 134, type: "release" }]), h = LL.hits(L);
  assert.deepStrictEqual([...h.keys()], [0], "only the orb he presses is set off"); assert(Math.abs(h.get(0)[0].k - 128) < 3 && Math.abs(h.get(0)[0].x - 195) < 40, JSON.stringify([...h])); }
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { console.log("ok layout look (no playwright here: the picture not tested)"); process.exit(0); }
(async () => {
  const fs = require("fs"), os = require("os"), path = require("path"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "laylook-")), b = await chromium.launch();
  try {
    const pg = await b.newPage(), W = require("../tools/workbench.js"), errs = []; pg.on("pageerror", e => errs.push(String(e)));
    await pg.goto("file://" + W.build(path.join(tmp, "out")));
    const px = await pg.evaluate(() => {
      const L = GD.SCENE.prepare("kA4,0;1,1,2,105,3,105;1,1,2,135,3,105;1,8,2,225,3,15;1,211,2,285,3,105;", []), c = document.createElement("canvas"); c.width = c.height = 600;
      const x = c.getContext("2d"), V = { W: 600, H: 600, cx: 150, cy: 100, scale: 2 }, r = GD.LAYOUTLOOK.draw(x, L, V, 0, {}), at = (wx, wy) => [...x.getImageData(Math.round(r.sx(wx)), Math.round(r.sy(wy)), 1, 1).data].slice(0, 3);
      return { body: at(105, 105), seam: at(120, 105), rim: at(89.5, 105), kill: at(225, 9), board: at(200, 170), deco: at(289, 109) };
    });
    assert.deepStrictEqual(px.seam, px.body, "no line between two blocks side by side: " + JSON.stringify(px));
    assert(px.rim[0] > px.body[0] + 40, "one outline round them: " + JSON.stringify(px)); assert(px.kill[0] > 200 && px.kill[1] < 120, "a spike is red: " + JSON.stringify(px));
    assert(Math.max(...px.board, ...px.deco) < 70, "nothing drawn for deco: " + JSON.stringify(px)); assert.deepStrictEqual(errs, []);
    console.log("ok layout look: whole shapes, red spikes, no deco");
  } finally { await b.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
