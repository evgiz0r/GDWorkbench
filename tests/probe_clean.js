// node tests/probe_clean.js : tools/probe.js cleanShots() deletes only old raw screenshots, never a log or a new shot
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const { cleanShots } = require("../tools/probe.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "probe_clean_")), shots = path.join(dir, "shots");
assert.deepStrictEqual(cleanShots(dir), { n: 0, bytes: 0 }, "no folder: nothing to do");
fs.mkdirSync(shots);
const put = (f, days) => { fs.writeFileSync(f, "1234"); const t = Date.now() / 1000 - days * 86400; fs.utimesSync(f, t, t); };
put(path.join(shots, "old.rgba"), 3); put(path.join(shots, "new.rgba"), 1); put(path.join(shots, "old.png"), 9); put(path.join(dir, "old.jsonl"), 9); put(path.join(dir, "old.rgba"), 9);
assert.deepStrictEqual(cleanShots(dir), { n: 1, bytes: 4 });
assert.deepStrictEqual(fs.readdirSync(shots).sort(), ["new.rgba", "old.png"]);
assert.deepStrictEqual(fs.readdirSync(dir).sort(), ["old.jsonl", "old.rgba", "shots"]);
fs.rmSync(dir, { recursive: true });
console.log("ok");
