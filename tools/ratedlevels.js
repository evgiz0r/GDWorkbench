// node tools/ratedlevels.js meta                       -- the two rating tables (~300 MB) into local/rated/
// node tools/ratedlevels.js pick [--per 60] [--seed 1]  -- choose the set -> knowledge/levels/rated_set.json (ids, names, ratings: numbers only)
// node tools/ratedlevels.js ours                       -- only add the levels we have cleared since (the drawn ones stay as they are)
// node tools/ratedlevels.js fetch [--jobs 4]            -- those levels' files into local/community/<id>.gdlvl (streams ~60 GB, keeps only the chosen)
//   Levels WITH the rating players know them by, from the cloud (boomlings is blocked there; huggingface.co is not): the public
//   dataset yusp48/geometry-dash-levels, 53k rated levels of 2026-02 and 330k of 2024, each with its stars and, for a demon, the
//   face players voted it (easy .. extreme). Evgeni 2027-01-01: "do we know the difficulty? can we extract the stars".
//   The set: every level we have a real-GD clear or a saved clearing route of ("ladder"), and a random draw of --per levels for each
//   of 13 steps, 2 to 9 stars and the five demon kinds ("draw"), half to learn from and half never looked at while fitting ("test").
//   Other people's levels stay in local/; only ids, names and ratings are in git.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), cp = require("child_process"), readline = require("readline");
const ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "local", "rated"), COMM = path.join(ROOT, "local", "community"), SET = process.env.GDLM_RATEDSET || path.join(ROOT, "knowledge", "levels", "rated_set.json");   // (another set: tools/blindtest.js)
const HF = "https://huggingface.co/datasets/yusp48/geometry-dash-levels/resolve/main/";
const SRC = [{ k: "2026", meta: "2026_50k_rated_nodata/2026_50k_rated_nodata.jsonl", shard: i => `2026_50k_rated/levels-v2-${String(i).padStart(5, "0")}.jsonl`, n: 39 },
  { k: "2024", meta: "2024_300k_nodata/2024_300k_nodata.jsonl", shard: i => `2024_300k/levels-v1-${String(i).padStart(5, "0")}.jsonl`, n: 66 }];
const STEPS = ["2", "3", "4", "5", "6", "7", "8", "9", "easy", "medium", "hard", "insane", "extreme"];
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const lines = f => readline.createInterface({ input: fs.createReadStream(f), crlfDelay: Infinity });

// one rating out of either table: { id, name, step, stars, v, len, likes, objects }
function rating(d) {
  const old = d.level_name !== undefined, stars = +d.stars, demon = old ? stars === 10 : d.demon === "1" || d.demon === true;   // (the 2024 table says "demon": false on every level: 7,400 demons, 58 of them cleared by us in real GD, were left out until that was seen, 2027-01-01)
  let step = String(stars);
  if (demon) step = old ? { 3: "easy", 4: "medium", 0: "hard", 5: "insane", 6: "extreme" }[d.demon_difficulty] : { 10: "easy", 20: "medium", 30: "hard", 40: "insane", 50: "extreme" }[d.difficulty_num];
  return { id: +d.level_id, name: String(old ? d.level_name : d.name).trim(), step, v: +d.game_version, len: +d.length, likes: +d.likes, objects: +d.objects, two: d.two_player === "1" || d.two_player === true };
}

