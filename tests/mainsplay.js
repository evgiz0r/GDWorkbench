// node tests/mainsplay.js -- tools/mainsplay.js turns a probe log of a main level into the run tools/gdruns.js compares: a log made from the
// simulation itself (a clear, and one cut short 100 units off its line) is read back as such. Needs the level (local/); without it, it says so. (3 s)
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), M = require("../tools/mainsplay.js"), G = require("../tools/gdruns.js"), { GD } = require("../tools/io.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const r = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "knowledge", "mains", "routes.json"), "utf8")).levels.find(l => l.n === 1);
let w; try { w = G.world(1); } catch (e) { console.log("skip: Stereo Madness's level is not here"); process.exit(0); }
const d = fs.mkdtempSync(path.join(os.tmpdir(), "mainsplay-")), P = GD.run(w, r.events, { asGame: true }).path;
const log = (name, to, shift, end) => { const f = path.join(d, name); fs.writeFileSync(f, ['{"t":"start","level":"Stereo Madness"}', ...P.slice(0, to).map((s, i) => { const [x, y] = GD.worldXY(s);
  return JSON.stringify({ t: "tick", n: i + 1, p: [x, y, s.vy, s.mode, s.grav < 0, 0, s.mini ? 0.6 : 1, 0.9, x, y + 90 + (i > to - 60 ? shift : 0)] }); }), JSON.stringify(end)].join("\n") + "\n"); return f; };
const a = M.record(1, "test", log("a.jsonl", P.length, 0, { t: "end", result: "complete" }), r.events, d);
ok(a.outcome === "cleared" && a.sim === "clears", "a clear is a clear"); ok(a.partings === 0, `the same run has ${a.partings} partings`);
const b = M.record(1, "test", log("b.jsonl", 3000, 100, { t: "end", result: "death" }), r.events, d);
ok(b.outcome === "died" && b.tick === 3000 && b.sec === 12.5, `a death at tick 3000 is one at ${b.sec} s`); ok(b.partings >= 1 && b.first.dy === -100, `and it parted by ${b.first && b.first.dy}`);
ok(a.key === b.key && a.key !== M.keyOf(r.events.slice(2)), "a route is known by its presses");
fs.rmSync(d, { recursive: true }); process.exit(bad ? 1 : 0);
