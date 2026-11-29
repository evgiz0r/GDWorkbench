// node tools/profsum.js <dir | file.cpuprofile ...> [--by fn|file|incl] [--under <functionName> [--depth N]] [--url <substr>] [--top N]
//   -- where a node job spends its time, from V8 CPU profiles (a dir: every .cpuprofile in it, summed).
//   Make them with: NODE_OPTIONS="--cpu-prof --cpu-prof-dir=local/prof" node tools/<tool>.js ...  (child processes too;
//   `node --cpu-prof` alone profiles only the parent). Default: self time and total time (self + callees) per function;
//   --by fn | file = self time per function / file; --by incl = total time (only frames whose url has --url);
//   --under <fn> = total time under each callee of that function, --depth levels. PERF.md: the runs measured with it.
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : null; };
const by = opt("--by") || "both", under = opt("--under"), depth = +(opt("--depth") || 1), url = opt("--url") || "", top = +(opt("--top") || 25);
const files = [];
for (const p of a) { if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p)) { if (f.endsWith(".cpuprofile")) files.push(path.join(p, f)); } else files.push(p); }
if (!files.length) { console.log("usage: node tools/profsum.js <dir | files> [--by fn|file|incl] [--under fn]"); process.exit(1); }
const short = u => (u || "").replace(/^file:\/\//, "").replace(/.*?\/(lib|tools|tests|viewer)\//, "$1/");
const lab = cf => (cf.functionName || "(anon)") + " " + short(cf.url) + ":" + (cf.lineNumber + 1);
const AGG = { self: {}, incl: {} }; let tot = 0;
for (const f of files) {
  const p = JSON.parse(fs.readFileSync(f)), byId = {}, par = {}, self = {};
  for (const n of p.nodes) { byId[n.id] = n; for (const c of n.children || []) par[c] = n.id; }
  p.samples.forEach((id, i) => { self[id] = (self[id] || 0) + (p.timeDeltas[i] || 0); });
  for (const id in self) tot += self[id];
  const agg = under || by === "incl" || by === "both" ? AGG.incl : AGG.self;
  if (under) {
    const memo = {}, incl = id => memo[id] !== undefined ? memo[id] : (memo[id] = (self[id] || 0) + (byId[id].children || []).reduce((s, c) => s + incl(c), 0));
    const walk = (id, d, pre) => { for (const c of byId[id].children || []) { const k = pre + lab(byId[c].callFrame); agg[k] = (agg[k] || 0) + incl(c); if (d < depth) walk(c, d + 1, k + "  >  "); } };
    for (const n of p.nodes) if (n.callFrame.functionName === under) walk(n.id, 1, "");
  } else if (by === "incl" || by === "both") {
    for (const id in self) { const cf0 = byId[id].callFrame; if (by === "both") AGG.self[lab(cf0)] = (AGG.self[lab(cf0)] || 0) + self[id]; const seen = new Set(); for (let x = +id; x != null; x = par[x]) { const cf = byId[x].callFrame, k = lab(cf); if (!seen.has(k) && (cf.url || "").includes(url)) { seen.add(k); agg[k] = (agg[k] || 0) + self[id]; } } }
  } else {
    for (const id in self) { const cf = byId[id].callFrame, k = by === "file" ? (short(cf.url) || cf.functionName) : lab(cf); agg[k] = (agg[k] || 0) + self[id]; }
  }
}
console.log(`${files.length} profile(s), ${(tot / 1e6).toFixed(1)} s sampled`);
const print = (title, agg) => { if (title) console.log(title);
for (const [k, v] of Object.entries(agg).sort((x, y) => y[1] - x[1]).slice(0, top))
  console.log(`${(v / 1e6).toFixed(1).padStart(8)} s ${(100 * v / tot).toFixed(1).padStart(5)}%  ${k}`); };
if (by === "both" && !under) { print("self time:", AGG.self); print("total time:", AGG.incl); }
else print("", under || by === "incl" ? AGG.incl : AGG.self);
