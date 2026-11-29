// node tools/stems.js <official:N | custom id | file.mp3 --key KEY> | --all [--keep-audio]
//   -- the song split into drums / bass / vocals / other with Demucs (htdemucs, CPU; tools/stems_py.py), and each stem's level
//   in dB against its own median every 0.1 s, merged into knowledge/song_notes/<KEY>.json as
//   stems: {step: 0.1, names: [drums, bass, vocals, other], db: [[d, b, v, o], ...]} (numbers only -- the cuts thread reads
//   them: where the drums drop out, where the vocals come in). The separated audio goes to local/stems/<KEY>/ and is deleted
//   after unless --keep-audio; never committed. Keys as impacts.js uses them: official_<Name> (GD's Resources mp3),
//   custom_<id> (local/songs/<id>.mp3). --all: every main level song and every custom song in local/songs, one after
//   another; each result is written the moment it is done, with a running "done / total" line in local/stems/progress.txt.
//   Needs: pip install demucs (with CPU torch; SETUP.md, tools/rebuild_local.js). Heavy (tools/heavy.js); time per song in
//   local/timings.jsonl (heavy.js logs it).
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), NOTES = path.join(ROOT, "knowledge", "song_notes");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const OFFICIAL = ["StereoMadness", "BackOnTrack", "Polargeist", "DryOut", "BaseAfterBase", "CantLetGo", "Jumper", "TimeMachine", "Cycles",
  "xStep", "Clutterfunk", "TheoryOfEverything", "Electroman", "Clubstep", "Electrodynamix", "HexagonForce", "BlastProcessing",
  "TheoryOfEverything2", "GeometricalDominator", "Deadlocked", "Fingerdash", "Dash"];

function songOf(arg) {
  const m = /^official:(\d+)$/.exec(arg);
  if (m) { const k = OFFICIAL[+m[1] - 1]; return { file: path.join(require("./gdpaths.js").GAME, "Resources", k + ".mp3"), key: "official_" + k }; }
  if (/^\d+$/.test(arg)) return { file: path.join(ROOT, "local", "songs", arg + ".mp3"), key: "custom_" + arg };
  return { file: arg, key: opt("--key") || path.basename(arg, ".mp3") };
}

function one(s) {
  if (!fs.existsSync(s.file)) return { key: s.key, error: "no mp3: " + s.file };
  const out = path.join(ROOT, "local", "stems", s.key), t0 = Date.now();
  const r = spawnSync("python", [path.join(__dirname, "stems_py.py"), s.file, out], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
  if (r.status !== 0) return { key: s.key, error: (r.stderr || "").split("\n").filter(Boolean).slice(-2).join(" | ") };
  const line = (r.stdout || "").trim().split("\n").pop();
  let stems; try { stems = JSON.parse(line); } catch (e) { return { key: s.key, error: "no JSON from stems_py.py" }; }
  const f = path.join(NOTES, s.key + ".json");
  const doc = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : { key: s.key };
  doc.stems = stems; fs.writeFileSync(f, JSON.stringify(doc));
  if (!a.includes("--keep-audio")) try { fs.rmSync(out, { recursive: true, force: true }); } catch (e) {}
  return { key: s.key, secs: Math.round((Date.now() - t0) / 1000), rows: stems.db.length };
}

if (require.main === module) {
  let list;
  if (a.includes("--all")) {
    list = OFFICIAL.map((_, i) => songOf("official:" + (i + 1)));
    const sd = path.join(ROOT, "local", "songs");
    if (fs.existsSync(sd)) for (const f of fs.readdirSync(sd).filter(f => /^\d+\.mp3$/.test(f))) list.push(songOf(path.basename(f, ".mp3")));
  } else if (a[0]) list = [songOf(a[0])];
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const prog = path.join(ROOT, "local", "stems", "progress.txt"); fs.mkdirSync(path.dirname(prog), { recursive: true });
  let done = 0, failed = 0;
  for (const s of list) {
    const r = one(s); done++; if (r.error) failed++;
    console.log(r.error ? `${r.key}: FAILED ${r.error}` : `${r.key}: ${r.rows} rows, ${r.secs} s -> knowledge/song_notes/${r.key}.json`);
    fs.appendFileSync(path.join(ROOT, "local", "stems", "results.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, r)) + "\n");
    if (!r.error) fs.appendFileSync(path.join(ROOT, "local", "timings.jsonl"), JSON.stringify({ at: new Date().toISOString(), by: "stems", tool: "stems", level: r.key, flags: [], secs: r.secs, ok: true }) + "\n");
    fs.writeFileSync(prog, `${done} / ${list.length} done, ${failed} failed\n`);
  }
}
module.exports = { songOf, one };
