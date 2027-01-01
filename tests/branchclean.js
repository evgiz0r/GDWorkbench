// node tests/branchclean.js -- tools/branchclean.js on a throwaway repository: deletes what stands still, leaves what moved
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), { spawnSync } = require("child_process");
const B = require("../tools/branchclean.js"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "brc-")), w = path.join(dir, "w"), bare = path.join(dir, "o.git");
const g = (cwd, ...a) => { const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...a], { cwd, encoding: "utf8", windowsHide: true }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
fs.mkdirSync(w); g(dir, "init", "-q", "--bare", bare); g(w, "init", "-q", "-b", "main"); g(w, "remote", "add", "origin", bare);
g(w, "commit", "-q", "--allow-empty", "-m", "a"); const a = g(w, "rev-parse", "HEAD"); g(w, "push", "-q", "origin", "main", "main:old", "main:moved");
g(w, "commit", "-q", "--allow-empty", "-m", "b"); g(w, "push", "-q", "origin", "main:moved");
const p = B.plan(B.read(`old\t${a}\tin-main\nmoved\t${a}\tin-main\nnever\t${a}\tin-main\n`), "origin", w);
assert.deepEqual([p.go, p.moved, p.gone].map(l => l.map(b => b.name).join()), ["old", "moved", "never"]);
assert.throws(() => B.plan([{ name: "main", sha: a }], "origin", w));
assert.equal(B.remove(p.go, "origin", w), 0);
assert.equal(g(w, "ls-remote", "--heads", "origin").split("\n").map(l => l.split("refs/heads/")[1]).sort().join(), "main,moved");
fs.rmSync(dir, { recursive: true, force: true }); console.log("branchclean: ok");
