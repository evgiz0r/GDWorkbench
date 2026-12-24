// tools/gencache.js -- the section generators' output kept on disk, so a rebuild does not generate a section again
// usage: const GC = require("./gencache.js"); const z = GC.make(SG, type, opts)   (same result as SG.make(type, opts))
//        node tools/gencache.js            -> the code key and how many pieces are kept
//
// PERF.md "Where a section pass goes" (2026-11-30): with every check cached, a typebuild rebuild still spent ~1 min a beat
// pass GENERATING (tools/sectiongen.js make: ~0.6-2.2 s a call, most of it replaying its own plan in the sim), 2 calls a
// seed, ~9 seeds a section, 4 passes. SG.make is a pure function of (type, opts) and the generator code, so its result is
// kept keyed by both: the type, the options' JSON, and a hash of the generator's code (see codeKey). Any change to that code is a new key, so a stale piece is never used.
// Each hit is a fresh copy (JSON), so a caller that edits the piece never edits the cache. GDLM_GENCACHE=off: generate always.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");

let CODE = null, FILES = [];
// a hash of the generator's code: tools/sectiongen.js, the files it and layoutcheck.js require themselves (one level down:
// layoutcheck builds and replays each piece through make.js and lib/), and the lib/ files those load. Not the whole tree make.js pulls
// in (solutions, structdeco, ...): an edit there would throw every piece away for nothing (the first try did, on an
// edit to solutions.js). The checks' cache (typebuild MEMO) is keyed by the physics commit alone; this one is stricter.
function codeKey() {
  if (CODE) return CODE;
  const seen = new Set(), h = crypto.createHash("sha1");
  const reqs = f => [...fs.readFileSync(f, "utf8").matchAll(/require\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)].map(m => { let p = path.resolve(path.dirname(f), m[1]); if (!/\.js(on)?$/.test(p)) p += ".js"; return p; }).filter(p => fs.existsSync(p));
  const top = [path.join(__dirname, "sectiongen.js"), path.join(__dirname, "layoutcheck.js")];
  for (const f of top) { seen.add(f); for (const p of reqs(f)) seen.add(p); }
  // and what the generators' own parts load (flyphrases.js by smoothship.js, sightread.js by genprejump.js: an edit there kept
  // handing out the old pieces, 2026-12-23), but not the trees of make / io / the deco
  const WIDE = new Set(["make.js", "io.js", "designthemes.js", "layoutcheck.js", "layoutsections.js", "landskip.js", "blockers.js"]);
  for (const f of [...seen]) if (path.dirname(f) === __dirname && /\.js$/.test(f) && !WIDE.has(path.basename(f))) for (const p of reqs(f)) seen.add(p);
  // the job lock, its clock, saved routes and pages: used by those files' command lines, not by the generator
  for (const f of ["heavy.js", "heavywatch.js", "jobtime.js", "solutions.js", "planned.js", "genstages.js", "layoutpage.js"]) seen.delete(path.join(__dirname, f));
  // lib/: the files those load, and what they load in lib/ in turn. Not the whole folder: the viewer's own files (scene, camera,
  // vfx, layoutplayer ...) change several times a day and none of them can change a piece (2026-12-23)
  const libs = [...seen]; while (libs.length) { const f = libs.pop(); if (!fs.existsSync(f) || !/\.js$/.test(f)) continue;
    for (const p of reqs(f)) if (path.dirname(p) === path.join(ROOT, "lib") && !seen.has(p)) { seen.add(p); libs.push(p); } }
  // the data the section list reads (tools/layoutsections.js: his board's drafts, added and removed sections)
  const kn = path.join(ROOT, "knowledge"); if (fs.existsSync(kn)) for (const f of fs.readdirSync(kn)) if (/^layout_sections.*\.json$/.test(f)) seen.add(path.join(kn, f));
  // and the switches the generator and the sim read from the environment (GDLM_*, DW, ORBDBG ...)
  h.update(JSON.stringify(Object.keys(process.env).filter(k => /^(GDLM_(?!HEAVY|SESSION|GENCACHE|GENPAR|WINPAR|WORKBENCH|WBSHOTS|TYPEBUILD|PIN|LOCKDIR)|DW$|ORBDBG$|NATURAL_DEBUG$)/.test(k)).sort().map(k => [k, process.env[k]])));
  for (const f of [...seen].sort()) h.update(path.relative(ROOT, f).replace(/\\/g, "/") + "\0").update(fs.readFileSync(f)).update("\0");
  FILES = [...seen];
  return (CODE = h.digest("hex").slice(0, 16));
}
const dirOf = () => path.join(ROOT, "local", "gencache", codeKey());
const on = () => process.env.GDLM_GENCACHE !== "off";
const fileOf = (type, opts) => path.join(dirOf(), crypto.createHash("sha1").update(type + "\0" + JSON.stringify(opts)).digest("hex") + ".json");
const stats = { hit: 0, miss: 0 };

