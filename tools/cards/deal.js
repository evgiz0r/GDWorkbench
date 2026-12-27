// tools/cards/deal.js -- which five cards may be dealt together, so that no tower is far easier or harder than another (Evgeni 2026-12-27 on House of Cards:
// "it's balanced somehow ... average or some other calculation").
//   deals(costs, {n, band})   costs[floor][card] = how hard that card is, measured (difficulty model v2, tools/cardtower.js measures them in the finished level)
//     -> {hands: [[card a floor] ..], ranks[floor][card] 2..14, points of each hand, lo, hi, all: how the unchecked deals would spread}
// A hand counts as the AVERAGE difficulty of its five floors. Of all deals only those are kept whose average lies within `band` of the middle one, where no
// floor repeats the suit before it, with at least three suits, and where no one floor is the whole difficulty; from those, a set where every card turns up about as often as the next.
"use strict";
const SPIKE = 0.4;   // no floor may be more than this part of its whole tower
const NAMES = { 11: "J", 12: "Q", 13: "K", 14: "A" }, rankName = r => NAMES[r] || String(r);
const every = costs => costs.reduce((a, row) => a.flatMap(h => row.map((_, v) => [...h, v])), [[]]);
function deals(costs, o = {}) {
  const n = o.n || 32, band = o.band || 0.06, sum = h => h.reduce((s, v, k) => s + costs[k][v], 0), all = every(costs).map(h => ({ h, s: sum(h) })).sort((a, b) => a.s - b.s), mid = all[all.length >> 1].s;
  const ok = all.filter(q => Math.abs(q.s - mid) <= band * mid && q.h.every((v, k) => !k || v !== q.h[k - 1]) && new Set(q.h).size >= 3 && Math.max(...q.h.map((v, k) => costs[k][v])) <= SPIKE * q.s);
  // one at a time, the hand whose cards were dealt least so far; a hand close to one already in (four cards the same) waits
  const seen = costs.map(row => row.map(() => 0)), hands = []; let left = ok.slice();
  while (hands.length < n && left.length) { const score = q => q.h.reduce((s, v, k) => s + (seen[k][v] + 1) ** 2, 0) + 3 * hands.filter(g => g.h.filter((v, k) => v === q.h[k]).length >= 4).length + Math.abs(q.s - mid) / mid; const best = left.reduce((a, b) => score(b) < score(a) - 1e-9 ? b : a); hands.push(best); best.h.forEach((v, k) => seen[k][v]++); left = left.filter(q => q !== best); }
  // the number on a card: the easiest card of the house is a 2, the hardest an ace, the others by their place between (on a log scale, as difficulty is felt)
  const flat = costs.flat().map(Math.log), a = Math.min(...flat), b = Math.max(...flat), ranks = costs.map(row => row.map(c => 2 + Math.round((Math.log(c) - a) / (b - a || 1) * 12)));
  return { hands: hands.map(q => q.h), sums: hands.map(q => +q.s.toFixed(4)), points: hands.map(q => q.h.reduce((s, v, k) => s + ranks[k][v], 0)), ranks, seen, mid, allowed: ok.length, all: { lo: all[0].s, hi: all[all.length - 1].s }, lo: Math.min(...hands.map(q => q.s)), hi: Math.max(...hands.map(q => q.s)) };
}
module.exports = { deals, rankName };
