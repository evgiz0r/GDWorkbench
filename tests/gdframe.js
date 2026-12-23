// node tests/gdframe.js -- tools/zoomcentre.js keeps zooms centred (GD zooms about the view's bottom) and tools/gdframe.js
// flags a band pushed out of the view by a camera offset (knowledge/camera_gd.md)
"use strict";
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), fs = require("fs"), path = require("path"), os = require("os");
const ZC = require("../tools/zoomcentre.js");
assert.strictEqual(ZC.comp(1), 0); assert.strictEqual(ZC.comp(0.5), -160); assert.ok(Math.abs(ZC.comp(0.7) + 68.57) < 0.01);
const T = (id, x, props) => ({ id, x, y: 300, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: "300" }, props) });
// a plain zoom gets an offset; an offset after it gets the centring added; a hand-made pair (zoom + offset at one x) stays
let L = { header: {}, objects: [T(1913, 300, { 371: "0.7", 10: "0.5" }), T(1916, 900, { 29: "30", 10: "1" }), T(1913, 1500, { 371: "0.5" }), T(1916, 1500, { 29: "-155" })] };
assert.strictEqual(ZC.check(L).length, 1);
assert.ok(ZC.fix(L) >= 2);
const at = x => L.objects.filter(o => o.id === 1916 && Math.abs(o.x - x) < 1).map(o => +o.props[29]);
assert.deepStrictEqual(at(300).map(Math.round), [-69]);
assert.deepStrictEqual(at(900).map(Math.round), [-39]);
assert.deepStrictEqual(at(1500), [-155]);
assert.strictEqual(ZC.check(L).length, 0);
// a static camera frames its own scene: zooms after it are left alone
L = { header: {}, objects: [T(1914, 100, {}), T(1913, 300, { 371: "0.5" })] }; assert.strictEqual(ZC.fix(L), 0);
// gdframe on real data: TowerOfSkill as Evgeni played it 2026-11-30 (zoom 0.7 uncentred, +84 held into floor 1's ship) is flagged;
// the same level after zoomcentre + gdframe --fix is not (the committed copy)
const { execSync } = require("child_process"), G = require("../tools/gdframe.js"), root = path.join(__dirname, "..");
const old = path.join(os.tmpdir(), "gdframe_tower_old.gdlvl");
try { fs.writeFileSync(old, execSync("git show 3b677be:levels/gdlm_89_tower_of_faces.gdlvl", { cwd: root, windowsHide: true })); } catch (e) { console.log("gdframe: no git history here, real-data part skipped"); process.exit(0); }
const ev = JSON.parse(fs.readFileSync(path.join(root, "levels/gdlm_89_tower_of_faces.planned.json"), "utf8")).events;
// the old level needs its own route: the one of that day, mended where today's physics breaks it (seconds)
fs.writeFileSync(old.replace(/\.gdlvl$/, ".planned.json"), execSync("git show 3b677be:levels/gdlm_89_tower_of_faces.planned.json", { cwd: root, windowsHide: true }));
assert.ok(require("../tools/routefix.js").fix(old, { repairMs: 20000 }).ok, "the old tower's own route clears again");
const oldEv = JSON.parse(fs.readFileSync(old.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const before = G.check(old, { events: oldEv }), after = G.check(path.join(root, "levels/gdlm_89_tower_of_faces.gdlvl"), { events: ev });
assert.ok(before.issues.some(q => q.kind === "HIDDEN" && /offset 84/.test(q.what)), "the +84 offset into the ship is flagged");
assert.ok(before.issues.some(q => q.kind === "OFFCENTRE" && /zoom 0\.7/.test(q.what)), "the ship on the ground at zoom 0.7 without its centring offset is flagged");
assert.strictEqual(after.issues.length, 0, after.issues.map(q => q.what).join("\n"));
console.log(`gdframe ok: zoomcentre centring, static skip; TowerOfSkill ${before.issues.length} badly framed stretches before the fix, 0 after`);
