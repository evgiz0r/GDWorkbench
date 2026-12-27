// node tools/showcase_tower.js [stills | layers | clips] [--level levels/x.gdlvl] [--out dir]
// The welcome page's pictures of the turning tower (showcase/img/tower/), drawn by OUR OWN renderer (lib/scene.js, the workbench
// viewer's code) in headless Chromium: no GD art, no song. Rerun after a new round of the level, then look at every picture.
//   stills  one frame per age of the climb (STILLS) -> age_<key>.webp, 1280 x 720
//   layers  one moment (LAYER_T) twice: only what is played (bare()) and the finished picture, same camera -> layer_*.webp
//   clips   short films (CLIPS) -> <key>.mp4, 960 x 540, 30 fps, silent, and a poster <key>.webp
const fs = require("fs"), path = require("path"), { spawn, spawnSync } = require("child_process");
const { loadRow } = require("./wbshots.js");
const ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];
const STILLS = { life: 5, dino: 21, fire: 30, ice: 34, pyramids: 45, castle: 61, voyage: 66, steam: 75, skyscraper: 88, computer: 96,
  midnight: 108, robots: 118, body: 130, space: 143, teleport: 149, spacetime: 156, rewind: 161 };
const LAYER_T = 61;
// [from, to] in level seconds; hero = several cuts in one film
const CLIPS = { hero: [[3.6, 6.4], [19.6, 22.4], [59.2, 62], [64.6, 67.4], [86.6, 89.4], [94.6, 97.4], [141.6, 144.4], [157, 159.8]], turn: [[14.6, 22.6]] };

async function open(W, H, level) {
  const { chromium } = require("playwright"), b = await chromium.launch(), pg = await b.newPage({ viewport: { width: W, height: H } });
  await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
  for (const f of LIBS) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
  const row = loadRow(level);
  const died = await pg.evaluate(r => { window.L = GD.SCENE.prepare(r.level, r.solution.events); return L.death; }, row);
  if (died) throw new Error("the route does not clear: " + JSON.stringify(died));
  const shot = (t, opt = {}) => pg.evaluate(({ t, W, H, opt }) => {
    const S = GD.SCENE, c = document.getElementById("c"), base = Math.min(H / (30 * 10.67), W / (30 * 19));
    const k = Math.max(0, Math.min(L.path.length - 1, Math.round(t * 240))), f = S.follow(L, k, W, H, base), scale = base * (f.z || 1);
    const ctx = c.getContext("2d");
    S.draw(ctx, L, { W, H, scale, cx: f.cx, cy: f.cy }, k, { mirror: true, ...opt });
    return c.toDataURL("image/jpeg", 0.95).split(",")[1];
  }, { t, W, H, opt }).then(s => Buffer.from(s, "base64"));
  // only what is played, in flat colours, with the way flown: the same camera as shot(t)
  const bare = t => pg.evaluate(({ t, W, H }) => {
    const S = GD.SCENE, c = document.getElementById("c"), ctx = c.getContext("2d"), base = Math.min(H / (30 * 10.67), W / (30 * 19));
    const k = Math.round(t * 240), f = S.follow(L, k, W, H, base), z = base * (f.z || 1), X = x => W / 2 + (x - f.cx) * z, Y = y => H / 2 - (y - f.cy) * z;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = "#171532"; ctx.fillRect(0, 0, W, H);
    const seen = L.level.objects.filter(o => Math.abs(o.x - f.cx) < W / z / 2 + 60 && Math.abs(o.y - f.cy) < H / z / 2 + 60).map(o => ({ o, d: GD.objInfo(o.id), p: o.props || {} }));
    const put = (kinds, colour, draw) => { ctx.fillStyle = colour; for (const e of seen) if (kinds.test(e.d.kind) && e.p[121] !== "1") {
      const s = +(e.p[32] || 1); ctx.save(); ctx.translate(X(e.o.x), Y(e.o.y)); ctx.rotate(+(e.p[6] || 0) * Math.PI / 180);
      ctx.scale(z * +(e.p[128] || s) * (e.p[4] === "1" ? -1 : 1), z * +(e.p[129] || s) * (e.p[5] === "1" ? -1 : 1)); draw(e.d); ctx.restore(); } };
    const box = (d, w = 30, h = 30) => { const b = d.hit || { w, h }; ctx.fillRect((b.ox || 0) - b.w / 2 - .4, -(b.oy || 0) - b.h / 2 - .4, b.w + .8, b.h + .8); };
    put(/^solid$/, "#8fa2ff", d => box(d));
    put(/^slope$/, "#8fa2ff", d => { const w = (d.hit && d.hit.w || 30) / 2, h = (d.hit && d.hit.h || 30) / 2; ctx.beginPath(); ctx.moveTo(-w, h); ctx.lineTo(w, h); ctx.lineTo(w, -h); ctx.fill(); });
    put(/^hazard$/, "#ff4d6d", d => { ctx.beginPath(); if (d.shape === "saw") ctx.arc(0, 0, d.r || 10, 0, 7); else { ctx.moveTo(-13, 15); ctx.lineTo(13, 15); ctx.lineTo(0, -13); } ctx.fill(); });
    put(/^(mode|speed|gravity|size|teleport)$/, "#45e0a8", d => box(d, 30, 75));
    put(/^(orb|pad)$/, "#ffd84a", d => { ctx.beginPath(); ctx.arc(0, 0, d.kind === "orb" ? 14 : 8, 0, 7); ctx.fill(); });
    ctx.lineJoin = ctx.lineCap = "round"; ctx.lineWidth = 5; ctx.strokeStyle = "#fff"; ctx.beginPath();
    L.path.forEach((p, i) => { if (Math.abs(i - k) < 900 && !(i % 2)) ctx.lineTo(X(p.x), Y(p.y)); }); ctx.stroke();
    const p = L.path[k], q = 15 * z; ctx.fillStyle = "#fff"; ctx.fillRect(X(p.x) - q, Y(p.y) - q, 2 * q, 2 * q);
    return c.toDataURL("image/jpeg", 0.95).split(",")[1];
  }, { t, W, H }).then(s => Buffer.from(s, "base64"));
  return { shot, bare, close: () => b.close() };
}
function webp(jpg, out, q = 82) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", "-c:v", "libwebp", "-quality", String(q), out], { input: jpg, windowsHide: true });
  if (r.status) throw new Error("ffmpeg: " + r.stderr);
}

