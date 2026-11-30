// Usage: node tools/logo_page.js [--out <file.html>]
// Builds the logo rating page (logo/page_src.html + logo/marks.js + the refresh snippet) -> logo/page.html, and writes each
// concept as SVG files to logo/svg/<id>-light.svg / -dark.svg. Evgeni 2026-11-30: "lets think of a logo" (logo/README.md).
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, ".."), { MARKS } = require(path.join(R, "logo/marks.js"));
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : path.join(R, "logo/page.html");
let html = fs.readFileSync(path.join(R, "logo/page_src.html"), "utf8");
html = html.replace("<!--REFRESH-->", fs.readFileSync(path.join(R, "tools/snippets/refresh.html"), "utf8"))
  .replace("MARKS_JS", fs.readFileSync(path.join(R, "logo/marks.js"), "utf8").replace(/<\//g, "<\\/"));
fs.writeFileSync(out, html);
fs.mkdirSync(path.join(R, "logo/svg"), { recursive: true });
for (const m of MARKS) for (const [k, i, a, pp] of [["light", "#16171d", "#ff6a1a", "#ffffff"], ["dark", "#f3f1ea", "#ff8a3a", "#101118"]])
  fs.writeFileSync(path.join(R, `logo/svg/${m.id}-${k}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" style="--i:${i};--a:${a}">` +
    m.markup.replace(/var\(--i\)/g, i).replace(/var\(--a\)/g, a).replace(/var\(--p\)/g, pp) + `</svg>\n`);
console.log("wrote", out, "and", MARKS.length * 2, "svgs");