// anyCode (a pinned section, typebuild --section / towerlab --section, 2026-12-01): a piece kept by OLDER generator code is taken
// too (the newest), so a section kept from the last build comes out bit-for-bit even after sectiongen changed since --
// GDLM_GENCACHE_ANY=1 does it for every piece (to rebuild an older level as it was, then change one section of it)
// (it takes the newest file of ANY code version, so a type whose generator or design changed between builds can come back
// as an older piece than the one that was checked: leave such types out)
// -- or GDLM_GENCACHE_ANY=-smoothship,wave: every piece but those types (a rebuild after a change to those generators alone)
function anyOk(type, v = process.env.GDLM_GENCACHE_ANY || "") {
  return v === "1" || (v[0] === "-" && !v.slice(1).split(",").includes(type));
}
function anyOld(type, opts) {
  const base = path.join(ROOT, "local", "gencache"), name = path.basename(fileOf(type, opts)); let best = null, bt = -1;
  try { for (const d of fs.readdirSync(base)) { const f = path.join(base, d, name); try { const t = fs.statSync(f).mtimeMs; if (t > bt) { bt = t; best = f; } } catch (e) {} } } catch (e) {}
  return best;
}
function make(SG, type, opts, how) {
  // GDLM_GENCACHE_LOG=<file>: every call's type and options appended as a line (to make one builder's piece again by hand)
  if (process.env.GDLM_GENCACHE_LOG) try { fs.appendFileSync(process.env.GDLM_GENCACHE_LOG, JSON.stringify({ type, opts }) + "\n"); } catch (e) {}
  if (!on()) return SG.make(type, opts);
  const f = fileOf(type, opts);
  // (a kept null is no piece: never returned, never kept -- 2026-12-14, RainbowRoad v20: an older code's null for a pinned ship
  // section, found by anyCode, made every --section run stop with "s1: no shipmoves for ship"; GDLM_GENCACHE=off went through)
  try { if (fs.existsSync(f)) { const v = JSON.parse(fs.readFileSync(f, "utf8")); if (v.z) { stats.hit++; return v.z; } } } catch (e) {}
  // "no piece" is an answer too: a seed the generator gives up on costs the most (every way of it was tried), and the parallel
  // pool asks for it up to four times (2026-12-21, smoothship: 8 of 10 minutes of its pool). Kept beside, for this code only.
  if (fs.existsSync(f + ".none")) { stats.hit++; return null; }
  if ((how && how.anyCode) || anyOk(type)) try { const g = anyOld(type, opts); if (g) { const v = JSON.parse(fs.readFileSync(g, "utf8")); if (v.z) { stats.hit++; stats.old = (stats.old || 0) + 1; return v.z; } } } catch (e) {}
  // a recording pass (record(), typebuild's parallel seed pool): a miss is written down instead of generated
  if (REC) { REC.push({ type, opts: JSON.parse(JSON.stringify(opts)) }); return null; }
  const z = SG.make(type, opts); stats.miss++;
  // kept only when JSON gives back the same piece (no Map, NaN, undefined in an array ...), so a hit is the value a
  // generation would have returned. A function in it (z.opts._check: the generator's own hook into the sim, read by nobody
  // after make) is left out, the same as every JSON copy typebuild already makes (lc_batch, the knob); a fresh piece is
  // returned as that copy too, so a hit and a miss give the caller the same thing
  if (z) try { const j = JSON.stringify({ z }), back = JSON.parse(j).z; if (same(z, back)) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, j); return back; } unkept(type, z, back); } catch (e) {}
  if (z === null || z === undefined) try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".none", ""); } catch (e) {}
  return z;
}
// A PIECE THAT CANNOT BE KEPT IS SAID OUT LOUD, once a type (2026-12-23: a run-up's mode read as a number, NaN, kept every smooth
// ship behind a ball / robot / spider out of the cache; the parallel pool made each candidate up to seven times and the build a
// last time one after another -- half of a level's generation, and nothing said so)
const told = new Set();
function unkept(type, z, back) {
  stats.unkept = (stats.unkept || 0) + 1; if (told.has(type)) return; told.add(type);
  const at = differ(z, back); console.error(`!! gencache: a ${type} piece is never kept, so it is made again every time: z${at.join(".").replace(/^(?=.)/, ".")} does not come back from JSON`);
}
// the path of the first value that differs, as same() sees it
function differ(a, b, at = []) {
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return at;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (typeof a[k] !== "function" && !same(a[k], b[k])) return differ(a[k], b[k], at.concat(k));
  return at;
}
// deep equality as a program reading the value sees it (a missing key = undefined; a function-valued key ignored)
function same(a, b) {
  if (Object.is(a, b) || (a === 0 && b === 0)) return true;   // (-0 comes back as 0, and the caller gets that copy either way: a -0 rotation kept every smooth ship / swing out of the cache, 2026-12-23)
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b) || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) { if (!(i in a) || !same(a[i], b[i])) return false; } return true; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (typeof a[k] !== "function" && !same(a[k], b[k])) return false;
  return true;
}
// record(fn): run fn with every MISS recorded and answered null (hits come back as usual); returns the misses, [{type, opts}],
// once each. prefetch(list, jobs): generate them in parallel child processes (tools/gen_batch.js) into the cache.
// A caller runs its loop once under record() (keeping any state the loop learns aside), prefetches, then runs it for real,
// which hits the cache wherever its calls are the same. Pure speed: a call that comes out different just misses.
let REC = null;
function record(fn) {
  const prev = REC, mine = []; REC = mine;
  try { fn(); } finally { REC = prev; }
  const seen = new Set(); return mine.filter(q => { const k = fileOf(q.type, q.opts); if (seen.has(k) || fs.existsSync(k) || fs.existsSync(k + ".none")) return false; seen.add(k); return true; });
}
function prefetch(list, jobs) {
  if (!on() || !list.length) return 0;
  const os = require("os"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "genb-")), fin = path.join(dir, "in.json");
  fs.writeFileSync(fin, JSON.stringify(list));
  require("child_process").spawnSync(process.execPath, [path.join(__dirname, "gen_batch.js"), fin, "--jobs", String(jobs)], { stdio: ["ignore", "inherit", "inherit"], windowsHide: true });
  fs.rmSync(dir, { recursive: true, force: true });
  return list.length;
}
module.exports = { make, anyOk, codeKey, codeFiles: () => (codeKey(), FILES), stats, same, record, prefetch };

if (require.main === module) {
  const d = dirOf(); console.log(`gencache: code ${codeKey()}, ${fs.existsSync(d) ? fs.readdirSync(d).length : 0} pieces kept in ${path.relative(ROOT, d)}`);
}
