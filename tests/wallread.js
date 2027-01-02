// node tests/wallread.js -- a route that stops, read beside a rating (tools/wallread.js), on a level of our own: cut off at 60 %, and called far too hard only when the rating asked is far below
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), W = require("../tools/wallread.js"), P = path.join(__dirname, "..", "levels"), N = "gdlm_141_rated_medium_demon";
const ev = require("../tools/planned.js").builtRoute(path.join(P, N + ".gdlvl")), last = ev[ev.length - 1].tick, cut = ev.filter(e => e.tick < last * 0.6);
const a = W.read(path.join(P, N + ".gdlvl"), cut, { rating: "2 stars" }), b = W.read(path.join(P, N + ".gdlvl"), cut, { rating: "insane demon" });
assert(a.ok && a.at > 0.4 && a.at < 0.9, JSON.stringify({ ok: a.ok, at: a.at, why: a.why })); assert(/^FAR HARDER/.test(a.verdict), a.verdict); assert(/^no harder/.test(b.verdict), b.verdict);
console.log(`ok: cut off at ${(100 * a.at).toFixed(0)} %, its last part reads ${a.worst.step.toFixed(1)}`);
