#!/usr/bin/env node
// Usage: node tools/uploadlog.js [uploads.jsonl] [--last N] [--json]
//   Reads the probe mod's upload log (mod v0.10.0+, PUBLISH.md "Upload logger"): what GD sent for each Share press
//   (every field of uploadGJLevel21 but the account password hash, which the mod never writes) and what the server said.
//   One block per upload: the level, the request fields, the HTTP answers, the server's reply and what it means.
//   Default file: %LOCALAPPDATA%/GeometryDash/geode/mods/gdlm.probe/uploads/uploads.jsonl
"use strict";
const fs = require("fs");
const path = require("path");

function defaultFile() {
  const base = process.env.LOCALAPPDATA || path.join(require("os").homedir(), "AppData", "Local");
  return path.join(base, "GeometryDash", "geode", "mods", "gdlm.probe", "uploads", "uploads.jsonl");
}

// What the server's reply means (uploadGJLevel21: a positive number is the level ID).
function meaning(resp) {
  const r = String(resp == null ? "" : resp).trim();
  if (/^\d+$/.test(r) && +r > 0) return "OK: level ID " + r;
  if (r === "-1") return "refused (-1): the server's generic no (cooldown, a check on the fields, or a ban)";
  if (r === "") return "empty reply (the request did not get an answer)";
  if (/^error code: 1005|cloudflare|<html/i.test(r)) return "blocked before the server (Cloudflare / HTML page)";
  if (/^-\d+$/.test(r)) return "refused (" + r + ")";
  return "unknown reply";
}

// Group the log's lines into uploads: each "upload" line starts one, the lines after it belong to it.
function group(lines) {
  const ups = [];
  let cur = null;
  for (const l of lines) {
    if (l.t === "upload" || (l.t === "req" && (!cur || cur.req))) { cur = { upload: l.t === "upload" ? l : null, req: null, http: [], reply: null }; ups.push(cur); }
    if (!cur) continue;
    if (l.t === "req") cur.req = l;
    else if (l.t === "http") cur.http.push(l);
    else if (l.t === "reply") cur.reply = l;
  }
  for (const u of ups) u.meaning = u.reply ? meaning(u.reply.response) : u.req ? "no reply logged" : "no request sent (GD stopped before the server)";
  return ups;
}

function read(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((s) => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
}

function show(u) {
  const out = [];
  const up = u.upload || {};
  out.push(`== ${up.name || (u.req && u.req.params.levelName) || "?"}  ${up.wall_ms ? new Date(up.wall_ms).toISOString() : ""}`);
  if (u.upload) out.push(`   level: id ${up.id}, objects ${up.objects}, levelString ${up.ls_len} chars, unlisted ${up.unlisted}, song ${up.song}, desc ${up.desc_len} chars`);
  if (u.req) {
    out.push(`   request: ${u.req.endpoint}, params ${u.req.params_len} chars, levelString ${u.req.ls_len} chars -> ${u.req.ls_file}`);
    for (const [k, v] of Object.entries(u.req.params)) out.push(`     ${k} = ${String(v).slice(0, 160)}`);
  }
  for (const h of u.http) out.push(`   http: ok ${h.ok}, type ${h.type}, tag ${h.tag}, ${h.len} chars: ${h.head.slice(0, 120)}`);
  if (u.reply) out.push(`   reply: "${u.reply.response}"`);
  out.push(`   => ${u.meaning}`);
  return out.join("\n");
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a)) || defaultFile();
  const li = args.indexOf("--last");
  const last = li >= 0 ? +args[li + 1] : 5;
  if (!fs.existsSync(file)) { console.log("no upload log yet: " + file); process.exit(0); }
  const ups = group(read(file)).slice(-last);
  if (args.includes("--json")) console.log(JSON.stringify(ups, null, 1));
  else console.log(ups.map(show).join("\n\n"));
}

module.exports = { group, meaning, read, defaultFile };
