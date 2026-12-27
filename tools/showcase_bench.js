// node tools/showcase_bench.js [hero | steps | made | viewer] [--out dir]
// The welcome page's pictures of the workbench (showcase/img/bench/), drawn by OUR OWN renderers (lib/scene.js = the workbench viewer's game
// view, lib/layoutlook.js = its layout) in headless Chromium: no GD art, no song. Look at every picture after a run.
//   hero    a silent film, 960 x 540: CUTS from several levels, each going from its layout to the finished picture while it plays -> hero.mp4, hero.webp
//   steps   one moment (STEP) as it grows: the run on the song's beats, the layout, the finished picture, one camera -> step_*.webp, 1280 x 720
//   made    one still per level (MADE) -> made_*.webp, 960 x 540
//   viewer  the real viewer page (tools/workbench_page.html) with a level open, game over layout -> viewer.webp
const fs = require("fs"), path = require("path"), os = require("os"), { spawn, spawnSync } = require("child_process");
const { loadRow } = require("./wbshots.js");
const ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js", "layoutlook.js"];
const LEVEL = { canvas: "gdlm_122_canvas_run", slalom: "gdlm_121_night_slalom", desktop: "gdlm_126_desktop_chaos", tower: "gdlm_123_turning_tower",
  castle: "gdlm_132_castle", friends: "gdlm_133_friends", rainbow: "gdlm_rainbow_road", snow: "gdlm_snow_games_3d" };
const CUTS = [["canvas", 27], ["desktop", 35.4], ["tower", 59.4], ["castle", 43]], CUT_S = 3.6, WIPE = [1.1, 2.2];   // [level, from s]; seconds of a cut, the wipe in it
const STEP = { level: "desktop", t: 12.8, song: 547615, bpmBars: 48 };
const MADE = { canvas: 46.5, slalom: 41.5, desktop: 20.8, tower: 61, castle: 10.7, friends: 51.9, rainbow: 32.7, snow: 26.1 };

async function open(b, W, H, key) {
  const pg = await b.newPage({ viewport: { width: W, height: H } });
  await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
  for (const f of LIBS) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
  const row = loadRow(path.join(ROOT, "levels", LEVEL[key] + ".gdlvl"));
  const died = await pg.evaluate(r => { window.L = GD.SCENE.prepare(r.level, r.solution.events); return L.death; }, row);
  if (died) throw new Error(key + ": the route does not clear: " + JSON.stringify(died));
  // how: "game" | "layout" | "run" (only the way and its clicks, on the beat lines of `beat` {t0, period}) | 0..1 = the layout with the game wiped over that share
  const shot = (t, how = "game", beat = null) => pg.evaluate(({ t, W, H, how, beat }) => {
    const S = GD.SCENE, c = document.getElementById("c"), ctx = c.getContext("2d"), base = Math.min(H / (30 * 10.67), W / (30 * 19));
    const k = Math.max(0, Math.min(L.path.length - 1, Math.round(t * 240))), f = S.follow(L, k, W, H, base), V = { W, H, scale: base * (f.z || 1), cx: f.cx, cy: f.cy };
    const plain = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; };
    plain();
    if (how === "run") {
      const X = x => W / 2 + (x - V.cx) * V.scale, Y = y => H / 2 - (y - V.cy) * V.scale, at = s => L.path[Math.round(s * 240)];
      ctx.fillStyle = "#10141f"; ctx.fillRect(0, 0, W, H); ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(120,140,190,.16)"; ctx.beginPath();
      for (let x = Math.floor((V.cx - W / V.scale / 2) / 30) * 30; X(x) < W; x += 30) { ctx.moveTo(X(x), 0); ctx.lineTo(X(x), H); }
      for (let y = Math.floor((V.cy - H / V.scale / 2) / 30) * 30; Y(y) > 0; y += 30) { ctx.moveTo(0, Y(y)); ctx.lineTo(W, Y(y)); } ctx.stroke();
      for (let n = 0; ; n++) { const p = at(beat.t0 + n * beat.period); if (!p) break; if (X(p.x) < -9 || X(p.x) > W + 9) continue; const bar = n % 4 === 0;
        ctx.fillStyle = bar ? "rgba(255,216,74,.75)" : "rgba(255,216,74,.3)"; ctx.fillRect(X(p.x) - (bar ? 2 : 1), 0, bar ? 4 : 2, H); }
      ctx.lineJoin = ctx.lineCap = "round"; ctx.lineWidth = 6; ctx.strokeStyle = "#3df0a0"; ctx.beginPath();
      for (let i = Math.max(0, k - 900); i < Math.min(L.path.length, k + 900); i += 2) ctx.lineTo(X(L.path[i].x), Y(L.path[i].y)); ctx.stroke();
      for (const e of L.events) if (e.type === "press" && Math.abs(e.tick - k) < 900) { const p = L.path[e.tick]; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 13, 0, 7); ctx.fillStyle = "#10141f"; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = "#fff"; ctx.stroke(); }
    } else {
      if (how !== "game") GD.LAYOUTLOOK.draw(ctx, L, V, k, { route: true });
      if (how !== "layout") { const x = how === "game" ? W : how * W; plain();
        if (x > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, H); ctx.clip(); S.draw(ctx, L, V, k, { mirror: true }); ctx.restore(); plain(); if (x < W) { ctx.fillStyle = "#fff"; ctx.fillRect(x - 3, 0, 5, H); } } }
    }
    return c.toDataURL("image/jpeg", 0.95).split(",")[1];
  }, { t, W, H, how, beat }).then(s => Buffer.from(s, "base64"));
  return { shot, close: () => pg.close() };
}
function webp(img, out, q = 82) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", "-c:v", "libwebp", "-quality", String(q), out], { input: img, windowsHide: true });
  if (r.status) throw new Error("ffmpeg: " + r.stderr);
}

