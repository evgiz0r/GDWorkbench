// node tests/written_windows.js -- timing windows survive a build (tools/solutions.js writtenWorld, lib/incsolve.js diffObjects /
// influence ranges): a level in memory and the same level read back from its file do not differ; two edits far apart are two
// short stretches, not one from the first to the last; and windows measured on the unfinished level, carried to the level as it
// is written, are the ones a measurement from nothing gives. ~20 s, heavy.
require("../tools/heavy.js").claim();
const { GD, readGdlvl } = require("../tools/io.js");
const DF = require("../lib/difficulty.js"), S = require("../tools/solutions.js"), INC = require("../lib/incsolve.js").incsolve;
const FILE = require("path").join(__dirname, "..", "levels", "gdlm_80_hellgate_chase.gdlvl"), L = readGdlvl(FILE), h = L.level.header;
let failed = 0; const ok = (name, good, note = "") => { if (!good) failed++; console.log(`${good ? "ok  " : "FAIL"} ${name}${note ? ": " + note : ""}`); };
const written = objects => GD.parseLevel(GD.serializeLevel({ header: h, objects }));
// as a builder holds them: only the extras in the props, a sum's last digits on the place, a colour batch the writer leaves out
const bare = o => { const props = { 155: "1" }; for (const k in o.props) if (!(k >= 1 && k <= 6)) props[k] = o.props[k]; return { ...o, x: o.x + 1e-12, y: o.y + 0.1 - 0.1, props }; };
const mem = L.level.objects.map(bare);
let d = INC.diffObjects(mem, written(mem).objects);
ok("in memory and read back: the same objects", !d.removed.length && !d.added.length, `${d.removed.length} / ${d.added.length} differ`);

// the unfinished level: this one before two hazards far apart were taken out
const hz = mem.filter(o => GD.objInfo(o.id).kind === "hazard").sort((a, b) => a.x - b.x), out = new Set([hz[Math.floor(hz.length * 0.2)], hz[Math.floor(hz.length * 0.8)]]);
const done = written(mem.filter(o => !out.has(o))), w = GD.makeWorld(mem, h), lw = GD.makeWorld(done.objects, h);
d = S.playDiff(mem, done.objects); const inf = INC.influence(w, lw, d, h, h), [a, b] = [...out].map(o => o.x);
ok("two edits far apart: two short stretches", inf.ranges.length === 2 && inf.ranges.every(r => r[1] - r[0] < 600) && inf.xa < a && inf.xb > b, JSON.stringify(inf.ranges.map(r => r.map(Math.round))));

// a block with blocks on all four sides plays no part, there or not
const box = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]].map(([c, r]) => ({ id: 1, x: 3000 * 30 + 15 + c * 30, y: 615 + r * 30, rot: 0, flipX: false, flipY: false, props: {} }));
d = S.playDiff([...mem, ...box], [...mem, ...box.filter((o, i) => i !== 4)]); ok("a buried block taken out is no change", !d.removed.length && !d.added.length);
d = S.playDiff([...mem, ...box], [...mem, ...box.filter((o, i) => i !== 0)]); ok("a corner block taken out is one", d.removed.length === 1);

const ev = S.clearing(L, FILE).events.filter(e => typeof e === "object");
DF.measureWindows(w, ev);
const c = S.writtenWorld(done, w), all = DF.exportWindowCache(w).entries.length, n = DF.exportWindowCache(c).entries.length;
ok("the windows away from both edits carried to the written level", n > all * 0.45 && n < all, `${n} of ${all}`);
const got = DF.measureWindows(c, ev), ref = DF.measureWindows(GD.makeWorld(done.objects, h), ev, { cache: false });
ok("and equal to a measurement from nothing", JSON.stringify(got) === JSON.stringify(ref), `${got.length} inputs`);
process.exit(failed ? 1 : 0);
