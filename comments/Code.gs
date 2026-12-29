// The comment box's receiver: a Google Apps Script web app bound to the private comments Sheet (README.md here).
// Paste into the Sheet's Extensions > Apps Script, deploy as a web app: execute as me, access anyone.
// The caps below are the real limits: they run on Google's side, so nobody can edit them away in a browser. They count ALL
// visitors together, because Google does not tell a script who is asking (no IP), so there is no true per-person limit here.
/** @OnlyCurrentDoc */
var MAX_TEXT = 1000, MAX_NAME = 60, MAX_BODY = 8000;
var CAP_10MIN = 15, CAP_DAY = 100, CAP_ROWS = 5000;
var PAGES = ["gdworkbench", "personal"];
var HEAD = ["id", "time (UTC)", "page", "name", "comment"];

function doGet() { return reply_({ ok: true, box: "comments" }); }

function doPost(e) {
  var lock = null;
  try {
    var raw = e && e.postData && e.postData.contents || "";
    if (!raw || raw.length > MAX_BODY) return reply_({ ok: false, why: "long" });
    var d = JSON.parse(raw);
    if (d.website) return reply_({ ok: true }); // the hidden field only bots fill in: say thanks, keep nothing
    var text = clean_(d.text, true), name = clean_(d.name, false), page = String(d.page);
    if (PAGES.indexOf(page) < 0) return reply_({ ok: false, why: "page" });
    if (text.length < 2) return reply_({ ok: false, why: "empty" });
    if (text.length > MAX_TEXT || name.length > MAX_NAME) return reply_({ ok: false, why: "long" });
    lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) { lock = null; return reply_({ ok: false, why: "busy" }); }
    var props = PropertiesService.getScriptProperties(), now = new Date();
    var st = next_(JSON.parse(props.getProperty("count") || "{}"), now.getTime());
    if (!st) return reply_({ ok: false, why: "full" });
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0], last = sheet.getLastRow();
    if (!last) { sheet.appendRow(HEAD); last = 1; }
    if (last > CAP_ROWS) return reply_({ ok: false, why: "full" });
    if (last > 1) { // the same words sent again in the last 50 comments: already here
      var n = Math.min(50, last - 1), old = sheet.getRange(last - n + 1, 5, n, 1).getValues();
      for (var i = 0; i < n; i++) if (String(old[i][0]) === text) return reply_({ ok: true });
    }
    // a leading ' makes Sheets keep the words as plain text, so a comment can never run as a formula
    sheet.appendRow([Utilities.getUuid(), now.toISOString(), page, "'" + name, "'" + text]);
    props.setProperty("count", JSON.stringify(st));
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false, why: "error" });
  } finally { if (lock) lock.releaseLock(); }
}

// the counters after one more comment at time t, or null when a cap is reached
function next_(st, t) {
  var ten = Math.floor(t / 600000), day = Math.floor(t / 86400000);
  var a = st.ten === ten ? st.a : 0, b = st.day === day ? st.b : 0;
  return a >= CAP_10MIN || b >= CAP_DAY ? null : { ten: ten, a: a + 1, day: day, b: b + 1 };
}
// no control, zero-width or text-direction characters; line breaks only in the comment itself
function clean_(s, lines) {
  s = typeof s === "string" ? s : "";
  s = s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, lines ? "" : " ");
  return (lines ? s.replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ")).trim();
}
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
