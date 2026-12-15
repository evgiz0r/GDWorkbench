// node tests/tpcheck.js -- tools/tpcheck.js flags a teleport whose target group holds more than one object, passes a unique one
const { check } = require("../tools/tpcheck.js");
const o = (id, x, p) => ({ id, x, y: 0, props: p });
const bad = check([o(2902, 0, { 51: "5" }), o(2064, 10, { 57: "5" }), o(1, 20, { 57: "5.7" })]);
const good = check([o(2902, 0, { 51: "6" }), o(2064, 10, { 57: "6" }), o(1, 20, { 57: "5" })]);
if (bad.length !== 1 || bad[0].objects !== 2 || good.length) { console.error("tpcheck FAIL", bad, good); process.exit(1); }
console.log("tpcheck ok");
