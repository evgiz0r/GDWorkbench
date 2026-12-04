// node tools/layoutstats_page.js [summary.md] [--out dir]  -- the layout stats page (tools/layoutstats.js's summary as a page)
//   Evgeni 2026-12-04: "whats the quality of the current layouts? and how much the difficulty matches per request?". The summary's
//   sections become folding sections (PREFERENCES.md), its "asked \ got" tables a heat map (the diagonal = got what was asked),
//   the "Exact: n of m" lines the headline figures. Default in: local/layoutstats/summary.md; out: local/layoutstats/page/index.html.
//   No layouts drawn here: the sample runs go on a page of THE layout player (tools/layoutpage.js, LAYOUTPLAYER.md).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inline = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

function tableHtml(rows) {
  const cells = rows.filter(r => !/^\|\s*-/.test(r)).map(r => r.replace(/^\||\|$/g, "").split("|").map(c => c.trim()));
  const head = cells[0], body = cells.slice(1), heat = /asked/.test(head[0]);
  const labels = head.slice(1, 7);
  const tr = body.map(r => {
    let total = 0; if (heat) for (let i = 1; i <= labels.length; i++) total += +r[i] || 0;
    const want = heat ? ["easy", "normal", "hard", "harder", "insane", "extreme"].indexOf(r[0]) : -1;
    return "<tr>" + r.map((c, i) => {
      if (heat && i >= 1 && i <= labels.length) { const v = +c || 0, a = total ? v / total : 0, d = i - 1 - want;
        const cls = !v ? "z" : d === 0 ? "hit" : Math.abs(d) === 1 ? "near" : "miss";
        return `<td class="h ${cls}" style="--a:${a.toFixed(2)}">${v || ""}</td>`; }
      return i === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`; }).join("") + "</tr>"; }).join("");
  return `<div class="scroll"><table class="${heat ? "heat" : ""}"><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
function build(md, o = {}) {
  const lines = md.split("\n"), parts = []; let sec = null, buf = [], tbl = [];
  const flushT = () => { if (tbl.length) { buf.push(tableHtml(tbl)); tbl = []; } };
  const flushS = () => { flushT(); if (sec) parts.push({ title: sec, html: buf.join("\n") }); else if (buf.length) parts.push({ title: null, html: buf.join("\n") }); buf = []; };
  let title = "Layout stats", intro = "";
  for (const l of lines) {
    if (/^# /.test(l)) { title = l.slice(2); continue; }
    if (/^## /.test(l)) { flushS(); sec = l.slice(3); continue; }
    if (/^\|/.test(l)) { tbl.push(l); continue; } flushT();
    if (!l.trim()) continue;
    if (!sec) { intro += `<p>${inline(l)}</p>`; continue; }
    if (/^- /.test(l)) buf.push(`<li>${inline(l.slice(2))}</li>`); else buf.push(`<p>${inline(l)}</p>`); }
  flushS();
  // headline figures: the "Exact: n of m (p%)" lines, in section order
  const figs = []; for (const p of parts) { const m = /Exact: (\d+) of (\d+) \(([^)]+)\)/.exec(p.html); if (m) figs.push({ k: p.title.replace(/^Requested tier vs measured difficulty: /, "").replace(/^The same /, ""), v: m[3], n: `${m[1]} of ${m[2]}` }); }
  const css = fs.readFileSync(path.join(__dirname, "snippets", "hover.css"), "utf8"), refresh = fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  const html = `<title>Layout stats</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@600;700&family=Red+Hat+Text:wght@400;500&display=swap" rel="stylesheet">
<style>
/* VOICE work: a lab's test report
   IDEA a quality-control sheet: asked vs got, the diagonal is a pass
   PICTURE the asked x got heat map, the diagonal lit
   COLOUR oxford blue band, white panels, green hit / amber near / magenta miss
   TYPE Red Hat Display 700 + Red Hat Text
   LAYOUT band with title + figures; folding sections below, tables in scrollers */
:root{color-scheme:light dark;--bg:light-dark(#f6f7fb,#070f26);--panel:light-dark(#fff,#0d1a3d);--ink:light-dark(#0b1f4b,#e8ecf8);--dim:light-dark(#4a5677,#9aa6c6);--line:light-dark(#d9deea,#1f2d55);--band:light-dark(#0b1f4b,#0a1636);--acc:#e0115f;--hit:#1f9d55;--near:#d99a00;--miss:#e0115f}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Red Hat Text",system-ui,sans-serif;overflow-x:clip}
.band{padding-block:clamp(24px,4vw,48px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.top{background:var(--band);color:#fff}
h1{font:700 clamp(28px,4vw,44px)/1.05 "Red Hat Display",sans-serif;letter-spacing:-.02em;margin:0 0 10px;max-width:24ch}
.top p{color:#c9d3ef;max-width:72ch;margin:4px 0}
.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(10em,1fr));gap:12px;margin-top:20px;max-width:1240px}
.fig{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);border-radius:10px;padding:12px 14px}
.fig b{display:block;font:700 34px/1 "Red Hat Display",sans-serif}
.fig span{font-size:13px;color:#c9d3ef}
main{max-width:1240px}
details{background:var(--panel);border:1px solid var(--line);border-radius:10px;margin:0 0 14px;padding:0 16px}
summary{font:700 20px/1.3 "Red Hat Display",sans-serif;padding:14px 0;list-style-position:outside}
details>p,details>li{max-width:80ch}
li{margin-left:1.2em}
.scroll{overflow-x:auto;margin:8px 0 14px}
table{border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}
th,td{padding:6px 9px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
thead th{font-weight:600;color:var(--dim)}
td.h{text-align:center;min-width:3em;font-weight:600}
td.hit{background:color-mix(in srgb,var(--hit) calc(var(--a)*85%),transparent)}
td.near{background:color-mix(in srgb,var(--near) calc(var(--a)*85%),transparent)}
td.miss{background:color-mix(in srgb,var(--miss) calc(var(--a)*85%),transparent)}
.key{font-size:13px;color:var(--dim)}
.key i{display:inline-block;width:12px;height:12px;border-radius:3px;margin:0 4px -1px 10px}
code{font-size:.9em}
@media(max-width:600px){table{font-size:13px}th,td{padding:6px 4px}}
${css}
</style>
<div class="band top"><h1>${inline(title)}</h1>${intro}
<div class="figs">${figs.map(f => `<div class="fig"><b>${esc(f.v)}</b><span>exact tier, ${esc(f.k)} (${esc(f.n)})</span></div>`).join("")}</div></div>
<main class="band">
<p class="key">Heat map cells: <i style="background:var(--hit)"></i>tier asked <i style="background:var(--near)"></i>one off <i style="background:var(--miss)"></i>further off; darker = more of that row.</p>
${parts.filter(p => p.title).map((p, i) => `<details ${i < 4 ? "open" : ""} data-fold="s${i}"><summary>${inline(p.title)}</summary>${p.html.replace(/(<li>[\s\S]*<\/li>)/, "<ul>$1</ul>")}</details>`).join("\n")}
</main>
<script>window.DATA_AT=${JSON.stringify(o.at || new Date().toISOString())};
{ const K="lsfold"; let st={}; try{st=JSON.parse(localStorage.getItem(K)||"{}")}catch(e){}
  document.querySelectorAll("details[data-fold]").forEach(d=>{ const k=d.dataset.fold; if(k in st) d.open=st[k]; d.addEventListener("toggle",()=>{st[k]=d.open;try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}}); }); }
</script>
${refresh}`;
  const out = o.out || path.join(ROOT, "local", "layoutstats", "page"); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "index.html"), html); return path.join(out, "index.html");
}
module.exports = { build };
if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--out"), out = oi >= 0 ? a[oi + 1] : null, src = a.find((x, i) => !x.startsWith("--") && a[i - 1] !== "--out") || path.join(ROOT, "local", "layoutstats", "summary.md");
  console.log(build(fs.readFileSync(src, "utf8"), { out, at: fs.statSync(src).mtime.toISOString() }));
}
