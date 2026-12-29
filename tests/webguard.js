// node tests/webguard.js -- the local servers answer this computer and the home network, not another website's page (tools/webguard.js), and a
// level's name can't become page code in the viewer. SECURITY.md
const G = require("../tools/webguard.js"), assert = require("assert"), http = require("http"), path = require("path"), cp = require("child_process"), fs = require("fs");
const ROOT = path.join(__dirname, ".."), ME = "localhost:8765", PUB = "https://pages.example";
const ask = (url, headers = {}, method = "GET") => G.check({ url, method, headers: { host: ME, ...headers } }, { public: [PUB] }).status || 200;
const page = { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" };
for (const [want, ...a] of [
  [200, "/viewer/?mute=1"], [200, "/marks", { origin: "http://" + ME, "sec-fetch-site": "same-origin" }, "POST"], [200, "/viewer/", { host: "192.168.1.7:8765" }], [200, "/", { host: "[::1]:8765" }],
  [200, "/viewer/", page], [403, "/marks", page, "POST"], [403, "/viewer/", { ...page, "sec-fetch-dest": "iframe" }], [200, "/marks", { origin: PUB, "sec-fetch-site": "cross-site" }],
  [403, "/marks", { origin: "https://other.example" }, "POST"], [403, "/marks", { origin: "null" }, "POST"], [403, "/x", { origin: "http://localhost:1234", "sec-fetch-site": "same-site" }],
  [403, "/", { host: "other.example" }], [403, "/", { host: "192.168.1.7.other.example" }], [403, "/", { host: undefined }],
  [400, "/%E0%A4%A"], [400, "/viewer/../.git/config"], [400, "/viewer/%2e%2e/.git/config"], [400, "/viewer/..%5c.git"], [400, "/a%00b"],
]) assert.equal(ask(...a), want, JSON.stringify(a));
assert(G.inside("/a/b", "/a/b/c") && G.inside("/a/b", "/a/b/..c") && !G.inside("/a/b", "/a/bc/d") && !G.inside("/a/b", "/a"));

const src = /const esc = (.+?);\s*$/m.exec(fs.readFileSync(path.join(ROOT, "viewer", "index.html"), "utf8")) || /function esc\((\w+)\) \{ return (.+); \}/.exec(fs.readFileSync(path.join(ROOT, "viewer", "index.html"), "utf8"));
assert(src, "the viewer's esc() is where this test looks");
const esc = src[2] ? new Function(src[1], "return " + src[2]) : new Function("return " + src[1])();
assert(!/[<>"']/.test(esc(`"><img src=x onerror='1'>`)), "the viewer escapes quotes too");

(async () => {   // the two real servers
  const get = (port, url, headers = {}, method = "GET") => new Promise((ok, no) => { const r = http.request({ host: "127.0.0.1", port, path: url, method, headers }, s => { s.resume(); s.on("end", () => ok(s.statusCode)); }); r.on("error", no); r.end(method === "POST" ? "{}" : undefined); });
  for (const [cmd, port, url] of [[["tools/serve.js", "8797", "--no-update", "--local-only"], 8797, "/version"], [["tools/board_local.js", "8798"], 8798, "/"]]) {
    const p = cp.spawn(process.execPath, cmd, { cwd: ROOT, stdio: "ignore", windowsHide: true });
    try {
      let up = 0; for (let i = 0; i < 100 && !up; i++) { await new Promise(r => setTimeout(r, 100)); up = await get(port, url).catch(() => 0); }
      assert.equal(up, 200, cmd[0] + " runs");
      assert.equal(await get(port, url, { origin: "https://other.example" }, "POST"), 403, cmd[0]); assert.equal(await get(port, url, { host: "other.example" }), 403, cmd[0]);
      assert.equal(await get(port, "/%E0%A4%A"), 400, cmd[0]); assert.equal(await get(port, url), 200, cmd[0] + " still runs");
    } finally { p.kill(); }
  }
  console.log("ok: only this computer and the home network are answered, in both servers");
})().catch(e => { console.error(e.message); process.exit(1); });
