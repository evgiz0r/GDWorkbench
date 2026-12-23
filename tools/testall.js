// node tools/testall.js [name ...] [--changed] [--jobs N] [--timeout s] [--failed] -- the tests in tests/ on every core
//
//   (nothing)     all of them; a word = every test whose name holds it (`testall.js portal rules`)
//   --changed     only tests that load a tools/ or lib/ file changed against origin/main (or in the working tree), through any
//                 number of requires
//   --failed      only what failed in the last run
//   --jobs N      how many at once (default: cores - 1); --timeout S: seconds each may take (default 240)
// Each result is one line the moment it is there and a row in local/testall/last.jsonl; what a failed test printed goes to
// local/testall/<name>.log. Slowest first (times of earlier runs), so the end is not one long test alone. A long test that can be
// cut up answers `--parts` with one argument a line; each part is then a job of its own (tests/sectiongen.js). Exit 1 when a test
// fails that is not in tests/known_failing.json ({ "<name>": "why it fails today" }): a line there is work to do, not a pass.
if (require.main === module) { process.env.GDLM_HEAVY_PIN = "0"; require("./heavy.js").claim(); }   // the live code: a pinned job points git at the live tree, and tests that make their own repository fail
const fs = require("fs"), path = require("path"), os = require("os"), { spawn, execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "tests"), OUT = path.join(ROOT, "local", "testall"), LAST = path.join(OUT, "last.jsonl"), TIMES = path.join(OUT, "times.json");
const json = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };

// every tools/ and lib/ file a test reaches through require("./x.js") and through the tools it runs as a command
function reaches(file, seen = new Set()) {
  if (seen.has(file)) return seen; seen.add(file);
  let src; try { src = fs.readFileSync(file, "utf8"); } catch (e) { return seen; }
  src = src.replace(/^\s*\/\/.*$/gm, "");
  for (const m of src.matchAll(/require\(\s*["'](\.[^"']+)["']\s*\)/g)) { const f = path.resolve(path.dirname(file), m[1]); reaches(/\.js(on)?$/.test(f) ? f : f + ".js", seen); }
  if (path.dirname(file) === DIR) for (const m of src.matchAll(/["'](?:\.\.\/)?(?:(tools|lib)["']?\s*[,/]\s*["']?)([\w./-]+\.js)["']/g)) reaches(path.join(ROOT, m[1], m[2]), seen);
  return seen;
}
function changedFiles() {
  const git = a => { try { return execFileSync("git", a, { cwd: ROOT, encoding: "utf8", windowsHide: true }).split("\n").filter(Boolean); } catch (e) { return []; } };
  return new Set([...git(["diff", "--name-only", "origin/main...HEAD"]), ...git(["diff", "--name-only", "HEAD"]), ...git(["ls-files", "--others", "--exclude-standard"])].map(f => path.join(ROOT, f)));
}
// "sectiongen" -> "sectiongen --keys=ball", "sectiongen --keys=wave", ...
const split = name => { const f = path.join(DIR, name + ".js"); if (!/"--parts"/.test(fs.readFileSync(f, "utf8"))) return [name];
  return execFileSync(process.execPath, [f, "--parts"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).split("\n").filter(Boolean).map(a => name + " " + a); };
const logName = name => name.replace(/[^\w.-]+/g, "_");
function run(names, { jobs, timeout }) {
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(LAST, "");
  const times = json(TIMES, {}), queue = [...names].sort((a, b) => (times[b] || 60) - (times[a] || 60)), res = [], t0 = Date.now();
  return new Promise(done => {
    let busy = 0;
    const next = () => {
      if (!queue.length && !busy) { fs.writeFileSync(TIMES, JSON.stringify(times)); return done(res); }
      while (busy < jobs && queue.length) {
        const name = queue.shift(), t = Date.now(), [test, ...part] = name.split(" "), log = path.join(OUT, logName(name) + ".log"), fd = fs.openSync(log, "w");
        const p = spawn(process.execPath, [path.join(DIR, test + ".js"), ...part], { cwd: ROOT, stdio: ["ignore", fd, fd], windowsHide: true, detached: process.platform !== "win32" });
        let slow = false; busy++;
        const stop = setTimeout(() => { slow = true; try { process.platform === "win32" ? p.kill("SIGKILL") : process.kill(-p.pid, "SIGKILL"); } catch (e) { } }, timeout * 1000);
        p.on("exit", code => {
          clearTimeout(stop); fs.closeSync(fd); busy--;
          const s = (Date.now() - t) / 1000, r = { name, ok: code === 0, s: +s.toFixed(1), ...(slow ? { slow: true } : {}) }; res.push(r); times[name] = r.s;
          fs.appendFileSync(LAST, JSON.stringify(r) + "\n"); if (r.ok) fs.unlinkSync(log);
          console.log(`${r.ok ? "ok  " : slow ? "SLOW" : "FAIL"} ${name.padEnd(24)} ${r.s.toFixed(1).padStart(6)} s   ${res.length} / ${names.length}, ${res.filter(q => !q.ok).length} failed, ${Math.round((Date.now() - t0) / 1000)} s in`);
          next();
        });
      }
    };
    next();
  });
}
module.exports = { reaches, run, split };

if (require.main === module) {
  const args = process.argv.slice(2), num = (n, d) => { const i = args.indexOf(n); return i >= 0 ? +args[i + 1] : d; };
  const words = args.filter((a, i) => !a.startsWith("--") && !["--jobs", "--timeout"].includes(args[i - 1]));
  let names = fs.readdirSync(DIR).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3));
  if (words.length) names = names.filter(n => words.some(w => n.includes(w)));
  if (args.includes("--failed")) { const bad = new Set(fs.readFileSync(LAST, "utf8").split("\n").filter(Boolean).map(JSON.parse).filter(r => !r.ok).map(r => r.name)); names = names.flatMap(split).filter(n => bad.has(n)); }
  if (args.includes("--changed")) { const ch = changedFiles(); names = names.filter(n => [...reaches(path.join(DIR, n + ".js"))].some(f => ch.has(f))); }
  if (!args.includes("--failed")) names = names.flatMap(split);
  console.log(`${names.length} tests`);
  run(names, { jobs: num("--jobs", Math.max(1, os.cpus().length - 1)), timeout: num("--timeout", 240) }).then(res => {
    const known = json(path.join(DIR, "known_failing.json"), {}), bad = res.filter(r => !r.ok).sort((a, b) => a.name < b.name ? -1 : 1), base = r => r.name.split(" ")[0], fresh = bad.filter(r => !known[base(r)]), mended = [...new Set(res.map(base))].filter(n => known[n] && !bad.some(r => base(r) === n));
    console.log(`\n${res.length - bad.length} of ${res.length} pass`);
    if (fresh.length) console.log("FAILING:\n" + fresh.map(r => `  ${r.name}${r.slow ? " (stopped at the time limit)" : ""}: local/testall/${logName(r.name)}.log`).join("\n"));
    if (bad.length > fresh.length) console.log("known to fail (tests/known_failing.json):\n" + bad.filter(r => known[base(r)]).map(r => `  ${r.name}: ${known[base(r)]}`).join("\n"));
    if (mended.length) console.log("pass again, take them out of tests/known_failing.json: " + mended.join(", "));
    process.exit(fresh.length ? 1 : 0);
  });
}
