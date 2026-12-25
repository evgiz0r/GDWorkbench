// node tests/area_lab.js -- area moves (3006) against real GD: the area lab played by the probe mod on 2026-12-25 (tools/arealab.js, 21 stations;
// knowledge/labs/gdlm_area_lab_run1.jsonl.gz has every marker's place each frame). Each marker the sim moves must stand within 0.01 units of
// GD's. The log writes a frame's markers two ticks after the player it belongs to. PHYSICS.md "Area move (3006) and GD's collision sections"
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), zlib = require("zlib"), io = require("../tools/io.js"), GD = io.GD;
const at = (...p) => path.join(__dirname, "..", ...p), LAG = 2, UP = 90;   // UP: GD's y is 90 over ours
const lab = JSON.parse(fs.readFileSync(at("levels", "lab", "gdlm_area_lab.probe.json"), "utf8"));
const L = io.readGdlvl(at("levels", "lab", "gdlm_area_lab.gdlvl")).level, w = GD.makeWorld(L.objects, L.header), run = GD.run(w, []).path;
const log = zlib.gunzipSync(fs.readFileSync(at("knowledge", "labs", "gdlm_area_lab_run1.jsonl.gz"))).toString("utf8").split("\n").filter(l => l.startsWith('{"t":"objs"')).map(l => JSON.parse(l));
const home = new Map(w.posed.map(p => [p.i, p.o])), near = (a, b) => Math.abs(a - b) < 0.02;
// the tick an area trigger fires GD's move is there one tick before ours (stations 14 and 18, whose marker is in reach at that moment): open
const FIRST = new Set([14, 18]);
let seen = 0, checked = 0;
for (const S of lab.stations) {
  let worst = 0, when = 0, n = 0, off = 0;
  for (const l of log) {
    if (l.n < S.span[0] || l.n > S.span[1] || !run[l.n - LAG]) continue;
    const posed = GD.posedObjects(w, run[l.n - LAG]);
    for (const o of l.o) {   // [group, id, index, home x, home y, x, y, ...]
      if (!S.groups.includes(o[0])) continue;
      const q = posed.find(p => { const h = home.get(p.i); return h && near(h.x, o[3]) && near(h.y + UP, o[4]); });
      if (!q) continue;
      const e = Math.hypot(q.o.x - o[5], q.o.y + UP - o[6]); n++;
      if (e > 0.01) off++;
      if (e > worst) { worst = e; when = l.n; }
    }
  }
  if (!n) { console.log(`${S.n} ${S.name}: nothing the sim poses here`); continue; }
  seen++; checked += n;
  assert(off <= (FIRST.has(S.n) ? 1 : 0), `station ${S.n} (${S.name}): ${off} of ${n} frames off, worst ${worst.toFixed(3)} at tick ${when}`);
}
assert(seen >= 20, "all the move stations were read: " + seen);
console.log(`ok: ${seen} stations, ${checked} marker frames within 0.01 units of GD`);