async function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const what = /^(stills|layers|clips)$/.test(a[0] || "") ? [a[0]] : ["stills", "layers", "clips"];
  const level = opt("--level", path.join(ROOT, "levels/gdlm_123_turning_tower.gdlvl")), out = opt("--out", path.join(ROOT, "showcase/img/tower"));
  fs.mkdirSync(out, { recursive: true });
  if (what.includes("stills") || what.includes("layers")) {
    const v = await open(1280, 720, level);
    if (what.includes("stills")) for (const [k, t] of Object.entries(STILLS)) webp(await v.shot(t), path.join(out, `age_${k}.webp`));
    if (what.includes("layers")) {
      webp(await v.bare(LAYER_T), path.join(out, "layer_solids.webp"));
      webp(await v.shot(LAYER_T), path.join(out, "layer_picture.webp"));
    }
    await v.close();
  }
  if (what.includes("clips")) await Promise.all(Object.entries(CLIPS).map(async ([key, cuts]) => {
    const v = await open(960, 540, level), file = path.join(out, key + ".mp4");
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium",
      "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"], windowsHide: true });
    let first = null;
    for (const [t0, t1] of cuts) for (let i = 0; i < Math.round((t1 - t0) * 30); i++) {
      const j = await v.shot(t0 + i / 30); first = first || j;
      if (!ff.stdin.write(j)) await new Promise(r => ff.stdin.once("drain", r));
    }
    ff.stdin.end(); await new Promise((ok, no) => ff.on("close", c => c ? no(new Error("ffmpeg " + c)) : ok()));
    webp(first, path.join(out, key + ".webp")); await v.close();
  }));
  for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + " KB");
}
if (require.main === module) main().catch(e => { console.error("showcase_tower: " + e.message); process.exit(1); });
module.exports = { STILLS, CLIPS, LAYER_T };
