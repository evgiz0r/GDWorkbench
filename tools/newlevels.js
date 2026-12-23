// node tools/newlevels.js [--out local/community] [--since 138000000] [--max 90] [--list-only]   (on a PC: boomlings.com is blocked in the cloud)
//
// Which newer popular levels to study (Evgeni 2026-12-23: "go over levels again to see what other people are doing ... not old
// levels, mainly even new ones with more features"), and their files. Asks GD's own server, as the game's search does:
// most-liked Mythic, Legendary and Epic, the newest awarded ones and what is trending; keeps classic levels (no platformer)
// that are Mythic, or newer than --since; writes the list with likes / downloads / tier to <out>/newlevels.json, then
// downloads each level (tools/fetch_level.js, 2 s apart, files already there are skipped). Other people's levels: local/ only.
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), qs = require("querystring");
const { fetchOne } = require("./fetch_level.js");
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const out = opt("--out", "local/community"), since = +opt("--since", 138000000), max = +opt("--max", 90);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function search(params) {
  const body = qs.stringify(Object.assign({ gameVersion: 22, binaryVersion: 45, type: 2, str: "", diff: "-", len: "-", page: 0, total: 0, secret: "Wmfd2893gb7" }, params));
  return new Promise((res, rej) => {
    const req = http.request({ host: "www.boomlings.com", path: "/database/getGJLevels21.php", method: "POST", timeout: 30000,
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body), "User-Agent": "" } },
    r => { let d = ""; r.setEncoding("utf8"); r.on("data", c => d += c); r.on("end", () => res(d)); });
    req.on("error", rej); req.on("timeout", () => req.destroy(new Error("timeout"))); req.end(body);
  });
}
function parse(resp) {   // levels#creators#songs#page#hash
  if (!resp || resp.trim() === "-1") return [];
  const who = {}; for (const c of (resp.split("#")[1] || "").split("|")) { const p = c.split(":"); who[p[0]] = p[1]; }
  return resp.split("#")[0].split("|").filter(Boolean).map(s => {
    const p = s.split(":"), k = {}; for (let i = 0; i + 1 < p.length; i += 2) k[p[i]] = p[i + 1];
    return { id: +k[1], name: k[2], by: who[k[6]] || "?", downloads: +k[10], likes: +k[14], len: +k[15], stars: +k[18], demon: k[17] === "1", featured: +k[19] || 0,
      epic: +k[42] || 0, objects: +k[45] || 0, song: +k[35] || 0 };   // epic: 1 epic, 2 legendary, 3 mythic; len 5 = platformer
  });
}
async function main() {
  fs.mkdirSync(out, { recursive: true });
  const by = new Map(), listFile = path.join(out, "newlevels.json");
  const ask = async (label, params, pages) => {
    for (let page = 0; page < pages; page++) {
      let rows = []; try { rows = parse(await search({ ...params, page })); } catch (e) { console.log(label, page, "error", e.message); }
      for (const r of rows) { const o = by.get(r.id) || { ...r, from: [] }; o.from.push(label); by.set(r.id, o); }
      console.log(label, "page", page, rows.length); await sleep(2000); if (!rows.length) break;
    }
  };
  await ask("mythic", { type: 2, mythic: 1 }, 8);
  await ask("legendary", { type: 2, legendary: 1 }, 14);
  await ask("epic-new", { type: 16 }, 20);          // the hall of fame, newest first
  await ask("awarded-new", { type: 11 }, 10);
  await ask("featured-new", { type: 6 }, 10);
  await ask("trending", { type: 3, star: 1 }, 5);
  const all = [...by.values()].filter(l => l.len !== 5 && l.len >= 2);
  const score = l => l.likes / Math.max(1, 1) + l.epic * 1500;
  const pick = [...all.filter(l => l.epic === 3), ...all.filter(l => l.epic !== 3 && l.id >= since).sort((a, b) => score(b) - score(a))].slice(0, max);
  fs.writeFileSync(listFile, JSON.stringify({ asked: new Date().toISOString(), since, all, pick: pick.map(l => l.id) }, null, 1));
  console.log(all.length, "classic levels seen,", pick.length, "picked ->", listFile);
  if (args.includes("--list-only")) return;
  let n = 0;
  for (const l of pick) {
    try { const r = await fetchOne(String(l.id), out); console.log(++n + "/" + pick.length, l.id, l.name, r.skipped ? "had it" : r.bytes + " bytes"); if (!r.skipped) await sleep(2000); }
    catch (e) { console.log(++n + "/" + pick.length, l.id, l.name, "FAILED", e.message); await sleep(4000); }
  }
  console.log("DONE");
}
if (require.main === module) main();
module.exports = { parse };