async function main() {
  const cmd = process.argv[2]; fs.mkdirSync(DIR, { recursive: true }); fs.mkdirSync(COMM, { recursive: true });
  if (cmd === "meta") for (const s of SRC) cp.execFileSync("curl", ["-sSfL", "-o", path.join(DIR, `meta${s.k}.jsonl`), HF + s.meta], { windowsHide: true, stdio: "inherit" });
  else if (cmd === "pick" || cmd === "ours") {
    const M = new Map();
    for (const s of SRC.slice().reverse()) for await (const l of lines(path.join(DIR, `meta${s.k}.jsonl`))) { const r = rating(JSON.parse(l)); r.src = s.k; if (STEPS.includes(r.step) && r.len < 5) M.set(r.id, r); }
    const K = path.join(ROOT, "knowledge", "ladder"), ours = new Set();
    for (const f of fs.readdirSync(path.join(K, "routes"))) if (/clear\.json$/.test(f)) ours.add(+f.slice(1).split(".")[0]);
    for (const f of fs.readdirSync(path.join(K, "gdruns"))) if (/^\d+\..*gz$/.test(f) && /"outcome":"cleared"/.test(zlib.gunzipSync(fs.readFileSync(path.join(K, "gdruns", f))).toString("utf8", 0, 600))) ours.add(+f.split(".")[0]);
    let seed = +arg("seed", 1); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const out = [...ours].filter(i => M.has(i)).map(i => ({ ...M.get(i), set: "ladder" })), per = cmd === "ours" ? 0 : +arg("per", 60); if (cmd === "ours") { const had = JSON.parse(fs.readFileSync(SET, "utf8")).levels, is = new Set(had.map(r => r.id)); out.splice(0, out.length, ...had, ...out.filter(r => !is.has(r.id))); }
    for (const st of STEPS) {
      // known well enough to trust the rating: the better liked half; no giant levels (a solve of minutes), no two-player ones
      let c = [...M.values()].filter(r => r.step === st && !r.two && r.src === "2026" && !ours.has(r.id) && r.len >= 1 && r.objects < 60000).sort((a, b) => b.likes - a.likes); c = c.slice(0, Math.ceil(c.length / 2));
      for (let i = 0; i < per && c.length; i++) out.push({ ...c.splice(Math.floor(rnd() * c.length), 1)[0], set: i % 2 ? "test" : "learn" });
    }
    fs.writeFileSync(SET, "{\"about\":\"tools/ratedlevels.js pick: levels with the rating players know them by (stars 2-9, demon kind by vote); ids and numbers only\",\"levels\":[\n" + out.map(r => JSON.stringify(r)).join(",\n") + "\n]}\n");
    const n = {}; for (const r of out) { n[r.step] = n[r.step] || {}; n[r.step][r.set] = (n[r.step][r.set] || 0) + 1; } console.table(n); console.log(`${ours.size} levels of ours, ${out.filter(r => r.set === "ladder").length} with a known rating`);
  } else if (cmd === "fetch") {
    const { GD, pack } = require("./io.js"), want = new Map(JSON.parse(fs.readFileSync(SET, "utf8")).levels.filter(r => !fs.existsSync(path.join(COMM, r.id + ".gdlvl"))).map(r => [r.id, r]));
    const todo = SRC.flatMap(s => [...want.values()].some(r => r.src === s.k) ? Array.from({ length: s.n }, (_, i) => s.shard(i)) : []); let got = 0, n = 0;
    console.log(`${want.size} levels to find in ${todo.length} files`);
    // gzip, zlib or bare deflate under the base64, or the plain level text (the dataset has all four)
    const open = t => { if (/^k[A-Z]/.test(t) || t.includes(";1,")) return t; const b = Buffer.from(GD.b64urlToBytes(t)); for (const f of [zlib.unzipSync, zlib.inflateRawSync]) try { return f(b).toString("utf8"); } catch (e) { /* the next kind */ } return b.toString("utf8"); };
    const one = async u => {
      const c = cp.spawn("curl", ["-sSfL", "--retry", "4", HF + u], { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
      let parts = [], keep = null;   // by hand: readline is slow on lines of megabytes, and most lines are thrown away after their id
      const line = b => { const m = /"level_id":\s*"?(\d+)/.exec(b.toString("latin1", 0, 400)); if (!m || !want.has(+m[1])) return; const d = JSON.parse(b.toString("utf8")), r = want.get(+m[1]); if (!d.level_string) return;
        let s = open(d.level_string); while (/^(eJ|H4sI)/.test(s)) s = zlib.unzipSync(Buffer.from(GD.b64urlToBytes(s))).toString("utf8");
        const rec = GD.newRecord(r.name || String(r.id), ""); GD.setField(rec, "k4", "s", pack(s)); fs.writeFileSync(path.join(COMM, r.id + ".gdlvl"), pack(GD.serializeRecord(rec))); want.delete(r.id); got++; };
      for await (let b of c.stdout) { let i; while ((i = b.indexOf(10)) >= 0) { parts.push(b.subarray(0, i)); try { line(Buffer.concat(parts)); } catch (e) { console.log(u, String(e.message).slice(0, 120)); } parts = []; b = b.subarray(i + 1); } if (b.length) parts.push(b); }
      if (parts.length) try { line(Buffer.concat(parts)); } catch (e) { /* cut */ }
      console.log(`${++n}/${todo.length} files, ${got} levels, ${want.size} to go`);
    };
    await Promise.all(Array.from({ length: +arg("jobs", 4) }, async () => { while (todo.length && want.size) await one(todo.shift()); }));
  } else console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n"));
}
module.exports = { STEPS, SET, SRC, DIR, rating, lines, list: () => JSON.parse(fs.readFileSync(SET, "utf8")).levels };
if (require.main === module) main();
