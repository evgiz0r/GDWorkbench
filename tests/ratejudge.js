// node tests/ratejudge.js -- the neutral judge (lib/judge.js, knowledge/judge_ref.json): it orders levels as players do, sees only the play, and no level data is needed
const fs = require("fs"), path = require("path"), zlib = require("zlib"), J = require("../lib/judge.js"), M = require("../knowledge/judge_ref.json"); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + m); };
ok(M.test.off < 1.4 && M.test.rank > 0.83, `on rated levels it never saw: ${M.test.off} steps off, rank ${M.test.rank} (${M.test.levels} levels)`);
const lvl = (ms, gap, hot) => { const acts = []; for (let t = 1; t < 70; t += gap) acts.push([Math.round(t * 240), "t", hot && t >= 40 && t < 41 ? hot : ms, "cube", 1, 0, 0, 0, null, 0, 0, null, 0]); return { secs: 71, acts, fly: [], turns: [], stray: [], hidden: 0 }; };
const st = (...a) => J.judge(lvl(...a), M).step;
ok(st(250, 0.9) < st(120, 0.9) && st(120, 0.9) < st(60, 0.9), "tighter clicks judge higher"); ok(st(120, 0.9) < st(120, 0.45), "more clicks judge higher");
const P = J.judge(lvl(400, 0.9, 40), M).parts, k = P.findIndex(p => p.a <= 40 && p.b > 40); ok(P[k].lone > 0.5 && P[0].lone < 0.5, "a part hanging on one tight click is named, an even one is not");
ok(M.scale.every((q, i) => !i || q[0] >= M.scale[i - 1][0] && q[1] >= M.scale[i - 1][1]), "a harder part never reads as a lower rating");
// the main levels, each left out of what it is compared with: their order is the game's own
const Z = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, "..", "knowledge", "levels", "rated_mains.json.gz"))).toString("utf8")).filter(d => d.ok), s = n => J.judge(Z.find(d => d.n === n), M, "main" + n).step, avg = a => a.reduce((t, n) => t + s(n), 0) / a.length;
ok(avg([1, 2, 3, 4]) < avg([5, 6, 7]) && avg([5, 6, 7]) < avg([14, 18, 20]), `main levels: ${[[1, 2, 3, 4], [5, 6, 7], [14, 18, 20]].map(a => avg(a).toFixed(1)).join(" < ")} (easy and normal < hard and harder < demons)`);
// spam is not difficulty (Evgeni 2027-01-02): tapping twice as fast in an open swing, or a flat cube row on its head, judges no higher
const fly = (gap, ms) => { const a = []; for (let t = 1, k = 0; t < 70; t += gap / 2, k++) a.push([Math.round(t * 240), k % 2 ? "r" : "p", ms, "wave", 1, 0, 0, 0, null, 0, 0, null, 0]); return { secs: 71, acts: a, fly: [], turns: [], stray: [], hidden: 0 }; };
ok(J.judge(fly(0.3, 220), M).step <= J.judge(fly(0.6, 220), M).step + 0.1, "tapping faster in an open wave judges no higher"); ok(J.parts(fly(0.3, 220))[3].own > 30, "and such taps are named the player's own rhythm");
const head = lvl(250, 0.9); head.acts.forEach(a => a[5] = 1); ok(Math.abs(J.judge(head, M).step - st(250, 0.9)) < 0.05, "the same row upside down judges the same");
// neutral: it opens no brief, no spec, no wanted rating
const src = ["../lib/judge.js", "../tools/ratejudge.js"].map(f => fs.readFileSync(path.join(__dirname, f), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n")).join("\n"); ok(!/briefs?\b|specs\/|brief\.rating|ratingAsk|--want/.test(src), "it reads no brief, no spec and no wanted rating");
process.exit(bad ? 1 : 0);
