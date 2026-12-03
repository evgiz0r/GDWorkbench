// node tests/hold_dead.js -- the dead hold (PHYSICS.md "A dead hold"): a press a ball uses up is no hold any more. Held
// on through a cube portal, the cube does not jump when it lands, until the button is let go and pressed again (GD clears
// m_jumpBuffered on a ball tap; probe run of The Hell origin, 2026-12-03). GDLM_HOLDDEAD=0 restores the old rule.
const GD = Object.assign({}, require("../lib/gd.js"), require("../lib/objects.js"), require("../lib/physics.js"));
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} ${name}${got !== undefined ? ": " + got : ""}`); };
// ball portal, the tap rolls it up, a normal gravity portal brings it down, then a cube portal low down, flat ground to a far block
const objs = [{ id: 47, x: 90, y: 45 }, { id: 10, x: 400, y: 200 }, { id: 12, x: 700, y: 45 }, { id: 1, x: 1500, y: 15 }];
const jumpsInCube = q => q.path.filter(s => s.mode === "cube" && s.act === "jump").length;
const held = GD.run(GD.makeWorld(objs), [{ tick: 120, type: "press" }, { tick: 900, type: "release" }]);
check("a ball press held into cube: no jump while held", jumpsInCube(held) === 0, jumpsInCube(held) + " jumps");
const fresh = GD.run(GD.makeWorld(objs), [{ tick: 120, type: "press" }, { tick: 700, type: "release" }, { tick: 720, type: "press" }, { tick: 900, type: "release" }]);
check("let go and pressed again: the cube jumps", jumpsInCube(fresh) > 0, jumpsInCube(fresh) + " jumps");
const plain = GD.run(GD.makeWorld([{ id: 1, x: 1500, y: 15 }]), [{ tick: 120, type: "press" }, { tick: 900, type: "release" }]);
check("a cube's own hold still bounces", jumpsInCube(plain) > 1, jumpsInCube(plain) + " jumps");
if (bad) { console.log(bad + " failed"); process.exit(1); }
