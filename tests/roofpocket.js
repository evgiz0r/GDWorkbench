// node tests/roofpocket.js -- tools/roofpocket.js: a notch left in a roof at a flying way out is found, a plain roof and a wide room are not
const { notches, points } = require("../tools/roofpocket.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const read = rows => { const solid = new Set(), slope = new Set(), H = rows.length; rows.forEach((l, i) => [...l].forEach((ch, c) => { const k = c + "," + (H - 1 - i); if (ch === "#") solid.add(k); else if ("/\\7r".includes(ch)) slope.add(k); })); return [solid, slope]; };
const at = c => [40, 80];   // the route: rows 1-2
const A = read(["##############", "#####r.#######", "####r..#######", "..............", "..............", "##############"]);
const a = notches(...A, at, 9); ok(a.length === 1 && a[0].side === "roof" && a[0].cells.length === 5, `Hellgate 1:34 v25's wave exit: ${a.length} notch, ${a[0] && a[0].cells.length} cells`);
ok(!notches(...read(["##############", "##############", "..............", "..............", "##############"]), at, 9).length, "a flat roof: none");
ok(!notches(...read(["##############", "##..........##", "##..........##", "..............", "..............", "##############"]), at, 9).length, "a room 10 wide: none");
ok(!notches(...A, c => [40, 170], 9).length, "a notch the route flies in stays");
const P = read(["##############", "...######.....", "....7####.....", ".....7##......", "......7#......", "..............", "..............", "##############"]);
ok(points(...P, at, 11).length === 1, "a rock point right before the portal is found (Hellgate 1:34 v25, ship -> robot)");
ok(!points(...read(["##############", "...###########", "....7#########", ".....7########", "..............", "..............", "##############"]), at, 11).length, "a funnel that stays down to the portal: none");
const S = read(["###.####", "###.####", "###.####", "###.####", "........", "........", "########"]), s = notches(...S, at, 1);
ok(s.length === 1 && s[0].cells.length === 4, "GDLM 130 at 31 s: a slot one column wide right after the gate, open behind");
ok(!notches(...read(["#########", "##r...7##", "#r.....7#", ".........", ".........", "#########"]), at, 0).length, "a valley between two slopes after the gate: the next part's own play");
process.exit(bad ? 1 : 0);