async function hero(b, out) {
  const FPS = 30, ease = u => u * u * (3 - 2 * u);
  const parts = await Promise.all(CUTS.map(async ([key, t0]) => { const v = await open(b, 960, 540, key), fr = [];
    for (let i = 0; i < CUT_S * FPS; i++) { const s = i / FPS, u = Math.max(0, Math.min(1, (s - WIPE[0]) / (WIPE[1] - WIPE[0]))); fr.push(await v.shot(t0 + s, u <= 0 ? "layout" : u >= 1 ? "game" : ease(u))); }
    await v.close(); return fr; }));
  const ff = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium",
    "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(out, "hero.mp4")], { input: Buffer.concat(parts.flat()), windowsHide: true, maxBuffer: 1e8 });
  if (ff.status) throw new Error("ffmpeg: " + ff.stderr);
  webp(parts[0][Math.round((WIPE[0] + WIPE[1]) / 2 * FPS)], path.join(out, "hero.webp"));
}
async function steps(b, out) {
  const v = await open(b, 1280, 720, STEP.level), beat = require("./conceptkit.js").songAt(String(STEP.song), STEP.bpmBars);
  for (const how of ["run", "layout", "game"]) webp(await v.shot(STEP.t, how, { t0: beat.t0, period: beat.period }), path.join(out, `step_${how}.webp`));
  await v.close();
}
async function made(b, out) {
  await Promise.all(Object.entries(MADE).map(async ([key, t]) => { const v = await open(b, 960, 540, key); webp(await v.shot(t), path.join(out, `made_${key}.webp`)); await v.close(); }));
}
// the real page, its file folder replaced by one level (as tests/workbench_page.js does)
async function viewer(b, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "showviewer-")); process.env.GDLM_WORKBENCH_DIR = path.join(tmp, "workbench");
  const W = require("./workbench.js"), now = new Date().toISOString();
  try {
    const row = loadRow(path.join(ROOT, "levels", LEVEL.canvas + ".gdlvl")); W.putRow(Object.assign(row, { name: "Canvas Run", made: now, updated: now }), "canvas", "bench");
    const html = fs.readFileSync(W.build(path.join(tmp, "out")), "utf8"), pg = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
    const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(x => { const q = path.join(d, x.name); return x.isDirectory() ? walk(q) : [{ path: path.relative(tmp, q), size: fs.statSync(q).size, type: "file", kind: "file" }]; }) : null;
    await pg.exposeFunction("fsList", p => walk(path.join(tmp, p))); await pg.exposeFunction("fsRead", p => fs.readFileSync(path.join(tmp, p)).toString("base64"));
    await pg.addInitScript(() => { const files = { list: async ({ path }) => { const e = await window.fsList(path); if (!e) throw Object.assign(new Error("no"), { code: "not_found" }); return { entries: e }; },
      read: async (p, { offset }) => { const s = atob(await window.fsRead(p)), u = Uint8Array.from(s, c => c.charCodeAt(0)); return { bytes: u.slice(offset), size: u.length }; } };
      window.claude = { use: async n => n === "files" ? files : null }; });
    await pg.route("https://wb.test/", r => r.fulfill({ contentType: "text/html", body: html })); await pg.goto("https://wb.test/#canvas--t28.6--both");
    await pg.waitForFunction(() => window.eval("st.L")); await pg.click("#bList"); await pg.setViewportSize({ width: 1279, height: 800 }); await pg.waitForTimeout(300); await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(1500);
    webp(await pg.screenshot({ type: "png" }), path.join(out, "viewer.webp"), 86); await pg.close();
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function main() {
  const a = process.argv.slice(2), ALL = { hero, steps, made, viewer }, i = a.indexOf("--out"), out = i >= 0 ? a[i + 1] : path.join(ROOT, "showcase/img/bench");
  const { chromium } = require("playwright"), b = await chromium.launch();
  fs.mkdirSync(out, { recursive: true });
  try { for (const k of ALL[a[0]] ? [a[0]] : Object.keys(ALL)) await ALL[k](b, out); } finally { await b.close(); }
  for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + " KB");
}
if (require.main === module) main().catch(e => { console.error("showcase_bench: " + e.stack); process.exit(1); });
module.exports = { CUTS, STEP, MADE };
