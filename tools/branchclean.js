// node tools/branchclean.js <list.tsv> [--delete] [--remote origin]
// Deletes the leftover branches named in a list (branch, commit, why; tabs), on a computer whose git may delete branches: a cloud
// thread's may not (403, 2026-12-29). Without --delete it only says what it would do. A branch goes only while it still stands on the
// commit in the list, so one that got new work since is left alone. To bring one back: git push origin <commit>:refs/heads/<branch>
// ("in-main" commits are in main; "pr-merged" ones: git fetch origin refs/pull/<n>/head first). Test: node tests/branchclean.js
const fs = require("fs"), { spawnSync } = require("child_process");
const git = (args, cwd) => spawnSync("git", args, { cwd, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
const read = text => text.split("\n").filter(Boolean).map(l => { const [name, sha] = l.trim().split("\t"); return { name, sha }; });
function plan(list, remote, cwd) {
  const r = git(["ls-remote", "--heads", remote], cwd); if (r.status) throw new Error(r.stderr);
  const now = new Map(r.stdout.split("\n").filter(Boolean).map(l => { const [sha, ref] = l.split("\t"); return [ref.replace("refs/heads/", ""), sha]; }));
  const out = { go: [], gone: [], moved: [] };
  for (const b of list) {
    if (b.name === "main" || !/^[0-9a-f]{40}$/.test(b.sha || "")) throw new Error("bad line in the list: " + b.name);
    (!now.has(b.name) ? out.gone : now.get(b.name) !== b.sha ? out.moved : out.go).push(b);
  }
  return out;
}
function remove(go, remote, cwd) {
  let failed = 0;
  for (let i = 0; i < go.length; i += 50) {
    const part = go.slice(i, i + 50);
    const r = git(["push", ...part.map(b => `--force-with-lease=refs/heads/${b.name}:${b.sha}`), remote, ...part.map(b => ":refs/heads/" + b.name)], cwd);
    if (r.status) { failed++; console.log(r.stderr.trim().split("\n").slice(-4).join("\n")); }
    console.log(`${Math.min(i + 50, go.length)} of ${go.length} sent`);
  }
  return failed;
}
module.exports = { read, plan, remove };
if (require.main === module) {
  const a = process.argv.slice(2), file = a.find(x => x.endsWith(".tsv")), k = a.indexOf("--remote"), remote = k < 0 ? "origin" : a[k + 1];
  if (!file) { console.log("node tools/branchclean.js <list.tsv> [--delete]"); process.exit(1); }
  const p = plan(read(fs.readFileSync(file, "utf8")), remote);
  console.log(`${p.go.length} to delete, ${p.gone.length} already gone, ${p.moved.length} left alone (new work since)`);
  if (a.includes("--delete")) process.exitCode = remove(p.go, remote) ? 1 : 0; else console.log("nothing deleted: add --delete");
}
