// node tests/respawnrun.js -- the respawn run-in check (Evgeni 2026-12-01: "i respawn into a spike"): a lives exit with a spike 6
// blocks on (jumped by the route) is TIGHT, the same exit with the spike 25 blocks on is ok.
const assert = require("assert"), GD = require("../lib/physics.js"), RR = require("../tools/respawnrun.js");
function lvl(spikeX) {
  const objects = [{ id: 2902, x: 63, y: 45, props: { 51: "50", 135: "1" } }, { id: 2064, x: 1515, y: 15, props: { 57: "50", 135: "1" } }, { id: 8, x: spikeX, y: 15, props: {} }];
  return { header: "kA2,0", objects };
}
// a route that jumps the spike: one press ~0.25 s before it (1x: ~311 units a second)
const route = spikeX => { const P = GD.run(GD.makeWorld(lvl(spikeX).objects, "kA2,0"), []).path, t = P.findIndex(s => s.x >= spikeX - 75); return [{ type: "press", tick: t }, { type: "release", tick: t + 4 }]; };
for (const [x, want] of [[1515 + 180, 1], [1515 + 750, 0]]) {
  const r = RR.check("test", { level: lvl(x), events: route(x) });
  assert.strictEqual(r.exits.length, 1, "one exit: " + JSON.stringify(r)); assert.strictEqual(r.issues.length, want, `spike at ${x}: ` + JSON.stringify(r.exits));
}
console.log("respawnrun: ok");
