// webguard.js -- who may talk to a server we run on somebody's own computer (tools/serve.js, tools/board_local.js). SECURITY.md
//   const g = require("./webguard.js").check(req, { public: ["https://..."] });   { path } or { status, why }
// A page on any website can send requests to localhost, so "it comes from this computer" is not enough. Refused: a Host that is not this
// computer or a home network address, another site's page asking (Origin / Sec-Fetch-Site), an address that is not valid or climbs with "..".
// Opening a link to the viewer from another site still works: that is a plain page load. `public` origins are let through to the
// caller, which limits them itself. Requests from tools (node, curl) carry no Origin and pass. Test: node tests/webguard.js
"use strict";
const path = require("path");
const LAN = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;
const nameOf = host => { try { return new URL("http://" + host).hostname.toLowerCase(); } catch (e) { return ""; } };
const okHost = host => { const n = nameOf(host); return n === "localhost" || n === "[::1]" || /^127\.\d+\.\d+\.\d+$/.test(n) || LAN.test(n); };

function check(req, o) {
  const h = req.headers, no = (status, why) => ({ status, why });
  if (!h.host || !okHost(h.host)) return no(403, "unknown host name");
  let p; try { p = decodeURIComponent(req.url.split("?")[0]); } catch (e) { return no(400, "bad address"); }
  if (p[0] !== "/" || /[\0\\]/.test(p) || p.split("/").includes("..")) return no(400, "bad address");
  const origin = h.origin, site = h["sec-fetch-site"], pub = !!origin && ((o || {}).public || []).includes(origin);
  if (pub) return { path: p };
  if (origin && origin !== "http://" + h.host) return no(403, "not for another site's page");
  if ((site === "cross-site" || site === "same-site") && !(req.method === "GET" && h["sec-fetch-mode"] === "navigate" && h["sec-fetch-dest"] === "document"))
    return no(403, "not for another site's page");
  return { path: p };
}
// is file inside dir (not only a name that starts the same)?
const inside = (dir, file) => { const r = path.relative(dir, file); return r === "" || (r !== ".." && !r.startsWith(".." + path.sep) && !path.isAbsolute(r)); };
module.exports = { check, okHost, inside };
