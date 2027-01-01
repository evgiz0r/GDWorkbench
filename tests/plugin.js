// node tests/plugin.js -- the Claude Code plugin (PLUGIN.md): its two manifests agree, every tool and doc its skills name is in
// the repo, nothing private or misleading is in it, and its helper really gets, finds and updates a clone (against a small
// local repo: no network) without losing the person's own files. A tool that is renamed or removed fails here.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), P = path.join(ROOT, "plugin");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const json = f => JSON.parse(fs.readFileSync(f, "utf8"));

const market = json(path.join(ROOT, ".claude-plugin", "marketplace.json")), man = json(path.join(P, ".claude-plugin", "plugin.json")), entry = market.plugins[0];
ok(entry.name === man.name, "the marketplace entry and the plugin have one name: " + man.name);
ok(path.resolve(ROOT, entry.source) === P, "the entry's source is plugin/");
ok(entry.description === man.description && !("version" in entry), "one description, the version only in plugin.json");

const skills = fs.readdirSync(path.join(P, "skills")), all = [];
for (const s of skills) {
  const text = fs.readFileSync(path.join(P, "skills", s, "SKILL.md"), "utf8"), d = /^---\ndescription: (.+)\n/.exec(text); all.push(text);
  ok(d && d[1].length < 1024 && !/[<>]/.test(d[1]), s + ": has a description");
  const named = [...new Set([...text.matchAll(/\btools\/[a-z_0-9]+\.js\b/g)].map(m => m[0]))], gone = named.filter(t => !fs.existsSync(path.join(ROOT, t)));
  ok(!gone.length, s + ": " + (gone.length ? "names tools that are gone: " + gone.join(", ") : named.length + " tools, all in the repo"));
  const other = [...text.matchAll(/gdworkbench:([a-z-]+)/g)].map(m => m[1]).filter(n => !skills.includes(n));
  ok(!other.length, s + ": the skills it points to exist" + (other.length ? " -- not " + other : ""));
}
const start = fs.readFileSync(path.join(P, "skills", "start", "SKILL.md"), "utf8");
ok(all.join("").match(/serve\.js [^`\n]*/g).every(c => c.includes("--local-only")) && /quote/.test(start), "the viewer is started for this computer only, and names are quoted");
ok(!/(?<!")(?:levels\/<name>[a-z_.]*|<level(?:\.gdlvl)?>)(?!")/.test(all.join("").replace(/lands in `[^`]*`/g, "")), "every level path in a command stands in quotes");
const PIN = json(path.join(P, "scripts", "pin.json")).commit, gitIn = (...a) => cp.spawnSync("git", a, { cwd: ROOT, encoding: "utf8", windowsHide: true });
ok(/^[0-9a-f]{40}$/.test(PIN), "pin.json holds a full commit");
if (gitIn("cat-file", "-e", PIN + "^{commit}").status === 0) {   // (a shallow checkout may not hold it)
  ok(gitIn("merge-base", "--is-ancestor", PIN, "HEAD").status === 0 || gitIn("rev-parse", "--is-shallow-repository").stdout.trim() === "true", "the pin is part of this history");
  const used = [...new Set(all.join("").match(/\btools\/[a-z_0-9]+\.js\b/g))], lacks = used.filter(t => gitIn("cat-file", "-e", PIN + ":" + t).status !== 0);
  ok(!lacks.length, "the pinned version has every tool the skills name" + (lacks.length ? " -- not " + lacks.join(", ") : ""));
  ok(/no_self_update/.test(gitIn("show", PIN + ":tools/heavy.js").stdout), "the pinned version stays on its pin");
}
const LOOKS = fs.readdirSync(path.join(ROOT, "tools", "looks")).filter(f => f !== "kit.js").length;
ok(all.join("").includes(`all ${LOOKS} with`), `new-level says how many looks there are (${LOOKS})`);
const brief = JSON.parse(/```json\n([\s\S]+?)```/.exec(fs.readFileSync(path.join(P, "skills", "new-level", "SKILL.md"), "utf8"))[1]);
ok(!/^GDLM/.test(brief.name) && brief.signature === false && fs.existsSync(path.join(ROOT, "knowledge", "song_notes", `custom_${brief.song}.json`)), "the example brief: its own name, no sign of ours, a measured song");
ok(!/claude\.ai\/|@gmail|C:\\Users/.test(all.join("") + JSON.stringify([market, man])), "no private links, addresses or paths");

// another person's level is signed by them, never by the owner
const sig = (name, js) => cp.spawnSync(process.execPath, ["-e", `const S=require(${JSON.stringify(path.join(ROOT, "tools", "signature.js"))});console.log(${js})`], { encoding: "utf8", windowsHide: true, env: { ...process.env, GDLM_CREATOR: name } }).stdout.trim();
ok(sig("Nova", 'S.release("A cave -- Made by evgiz0r. x")') === "A cave -- Made by Nova", "somebody else's description names them only");
ok(sig("", "S.SIGN") === "Made by evgiz0r", "with no creator set the owner's signature is unchanged");

// the helper, on a small repo of its own
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gdwb-plugin-")), src = path.join(tmp, "src"), home = path.join(tmp, "home"), data = path.join(tmp, "data");
const git = (cwd, ...a) => cp.spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, encoding: "utf8", windowsHide: true });
const put = (d, f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
fs.mkdirSync(home);
try {
  for (const [f, t] of [["tools/typebuild.js", "1\n"], ["lib/physics.js", "1\n"], ["notes.jsonl", "a\n"], [".gitattributes", "*.jsonl merge=union\n"], [".gitignore", "local/\n"]]) put(src, f, t);
  git(src, "init", "-q", "-b", "main"); git(src, "add", "."); git(src, "commit", "-qm", "one"); git(src, "config", "uploadpack.allowAnySHA1InWant", "true");
  const head = () => git(src, "rev-parse", "HEAD").stdout.trim(), one = head(), pin = c => fs.writeFileSync(path.join(tmp, "scripts", "pin.json"), JSON.stringify({ commit: c }));
  fs.cpSync(path.join(P, "scripts"), path.join(tmp, "scripts"), { recursive: true }); pin(one);   // the helper with a pin of the small repo
  const env = { ...process.env, HOME: home, USERPROFILE: home, GDWB_REPO: "file://" + src.replace(/\\/g, "/").replace(/^(?=[A-Z]:)/, "/"), GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const benchAt = (cwd, more, ...a) => cp.spawnSync(process.execPath, [path.join(tmp, "scripts", "bench.js"), ...a, "--data", data], { cwd, env: { ...env, ...more }, encoding: "utf8", windowsHide: true });
  const bench = (...a) => benchAt(home, {}, ...a), at = path.join(home, "GDWorkbench"), sha = () => git(at, "rev-parse", "HEAD").stdout.trim();
  ok(bench("where").status === 1, "where: says when it is not there yet");
  ok(benchAt(src, {}, "where").status === 1, "where: a folder the session stands in is never picked up by itself");
  const cut = benchAt(home, { GDWB_REPO: env.GDWB_REPO + "-gone" }, "get");
  ok(cut.status === 1 && !fs.existsSync(at), "get: a clone that fails leaves nothing behind");
  // main moves on before the person installs: they still get the pinned commit
  fs.appendFileSync(path.join(src, "notes.jsonl"), "theirs\n"); put(src, "tools/new.js", "2\n"); git(src, "add", "."); git(src, "commit", "-qm", "two"); const two = head();
  put(src, "tools/later.js", "3\n"); git(src, "add", "."); git(src, "commit", "-qm", "three");
  const g = bench("get");
  ok(g.status === 0 && sha() === one && !fs.existsSync(path.join(at, "tools", "new.js")), "get: clones into the home folder at the pin, not at main " + (g.status ? g.stderr.trim() : ""));
  ok(JSON.parse(bench("where").stdout).folder === at, "where: finds it again");
  ok(fs.existsSync(path.join(at, "local", "no_self_update")), "get: the tools' own self-update is off there");
  { const st = require("../tools/heavy.js").syncTree(at); ok(!st.ff && !st.behind && sha() === one, "tools/heavy.js leaves such a clone on its pin"); }
  ok(bench("creator", "Nova").status === 0 && json(path.join(at, "local", "creator.json")).name === "Nova" && bench("creator", "a/b").status === 1, "creator: saved, odd names refused");
  const shelf = json(path.join(at, "local", "viewer_shelf.json")).levels;
  ok(shelf.length && shelf.every(f => fs.existsSync(path.join(ROOT, f))), "get: a short viewer list of levels that exist: " + shelf.length);
  put(at, "levels/mine.gdlvl", "my level"); fs.appendFileSync(path.join(at, "notes.jsonl"), "mine\n");
  ok(/already/.test(bench("update").stdout) && sha() === one, "update: main being newer changes nothing, only a new pin does");
  pin(two); const dry = bench("update");
  ok(dry.status === 0 && /two/.test(dry.stdout) && sha() === one, "update: says what would change and changes nothing");
  const u = bench("update", "--yes"), notes = fs.readFileSync(path.join(at, "notes.jsonl"), "utf8");
  ok(u.status === 0 && sha() === two && !fs.existsSync(path.join(at, "tools", "later.js")), "update --yes: exactly to the new pin " + (u.status ? u.stderr.trim() : ""));
  ok(fs.existsSync(path.join(at, "levels", "mine.gdlvl")) && /mine/.test(notes) && /theirs/.test(notes), "update: keeps the person's level and changed files");
  // a look-alike with the right file names but another origin
  const fake = path.join(tmp, "fake"); for (const f of ["tools/typebuild.js", "lib/physics.js"]) put(fake, f, "bad\n");
  put(fake, ".git/config", '[remote "origin"]\n\turl = https://github.com/evgiz0r.example/GDWorkbench.git\n');
  ok(bench("get", "--dir", fake).status === 1 && JSON.parse(bench("where").stdout).folder === at, "get: a folder with another origin is refused and not remembered");
  fs.writeFileSync(path.join(data, "bench.json"), JSON.stringify({ folder: fake })); ok(JSON.parse(bench("where").stdout).folder === at, "where: nor is it used when it was written down");
  put(home, "full/x", "x"); ok(bench("get", "--dir", path.join(home, "full")).status === 1, "get: never writes into a folder with other things in it");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
