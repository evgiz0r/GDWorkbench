// node tests/blindtest.js -- the sums of a blind test of the judge (tools/blindtest.js)
const { score } = require("../tools/blindtest.js"); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + m); };
const S = score([{ step: 0, guess: 0.5 }, { step: 3, guess: 5 }, { step: 7, guess: 4 }], 3);
ok(S.off === 1.83 && S.within1 === 33 && S.within2 === 67, "steps off and within one / two"); ok(S.by["5"].lean === 2 && S.by["9"].lean === -3, "which way a rating is missed"); ok(S.rank === 0.5, "rank");
process.exitCode = bad ? 1 : 0;
