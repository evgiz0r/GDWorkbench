// node tools/mainshots.js [--only "1,7"] [--out showcase/img/mains] [--crop-only]  (--crop-only: re-crop the frames already rendered in local/tmp/mshots_NN)
//   Gameplay-only pictures of the main levels' moments (knowledge/mains/moments.json, tools/mainmoments.js):
//   each local/official_NN.json with its decoration objects taken out -> tools/shoot.js --shapes --trail at the
//   hardest jump (just before the press) and the middle of the most intense stretch -> a 16:9 crop around the
//   player, jpg. Our renderer only, no deco: Evgeni OK'd these crops on public pages (2026-11-28).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const { GD } = require("./io.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
const only = opt("only") ? opt("only").split(",").map(Number) : null, OUT = opt("out", "showcase/img/mains");
const M = JSON.parse(fs.readFileSync("knowledge/mains/moments.json", "utf8")).levels;
// the picture is framed in the page on a world box from the sim (moments.json box: the busy stretch's whole path, or
// the hard jump's second either side), never found by colour afterwards: a lime player colour test framed a lime
// background blob in Theory of Everything 2 and the level's own zoom triggers threw the view off (Evgeni 2026-12-02:
// "this camera glitch in toe2 instead of the gameplay"). Here only a resize to 800x450.
const RESIZE = `
import sys
from PIL import Image
Image.open(sys.argv[1]).convert("RGB").resize((800, 450), Image.LANCZOS).save(sys.argv[2], quality=82)
`;
// at least 12 x 6.75 blocks (16:9): the stretch of ticks the page frames on its own path
const MIN_W = 30 * 12, MIN_H = 30 * 6.75;
const frameOf = (from, to) => ({ from, to, minW: MIN_W, minH: MIN_H });
// the framing check (also tools/cardcheck.js): the player inside the middle 84% of the picture, 95%+ of the trail in it
// and the player a real run there, not the ghost camera past where the page's replay ended
const frameBad = f => !f || f.px == null || f.ghost || f.px < f.W * .08 || f.px > f.W * .92 || f.py < f.H * .08 || f.py > f.H * .92 || f.trailIn < .95;
const FR_OUT = "knowledge/mains/frames.json";
const FR = fs.existsSync(FR_OUT) ? JSON.parse(fs.readFileSync(FR_OUT, "utf8")) : { note: "tools/mainshots.js: where the player and the trail landed in each card picture", levels: {} };
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync("local/tmp", { recursive: true });
for (const n of Object.keys(M).map(Number)) {
  if (only && !only.includes(n)) continue;
  const nn = String(n).padStart(2, "0"), src = `local/official_${nn}.json`;
  if (!fs.existsSync(src)) { console.log(n, "no", src); continue; }
  const j = JSON.parse(fs.readFileSync(src, "utf8")), lv = GD.parseLevel(j.level);
  lv.objects = lv.objects.filter(o => GD.objInfo(o.id).kind !== "decoration");
  j.level = GD.serializeLevel(lv); const play = `local/tmp/play_${nn}.json`; fs.writeFileSync(play, JSON.stringify(j));
  const m = M[n], shots = [];
  // the hard jump: the second either side of its press; the busy stretch: all of it, every press numbered
  if (m.hardest) { const k = m.hardest.tick != null ? m.hardest.tick : Math.round(m.hardest.t * 240); shots.push(["hard", Math.max(0, m.hardest.t - 0.15), frameOf(k - 240, k + 240), null]); }
  if (m.intense) { const f = m.intense.fromTick != null ? m.intense.fromTick : Math.round(m.intense.from * 240), t = m.intense.toTick != null ? m.intense.toTick : Math.round(m.intense.to * 240);
    shots.push(["busy", m.intense.t, frameOf(f - 60, t + 60), { from: f, to: t }]); }
  const ff = `local/tmp/mframes_${nn}.json`; fs.writeFileSync(ff, JSON.stringify({ frames: shots.map(x => x[2]), trails: shots.map(x => x[3]) }));
  const dir = `local/tmp/mshots_${nn}`;
  const r = a.includes("--crop-only") ? {} : spawnSync(process.execPath, ["tools/shoot.js", play, "--shapes", "--trail", "--at", shots.map(s => s[1].toFixed(2)).join(","), "--frames", ff, "--out", dir],
    { windowsHide: true, encoding: "utf8", env: { ...process.env, GDLM_HEAVY_NOSYNC: "1" } });
  FR.levels[n] = FR.levels[n] || {};
  for (const [k, t] of shots) {
    const png = path.join(dir, `t${t.toFixed(2).padStart(6, "0")}.png`);
    if (!fs.existsSync(png)) { console.log(n, k, "no frame", (r.stdout || "").slice(-200)); continue; }
    const jpg = path.join(OUT, `${nn}_${k}.jpg`);
    let f = null; try { f = JSON.parse(fs.readFileSync(png.replace(/\.png$/, ".json"), "utf8")); } catch (e) {}
    const bad = frameBad(f);
    FR.levels[n][k] = f ? { px: +(f.px / f.W).toFixed(3), py: +(f.py / f.H).toFixed(3), trailIn: f.trailIn, ghost: f.ghost || undefined, ok: !bad } : { ok: false, why: "no frame facts" };
    if (bad) { console.log(n, k, "!! FRAME: player or route out of the picture", JSON.stringify(f)); fs.rmSync(jpg, { force: true }); continue; }   // never publish a picture that misses the play
    const c = spawnSync(process.env.PYTHON || "python", ["-c", RESIZE, png, jpg], { windowsHide: true, encoding: "utf8" });
    console.log(n, k, jpg, `player at ${Math.round(f.px / f.W * 100)}% across, ${Math.round(f.py / f.H * 100)}% down, trail ${Math.round(f.trailIn * 100)}% in view`, (c.stderr || "").trim().slice(-200));
  }
}
fs.writeFileSync(FR_OUT, JSON.stringify(FR, null, 1));
