// node tests/rhythmroute.js -- tools/rhythmroute.js: two players, a wall in each one's way, each opened by a hold of that player's own; the planner finds both and its route replays clear
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), { plan } = require("../tools/rhythmroute.js");
// two cubes on a small level: a spike in player 1's way on the ground; player 2 (upside down after the dual portal) has his own on the ceiling a little later
const h = "kA4,0,kA10,1", top = (() => { const w = GD.playWorld(GD.makeWorld(require("../lib/gd.js").parseLevel(h + ";1,286,2,150,3,45;1,1,2,1100,3,615;").objects, h)); return GD.run(w, [], { asGame: true }).path.find(s => s.x > 780).p2.y; })(), l = require("../lib/gd.js").parseLevel(h + ";1,286,2,150,3,45;1,8,2,500,3,15;1,8,2,800,3," + top + ",5,1;1,1,2,1100,3,615;"), w = GD.playWorld(GD.makeWorld(l.objects, h));
const from = 150, p = GD.run(w, [], { asGame: true }).path; assert(p[from].p2, "two players");
const none = p[p.length - 1]; assert(none.dead, "without a press it ends at a spike");
const r = plan(w, GD.cloneState(p[from]), [false, false], from, { beam: 40, every: 8, item: "1", to: 1e9, secs: 60 }); assert(r.clear, "a way found");
const ev = []; for (let e = r.n.ev; e; e = e.p) ev.unshift(e.p2 ? { tick: e.tick, type: e.type, p2: true } : { tick: e.tick, type: e.type });
const q = GD.run(w, ev, { asGame: true }), z = q.path[q.path.length - 1]; assert(!z.dead, "and it replays clear: " + z.why); assert(ev.some(e => e.p2) && ev.some(e => !e.p2), "with presses of both players");
console.log("rhythmroute: ok");
