// node tests/padseat.js -- tools/padseat.js: a pad half a block off its floor or roof is found, one that lies on it is not
const { GD } = require("../tools/io.js"), { hanging } = require("../tools/padseat.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const B = (c, r) => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15 }), P = (c, y, o = {}) => ({ id: 35, x: c * 30 + 15, y, ...o }), n = (...a) => hanging(GD, a).length;
ok(n(B(5, 3), P(5, 123)) === 0, "a pad on its block"); ok(hanging(GD, [B(5, 3), P(5, 135)])[0].gap === 15, "a pad in the middle of its cell hangs 15 units up");
ok(n(B(5, 6), P(5, 177, { rot: 180 })) === 0, "a pad on a roof"); ok(n(B(5, 6), P(5, 165, { rot: 180 })) === 1, "a pad under a roof, off it");
ok(n(P(5, 3)) === 0, "a pad on the ground"); ok(hanging(GD, [B(5, 3), P(9, 400)])[0].gap === null, "a pad in the open");
ok(n(B(5, 6), P(5, 177, { props: { 5: "1" } })) === 0, "a pad flipped onto a roof (key 5)"); ok(n(B(5, 3), P(5, 135, { props: { 135: "1" } })) === 0, "a hidden pad is machinery"); ok(n(P(5, 135, { rot: 90 })) === 0, "a pad on a wall is left alone");
process.exit(bad ? 1 : 0);
