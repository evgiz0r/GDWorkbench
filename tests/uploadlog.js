// node tests/uploadlog.js -- tools/uploadlog.js groups the probe mod's upload log and reads the server's replies.
"use strict";
const assert = require("assert");
const U = require("../tools/uploadlog.js");

const lines = [
  { t: "upload", name: "A GDWB", id: 0, objects: 10, ls_len: 100, unlisted: 0, song: 1, desc_len: 20, wall_ms: 1 },
  { t: "req", endpoint: "http://x/uploadGJLevel21.php", tag: "", type: 1, params_len: 300, ls_len: 100, ls_file: "ls_1.txt", params: { levelName: "A GDWB", userName: "u" }, wall_ms: 2 },
  { t: "http", ok: 1, type: 1, tag: "", len: 2, head: "-1", wall_ms: 3 },
  { t: "reply", response: "-1", tag: "", wall_ms: 3 },
  { t: "upload", name: "B GDWB", id: 0, objects: 10, ls_len: 100, unlisted: 0, song: 1, desc_len: 20, wall_ms: 10 },
  { t: "upload", name: "C GDWB", id: 0, objects: 10, ls_len: 100, unlisted: 0, song: 1, desc_len: 20, wall_ms: 20 },
  { t: "req", endpoint: "http://x/uploadGJLevel21.php", tag: "", type: 1, params_len: 300, ls_len: 100, ls_file: "ls_2.txt", params: {}, wall_ms: 21 },
  { t: "reply", response: "153319802", tag: "", wall_ms: 22 },
];
const g = U.group(lines);
assert.strictEqual(g.length, 3);
assert.ok(/refused \(-1\)/.test(g[0].meaning));
assert.ok(/no request sent/.test(g[1].meaning));
assert.ok(/OK: level ID 153319802/.test(g[2].meaning));
assert.ok(/Cloudflare/.test(U.meaning("error code: 1005")));
console.log("ok uploadlog");
