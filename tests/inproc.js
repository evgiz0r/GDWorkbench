#!/usr/bin/env node
// node tests/inproc.js -- command line tools run in one warm worker (tools/inproc.js, ~3 s): the main block, its arguments, output and exit code
// as in a node of its own; an exported function; what a tool changes stays out of the next run; one that hangs or throws does not take the rest with it.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "inp-"));
const put = (name, code) => { const f = path.join(dir, name); fs.writeFileSync(f, code); return f; };
const lib = put("lib.js", "exports.loads = (exports.loads || 0) + 1; exports.seen = 0;");
const tool = put("tool.js", `const L = require("./lib.js"); let calls = 0;
  module.exports = { add: (a, b) => { calls++; return a + b + (process.env.PLUS | 0); }, bad: () => { throw new Error("no such thing"); } };
  if (require.main === module) { L.seen++; calls++; console.log("args", process.argv.slice(2).join("+"), "calls", calls, "seen", L.seen); console.error("a note");
    if (process.argv[2] === "exit") process.exit(3); if (process.argv[2] === "code") process.exitCode = 4; if (process.argv[2] === "throw") throw new Error("broken");
    if (process.argv[2] === "hang") for (;;); if (process.argv[2] === "file") require("fs").writeFileSync(process.argv[3], "x"); console.log("end"); }`);
const P = require("../tools/inproc.js").pool({ env: { PLUS: "10" }, timeoutMs: 1500 });
try {
  let r = P.run(tool, ["a", 7]); assert.deepStrictEqual([r.status, r.stdout, r.stderr], [0, "args a+7 calls 1 seen 1\nend", "a note"]);
  r = P.run(tool, ["exit"]); assert.strictEqual(r.status, 3); assert(!/end/.test(r.stdout) && /calls 1 seen 2/.test(r.stdout), "the tool is new each time, what it requires stays warm: " + r.stdout);
  assert.strictEqual(P.run(tool, ["code"]).status, 4); assert.strictEqual(P.run(tool, ["ok"]).status, 0, "an exit code left over from the tool before");
  r = P.run(tool, ["throw"]); assert(r.status === 1 && /broken/.test(r.stderr));
  assert.strictEqual(P.call(tool, "add", [1, 2]).value, 13); assert(/no such thing/.test(P.call(tool, "bad", []).error));
  r = P.run(tool, ["hang"]); assert(r.status === null && r.secs < 5, "a tool over its time is stopped"); assert.strictEqual(P.run(tool, ["after"]).status, 0, "a new worker after it");
  assert(P.call(path.join(dir, "none.js"), "x", []).error); assert.strictEqual(P.run(path.join(dir, "none.js"), []).status, 1);
  const f = path.join(dir, "out.txt"); P.run(tool, ["file", f]); assert.strictEqual(fs.readFileSync(f, "utf8"), "x");
} finally { P.close(); fs.rmSync(dir, { recursive: true }); }
console.log("inproc ok");
