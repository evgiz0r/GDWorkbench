// node tests/gencache.js -- the generator cache gives back exactly what the generator makes (tools/gencache.js)
// a cold call (generates and keeps), a warm call (from disk) and a plain SG.make must be the same value for every type tried
process.env.GDLM_HEAVY = "off";
const fs = require("fs"), path = require("path"), os = require("os");
const GC = require("../tools/gencache.js"), SG = require("../tools/sectiongen.js");
let bad = 0;
const cases = [["my-mwz1637w", "normal", 60, 1], ["ball", "normal", 60, 1], ["flappy", "hard", 60, 1], ["fly", "harder", 50, 1.24], ["wave", "normal", 50, 1]];
for (const [t, tier, cols, speed] of cases) {
  const o = () => ({ cols, seed: 9100 + cols, tier, beatCols: 10, speed, window: false });
  const plain = SG.make(t, o()), cold = GC.make(SG, t, o()), warm = GC.make(SG, t, o());
  const ok = GC.same(plain, cold) && GC.same(plain, warm) && JSON.stringify(plain) === JSON.stringify(warm) && JSON.stringify(cold) === JSON.stringify(warm);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "BAD "} ${t}: plain = cold = warm`);
}
// a hit is a fresh copy: editing what one call returned does not change the next
{ const o = { cols: 40, seed: 77, tier: "normal", beatCols: 10, speed: 1, window: false };
  GC.make(SG, "ball", { ...o }); const a = GC.make(SG, "ball", { ...o }); a.map[0] = "edited"; const b = GC.make(SG, "ball", { ...o });
  const ok = b.map[0] !== "edited"; if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} a hit is a copy`); }
// record + prefetch (typebuild's parallel seed pool): a recorded miss comes back null, the prefetch makes it in a child
// process, and the next call is a hit equal to a plain generation
{ const o = { cols: 40, seed: 9177 + (Date.now() % 100000), tier: "normal", beatCols: 10, speed: 1, window: false };
  const todo = GC.record(() => { const z = GC.make(SG, "ball", { ...o }); if (z !== null) { bad++; console.log("BAD  a recorded miss was generated"); } });
  GC.prefetch(todo, 2); const h0 = GC.stats.hit, z = GC.make(SG, "ball", { ...o }), plain = SG.make("ball", { ...o });
  const ok = todo.length === 1 && GC.stats.hit === h0 + 1 && JSON.stringify(z) === JSON.stringify(JSON.parse(JSON.stringify(plain)));
  if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} record -> prefetch in a child -> a hit equal to a plain generation`); }
{ const ok = GC.anyOk("ball", "1") && GC.anyOk("ball", "-wave,smoothship") && !GC.anyOk("wave", "-wave,smoothship") && !GC.anyOk("ball", "") && !GC.anyOk("ball", "ball");
  if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} GDLM_GENCACHE_ANY: 1 = every type, -a,b = every type but those`); }
// g200: a brief's gateKinds reached the ship as NaN (ignored, and NaN never survives the JSON check, so every ship was made 8x)
{ const o = { cols: 60, seed: 3, tier: "easy", gateKinds: ["grav", "grav", "speed", "grav"] }, z = SG.make("smoothship", o);
  const ok = z && JSON.stringify(z.opts.gateKinds) === JSON.stringify(o.gateKinds) && GC.same(z, JSON.parse(JSON.stringify(z)));
  if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} gateKinds reaches the ship and its piece can be kept`); }
// a run-up's mode reached the ship as NaN (2026-12-23): it was planned as if a cube ran up, and no such piece could be kept
{ const o = { cols: 60, seed: 3, tier: "easy", runMode: "ball", runPost: 2, runFloor: 2 }, z = SG.make("smoothship", o);
  const ok = z && z.opts.runMode === "ball" && GC.same(z, JSON.parse(JSON.stringify(z)));
  if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} the run-up's mode reaches the ship and its piece can be kept`); }
// the code key covers what the generators load (a piece made by older code is never handed out) and leaves the viewer's files out
{ const key = new Set(GC.codeFiles()), names = [...key].map(f => path.basename(f)), rel = Object.keys(require.cache).filter(f => path.dirname(f) === path.join(__dirname, "..", "lib")).filter(f => !key.has(f)).map(f => path.basename(f)).filter(f => !/^(look|paintfit)\.js$/.test(f));   // (those two: make.js's deco)
  const must = ["sectiongen.js", "stepgen.js", "smoothship.js", "smoothfly.js", "wavemotif.js", "shipmoves.js", "flyphrases.js", "sightread.js", "physics.js", "planreplay.js", "difficulty.js", "flyhand.js"].filter(f => !names.includes(f)), extra = ["scene.js", "vfx.js", "layoutplayer.js", "solutions.js", "heavy.js"].filter(f => names.includes(f));
  const ok = !rel.length && !must.length && !extra.length; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "BAD "} the code key: every generator file, no viewer file${ok ? "" : ` (loaded but not in it: ${rel}; missing: ${must}; too much: ${extra})`}`); }
if (!GC.stats.hit) { bad++; console.log("BAD  nothing was kept"); }
console.log(`gencache: ${GC.stats.hit} hits, ${GC.stats.miss} generated, code ${GC.codeKey()}`);
process.exit(bad ? 1 : 0);
