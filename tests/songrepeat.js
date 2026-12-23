// node tests/songrepeat.js -- tools/songrepeat.js: bars that sound the same get the same id, others their own, silent bars are never
// "the same", and a piece only gets the whole bars inside it
"use strict";
const assert = require("assert"), S = require("../tools/songrepeat.js");
const P = 0.5, bar = 4 * P, A = [[0, 1, "low"], [0.5, 1, "high"], [1, 1, "low"], [1.5, 1, "high"]], B = [[0.25, 1, "mid"], [0.75, 1, "mid"], [1.375, 1, "mid"]];
const notes = [A, B, A, [], B, []].flatMap((q, i) => q.map(([t, s, b]) => [10 + i * bar + t, s, b]));
const L = S.label(notes, P, 10, 6);
assert.deepStrictEqual(L.map(b => b.id), [0, 1, 0, 3, 1, 5], "A B A - B -");
assert.deepStrictEqual(L.map(b => b.t), [10, 12, 14, 16, 18, 20]);
const K = "custom_343707", all = S.bars(K); assert.ok(all && all.length > 50 && new Set(all.map(b => b.id)).size < all.length, "a real song has bars that come back");
const q = S.of(K, all[4].t - 0.5, all[7].t + 0.5); assert.strictEqual(q.length, 3, "three whole bars fit"); assert.ok(q.every((b, i) => b.id === all[4 + i].id && b.to > b.from));
assert.strictEqual(S.of("no_such_song", 0, 10), null);
console.log("songrepeat ok");
