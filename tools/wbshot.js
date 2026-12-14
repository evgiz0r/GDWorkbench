// usage: node tools/wbshot.js <level.gdlvl> <planned.json | route.json> <out prefix> t1,t2,... -- the level as THE workbench viewer draws it (lib/scene.js, game view: the level zoom, camera offset and GD camera), headless; Evgeni 2026-12-14: "take like 1-2 screenshots before posting a level in the viewer especially in more complex parts"
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const io = require(R + "/tools/io.js"), { chromium } = require("playwright");
const [lv, pl, out, ts] = process.argv.slice(2);
const r = io.readGdlvl(lv), plan = JSON.parse(fs.readFileSync(pl, "utf8"));
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];
const js = LIBS.map(f => fs.readFileSync(path.join(R, "lib", f), "utf8")).join("\n;\n");
const html = `<html><body style="margin:0"><canvas id=c width=1280 height=720></canvas><script>${js}</script></body></html>`;
fs.writeFileSync(path.join(require("os").tmpdir(), "wbshot_" + process.pid + ".html"), html);
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("console", m => console.log("page:", m.text())); await p.goto("file://" + path.join(require("os").tmpdir(), "wbshot_" + process.pid + ".html") + "");
  await p.evaluate(([s, ev]) => { window.L = GD.SCENE.prepare(s, ev); }, [r.levelStr, plan.events]);
  for (const t of ts.split(",").map(Number)) {
    await p.evaluate(t => { const S = GD.SCENE, c = document.getElementById("c"), ctx = c.getContext("2d"), W = 1280, H = 720;
      const k = Math.round(t * 240), f = S.follow(L, k, W, H, Math.min(H / (30 * 10.67), W / (30 * 19))), scale = Math.min(H / (30 * 10.67), W / (30 * 19)) * (f.z || 1);
      S.draw(ctx, L, { W, H, scale, cx: f.cx, cy: f.cy }, k, {}); }, t);
    await p.screenshot({ path: `${out}_${t}.png` }); }
  await b.close(); })();
