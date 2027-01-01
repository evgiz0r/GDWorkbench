// tools/lookdress.js -- dress any built level in one of the looks of tools/looks/ (LOOKS.md): structures, spikes, saws, sky and
// the small answers to the player, all drawn new from the level's own shapes.
// usage: node tools/lookdress.js <bare.gdlvl> [--route <route.json>] --look clockwork|papercut|...|all [--spec spec.json] [--from s --to s]
//          [--out f.gdlvl] [--shots t1,t2,...]      (--look a,b:1,c = one look per section in turn, b in its second colours; --shots also renders a sheet)
//          [--plan 0:magma,6.4:geode:1,...]      (instead of --look: a look from each second on, also inside one mode)
//        node tools/lookdress.js list               the looks and what each one is
//        require("./lookdress.js").dress(level, { GD, events, sections, beats, period })     sections: [{ x0, look, seed?, palette?, zoom? }]
// The level must be bare (no other deco pass) and its route must clear: landings, section times and the far scenery follow it.
"use strict";
const fs = require("fs"), path = require("path"), KIT = require("./looks/kit.js");
const names = () => fs.readdirSync(path.join(__dirname, "looks")).filter(f => /\.js$/.test(f) && f !== "kit.js").map(f => f.slice(0, -3));

// the sections of a spec: where each part's own portal takes the player, so a look starts on its gate
function sectionsOf(GD, level, events, spec) {
  const run = GD.run(GD.makeWorld(level.objects, level.header), events), p = run.path || run, info = spec && spec.sectionsInfo;
  if (info && info.length) return info.map((s, i) => { if (!i) return { x0: 0, kind: s.kind }; const k = p.findIndex((q, j) => j && q.x > s.from * 30 - 30 && q.x < s.from * 30 + 480 && q.mode !== p[j - 1].mode); return { x0: k < 0 ? s.from * 30 : p[k].x, kind: s.kind }; });
  const out = [{ x0: 0 }]; for (let i = 1; i < p.length; i++) if (p[i].mode !== p[i - 1].mode && p[i].x - out[out.length - 1].x0 > 1200) out.push({ x0: p[i].x });
  return out;
}
// the same from a list of seconds: a look may change in the middle of a mode
function atTimes(GD, level, events, times) { const run = GD.run(GD.makeWorld(level.objects, level.header), events), p = run.path || run; return times.map((t, i) => ({ x0: i ? p[Math.min(p.length - 1, Math.round(t * 240))].x : 0 })); }
function beatsOf(spec, secs) { const grid = spec && spec.grid, period = 60 / (grid ? grid.bpm : 140); let t = grid ? (grid.t0 - (spec.offset || 0)) % period : 0; const beats = []; for (; t < secs + 2; t += period) if (t >= 0) beats.push(t); return { beats, period }; }

// what make.js does to every level it writes, for a level dressed here: GD's draw order put right (blending pieces under plain ones,
// portals and orbs under deco), then fewer objects for the same picture. -> notes
function finish(level) {
  const notes = [], bl = require("./blendlayer.js").fix(level), pt = require("./playtop.js").fix(level), oo = require("./objopt.js"), r = oo.opt(level), pt2 = require("./playtop.js").fix(level);
  if (bl) notes.push(`${bl} blending pieces lifted over the plain ones they light`); if (pt + pt2) notes.push(`${pt + pt2} portals / orbs lifted over the deco`); if (r.before > r.after) notes.push("objects: " + oo.line(r));
  return notes;
}

module.exports = { dress: KIT.dress, sectionsOf, atTimes, beatsOf, finish, names };

// a level's route for the command line: --route, the .route.json beside it, else the one its build saved (tools/solutions.js)
function routeOf(file, given, levelStr) {
  const f = given || file.replace(/\.gdlvl$/, ".route.json");
  if (given || fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")).events;
  const s = require("./solutions.js").get(levelStr, true); if (s && s.ok && s.events) return s.events;
  console.error(`lookdress: no route for ${file}: build it first (its make saves one), or give --route <route.json>`); process.exit(1);
}
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "list" || !a[0]) { for (const n of names()) { const L = require("./looks/" + n + ".js"); console.log(n.padEnd(12), L.about || ""); } process.exit(0); }
  const io = require("./io.js"), GD = io.GD, R = io.readGdlvl(a[0]), level = R.level, spec = opt("--spec") ? JSON.parse(fs.readFileSync(opt("--spec"), "utf8")) : null, ev = routeOf(a[0], opt("--route"), R.levelStr);
  const plan = opt("--plan"), want = plan ? plan.split(",").map(q => q.slice(q.indexOf(":") + 1)) : opt("--look") === "all" ? names() : (opt("--look") || "").split(","), sections = (plan ? atTimes(GD, level, ev, plan.split(",").map(parseFloat)) : sectionsOf(GD, level, ev, spec)).map((s, i) => Object.assign(s, { look: want[i % want.length].split(":")[0], palette: +(want[i % want.length].split(":")[1] || 0) }));
  const t0 = Date.now(), r = KIT.dress(level, Object.assign({ GD, events: ev, sections }, beatsOf(spec, ev.length ? 600 : 60)));
  for (const q of r.objects) level.objects.push(q); level.header = r.header; r.notes.push(...finish(level));
  const out = opt("--out") || a[0].replace(/\.gdlvl$/, `_${want.join("_").replace(/:/g, "").slice(0, 40)}.gdlvl`); io.writeGdlvl(out, R.rec, level); fs.writeFileSync(out.replace(/\.gdlvl$/, ".route.json"), JSON.stringify({ events: ev }));
  for (const n of r.notes) console.log("  " + n); console.log(`${path.relative(process.cwd(), out)}: ${level.objects.length} objects (${r.objects.length} new), groups to ${r.groups}, colours to ${r.channels}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (opt("--shots")) { const q = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "wbshots.js"), out, "--at", opt("--shots"), "--out", out.replace(/\.gdlvl$/, ".png")], { stdio: "inherit", windowsHide: true }); process.exit(q.status || 0); }
}
