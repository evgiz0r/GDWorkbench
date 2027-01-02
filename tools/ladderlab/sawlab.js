// node tools/ladderlab/sawlab.js make [level] | read : how big is a saw in GD? The cube rolls hands-off under a row of one saw kind, each 0.05 (or its own step, times its scale) lower than the one before; the one that
// kills it says the radius. Our own tiny levels, 9000017xx, in local/community/ (never in git, never in My Levels). Play them with ladderplay.js, route sawlab; read prints the last gap it lived and the
// one it died of, over the scale. "Fix Radius Collision" off (header without kA39), so the test is box against circle. First run 2026-12-31: Abyss of Darkness 49896559, 17994.
const { GD, writeGdlvl, readGdlvl } = require("../io.js"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..", "..");
const LABS = [[900001703, 1703, 1, {}, 6.6], [900001713, 1703, 1.19, { 4: "1", 6: "-8" }, 6.6], [900001702, 1702, 1, {}, 6.6], [900001701, 1701, 1, {}, 6.6], [900000188, 188, 1, {}, 12.95, 0.1, 64], [900000189, 188, 1, {}, -15, 0, 1]], N = 52, STEP = 0.05;
const saws = ([, id, k, more, from, step = STEP, n = N]) => Array.from({ length: n }, (_, i) => ({ id, x: 600 + 60 * i, gap: (from - step * i) * k, k, more }));
if (process.argv[2] === "make") for (const L of LABS) { const N = L[6] || 52; if (process.argv[3] && +process.argv[3] !== L[0]) continue;
  const str = "kA2,0,kA3,0,kA4,0,kA6,0,kA7,0,kA8,0,kA10,0,kA11,0,kA13,0,kA18,0,kA22,0,kA23,0;" + saws(L).map(s => `1,${s.id},2,${s.x},3,${(30 + s.gap).toFixed(4)}` + Object.entries(s.more).map(([a, b]) => `,${a},${b}`).join("") + (s.k !== 1 ? `,128,${s.k},129,${s.k}` : "") + ";").join("") + `1,1,2,${600 + 60 * N + 900},3,15;`;
  const zlib = require("zlib"), enc = b => zlib.gzipSync(Buffer.from(b)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  const rec = `<?xml version="1.0"?><plist version="1.0" gjver="2.0"><dict><k>kCEK</k><i>4</i><k>k2</k><s>saw lab</s><k>k4</k><s>${enc(str)}</s><k>k21</k><i>2</i><k>k48</k><i>${N + 1}</i><k>k50</k><i>45</i></dict></plist>`;
  fs.writeFileSync(path.join(ROOT, "local", "community", L[0] + ".gdlvl"), enc(rec));
  const w = GD.makeWorld(readGdlvl(path.join(ROOT, "local", "community", L[0] + ".gdlvl")).level.objects, readGdlvl(path.join(ROOT, "local", "community", L[0] + ".gdlvl")).level.header), r = GD.run(w, []), e = r.path[r.path.length - 1];
  const s = saws(L).find(q => Math.abs(q.x - e.x) < 31); console.log(L[0], "simulation dies at x", e.x.toFixed(1), "gap over scale", s && (s.gap / s.k).toFixed(3));
  const d = path.join(ROOT, "local", "ladder", "run17", "keep"); fs.writeFileSync(path.join(d, `saw${L[0]}.json`), JSON.stringify({ n: "c" + L[0], events: [{ type: "press", tick: 9000 }, { type: "release", tick: 9004 }] }));
} else for (const L of LABS) {
  const f = path.join(ROOT, "local", "ladder", "logs", `${L[0]}.sawlab.jsonl`); if (!fs.existsSync(f)) { console.log(L[0], "not played"); continue; }
  const d = fs.readFileSync(f, "utf8").split("\n").filter(l => l.startsWith('{"t":"death"')).map(l => JSON.parse(l))[0]; if (!d) { console.log(L[0], "no death: under", (saws(L).pop().gap / L[2]).toFixed(3)); continue; }
  const S = saws(L), i = S.findIndex(q => Math.abs(q.x - d.ox) < 0.1); console.log(L[0], "saw", d.obj, "scale", L[2], "| lived", i > 0 ? (S[i - 1].gap / L[2]).toFixed(3) : "-", "died", i >= 0 ? (S[i].gap / L[2]).toFixed(3) : "?", "at x", d.x, "of", d.ox, "y", d.y);
}
