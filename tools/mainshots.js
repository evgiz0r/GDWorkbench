// node tools/mainshots.js [--only "1,7"] [--out showcase/img/mains]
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
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync("local/tmp", { recursive: true });
for (const n of Object.keys(M).map(Number)) {
  if (only && !only.includes(n)) continue;
  const nn = String(n).padStart(2, "0"), src = `local/official_${nn}.json`;
  if (!fs.existsSync(src)) { console.log(n, "no", src); continue; }
  const j = JSON.parse(fs.readFileSync(src, "utf8")), lv = GD.parseLevel(j.level);
  lv.objects = lv.objects.filter(o => GD.objInfo(o.id).kind !== "decoration");
  j.level = GD.serializeLevel(lv); const play = `local/tmp/play_${nn}.json`; fs.writeFileSync(play, JSON.stringify(j));
  const m = M[n], shots = [];
  if (m.hardest) shots.push(["hard", Math.max(0, m.hardest.t - 0.15)]);
  if (m.intense) shots.push(["busy", m.intense.t]);
  const dir = `local/tmp/mshots_${nn}`;
  const r = spawnSync(process.execPath, ["tools/shoot.js", play, "--shapes", "--trail", "--at", shots.map(s => s[1].toFixed(2)).join(","), "--out", dir],
    { windowsHide: true, encoding: "utf8", env: { ...process.env, GDLM_HEAVY_NOSYNC: "1" } });
  for (const [k, t] of shots) {
    const png = path.join(dir, `t${t.toFixed(2).padStart(6, "0")}.png`);
    if (!fs.existsSync(png)) { console.log(n, k, "no frame", (r.stdout || "").slice(-200)); continue; }
    const jpg = path.join(OUT, `${nn}_${k}.jpg`);
    spawnSync("python3", ["-c", `from PIL import Image;im=Image.open('${png}').convert('RGB');im.crop((160,90,1440,810)).resize((800,450),Image.LANCZOS).save('${jpg}',quality=80)`], { windowsHide: true });
    console.log(n, k, jpg);
  }
}
