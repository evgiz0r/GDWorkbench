// node tests/portaltaken.js -- a gravity portal above a cube's flat run is ridden past (MISSED); one on its path is taken.
const PT = require("../tools/portaltaken.js"), { GD } = require("../tools/io.js");
const objs = []; for (let x = 15; x < 1500; x += 30) objs.push({ id: 1, x, y: -15, props: {} });
const lv = y => ({ header: {}, objects: objs.concat([{ id: 11, x: 600, y, props: {} }]) });
const far = PT.check(lv(200), [], GD).missed.length, on = PT.check(lv(15), [], GD).missed.length;
if (far !== 1 || on !== 0) { console.log("portaltaken: FAIL", { far, on }); process.exit(1); }
console.log("portaltaken: ok");
