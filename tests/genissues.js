// tests/genissues.js -- the issue log adds, updates and ranks (open issues and common reject reasons on top). Usage: node tests/genissues.js
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), GI = require("../tools/genissues.js");
const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gi-")), "issues.jsonl");
const a = GI.add({ family: "fam A", fixedAt: "open" }, f), b = GI.add({ family: "fam B", fixedAt: "generator" }, f);
assert.ok(/^g001-/.test(a.id) && /^g002-/.test(b.id), a.id + " " + b.id);   // a random tail keeps ids unique across threads
fs.appendFileSync(f, JSON.stringify({ id: a.id, fixedAt: "check" }) + "\n");
const iss = GI.issues(f); assert.strictEqual(iss.find(q => q.id === a.id).fixedAt, "check");
const rows = [{ kind: "seed", type: "x", terms: ["empty ends=1.2"] }, { kind: "seed", type: "x", terms: [] }, { kind: "patch", type: "x", terms: ["patched blocks=6"] }];
const R = GI.rank(iss, rows);
assert.strictEqual(R[0].what, "empty ends"); assert.ok(R.some(r => r.what === "patched blocks" && r.score === 3));
assert.ok(R.findIndex(r => r.what === "fam A") < R.findIndex(r => r.what === "fam B"));
console.log("genissues: ok");
