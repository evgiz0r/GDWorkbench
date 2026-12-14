// node tests/resign.js -- tools/resign.js swaps an old "with Claude" end sign for today's, in place, and leaves the play alone;
// tools/playsame.js finds a changed hazard
"use strict";
const assert = require("assert"), SIG = require("../tools/signature.js"), RS = require("../tools/resign.js"), PS = require("../tools/playsame.js");
const b64 = s => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const texts = L => L.objects.filter(o => o.id === 914).map(o => b64(o.props[31]));
const opts = { endX: 3000, tOfX: x => x / 311.58, xOfT: t => t * 311.58, scale: 0.7, secs: 5 };
const game = [{ id: 8, x: 600, y: 15, props: { 1: "8", 2: "600", 3: "15" } }, { id: 1, x: 900, y: 15, props: { 1: "1", 2: "900", 3: "15" } }];
const old = SIG.overlay(Object.assign({ text2: "with Claude", badge: true }, opts));
const L = { header: "kA2,0", objects: game.concat(old.map(o => Object.assign({}, o, { props: Object.assign({}, o.props) }))) };
assert(texts(L).includes("with Claude"));
const f = RS.find(L); assert(f && !f.err, "the old sign is found"); assert.strictEqual(f.G, 965);
assert(Math.abs(f.sc - 0.7) < 1e-6);
RS.fix(L);
assert(!texts(L).some(t => /claude/i.test(t)), "no Claude text left");
assert(texts(L).includes("MADE BY EVGIZ0R") && texts(L).includes("GDWorkbench"));
const fresh = SIG.overlay(opts), big = o => o.id === 914 && /MADE BY/.test(b64(o.props[31]));
const a = L.objects.find(big), b = fresh.find(big);
assert(Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01, "the new sign stands where today's overlay() puts it");
assert.strictEqual(L.objects.filter(o => o.id === 8 || o.id === 1).length, 2, "the play is untouched");
assert.strictEqual(RS.find(L), null, "a second run finds nothing");
// playsame's touchables: the same play compares equal, a moved spike does not
const L2 = JSON.parse(JSON.stringify(L)); assert.strictEqual(PS.sameTouchables(L, L2).diff, 0);
L2.objects.find(o => o.id === 8).x += 30; assert(PS.sameTouchables(L, L2).diff > 0);
console.log("resign ok");
