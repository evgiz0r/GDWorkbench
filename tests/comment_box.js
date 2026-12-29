// node tests/comment_box.js [--shots <dir>] [--personal <checkout of evgiz0r.github.io>]
// The comment box (comments/README.md): Code.gs run with a pretend Sheet, and the box itself on the real page in a browser.
const fs = require("fs"), path = require("path"), vm = require("vm"), http = require("http"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
function receiver() {
  const rows = [["id", "time (UTC)", "page", "name", "comment"]], props = {}; let t = Date.parse("2026-12-29T12:00:00Z"), n = 0;
  const sheet = { getLastRow: () => rows.length, appendRow: r => rows.push(r.map(c => typeof c === "string" && c[0] === "'" ? c.slice(1) : c)),
    getRange: (r, c, h) => ({ getValues: () => rows.slice(r - 1, r - 1 + h).map(x => [x[c - 1]]) }) };
  const raw = []; const add = sheet.appendRow; sheet.appendRow = r => { raw.push(r); add(r); };
  class D extends Date { constructor() { super(t); } }
  const cx = { Date: D, JSON, Math, String, Utilities: { getUuid: () => "id" + ++n }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => [sheet] }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: s => ({ setMimeType: () => s }) } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "comments/Code.gs"), "utf8"), cx);
  const body = b => JSON.parse(cx.doPost({ postData: { contents: b } }));
  return { rows, raw, body, post: o => body(JSON.stringify({ page: "gdworkbench", text: "hello there", name: "", ...o })), tick: ms => { t += ms; } };
}
{
  let r = receiver();
  assert(r.post({ text: "=IMPORTXML(1)", name: "=A1" }).ok); assert.deepStrictEqual([...r.raw[0].slice(3)], ["'=A1", "'=IMPORTXML(1)"], "stored as plain text, never a formula");
  assert(r.post({ text: "=IMPORTXML(1)" }).ok); assert.equal(r.rows.length, 2, "the same words twice are kept once");
  assert(r.post({ website: "x", text: "spam spam" }).ok); assert.equal(r.rows.length, 2, "the hidden field");
  for (const [o, why] of [[{ text: "x".repeat(1001) }, "long"], [{ name: "x".repeat(61) }, "long"], [{ text: " \u200b " }, "empty"], [{ text: 5 }, "empty"], [{ page: "other" }, "page"]]) assert.equal(r.post(o).why, why);
  assert.equal(r.body("x".repeat(9000)).why, "long"); assert.equal(r.body("not json").why, "error"); assert.equal(r.body("null").why, "error"); assert.equal(r.rows.length, 2);
  r.post({ text: "a\u202eb\r\n\r\n\r\n\r\nc", name: "x\ny" }); assert.deepStrictEqual([...r.rows[2].slice(3)], ["x y", "ab\n\nc"]);
  r = receiver(); let ok = 0; for (let i = 0; i < 40; i++) ok += r.post({ text: "flood " + i }).ok ? 1 : 0; assert.equal(ok, 15, "15 in ten minutes from everybody together");
  for (let k = 0; k < 20; k++) { r.tick(6e5); for (let i = 0; i < 40; i++) ok += r.post({ text: `f ${k} ${i}` }).ok ? 1 : 0; } assert.equal(ok, 100, "100 a day");
  r.tick(864e5); assert(r.post({ text: "next day" }).ok);
  console.log("receiver ok");
}
(async () => {
  const personal = arg("--personal"), shots = arg("--shots"), rec = receiver(); let mode = "ok", seen = 0;
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, "http://x").pathname;
    if (u === "/exec") { let b = ""; q.on("data", d => b += d).on("end", () => { seen++; assert.equal(q.method, "POST", "no question before sending"); if (mode === "down") return q.socket.destroy(); s.setHeader("Access-Control-Allow-Origin", "*"); s.end(mode === "full" ? '{"ok":false,"why":"full"}' : JSON.stringify(rec.body(b))); }); return; }
    const f = u.startsWith("/GDWorkbench/") ? path.join(ROOT, "showcase", u.slice(13) || "index.html") : personal && path.join(personal, u === "/" ? "index.html" : u);
    if (!f || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
    s.setHeader("Content-Type", { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" }[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(s);
  }).listen(0);
  const base = `http://localhost:${srv.address().port}`, b = await require("playwright").chromium.launch();
  try {
    for (const [name, url, hash] of [["gdworkbench", "/GDWorkbench/", "#comment"], ...(personal ? [["personal", "/", "#comment"]] : [])]) for (const [size, viewport] of [["desk", { width: 1280, height: 800 }], ["phone", { width: 390, height: 800 }], ["side", { width: 800, height: 390 }]].filter(x => !arg("--size") || x[0] === arg("--size"))) {
      mode = "ok"; const cx = await b.newContext({ viewport, reducedMotion: "reduce" }), p = await cx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message)); p.setDefaultTimeout(15000);
      await p.route(u => u.origin !== base, r => r.abort()); // fonts from outside: waiting for them made this take minutes
      // no address yet: nothing of the box may show
      await p.route("**/comment-box.js", async r => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(ROOT, "showcase/comment-box.js"), "utf8").replace(/const ENDPOINT = .*;/, 'const ENDPOINT = "";') }));
      await p.goto(base + url); assert.equal(await p.locator("[data-comment-home]:visible").count(), 0, "hidden without an address"); await p.unroute("**/comment-box.js");
      await p.addInitScript(e => { window.COMMENT_ENDPOINT = e; }, base + "/exec");
      await p.goto(base + url); if (shots) await p.screenshot({ path: path.join(shots, `${name}_${size}_home.png`) });
      await p.goto(base + url + hash); await p.reload(); const t = p.locator(".cbx textarea"), go = p.locator(".cbx button"), say = p.locator(".cbx-say");
      await t.waitFor(); await go.click(); assert.match(await say.textContent(), /few words/);
      await t.fill(`Nice page, ${name} ${size}`); mode = "down"; await go.click(); await p.waitForFunction(() => /may not have/.test(document.querySelector(".cbx-say").textContent));
      await p.reload(); assert.equal(await t.inputValue(), `Nice page, ${name} ${size}`, "the text survives a failure and a reload");
      mode = "full"; await go.click(); await p.waitForFunction(() => /A lot of/.test(document.querySelector(".cbx-say").textContent));
      if (shots) { await t.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(shots, `${name}_${size}.png`) }); }
      mode = "ok"; await go.click(); await p.waitForFunction(() => /arrived\.$/.test(document.querySelector(".cbx-say").textContent)); assert.equal(await t.inputValue(), "");
      const last = rec.rows[rec.rows.length - 1]; assert.deepStrictEqual([last[2], last[4]], [name, `Nice page, ${name} ${size}`]);
      for (const x of ["two two", "three three"]) { await t.fill(x + name + size); await go.click(); await p.waitForFunction(() => /arrived\.$/.test(document.querySelector(".cbx-say").textContent)); }
      const n = seen; await t.fill("number four"); await go.click(); assert.match(await say.textContent(), /plenty/); assert.equal(seen, n, "the fourth in ten minutes is not sent");
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");
      const box = await go.boundingBox(); assert(box.x >= 0 && box.x + box.width <= viewport.width); assert.deepStrictEqual(errs, []); await cx.close(); rec.tick(6e5);
      console.log(`${name} ${size} ok`);
    }
  } finally { await b.close(); srv.close(); }
  console.log("comment box: all passed");
})().catch(e => { console.error(e.message, "\n", e.stack.split("\n").find(l => /comment_box/.test(l))); process.exit(1); });
