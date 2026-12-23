// node tests/stepspike.js -- tools/stepspike.js: a spike, a short gap and then a raised block is found; a spike at the step's foot, a wide gap and a wall are not
const { traps } = require("../tools/stepspike.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const read = rows => { const solid = new Set(), spikes = new Set(), H = rows.length; rows.forEach((l, i) => [...l].forEach((ch, c) => { const k = c + "," + (H - 1 - i); if (ch === "#") solid.add(k); else if (ch === "^") spikes.add(k); })); return [solid, spikes]; }, yes = () => true;
const T = (rows, seen = yes) => traps(...read(rows), seen);
const a = T(["............", "......######", "...^.#######", "############"]); ok(a.length === 1 && a[0].step === 1, "a stair of two: its first step is what the jump dies on");
const b = T(["............", "......######", "....^.######", "############"]); ok(b.length === 1 && b[0].gap === 1 && b[0].step === 2, "Hellgate at 168.5 s: a spike, one clear block, a step of 2");
ok(!T(["............", "......######", ".....^######", "############"]).length, "the spike at the step's foot: fine");
ok(!T(["............", "........####", "...^....####", "############"]).length, "four clear blocks: room to land and jump again");
ok(!T([".....#######", ".....#######", ".....#######", "...^.#######", "############"]).length, "a wall, not a step");
ok(!T(["............", "......######", "....^.######", "############"], () => false).length, "a spike the route does not go over");
const c = T(["............", "......######", "...^^.######", "############"]); ok(c.length === 1 && c[0].c === 3 && c[0].e === 4, "two spikes move together");
process.exit(bad ? 1 : 0);
