# Generator issues -- what the generator gets wrong, ranked

Evgeni (2026-12-01): "we need to store all those issues and come back to the generator" -- "same for throwing things due to
quality". Every problem we find goes here as data, so we fix the generator where the biggest causes are, not one level at a
time.

## The two logs (committed, merge=union)

- **`knowledge/genissues/issues.jsonl` -- every issue found playing a level.** One line each: level, where (% or s), what he
  saw (his words), the cause, the general rule, the family, the source (generator / joins / deco / make / fixer), where it is
  fixed (`fixedAt`: generator, joins, deco or make = fixed where it is made; check = only caught afterwards; patch = bolted on
  afterwards; open) and the check that catches it.
  Add one: `node tools/genissues.js add '{"level":"...","where":"42%","seen":"...","cause":"...","rule":"...","family":"...","source":"generator","fixedAt":"open","check":"..."}'`.
  Fixed later: `node tools/genissues.js fixed g004 generator "what changed"`.
- **`knowledge/genissues/rejects.jsonl` -- everything thrown for quality.** typebuild writes a line per seed it scores (kind
  `seed`, with the terms that scored it down), per section it rerolls (`reroll`: the join check found no way, or the fixers
  patched it) and per section the post-build fixers patched (`patch`: patched blocks / hazards). Since 2026-12-01 typebuild patches nothing by default: the fixers' findings (`tools/needs.js`) score the seeds and are logged as `need` rows (kind, per section); `node tools/needstudy.js` shows which generators make them. `node tools/genreject.js`
  tallies them per type and reason (code: `tools/genreject.js` `record()`).

## Every level thread adds to it

- A play-test note from Evgeni -> `genissues.js add` in the same change as its fix (and the usual checklist line + check).
- typebuild builds log their rejects, rerolls and patches by themselves. A builder that throws generations away for quality
  in its own way (towergen floors, autobeat seeds) calls `require("./genreject.js").record({kind, level, type, seed, terms})`.
- Before generator work, run `node tools/genissues.js` and take the top row.

## Ranked

Weights: a play-test family scores 1 per report fixed at the source, 2 caught by a check only, 3 patched, 4 open; a reject
reason 10 x its share of seeds; patches and rerolls by count. Rewrite with `node tools/genissues.js write`.

<!-- RANK -->
```
 1. [play-test] empty space -- 21: 9 report(s) (g062-1np, g067-25u, g070-rz8, g071-m3t, g073-u0r, g149-jq3, g158-lsh, g253-t69, g274-4p7), 4 not fixed at the source; all generated, layout lab 10 (strairpath + spider), layout lab 2, layout lab 4, GDLM 111 v3, GDLM 110 hellgate 90 v11, GDLM 130 three flyers, generator study 2026-12-24
 2. [play-test] lazy slide -- 20: 8 report(s) (g094-ph1, g099-55b, g116-k7n, g122-j63, g124-a6o, g135-nv9, g211-3nh, g273-nx1), 4 not fixed at the source; GDLM 110 hellgate 90, GDLM 110 hellgate 90 v2, GDLM 110 hellgate 90 v3, GDLM T4 join test (110 v4 sections), GDLM 110 hellgate 90 v6, GDLM 111, GDLM 110 v25 build w, smoothswing / shipmoves / wave pieces
 3. [play-test] transition grace -- 17: 8 report(s) (g121-7qy, g123-v9k, g160-tr4, g199-ph9, g213-qm4, g237-lxq, g255-rpl, g259-ew7), 4 not fixed at the source; GDLM 110 hellgate 90 v4, GDLM 110 hellgate 90 v6 (test rebuild), gdlm_113_rainbow_road, gdlm_110_hellgate_90, GDLM 110 v25, GDLM 121 hellgate full, GDLM 130 three flyers
 4. [play-test] tier miss -- 17: 5 report(s) (g156-7zp, g158-yk6, g159-c3v, g181-78u, g198-21u), 4 not fixed at the source; click-by-click default (thread Speed up generators), GDLM 111 tower 5 (timing run), GDLM 110 hellgate 90 v12, GDLM 110 hellgate 90 v14, gdlm_110_hellgate_90
 5. [play-test] free timing -- 13: 4 report(s) (g065-kkm, g069-3rd, g072-t2h, g074-p42), 3 not fixed at the source; layout lab 10 (strairpath + spider), layout lab 2 (strairpath + wave + strairpath), layout lab 4 (ball + spider corridors + orb gameplay), layout lab (any)
 6. [play-test] skippable orb -- 12: 7 report(s) (g058-i61, g059-0e6, g060-njs, g197-zde, g236-nex, g271-ebo, g272-fcg), 2 not fixed at the source; GDLM orb clicks lab, gdlm_110_hellgate_90, GDLM 121 hellgate full, click-by-click generators, 24 pieces hard / insane, GDLM 121 hellgate full, GDLM 110 hellgate 90
 7. [patch] patched blocks -- 10: 136 time(s), 509 in all; my-mwz1637w 220, my-mwz1s7po 157, flappy 33, my-mwzejbmf 28, fly 18, wave 17, my-mwz8kaem 10, ball 7, closecube 6, staircase 6, my-mwz1890c 4, my-mwz7nxue 3
 8. [patch] patched hazards -- 10: 162 time(s), 235 in all; my-mwz1s7po 48, wave 48, flappy 33, ball 31, my-mwzejbmf 29, fly 12, my-mwz7nxue 10, my-mwz1637w 8, staircase 7, my-mwz2haf0 6, my-mwz8kaem 3
 9. [reroll] patched blocks -- 10: 21 time(s), 95 in all; my-mwz1637w 50, my-mwz1s7po 32, my-mwzejbmf 5, ball 2, flappy 2, my-mwz1890c 2, my-mwz7nxue 1, wave 1
10. [reroll] no way through -- 10: 144 time(s), 144 in all; wave 46, shipmoves 14, smoothship 14, stepcube 14, stepball 11, flappy 9, opencube 7, motifwave 7, my-mwzejbmf 6, ball 3, my-mwz7nxue 3, smoothswing 3, my-mwz8kaem 2, stepspider 2, my-mwz1s7po 1, my-mwz1637w 1, closecube 1
11. [need] needs lastclick -- 10: 158 time(s), 158 in all; stepspider 19, flappy 17, stepcube 17, my-mwz8kaem 16, wave 15, stepball 15, motifwave 15, my-mwz1s7po 10, ball 9, my-mwzejbmf 8, steprobot 6, my-mwz7nxue 4, smoothship 4, my-mwz1637w 1, fly 1, smoothswing 1
12. [need] needs deadend -- 10: 120 time(s), 174 in all; stepspider 54, stepball 35, my-mwz8kaem 12, my-mwzejbmf 12, my-mwz7nxue 10, stepcube 10, steprobot 9, my-mwz1s7po 6, wave 6, flappy 6, my-mwz1637w 4, motifwave 3, closecube 2, ball 2, smoothswing 2, smoothship 1
13. [need] needs landskip -- 10: 35 time(s), 45 in all; motifwave 11, stepball 8, stepcube 6, my-mwz1637w 5, my-mwz8kaem 5, smoothship 5, my-mwz7nxue 3, wave 1, flappy 1
14. [need] needs portalflat -- 10: 149 time(s), 221 in all; smoothship 27, stepspider 20, my-mwz1s7po 19, my-mwz8kaem 19, shipmoves 19, ball 17, stepball 16, motifwave 15, smoothswing 12, my-mwzejbmf 11, wave 9, stepcube 9, my-mwz7nxue 5, fly 5, flappy 5, steprobot 5, closecube 2, stepufo 2, my-mwz1637w 1, staircase 1, my-mwz2haf0 1, opencube 1
15. [need] needs slides -- 10: 76 time(s), 110 in all; my-mwz1s7po 35, wave 15, shipmoves 11, smoothswing 10, stepspider 9, motifwave 7, flappy 6, smoothship 5, fly 3, my-mwz8kaem 3, stepball 3, my-mwz7nxue 2, ball 1
16. [need] needs floating -- 10: 30 time(s), 70 in all; my-mwz1s7po 34, stepspider 28, shipmoves 4, my-mwzejbmf 3, flappy 1
17. [reroll] no grace -- 10: 126 time(s), 126 in all; smoothship 33, shipmoves 18, wave 18, stepball 17, stepspider 13, motifwave 10, smoothswing 7, flappy 6, stepcube 2, steprobot 2
18. [play-test] section balance -- 9: 3 report(s) (g015, g068-dyp, g131-not), 2 not fixed at the source; ThroughHell v5.15, layout lab (any combo), GDLM 110 hellgate 90 v9
19. [play-test] joins -- 9: 6 report(s) (g089-p76, g153-g9k, g154-rd0, g155-ikv, g267-tl3, g269-0vk), 1 not fixed at the source; layout stats (tools/layoutstats.js), GDLM 113 RainbowRoad (laptop project), GDLM 131 flow lab, GDLM 121 hellgate full, 103, 100, 114
20. [play-test] long corridor -- 9: 3 report(s) (g093-yv4, g139-xpd, g160-7nc), 2 not fixed at the source; GDLM 110 hellgate 90, GDLM 110 hellgate 90 v11, GDLM 110 hellgate 90 v12
21. [play-test] sync -- 9: 3 report(s) (g244-uf8, g245-xyw, g266-84e), 2 not fixed at the source; GDLM 121 hellgate full, GDLM 131 flow lab
22. [reroll] join stuck -- 9: 18 time(s), 18 in all; my-mwzejbmf 9, my-mwz1s7po 3, my-mwz7nxue 2, flappy 2, ball 1, opencube 1
23. [play-test] wave slide -- 8: 4 report(s) (g029-lph, g186-m56, g238-al0, g240-uj9), 2 not fixed at the source; GDLM 100 clubstep, GDLM 110 hellgate 90 v15, GDLM 121 hellgate full
24. [play-test] sparse section -- 8: 2 report(s) (g031-mp6, g092-n55), 2 not fixed at the source; GDLM 100 clubstep, GDLM 110 hellgate 90
25. [play-test] dead time -- 8: 2 report(s) (g041-ukr, g062-ych), 2 not fixed at the source; GDLM 101 hellgate regen, GDLM 103, GDLM 102
26. [play-test] naked floor/roof -- 8: 2 report(s) (g061-oz1, g097-w64), 2 not fixed at the source; GDLM 103, GDLM 102, GDLM 110 hellgate 90
27. [play-test] fake hazard -- 8: 2 report(s) (g080-idl, g082-bkn), 2 not fixed at the source; decobook snippet (th-p1), decobook snippet (th-p4, th-p2)
28. [play-test] tight press -- 8: 5 report(s) (g117-94h, g126-s8w, g145-fl4, g182-s5m, g214-1ca), 1 not fixed at the source; GDLM 110 hellgate 90 v3, GDLM 110 hellgate 90 v7, GDLM 113 v1 (RainbowRoad), GDLM 110 hellgate 90 v14, GDLM 110 v25
29. [play-test] flat flight -- 8: 2 report(s) (g137-m2p, g140-52r), 2 not fixed at the source; GDLM 113 v1 (RainbowRoad)
30. [play-test] awkward bumps -- 8: 2 report(s) (g141-wp5, g142-p0a), 2 not fixed at the source; GDLM 113 v1 (RainbowRoad)
31. [play-test] no grace after a portal -- 8: 2 report(s) (g178-hcc, g179-rdl), 2 not fixed at the source; gengrace sweep, gengrace sweep + GDLM 110 v13 build
32. [play-test] edge press -- 8: 2 report(s) (g183-q1z, g231-orb), 2 not fixed at the source; GDLM 110 hellgate 90 v14, GDLM 121 hellgate full
33. [play-test] bare hazards -- 7: 2 report(s) (g001, g022-utm), 2 not fixed at the source; TowerOfSkill v13, TowerOfSkill v22
34. [play-test] difficulty -- 7: 4 report(s) (g253-rob, g254-spk, g275-gmj, g277-bfe), 1 not fixed at the source; GDLM 131 flow lab, generator study 2026-12-24
35. [thrown] empty ends -- 7: 70% of 57782 seeds; wave 50%, my-mwz1s7po 77%, stepball 96%
36. [thrown] low cps -- 6.4: 64% of 57782 seeds; my-mwz1s7po 90%, my-mwzejbmf 92%, my-mwz1637w 73%
37. [play-test] hard ships -- 6: 3 report(s) (g008, g018, g017), 1 not fixed at the source; ThumperJumper v2, ThroughHell v5.17, TowerOfSkill preview ship
38. [play-test] click too free -- 6: 6 report(s) (g050-cjx, g052-9co, g053-z2w, g054-xzi, g055-qzv, g056-uq1), 0 not fixed at the source; GDLM 101 hellgate regen
39. [play-test] orb skip -- 6: 3 report(s) (g063-j3e, g064-gg8, g077-hcg), 1 not fixed at the source; all generated, layout lab 1 (robot platforms)
40. [play-test] weird structures -- 6: 2 report(s) (g242-qrk, g248-41h), 2 not fixed at the source; GDLM 121 hellgate full
41. [play-test] indicators -- 5: 2 report(s) (g004, g014), 1 not fixed at the source; ThroughHell v5.11
42. [play-test] bare blocks -- 5: 2 report(s) (g019, g020), 1 not fixed at the source; ThroughHell v5.17
43. [play-test] join holes -- 5: 2 report(s) (g064-16i, g260-dhv), 1 not fixed at the source; GDLM 103, GDLM 130 three flyers
44. [play-test] orbs -- 5: 2 report(s) (g079-wrd, g090-qtc), 1 not fixed at the source; layout lab, layout stats (tools/layoutstats.js)
45. [play-test] prejump -- 5: 2 report(s) (g128-zna, g130-wqt), 1 not fixed at the source; GDLM 110 hellgate 90 v9
46. [play-test] build time -- 5: 2 report(s) (g138-b85, g161-dju), 1 not fixed at the source; GDLM 110 hellgate 90 v11, GDLM 110 hellgate 90 v12
47. [need] needs orbskip -- 4.5: 9 time(s), 9 in all; stepball 8, stepufo 1
48. [thrown] too easy -- 4.1: 41% of 57782 seeds; opencube 96%, my-mwz8kaem 74%, ball 79%
49. [play-test] g027-qr3 -- 4: 1 report(s) (g027-qr3), 1 not fixed at the source; ThumperJumper v3.7
50. [play-test] g028-zg8 -- 4: 1 report(s) (g028-zg8), 1 not fixed at the source; TowerOfSkill-GDWB
51. [play-test] wave entry -- 4: 1 report(s) (g030-qqp), 1 not fixed at the source; GDLM 100 clubstep
52. [play-test] long join -- 4: 1 report(s) (g032-gtv), 1 not fixed at the source; GDLM 100 clubstep
53. [play-test] open / straight wave -- 4: 1 report(s) (g033-ep6), 1 not fixed at the source; GDLM 100 clubstep
54. [play-test] weak ufo structure -- 4: 1 report(s) (g034-74l), 1 not fixed at the source; GDLM 100 clubstep
55. [play-test] palette -- 4: 1 report(s) (g035-fwp), 1 not fixed at the source; GDLM 100 clubstep
56. [play-test] dead join into a flying mode at another height -- 4: 1 report(s) (g037-mjc), 1 not fixed at the source; GDLM 101 hellgate regen
57. [play-test] seam drops to the ground -- 4: 1 report(s) (g039-4mh), 1 not fixed at the source; Clubstep GDWB
58. [play-test] follow portal into a ground mode -- 4: 1 report(s) (g040-hn3), 1 not fixed at the source; Clubstep GDWB
59. [play-test] too-open flying corridor -- 4: 1 report(s) (g041-ojh), 1 not fixed at the source; Clubstep GDWB
60. [play-test] no mini play -- 4: 1 report(s) (g043-a2i), 1 not fixed at the source; (design note)
61. [play-test] holdable easy run-up into a portal -- 4: 1 report(s) (g049-kj9), 1 not fixed at the source; GDLM 101 hellgate regen
62. [play-test] uniform short wave legs -- 4: 1 report(s) (g050-kkj), 1 not fixed at the source; GDLM 101 hellgate regen
63. [play-test] robot jump skips onto a structure -- 4: 1 report(s) (g051-sr6), 1 not fixed at the source; GDLM 101 hellgate regen
64. [play-test] reverse play -- 4: 1 report(s) (g063-12h), 1 not fixed at the source; GDLM 103
65. [play-test] join marker -- 4: 1 report(s) (g065-9dz), 1 not fixed at the source; GDLM 103
66. [play-test] free click -- 4: 1 report(s) (g078-9cx), 1 not fixed at the source; decobook snippet (th-p1)
67. [play-test] hazard in structure -- 4: 1 report(s) (g079-ae1), 1 not fixed at the source; decobook snippet (th-p1)
68. [play-test] too easy for the tier -- 4: 1 report(s) (g080-his), 1 not fixed at the source; layout lab 1 (basic staircase + spider corridors, extreme)
69. [play-test] too easy -- 4: 1 report(s) (g082-0se), 1 not fixed at the source; layout lab
70. [play-test] joints -- 4: 1 report(s) (g083-sbx), 1 not fixed at the source; decobook snippet (th-p4)
71. [play-test] g087-35e -- 4: 1 report(s) (g087-35e), 1 not fixed at the source; layout lab 2 (basic staircase + spider corridors, extreme)
72. [play-test] difficulty balance -- 4: 1 report(s) (g088-444), 1 not fixed at the source; layout stats (tools/layoutstats.js)
73. [play-test] transitions -- 4: 1 report(s) (g098-y5c), 1 not fixed at the source; GDLM 110 hellgate 90 v2
74. [play-test] g100-zpu -- 4: 1 report(s) (g100-zpu), 1 not fixed at the source; GDLM 110 hellgate 90 v2
75. [play-test] g101-ctl -- 4: 1 report(s) (g101-ctl), 1 not fixed at the source; GDLM 110 hellgate 90 v2
76. [play-test] g102-z07 -- 4: 1 report(s) (g102-z07), 1 not fixed at the source; GDLM 110 hellgate 90 v2
77. [play-test] g105-pgl -- 4: 1 report(s) (g105-pgl), 1 not fixed at the source; GDLM 110 hellgate 90 v2
78. [play-test] g106-2hd -- 4: 1 report(s) (g106-2hd), 1 not fixed at the source; GDLM 110 hellgate 90 v2
79. [play-test] g107-2vf -- 4: 1 report(s) (g107-2vf), 1 not fixed at the source; GDLM 110 hellgate 90 v2
80. [play-test] g108-cof -- 4: 1 report(s) (g108-cof), 1 not fixed at the source; GDLM 110 hellgate 90 v2
81. [play-test] g109-o48 -- 4: 1 report(s) (g109-o48), 1 not fixed at the source; GDLM 110 hellgate 90 v2
82. [play-test] bland flight -- 4: 1 report(s) (g113-ngq), 1 not fixed at the source; GDLM 110 hellgate 90
83. [play-test] no mini -- 4: 1 report(s) (g114-lg7), 1 not fixed at the source; GDLM 110 hellgate 90
84. [play-test] moving portal -- 4: 1 report(s) (g115-qit), 1 not fixed at the source; GDLM 110 hellgate 90 v3
85. [play-test] free press -- 4: 1 report(s) (g119-bd3), 1 not fixed at the source; GDLM 110 hellgate 90 v3
86. [play-test] slide -- 4: 1 report(s) (g127-uod), 1 not fixed at the source; GDLM 110 hellgate 90 v7
87. [play-test] join skips a piece idea -- 4: 1 report(s) (g128-f6g), 1 not fixed at the source; GDLM 111 tower of skill 5
88. [play-test] g132-9az -- 4: 1 report(s) (g132-9az), 1 not fixed at the source; GDLM 110 hellgate 90 v10 try (main 47bf0fd)
89. [play-test] g133-thy -- 4: 1 report(s) (g133-thy), 1 not fixed at the source; GDLM 110 hellgate 90 v10 try (main 47bf0fd)
90. [play-test] g134-h08 -- 4: 1 report(s) (g134-h08), 1 not fixed at the source; GDLM 110 hellgate 90 v10 (main 183e8c6)
91. [play-test] g135-31l -- 4: 1 report(s) (g135-31l), 1 not fixed at the source; GDLM 110 hellgate 90 v10 (main 183e8c6)
92. [play-test] g134-rvf -- 4: 1 report(s) (g134-rvf), 1 not fixed at the source; layoutstats 2026-12-08
93. [play-test] g135-ynl -- 4: 1 report(s) (g135-ynl), 1 not fixed at the source; layoutstats 2026-12-08
94. [play-test] portal in the path -- 4: 1 report(s) (g136-xiu), 1 not fixed at the source; all generated
95. [play-test] escape -- 4: 1 report(s) (g136-hc7), 1 not fixed at the source; GDLM 111
96. [play-test] orb sightread -- 4: 1 report(s) (g138-h1g), 1 not fixed at the source; GDLM 113 v1 (RainbowRoad)
97. [play-test] spike after slope -- 4: 1 report(s) (g139-2h6), 1 not fixed at the source; GDLM 113 v1 (RainbowRoad)
98. [play-test] top hug -- 4: 1 report(s) (g143-5w2), 1 not fixed at the source; GDLM 113 v1 (RainbowRoad)
99. [play-test] indicator placement -- 4: 1 report(s) (g144-j4e), 1 not fixed at the source; GDLM 113 v1 (RainbowRoad)
100. [play-test] blind jump -- 4: 1 report(s) (g146-e1l), 1 not fixed at the source; GDLM 113 v1 (RainbowRoad)
101. [play-test] tap burst -- 4: 1 report(s) (g137-90h), 1 not fixed at the source; GDLM 110 hellgate 90 v11
102. [play-test] hazard right after a portal -- 4: 1 report(s) (g147-cun), 1 not fixed at the source; gdlm_113_rainbow_road
103. [play-test] indicator on a gravity flip -- 4: 1 report(s) (g148-04g), 1 not fixed at the source; gdlm_113_rainbow_road
104. [play-test] music sync -- 4: 1 report(s) (g148-d3l), 1 not fixed at the source; tests/sectiongen.js (main and PR 629 alike)
105. [play-test] g150-lqh -- 4: 1 report(s) (g150-lqh), 1 not fixed at the source; GEN.smoothswing (tools/smoothfly.js)
106. [play-test] g151-dgt -- 4: 1 report(s) (g151-dgt), 1 not fixed at the source; GEN.smoothswing (tools/smoothfly.js)
107. [play-test] g152-oye -- 4: 1 report(s) (g152-oye), 1 not fixed at the source; GDLM 113 RainbowRoad v11
108. [play-test] g152-89k -- 4: 1 report(s) (g152-89k), 1 not fixed at the source; GEN.smoothswing / GEN.smoothship
109. [play-test] g155-4rl -- 4: 1 report(s) (g155-4rl), 1 not fixed at the source; GDLM 116
110. [play-test] no mechanics -- 4: 1 report(s) (g159-k9v), 1 not fixed at the source; GDLM RGB dream v19
111. [play-test] alone vs joined mismatch -- 4: 1 report(s) (g159-km7), 1 not fixed at the source; gdlm_113_rainbow_road
112. [play-test] g161-nl1 -- 4: 1 report(s) (g161-nl1), 1 not fixed at the source; 
113. [play-test] g162-md8 -- 4: 1 report(s) (g162-md8), 1 not fixed at the source; GDLM 110 hellgate 90 v12
114. [play-test] g164-wg9 -- 4: 1 report(s) (g164-wg9), 1 not fixed at the source; GDLM 110 hellgate 90 v12
115. [play-test] dead join -- 4: 4 report(s) (g164-eqz, g180-rkb, g224-1m3, g280-kj5), 0 not fixed at the source; gdlm_113_rainbow_road, GDLM 110 hellgate 90 v14, GDLM 121 hellgate full, gdlm_141_rated_medium_demon
116. [play-test] g165-yrp -- 4: 1 report(s) (g165-yrp), 1 not fixed at the source; GDLM RGB dream v32
117. [play-test] ground play -- 4: 1 report(s) (g165-b96), 1 not fixed at the source; GDLM 110 hellgate 90 v12
118. [play-test] theme deco -- 4: 1 report(s) (g166-o2p), 1 not fixed at the source; GDLM 110 hellgate 90 v12
119. [play-test] ufo quality -- 4: 1 report(s) (g167-bud), 1 not fixed at the source; GDLM 110 hellgate 90 v12
120. [play-test] smooth corridor deco -- 4: 1 report(s) (g168-5pi), 1 not fixed at the source; GDLM 110 hellgate 90 v12
121. [play-test] orb share -- 4: 1 report(s) (g169-e59), 1 not fixed at the source; GDLM 110 hellgate 90 v12
122. [play-test] jump into 1-gap -- 4: 1 report(s) (g170-h5c), 1 not fixed at the source; GDLM 110 hellgate 90 v12
123. [play-test] wave wall smoothness -- 4: 1 report(s) (g171-csk), 1 not fixed at the source; GDLM 110 hellgate 90 v12
124. [play-test] mini slopes -- 4: 1 report(s) (g172-c15), 1 not fixed at the source; GDLM 110 hellgate 90 v12
125. [play-test] hazard dressing -- 4: 1 report(s) (g173-6e7), 1 not fixed at the source; GDLM 110 hellgate 90 v12
126. [play-test] speed and reverse share -- 4: 1 report(s) (g174-cy5), 1 not fixed at the source; GDLM 110 hellgate 90 v12
127. [play-test] deco cleanup -- 4: 1 report(s) (g175-jcf), 1 not fixed at the source; GDLM 110 hellgate 90 v12
128. [play-test] g176-yes -- 4: 1 report(s) (g176-yes), 1 not fixed at the source; gdlm_110_hellgate_90
129. [play-test] tight window -- 4: 1 report(s) (g184-j6q), 1 not fixed at the source; GDLM 110 hellgate 90 v15
130. [play-test] no-click join too long -- 4: 1 report(s) (g180-g3a), 1 not fixed at the source; GDLM 120 random tower v7 (rooms r6/r5/r7, towerlab --max-gap 1.55)
131. [play-test] empty wave room -- 4: 1 report(s) (g220), 1 not fixed at the source; GDLM 110 v25
132. [play-test] skipped portal -- 4: 1 report(s) (g225-1m3), 1 not fixed at the source; GDLM 121 hellgate full
133. [play-test] route mismatch -- 4: 1 report(s) (g229-vbj), 1 not fixed at the source; GDLM 121 hellgate full
134. [play-test] no ground -- 4: 1 report(s) (g247-ju9), 1 not fixed at the source; GDLM 121 hellgate full
135. [play-test] g250-3ja -- 4: 1 report(s) (g250-3ja), 1 not fixed at the source; 
136. [play-test] skip -- 4: 2 report(s) (g251-b2k, g254-dlz), 2 not fixed at the source; GDLM 121 hellgate full, GDLM 130 three flyers
137. [play-test] presses off the beat -- 4: 1 report(s) (g264-1mx), 1 not fixed at the source; tests/sectiongen.js on main, 2026-12-23
138. [play-test] part too short -- 4: 2 report(s) (g265-5iw, g266-xrw), 1 not fixed at the source; gdlm_121_hellgate_full
139. [play-test] clicks taken out -- 4: 1 report(s) (g268-nvv), 1 not fixed at the source; GDLM 121 hellgate full
140. [play-test] section variety -- 4: 1 report(s) (g278-2io), 1 not fixed at the source; any typebuild level
141. [play-test] patch blocks -- 3: 1 report(s) (g007), 1 not fixed at the source; short Hellgate copy
142. [play-test] ending -- 3: 3 report(s) (g013, g045-4bw, g249-c5e), 0 not fixed at the source; ThroughHell v5.13, GDLM 101 hellgate regen, GDLM 121 hellgate full
143. [play-test] corridor room -- 3: 3 report(s) (g021-3ck, g023-z7a, g024-y30), 0 not fixed at the source; Hellgate v5.17, tower / Hellgate (after the corridor change)
144. [play-test] band floor -- 3: 3 report(s) (g061-tti, g115-r2d, g120-gwd), 0 not fixed at the source; GDLM 103 hellgate full, GDLM 110 hellgate 90 v3, GDLM 110 hellgate 90 v4
145. [play-test] g134-lc7 -- 3: 1 report(s) (g134-lc7), 1 not fixed at the source; GDLM 111
146. [play-test] rolling on nothing -- 3: 3 report(s) (g201-e5c, g205-o0g, g209-bvb), 0 not fixed at the source; gdlm_110_hellgate_90
147. [play-test] broken structures -- 3: 3 report(s) (g206-r4k, g207-w2d, g208-5kb), 0 not fixed at the source; gdlm_110_hellgate_90
148. [play-test] cut edge -- 3: 1 report(s) (g228-jsk), 1 not fixed at the source; GDLM 121 hellgate full
149. [play-test] crooked structure -- 3: 1 report(s) (g235-eqd), 1 not fixed at the source; GDLM 121 hellgate full
150. [play-test] holes -- 3: 3 report(s) (g256-5v9, g257-y44, g258-68f), 0 not fixed at the source; GDLM 130 three flyers
151. [need] needs drops -- 3: 6 time(s), 6 in all; ball 2, my-mwzejbmf 1, my-mwz1637w 1, my-mwz7nxue 1, stepcube 1
152. [thrown] tight -- 2.2: 22% of 57782 seeds; wave 39%, smoothship 77%, shipmoves 68%
153. [play-test] off-grid blocks -- 2: 2 report(s) (g003, g016), 0 not fixed at the source; ThroughHell (Hellgate), ThroughHell v5.16 build
154. [play-test] empty transitions -- 2: 1 report(s) (g006), 1 not fixed at the source; TowerOfSkill v19
155. [play-test] speed -- 2: 2 report(s) (g022-dxa, g159-oz0), 0 not fixed at the source; ThumperJumper, GDLM 111 tower 5 (timing run)
156. [play-test] endings -- 2: 2 report(s) (g086-f8b, g210-trf), 0 not fixed at the source; decobook snippet (th-p4), gdlm_110_hellgate_90
157. [play-test] grace at a transition -- 2: 2 report(s) (g165-ewf, g166-0aq), 0 not fixed at the source; gdlm_113_rainbow_road
158. [play-test] tight inputs in flying pieces -- 2: 2 report(s) (g192-9j6, g193-5fj), 0 not fixed at the source; gdlm_110_hellgate_90
159. [play-test] wave shape -- 2: 2 report(s) (g215, g232-e9s), 0 not fixed at the source; GDLM 110 v25, GDLM 121 hellgate full
160. [play-test] same mode twice -- 2: 1 report(s) (g221-d3j), 1 not fixed at the source; GDLM 110 v25
161. [play-test] flying sameness -- 2: 2 report(s) (g239-8gm, g241-pk2), 0 not fixed at the source; GDLM 121 hellgate full
162. [play-test] saw in block -- 2: 1 report(s) (g243-la4), 1 not fixed at the source; GDLM 121 hellgate full
163. [play-test] skips -- 2: 1 report(s) (g246-vbn), 1 not fixed at the source; GDLM 121 hellgate full
164. [play-test] portals -- 2: 1 report(s) (g252-5zn), 1 not fixed at the source; GDLM 121 hellgate full
165. [play-test] short changes -- 2: 2 report(s) (g262-0qi, g263-wvm), 0 not fixed at the source; GDLM 121 hellgate full
166. [thrown] sparse -- 2: 20% of 57782 seeds; my-mwz1s7po 60%, my-mwzejbmf 47%, my-mwz8kaem 45%
167. [thrown] seam out -- 1.4: 14% of 57782 seeds; wave 16%, stepball 30%, my-mwz7nxue 30%
168. [play-test] black slots -- 1: 1 report(s) (g002), 0 not fixed at the source; ThumperJumper v3.3
169. [play-test] end sign -- 1: 1 report(s) (g005), 0 not fixed at the source; ThroughHell v5.13
170. [play-test] spikes on slopes -- 1: 1 report(s) (g009), 0 not fixed at the source; ThumperJumper
171. [play-test] seams -- 1: 1 report(s) (g010), 0 not fixed at the source; 
172. [play-test] respawn run-in -- 1: 1 report(s) (g011), 0 not fixed at the source; TowerOfSkill v21
173. [play-test] fly corridor room -- 1: 1 report(s) (g012), 0 not fixed at the source; TowerOfSkill v21
174. [play-test] g021-i47 -- 1: 1 report(s) (g021-i47), 0 not fixed at the source; TowerOfSkill
175. [play-test] g025-wgc -- 1: 1 report(s) (g025-wgc), 0 not fixed at the source; TowerOfSkill v23
176. [play-test] g026-tgd -- 1: 1 report(s) (g026-tgd), 0 not fixed at the source; TowerOfSkill v23
177. [play-test] section change after the music -- 1: 1 report(s) (g036-qg9), 0 not fixed at the source; ThroughHell GDWB v5.19
178. [play-test] start ramp over the play -- 1: 1 report(s) (g038-5yv), 0 not fixed at the source; GDLM 101 hellgate regen
179. [play-test] portal covered by blocks -- 1: 1 report(s) (g039-s8t), 0 not fixed at the source; GDLM 101 hellgate regen
180. [play-test] saw inside a structure -- 1: 1 report(s) (g040-nk9), 0 not fixed at the source; GDLM 101 hellgate regen
181. [play-test] holes in structures -- 1: 1 report(s) (g042-nep), 0 not fixed at the source; GDLM 101 hellgate regen
182. [play-test] short gravity flip -- 1: 1 report(s) (g043-s09), 0 not fixed at the source; GDLM 101 hellgate regen
183. [play-test] wave too open -- 1: 1 report(s) (g044-u9v), 0 not fixed at the source; GDLM 101 hellgate regen
184. [play-test] slide-safe ground unreadable -- 1: 1 report(s) (g046-zsg), 0 not fixed at the source; GDLM 101 hellgate regen
185. [play-test] hazard scatter -- 1: 1 report(s) (g047-54h), 0 not fixed at the source; GDLM 101 hellgate regen
186. [play-test] late presses in the route -- 1: 1 report(s) (g048-ly3), 0 not fixed at the source; GDLM 101 hellgate regen
187. [play-test] saw-only flying corridor -- 1: 1 report(s) (g038-7sz), 0 not fixed at the source; Clubstep GDWB
188. [play-test] viewer camera / no route -- 1: 1 report(s) (g038-542), 0 not fixed at the source; GDLM 102 tower regen
189. [play-test] no orb play -- 1: 1 report(s) (g042-3bd), 0 not fixed at the source; Clubstep GDWB
190. [play-test] portal reached with no press -- 1: 1 report(s) (g049-nmr), 0 not fixed at the source; GDLM 101 hellgate regen
191. [play-test] wave legs all short -- 1: 1 report(s) (g051-x70), 0 not fixed at the source; GDLM 101 hellgate regen
192. [play-test] useless orb -- 1: 1 report(s) (g057-bye), 0 not fixed at the source; GDLM orb clicks lab
193. [play-test] reverse play harder than its tier -- 1: 1 report(s) (g038-7rm), 0 not fixed at the source; mains (Dry Out, Cant Let Go)
194. [play-test] hazard overlap -- 1: 1 report(s) (g066-vqj), 0 not fixed at the source; layout lab 10 (strairpath + spider)
195. [play-test] tier balance -- 1: 1 report(s) (g075-pj1), 0 not fixed at the source; layout lab (any)
196. [play-test] bare ride -- 1: 1 report(s) (g076-fr1), 0 not fixed at the source; layout lab 1 (flying on the grounds + robot platforms)
197. [play-test] hazard look -- 1: 1 report(s) (g081-5il), 0 not fixed at the source; decobook snippet (th-p1)
198. [play-test] way in -- 1: 1 report(s) (g078-5tp), 0 not fixed at the source; layout lab
199. [play-test] deco artifacts -- 1: 1 report(s) (g084-dq9), 0 not fixed at the source; decobook snippet (th-p5, th-p11)
200. [play-test] block look -- 1: 1 report(s) (g085-0vg), 0 not fixed at the source; decobook snippet (th-p5)
201. [play-test] portal -- 1: 1 report(s) (g091-505), 0 not fixed at the source; layout stats sample, extreme run 0 (ufo entry)
202. [play-test] walked portal -- 1: 1 report(s) (g095-842), 0 not fixed at the source; GDLM 110 hellgate 90
203. [play-test] gravity -- 1: 1 report(s) (g096-bz1), 0 not fixed at the source; GDLM 110 hellgate 90
204. [play-test] g103-wjg -- 1: 1 report(s) (g103-wjg), 0 not fixed at the source; GDLM 110 hellgate 90 v2
205. [play-test] g104-rgn -- 1: 1 report(s) (g104-rgn), 0 not fixed at the source; GDLM 110 hellgate 90 v2
206. [play-test] g110-uns -- 1: 1 report(s) (g110-uns), 0 not fixed at the source; GDLM 110 hellgate 90 v2
207. [play-test] g111-gmd -- 1: 1 report(s) (g111-gmd), 0 not fixed at the source; GDLM 110 hellgate 90 v2
208. [play-test] uneven timing -- 1: 1 report(s) (g112-twv), 0 not fixed at the source; GDLM 110 hellgate 90 v2, GDLM 105 Random Tower
209. [play-test] empty end -- 1: 1 report(s) (g118-6f3), 0 not fixed at the source; GDLM 110 hellgate 90 v3
210. [play-test] g124-rkb -- 1: 1 report(s) (g124-rkb), 0 not fixed at the source; GDLM 110 hellgate 90 v5
211. [play-test] join -- 1: 1 report(s) (g125-ke8), 0 not fixed at the source; GDLM 110 hellgate 90 v7
212. [play-test] floating spike -- 1: 1 report(s) (g129-vf2), 0 not fixed at the source; GDLM 110 hellgate 90 v9
213. [play-test] g132-s9o -- 1: 1 report(s) (g132-s9o), 0 not fixed at the source; GDLM 110
214. [play-test] g133-fif -- 1: 1 report(s) (g133-fif), 0 not fixed at the source; GDLM 110
215. [play-test] g137-r9b -- 1: 1 report(s) (g137-r9b), 0 not fixed at the source; GDLM 111 rebuild 2026-12-11
216. [play-test] g138-1e0 -- 1: 1 report(s) (g138-1e0), 0 not fixed at the source; GDLM 111 rebuild 2026-12-11
217. [play-test] g153-19n -- 1: 1 report(s) (g153-19n), 0 not fixed at the source; GDLM 116
218. [play-test] g154-l32 -- 1: 1 report(s) (g154-l32), 0 not fixed at the source; GDLM 116
219. [play-test] spike base -- 1: 1 report(s) (g157-e8u), 0 not fixed at the source; click-by-click default (thread Speed up generators)
220. [play-test] join climb into flying -- 1: 1 report(s) (g158-nqg), 0 not fixed at the source; gdlm_113_rainbow_road
221. [play-test] g163-ptl -- 1: 1 report(s) (g163-ptl), 0 not fixed at the source; GDLM 110 hellgate 90 v12
222. [play-test] flip after portal -- 1: 1 report(s) (g161-9ce), 0 not fixed at the source; gdlm_113_rainbow_road
223. [play-test] needless mark -- 1: 1 report(s) (g162-9ti), 0 not fixed at the source; gdlm_113_rainbow_road
224. [play-test] moving hazard art -- 1: 1 report(s) (g163-i5s), 0 not fixed at the source; gdlm_113_rainbow_road
225. [play-test] g177-v04 -- 1: 1 report(s) (g177-v04), 0 not fixed at the source; gdlm_110_hellgate_90
226. [play-test] off-screen gameplay -- 1: 1 report(s) (g185-eiv), 0 not fixed at the source; GDLM 110 hellgate 90 v14 + v15
227. [play-test] wave entry arming -- 1: 1 report(s) (g187-xf9), 0 not fixed at the source; gdlm_110_hellgate_90 v17
228. [play-test] camera vs band -- 1: 1 report(s) (g188-2ft), 0 not fixed at the source; gdlm_110_hellgate_90 v18
229. [play-test] sim vs GD: moved play objects -- 1: 1 report(s) (g189-bar), 0 not fixed at the source; gdlm_110_hellgate_90 v19
230. [play-test] join entry state differs from the piece check -- 1: 1 report(s) (g190-n0x), 0 not fixed at the source; gdlm_110_hellgate_90
231. [play-test] join entry state differs from the piece world -- 1: 1 report(s) (g191-c24), 0 not fixed at the source; gdlm_110_hellgate_90
232. [play-test] g194-yhx -- 1: 1 report(s) (g194-yhx), 0 not fixed at the source; gdlm_110_hellgate_90
233. [play-test] g195-643 -- 1: 1 report(s) (g195-643), 0 not fixed at the source; gdlm_110_hellgate_90
234. [play-test] g196-dww -- 1: 1 report(s) (g196-dww), 0 not fixed at the source; gdlm_110_hellgate_90
235. [play-test] option lost -- 1: 1 report(s) (g200-qdf), 0 not fixed at the source; gdlm_110_hellgate_90
236. [play-test] plan lost in a join -- 1: 1 report(s) (g202-b5y), 0 not fixed at the source; gdlm_110_hellgate_90
237. [play-test] low cps -- 1: 1 report(s) (g203-9bo), 0 not fixed at the source; gdlm_110_hellgate_90
238. [play-test] corridor tight -- 1: 1 report(s) (g204-7su), 0 not fixed at the source; gdlm_110_hellgate_90
239. [play-test] bad structure -- 1: 1 report(s) (g212-3nh), 0 not fixed at the source; GDLM 110 v25
240. [play-test] portal clicks -- 1: 1 report(s) (g216), 0 not fixed at the source; GDLM 110 v25
241. [play-test] long joins -- 1: 1 report(s) (g217), 0 not fixed at the source; GDLM 110 v25
242. [play-test] idle portal -- 1: 1 report(s) (g218), 0 not fixed at the source; GDLM 110 v25
243. [play-test] dip before a portal -- 1: 1 report(s) (g219), 0 not fixed at the source; GDLM 110 v25
244. [play-test] hair-thin click -- 1: 1 report(s) (g222-rfz), 0 not fixed at the source; GDLM 110 v26
245. [play-test] empty join -- 1: 1 report(s) (g223-lay), 0 not fixed at the source; GDLM 110 v25
246. [play-test] late block -- 1: 1 report(s) (g226-3p3), 0 not fixed at the source; GDLM 121 hellgate full
247. [play-test] wrong fill -- 1: 1 report(s) (g227-bse), 0 not fixed at the source; GDLM 121 hellgate full
248. [play-test] same mode -- 1: 1 report(s) (g230-dps), 0 not fixed at the source; GDLM 121 hellgate full
249. [play-test] swing shape -- 1: 1 report(s) (g233-6tz), 0 not fixed at the source; GDLM 121 hellgate full
250. [play-test] on the music -- 1: 1 report(s) (g234-0vh), 0 not fixed at the source; GDLM 121 hellgate full
251. [play-test] flat rolling -- 1: 1 report(s) (g239-tj4), 0 not fixed at the source; generated stepball / stepspider
252. [play-test] changes only at the joins -- 1: 1 report(s) (g181-hc7), 0 not fixed at the source; GDLM 121 hellgate full, against 171 real levels
253. [play-test] dash release too tight -- 1: 1 report(s) (g182-0xx), 0 not fixed at the source; GDLM 121 hellgate full, against 17 solved newer levels
254. [play-test] portal passed -- 1: 1 report(s) (g261-enq), 0 not fixed at the source; GDLM 130 three flyers
255. [play-test] gravity back and forth -- 1: 1 report(s) (g264-1rr), 0 not fixed at the source; GDLM 121 hellgate full
256. [play-test] no repetition with the music -- 1: 1 report(s) (g265-60f), 0 not fixed at the source; GDLM 121 hellgate full
257. [play-test] wave path unclear -- 1: 1 report(s) (g262-syt), 0 not fixed at the source; GDLM 121 hellgate full
258. [play-test] switch too short -- 1: 1 report(s) (g263-4ir), 0 not fixed at the source; GDLM 121 hellgate full
259. [play-test] gravity there and back -- 1: 1 report(s) (g267-y9o), 0 not fixed at the source; gdlm_121_hellgate_full
260. [play-test] empty flying -- 1: 1 report(s) (g265-6rh), 0 not fixed at the source; GDLM 130 three flyers
261. [play-test] loose pieces -- 1: 1 report(s) (g269-kaz), 0 not fixed at the source; GDLM 121 hellgate full
262. [play-test] tier -- 1: 1 report(s) (g268-p56), 0 not fixed at the source; stepasked sweep
263. [play-test] hazards -- 1: 1 report(s) (g270-880), 0 not fixed at the source; GDLM 121 hellgate full
264. [play-test] pace -- 1: 1 report(s) (g276-3c4), 0 not fixed at the source; generator study 2026-12-24
265. [play-test] play on the bare ground -- 1: 1 report(s) (g279-trp), 0 not fixed at the source; gdlm_141_rated_medium_demon
266. [play-test] too tight -- 1: 1 report(s) (g281-v5w), 0 not fixed at the source; gdlm_141_rated_medium_demon
267. [play-test] plain flying -- 1: 1 report(s) (g282-pk4), 0 not fixed at the source; gdlm_141_rated_medium_demon
268. [thrown] seam in -- 1: 10% of 57782 seeds; wave 16%, motifwave 35%, my-mwzejbmf 15%
269. [thrown] needs deadend -- 0.8: 8% of 57782 seeds; stepspider 46%, stepball 34%, flappy 17%
270. [thrown] needs portalflat -- 0.7: 7% of 57782 seeds; wave 21%, shipmoves 76%, smoothship 14%
271. [thrown] lazy slide -- 0.7: 7% of 57782 seeds; my-mwz1s7po 21%, wave 10%, fly 53%
272. [thrown] needs floating -- 0.6: 6% of 57782 seeds; my-mwz1s7po 35%, stepspider 40%, shipmoves 23%
273. [thrown] flat flight -- 0.6: 6% of 57782 seeds; flappy 32%, shipmoves 35%, fly 41%
274. [thrown] spam -- 0.5: 5% of 57782 seeds; motifwave 59%, wave 11%, smoothswing 43%
275. [thrown] flies around -- 0.4: 4% of 57782 seeds; my-mwzejbmf 29%, opencube 31%, ball 6%
276. [thrown] top hug -- 0.4: 4% of 57782 seeds; wave 12%, flappy 12%, fly 19%
277. [thrown] slide blocked -- 0.4: 4% of 57782 seeds; wave 10%, shipmoves 25%, my-mwz1s7po 10%
278. [thrown] facing spikes -- 0.3: 3% of 57782 seeds; stepspider 23%, my-mwz1637w 8%, my-mwz7nxue 10%
279. [thrown] narrow corridor -- 0.3: 3% of 57782 seeds; wave 22%, motifwave 21%, shipmoves 3%
280. [thrown] floor ride -- 0.3: 3% of 57782 seeds; flappy 19%, my-mwz1s7po 15%, shipmoves 3%
281. [thrown] too hard -- 0.2: 2% of 57782 seeds; motifwave 63%, my-mwz1s7po 4%, stepcube 2%
282. [thrown] needs drops -- 0.1: 1% of 57782 seeds; my-mwz1637w 5%, staircase 11%, my-mwzejbmf 1%
283. [thrown] needs landskip -- 0.1: 1% of 57782 seeds; my-mwz1637w 11%, staircase 3%, closecube 1%
284. [thrown] fail -- 0.1: 1% of 57782 seeds; motifwave 14%, smoothship 4%, smoothswing 5%
285. [thrown] empty corridor -- 0.1: 1% of 57782 seeds; smoothship 14%, shipmoves 5%, fly 0%
286. [thrown] needs orbskip -- 0.1: 1% of 57782 seeds; stepball 8%, stepcube 2%, stepspider 1%
287. [thrown] wave too open -- 0: 0% of 57782 seeds; motifwave 2%
```
(2027-01-02 16:21 UTC, `node tools/genissues.js write`)
<!-- /RANK -->

## Short joins (2026-12-05, g110 with g100 / g102 / g105 / g108; tools/joinparts.js)

Evgeni on GDLM 110: "the joins are waaaaaaaaaay too bad, i dont understand why its not just a simple corridor connecting two
sections, like 4 blocks length. and each section somewhat ends in a jump or close"; marks at 5.9, 13.0, 22.7 s ("too long
before the next portal", "we want the portal after the last hazard") and 37.2 s ("too long before first jump in the section").

- **Measured first** (`node tools/joinparts.js <level>`: per join the section before's empty end, the join's own columns, the
  next piece's empty start, along the saved route): GDLM 110's 11 joins ran 10-19 columns (median 15, 1.44 s) around a
  lib/scenejoin.js core of only 3-8; tails before them median 0.18 s, heads after 0.39 s, across median 2.0 s. The join itself
  was the time, not the pieces.
- **Cause:** typebuild's joinPad padded the core with LEAD 3 columns of the section before, TAIL0 3 after, a settle of
  ceil(0.25 s) = 3 more on a new arrival, and up to FLEX 5 of flat lead to put the portal on the beat; and PRE 13 (the columns a
  piece ends before the next beat) assumed that long join, so most joins came out early and took the flex.
- **Fix (joins):** LEAD 1, TAIL0 2, SETTLE_S 0.1 (1 column), the portal 1-2 columns into the tail; PRE 6, learned per build
  from the joins made (the median portal column so far); leads files carry `joinV` and older ones are ignored. Edges stricter in
  the seed score: EDGE_S 0.3 (was 0.5), maxEdge 0.4 s (was 0.7), so a seed whose gameplay runs to its ends wins. FLEX stays 5: at
  2 the 40 s test re-made its sections 7 times and still ended 3.2 columns off the beat (24 min against 6).
- **Measured after** (GDLM 99 thumper jumper rebuilt, 3 joins): joins 7-9 columns (0.61-0.87 s), across 1.29 / 1.40 / 1.50 s
  (110's were 1.56-2.71), the build 1.3 min warm, portals at most 3.2 columns off the beat (the old build: 4.8).
- **Open:** across still over the 1.2 s rule on 2 of 3 (a 0.79 s empty end of a closecube piece, a 0.44 s empty start); the
  pieces' own empty ends are the generators' (each section ending in its last jump). Check on the next GDLM 110 build with
  `node tools/joinparts.js levels/gdlm_110_hellgate_90.gdlvl` and clickdensity JOIN.
- **GDLM 110 v3 (2026-12-05):** joins 6-13 columns (joinparts on the handed-over route: ball -> wave 13, ship -> robot 12,
  ufo -> ship 11, cube -> ball 10). typebuild now logs each join's parts (`join before sN: 12 columns (lead L, core C, tail T)`,
  and a climb with its rows); a dry build of the brief: lead 1-6 (the flat lead FLEX adds to put the portal on the beat: 2 and
  5), core 3-8 (lib/scenejoin.js ramps between the two floors: ufo -> ship 8, ship -> robot 7, ball -> wave 6), tail 3. Fixed:
  the ship's v3 seed came from the random-entry third of seeds, so its join climbed 2 x rows + 2 columns; a flying section
  (ship / ufo / wave / swing) now aims every seed at the exit door. **Open, the next join work:** the cores are floor ramps
  because typebuild joins boxes at their own floor heights -- use lib/combo.js's lego doors (each box raised / levelled to the
  door) so a core is a wall; and the beat's flat lead (up to FLEX 5 columns) should come from the section's own length.

## Jumps into tight spots (2026-12-05, g112; tools/winspread.js)

Evgeni on GDLM 110 / 105: "those cube jumps into tight corridors with saw are a bit too hard compared to other timings ... very
hard to aim a timing 'into' something, instead of where the jumping itself happens ... its common in ball"; then "its VERY
unbalanced. some ball cliks are very hard some are free, and spider i think most are free" (g111).

- **Cause:** the timing knob (sectiongen tuneWindows) set each SIDE of a press alone (floor 60% of half the target each). A jump
  that lands into a tight spot is bounded on both sides by the landing, so both sides sat near their floor and the whole press
  came out far under the rest of its piece; the knob could not move small saws `s`; and tightening a loose late side once left
  its early side 5 ticks (a 71 ms press in a 158 ms piece). The knob also measures with the other presses fixed; a player
  re-plans them, and one nudge widened a fixed-presses side while cutting the player's window 217 -> 63 ms.
- **Fix (generator):** the knob works on the whole window: each press must reach 60% of its piece's median window (at least 60%,
  at most 100% of the tier's target); a side's range follows the other side; small saws `s` are bounders and saws may move up /
  down (12 units) when widening; after tuning every press's PLAYER window is measured again (lib/difficulty.js) and a press
  that came out worse and is now an outlier is left untuned with its neighbours (3 rounds at most). typebuild's knob cache key
  is `knob3` (old results are not reused).
- **Checks:** `tools/winspread.js [type ...] --tiers` (generators: outlier = under 0.6 x its piece's median and under 0.75 x the
  target; loose = over 1.6 x the target); judge.js `tight press` (under 0.6 x its section's median, under 150 ms) and `free press`
  (a cube / ball / spider / robot press of 380 ms+, nothing bounds it), both in report.js. On GDLM 110: tight cube at 0.95 /
  2.78 s, tight ball at 22.18 s, free ball at 14.5 / 15.9 / 19.7 s (his mark: 19.69 "too free").
- **Measured** (8 cube / ball types x normal, hard, harder, 8 seeds, 1294 presses; old knob vs new): tight outliers 78 -> 23
  (my-mwz1637w hard 10 -> 1, staircase 15 -> 1, closecube 7 -> 2, opencube 15 -> 12); loose presses 82 -> 109 (staircase
  harder 13 -> 22: its early sides are held jumps nothing bounds; ball harder 11 -> 18: the old knob tightened them with
  spikes that cut presses to ~100 ms).
- **Open (g111):** loose presses (ball, staircase early sides, a piece's first press) need a bounder the knob can place at a
  finer step than a whole cell; opencube's last landing next to the piece's end (cells past W - 2 are never nudged).

## Ship and ufo moves (2026-12-05, g113 / g114; tools/flymoves.js)

Evgeni: "ship and UFO, they are still somewhat bland path finding corridors ... ship is very very unique gameplay creator as
its so dynamic and interacts with everything"; and "i think i also never saw a mini".

**The study:** `node tools/flymoves.js --mains` and `--gen` cut each ship / ufo stretch into moves, ~0.5-1.5 s each:
- events: flip, mini, speed, kick, gate (moving object), saw;
- shapes: weave (the near wall swaps roof / floor), tunnel / zigzag, climb / dive, ride, open, straight.

It gives each move's share of flown time (knowledge/fly_moves.json). Mains 9 and 10 are left out because their saved routes
die in the ship on today's physics.

| share of flown time | mains ship 6-9* | mains ship 10* | mains ufo 10* | ours ship (normal-insane) | ours ufo |
|---|---|---|---|---|---|
| saw | 13% | 23% | 20% | 34-52% | 6-10% |
| weave | 15% | 15% | 9% | 0-2% | 0-16% |
| tunnel + zigzag | 1% | 11% | 8% | 1-2% | 0-1% |
| moving gate | 0 | 13% | 14% | 0 | 0 |
| flip | 5% | 12% | 16% | 4-17% | 6-15% |
| open + straight | 65% | 18% | 28% | 17-41% | 49-88% |
| flown small (mini) | 0 | 50% | 50% | 0 | 0 |

**Read:**
- Our ship is one path with saws drawn around it, with open space for the rest.
- Our ufo is mostly open room.
- None of ours weave, shape a tunnel, move a gate or go mini.
- The mains' 10-star ship and ufo use 6-8 kinds of move each.
- No generator plans a size portal at all (g114).

**Next:** a ship section built from moves, presses first (the proposal Evgeni agreed to, 2026-12-05): weave, saw gate,
pad / orb kick, flip pass, mini squeeze, a gate that opens on the beat, a room with one exit. 3-5 moves on the bars, and
neighbours differ. The check is flymoves' distinct moves per stretch and its shares against the mains' row of the tier.

**Built: `GEN.shipmoves` (tools/shipmoves.js), round 1, 2026-12-05.** A ship section of 3-5 moves drawn by tier (neighbours
differ; mini and flip from normal up):
- weave (pillars from the roof and the floor in turn), window (a wall with one gap, a saw over the dip at hard+), room (saws
  to steer round, a wall with its one exit), tunnel (walls hugging a bending flight), mini (mini portal `I` in a wall, a mini
  tunnel the big ship would not fit, normal portal `S` out), flip (`G` wall, pillars flown upside down, `N` wall).
- How: the moves give waypoints; a small controller flies the planner's ship (mini and gravity included) through them, holds
  ending on the beats. The plan is then REPLAYED in the real physics on a map with only the entry floor and the portals
  (layoutcheck in node, the page's replayer in the layout lab), and every wall is built round that true flight with the
  tier's margin. So the planned presses clear the piece by construction: 40 of 40 pieces (easy-extreme) cleared on the first
  seed (it was 14 of 40 with the planner's own flight, which drifts after a gravity or size portal).
- Map letters `I` (mini portal 101) and `S` (normal-size portal 99) in lib/planreplay.js and tools/designthemes.js.
- Test `node tests/shipmoves.js`.

| flymoves, 6 seeds a tier | fly hard | shipmoves normal | shipmoves hard | shipmoves insane | mains ship 10* |
|---|---|---|---|---|---|
| kinds of move / stretch | 4 | 7 | 6 | 5 | 6-8 |
| weave | 0% | 5% | 10% | 7% | 15% |
| tunnel + zigzag | 3% | 6% | 10% | 4% | 11% |
| flip | 2% | 11% | 11% | 12% | 12% |
| flown small (mini) | 0 | 8% | 8% | 8% | 50% |
| saw | 45% | 39% | 38% | 56% | 23% |
| open + straight | 43% | 21% | 14% | 11% | 18% |

**Open:** saws are still over the mains' share: most come from make()'s forcing pass (a saw where a press could be left
out), so the moves themselves should force more of their presses. Not in typebuild yet: it waits for Evgeni's rating in the
layout lab. Still to do: kick (pad / orb), the moving gate (needs move triggers in the map format), the ufo's moves, and
mini in the other modes (g114 stays open).

## Free presses: the player's window (2026-12-05, g111 / g103; sectiongen loosePass)

Evgeni: "some ball clicks very hard some are free, spider most free"; "idk if the solver just jumps very late and it thinks
there is a timing for every ball/spider".

- **Answer:** the solver does not press late: route presses sit in the middle of their windows. The free windows are real.
  GDLM 110's ball presses have a median player window of 313 ms against a 200 ms target, and many hit the 48-tick cap.
- **Cause:** the knob measured each side with the next press fixed. A late ball flip then looks bounded (the fixed next
  flip dies), but a player just presses the next one later too, so the player's window stays open.
- **Fix (generator):** after the knob, `loosePass` measures every tap's PLAYER window (lib/difficulty.js, later presses
  re-planned). On a press over 1.5x the target, it places a spike (floor or roof, rows +-1) or an air saw on the path the
  shifted press takes, between this press and the next. A placement is kept only when the plan clears, the press ends up
  0.7x the target or wider, and no other press drops under 0.75x the target. Holds (robot) are skipped. typebuild's knob
  cache key is now `knob4`.
- **Measured** (winspread, 4 seeds, loose presses at hard / harder, before -> after): ball 2 -> 1 / 10 -> 5, my-mwz8kaem
  4 -> 0 / 5 -> 5, my-mwz7nxue 1 -> 0 / 6 -> 6, staircase 0 / 11 -> 9, my-mwz1637w 1 -> 0 / 3 -> 3, opencube 0 / 4 -> 3,
  my-mwzejbmf 2 -> 2 / 7 -> 7. Total 56 -> 41, no new tight outliers.
- **Ball / spider roof to the wall (g104 / g097):** a ball or spider section that ends on its roof now keeps that roof
  through the join to the portal (typebuild joinPad), so it no longer rolls on the band's bare roof (bandfloor.js AIR at
  22.6 s on GDLM 110). tests/joinparts.js checks it.
- **Open:** a piece's last press (g107) and its first early side stay loose, and so do robot holds and the harder
  staircase / spider early sides.

## Layout stats, 2026-12-04 (tools/layoutstats.js)

Evgeni 2026-12-04: "whats the quality of the current layouts? and how much the difficulty matches per request? how many
reverse/orbs". 48 short levels, 3 sections of 72 columns (~7 s) each, 8 per tier, modes in rotation (entrance / hanging left
out), made as typebuild makes them; full tables in knowledge/layoutstats/2026-12-04.md. Rerun: `node tools/layoutstats.js --runs 8 --shard 0/2` and `1/2`
(~20 min in the cloud, two lanes).

- **The tier asked barely sets the difficulty.** Rank correlation tier vs measured cost a second 0.47 (144 sections). Median cost
  a second rises easy 0.015 -> insane 0.065, then flat to extreme (0.065). The mode decides more than the tier: wave 0.003-0.008
  at every tier but insane (a level of it reads Easy-Hard), robot and ufo 0.03-0.14 already at easy / normal (Insane-Demon as a
  level), swing steps from 0.027 (easy-hard) to ~0.10 (harder-extreme) with nothing between, cube flat ~0.01 from easy to harder.
  As a level, exact tier 23%, within one 49%; easy / normal / hard asks come out harder (median +2 / +3 labels) because a section
  has no rests. Against the mains' hardest 5 s it is the other way at the top: insane / extreme sections are -1 / -2 labels.
- **Joins break a third of the runs.** Every section's plan clears alone (0 of 144 die), but 14 of 48 runs die when joined (11 in
  a join even after the join fix, 3 in a section after one), and 22 of 68 joins have over 1.4 s with no click (median 1.29 s).
- **Free clicks in the tap modes**: share of open windows cube 34%, ball 34%, robot 32%, spider 17%, cube-ud 16% (gencheck: robot
  `cliff` on 16 of 17, spider `ambig` on 16 of 17 and `nobigflip` 11). Forcing itself works: 3 of 101 orbs unforced, 3% of presses unforced.
- Orbs: 101 in 144 sections, all yellow / blue (green 0.1 a section at normal only, no red / black / dash); half of them in
  spider; ship / wave / ufo / swing get none. Pads: none at all. Gravity portals 0.3-0.9 a section, rising with the tier
  (cube-ud 34, cube 20, ship 16, ufo 11, wave 8, robot 6). Reverse: 6-10 of 24 sections a tier play upside down (cube-ud and ud
  ufo), an asked-upside-down wave only 18% of its time.
- In the joined runs tools/needs.js finds spikes on nothing (98, mostly in flying sections) and missing flat ground before a
  ground portal (67, at the joins); 27 skippable presses in 34 clearing runs.

### After the join and tier fixes (same harness, 48 runs, 2026-12-04)

Evgeni: "for all modes", "and performance if we see issues". Rerun with the same command; tables in
/mnt/project-files/layoutstats/summary_after.md.

- **Joins** (lib/scenejoin.js, lib/combo.js): a beat (a spike to jump) in any cube / robot exit join whose no-click span
  (exit tail + join + entry head) would pass 14 columns; fixJoin tries takeoffs nearest that beat first; a drop's rest 2
  columns, not 3; `pace` counts the join's own presses. Runs that clear 34 -> 45 of 48; deaths in a join 11 -> 2.
  Joins over 1.4 s with no click: 22 of 68 -> 31 of 90 (the same third; median 1.29 -> 1.26 s). Still long: wave -> robot
  ~1.43 s, ufo -> spider 1.5-1.6 s, ship -> ball and robot -> ufo up to 2.3 s (the next section's own head).
- **Tier** (tools/tiercalib.js -> knowledge/tier_calib.json; sectiongen `calibTier`): each type's numeric tier set so a
  tier name lands in the middle of its v2 band; knobs (orbs, blockers, gravity) stay the tier asked. Exact as a level 23% ->
  26% (insane 63%, harder 83% within one). **Easy / normal still +3 / +2**: spider, swing, ufo, robot, ball and the ship
  types score Harder or above already at numeric tier 0, so calibration has nothing lower to pick. Next generator work:
  wider windows and more room at the bottom of those types (g088 stays open for that).
- **Performance**: orb skip solves capped (PERF.md "The orb skip solves capped"): robot 113 s -> 6 s a piece.
- **Gate portals** (g091): lib/planreplay.js `cells` no longer stretches a gravity run into one tall portal; one plain
  portal at the row the plan crosses (or one scaled up to 1.3x for short runs), as typebuild does.

### Lego doors (2026-12-04, same harness, 48 runs)

Evgeni, with a sketch of two boxes whose doorways sit at one height: "how are we not just 'connecting' two sections like
legos". lib/combo.js: each section is made with `entry` at the row the section before leaves at (`door` / `aim`, learning each
type's entry offset), a GROUND box that still comes in lower is raised (`raise`, up to 6 rows; flying boxes are not: raised
ship / ufo / wave pieces died in their own plan, the band follows the portal), plain lead-in / tail columns are cut down to 3 /
2 columns around the first / last press (`trim`, only where the plan rolls level), and earlier ground boxes are raised to a
higher next door (`level`). lib/scenejoin.js: a ground exit in the air starts the join floor at the row it lands on, a
flying exit over the next floor has no ramp, a roof the player leaves climbs away without setting the join's length, and the
beat's 7 extra columns only go into joins of 7+ columns. `layoutstats.js --doors off` = the old way.

| | before doors | with doors |
|---|---|---|
| joins over 1.4 s with no click | 31 of 90 | 6 of 90 |
| median no-click time across a join | 1.26 s | 0.95 s |
| join columns (median) | 5 | 3 |
| runs that clear | 45 of 48 | 45 of 48 |
| join fixes needed | 18 | 3 |
| sections dying in their own plan | 0 | 0 |
| needs.js floating / portalflat | 117 / 76 | 81 / 42 |
| tier exact as a level | 26% | 28% |

Skippable presses (27 in 45 runs) are inside the sections, not at the joins (26 of 27): the generators' unforced presses,
to close with blockers (the one post-pass Evgeni allows). Tables: /mnt/project-files/layoutstats/summary_doors.md.

### Skippable presses (2026-12-04, same harness, 48 runs)

`node tools/unforced.js local/ls_after5/results.jsonl` made each section with a skippable press again and asked forceAll
why it stayed: 25 of 26 had no spot for a blocker ("nocand": the run without the press moved under 1.4 rows inside the
piece), 18 of them in the last 5 columns (a press the next piece absorbs). sectiongen forceAll now (1) tries a blocker
where the run without it goes 1+ row off, then (2) TAKES OUT a click that changes nothing -- only when the plan clears in
full without it AND the piece still leaves as it did (last 1.5 columns within half a row: a spider / ufo whose last flip
went came out on the other surface and the next join died; `r.unforcedDropped`).

| | doors | + blockers |
|---|---|---|
| skippable presses | 27 in 45 runs | 16 in 45 runs |
| unforced presses per mode (ship / ufo / robot / spider / wave) | 7 / 4 / 3 / 2 / 2% | 3 / 0 / 0 / 0 / 0% |
| runs that clear | 45 of 48 | 45 of 48 (the same 3) |
| clicks in all sections | 1693 | 1679 |

Left: cube / cube-ud / ball presses (not in FORCE_ALL) and ship holds gencheck still finds. Tables:
/mnt/project-files/layoutstats/summary_blockers.md.

### Gravity planned in the flight (2026-12-04, same harness, 48 runs)

Evgeni: "everything should be planned ... only blockers make sense in post". sectiongen's gravPairs put G / N walls into a
finished ship / wave piece and kept them only where it still cleared; it is now off (opts.gravPost brings it back). GEN.fly
plans its pairs: flyPlan picks each pair's span before the flight (o.gravRate = GRAV_RATE by tier, as pairs), flies it upside
down (shipStepG: a hold dives, vy halved at each portal), and the corridor and the walls are built round that path. The wave
keeps its own planned pair (wavePlan), extreme only. `opts.knobTier`: the tier asked, by name, when the caller passes a
calibrated number (layoutstats, typebuild): a calibrated ship at harder is numeric tier 0 and had had no gravity at all.

| | blockers | + planned gravity |
|---|---|---|
| fly ship pieces with a gravity pair (harder / insane / extreme) | 0 / 0 / 0 | 1 / 2 / 1 pairs (all of them) |
| sections dying in their own plan | 0 | 0 |
| runs that clear | 45 of 48 | 46 of 48 |
| skippable presses | 16 | 16 |
| gravity portals / section (harder / insane / extreme) | 0.5 / 0.7 / 0.6 | 0.6 / 0.9 / 0.7 |

flyPlan on 12 seeds a tier: pairs normal 2, hard 3, harder 11, insane 13, extreme 18; every plan clears.
Tables: /mnt/project-files/layoutstats/summary_gravity.md.

**The bar-corridor ship and the ufo plan theirs too** (2026-12-04, round 3). One span picker for all three (sectiongen
`gravSpans` / `gravAt`). groundsPlan (my-mwz1s7po): each wall moved to the nearest flat column (a wall on a slope leaves the
slope cell's open half without a portal), the rides flown upside down inside a span (a hold dives; "a ride reaches its
side" and the climb / drop needs read the gravity), no spike within 2 columns of a wall, the spikes still against the
replayed path. flappyUp (the ufo): the flight upside down inside a span (a tap pushes down, it falls up), its targets 3
rows under the band's roof (no ride on the bare roof), no floor rests in it, the poles fitted round that path and kept out
of the wall columns, the G / N walls a whole open column; the skip-a-tap test steps the same gravity. The reversed ufo
(a whole piece upside down behind a G) now keeps its planned pairs, mirrored (G <-> N). The three types are in
GRAV_PLANNED; gravPairs stays off.

| 12 seeds a tier, 72 columns | normal | hard | harder | insane | extreme |
|---|---|---|---|---|---|
| bar-corridor ship: pieces with a pair / pairs | 3 / 3 | 5 / 5 | 9 / 9 | 12 / 15 | 12 / 18 |
| ufo: pieces with a pair / pairs | 4 / 4 | 5 / 5 | 9 / 9 | 12 / 14 | 12 / 18 |
| plans that clear | 12 of 12 everywhere | | | | |

Layout stats, same harness (48 runs): gravity portals / section harder 0.6 -> 0.6, insane 0.9 -> 1.3, extreme 0.7 -> 1.1;
sections dying in their own plan 0; runs that clear 45 of 48 (was 46: insane run 5's new ship -> ball join dies; the
join, not the section, the same join that needed a fix before); skippable presses 16 (16). Tables:
/mnt/project-files/layoutstats/summary_gravity2.md.

### Tier targeting on the blend scale (2026-12-04 / 05, same harness, 48 runs)

**The study** (tools/flystudy.js, ship / bar ship / ufo against the mains' ship and ufo hardest 5 s; tables
/mnt/project-files/layoutstats/flystudy_before.md, flystudy_blend.md). Before: easy, normal and hard pieces were the same
piece (the calibration clamped them all to tier 0), and their flight room (free height round the player, median) stayed at
90-120 units at every tier, against 53 in the mains' insane ships and 30 in their demons. As a level every flown second is
charged, so a fly piece costing 0.007 a second already read Hard: the "as a level" scale asked flying pieces to stay easy
and the top tiers could not be reached.

**The scale** (Evgeni's pick): each tier aims at the geometric middle of its band as a whole level and the mains' hardest
5 s (`node tools/tiercalib.js fit --scale blend --write`, knowledge/tier_calib.json `scale: "blend"`). Ship / ufo now step
through the tiers (fly 0 / 0 / 0 / 0.25 / 0.58 / 1.39, ufo up to 1.54 at extreme; was 0.5-0.6 at the top). On the blend scale
50 of 144 sections land on the tier asked (was 42 before the refit); against the mains' hardest 5 s alone, 33.

**Three join bugs it brought out** (runs that clear fell 45 -> 41: the top tiers now make tighter pieces). All general:
- **Saw sizes were lost in a join.** The section checks (make.js through designthemes sampleOf) scale saws to the room
  they have (sawsClear / hazardsClear); lib/combo.js and the page drew from planreplay `cells`, which did not, so a joined
  run met full-size saws the piece was never checked with (extreme run 3: a reversed ufo, killed at col 19 by a 1706 checked
  at 0.68). The two passes now live in lib/planreplay.js, `cells` and `offs` run them, designthemes calls the same code.
  41 -> 43 of 48.
- **A planned tap on its window's edge** (harder run 2: a ball's last flip, +2 ticks dies). The joined run meets a column a
  tick or two apart from the check, and so does a player. sectiongen `centrePresses` (in make(), every cube / ball / robot /
  spider tap): a tap with under 3 ticks on a side moves to the middle of its window; `opts.centre === false` = off,
  `r.centred` = taps moved. Timing still comes from the structure (the knob); only where the plan presses inside it moves.
- **Raised ball / spider boxes** (extreme run 5): a lego door raised a ball box a row, but the ball's band roof stays where
  its portal puts it, so the run rode the roof a row lower than checked. Only cube and robot boxes are raised now (combo
  `door` and `level`); a ball / spider box is met by the join, as flying ones are.

After them: **46 of 48 runs clear** (was 45 before the calibration). Gravity portals / section easy 0.4, normal 0.4, hard 0.6,
harder 0.6, insane 1.1, extreme 1.1. Costs: skippable presses 24 in 46 runs (18 in 41), joins over 1.4 s with no click 15
of 92 (8 of 82; the ball / spider boxes not raised any more). Still open: easy run 3 (an old ship -> ball join) and extreme
run 4's ship, which flies open-loop holds: it arrives 0.2 rows lower from the join than from its check's run-up and the drift
grows until a saw (a ship plan that needs a ceiling touch to stay on its line; the plan should hold from a small entry
offset). Tables: /mnt/project-files/layoutstats/summary_blend_fixed.md.

### Entry sync, hold centring, ball bands, high joins (2026-12-05, same harness, 48 runs)

All general, in the generators and the joins (nothing patched after a build):
- **Flying entries synced to the plan** (lib/combo.js `syncEntry`): a flying piece's plan was checked from its own run-up, and
  the join delivered the player a little off that state (extreme ship drift). Now each flying section's first presses get
  one planned input in the join (a tap or hold from the last columns of the piece before) that brings the player within
  0.12 rows (and the run-up's vy) of the state the plan was checked from; the one that clears the whole run wins.
- **Hold edges centred** (sectiongen `centrePresses`, every mode): hold starts and ends with under 2 ticks on a side move to
  the middle of their window, taps as before (3 ticks).
- **Ball / spider bands covered** (sectiongen rides): a ball rolling on GD's invisible band roof or floor gets a block row
  drawn there (no naked roof), and ball / spider boxes are raised by a lego door again (the band moves with them).
- **High ground exits into flying pieces** (lib/scenejoin.js): a cube / robot leaving high now keeps its floor to the portal,
  descends under a roof into the flying piece, a second portal resets the band to the piece's own height, D tiles at a
  wave's start; reversed ufo pieces get a climbing lead-in.

Result: **47 of 48 runs clear** (was 46, best so far), skippable presses 22 in 47 runs (24 in 46), on the blend scale 52 of
144 sections on the tier asked (50). Joins over 1.4 s with no click 15 of 94 (9 of 88 before the high-exit fix, which adds
descent columns): still open, with the easy end (easy asks land at hard-harder on the blend scale: 6 of 24 exact) and the
Hellgate thread's g092-g097. Tables: /mnt/project-files/layoutstats/summary_sync.md.

### Lazy slides closed in the generator (2026-12-05, same harness, 48 runs; g094)

The Hellgate 1:30 build (GDLM 110) let a held or let-go ship skip 3-4 presses four times: typebuild blocked slides only on a
solved seed, the layout lab and layoutstats never. sectiongen `closeSlides` (in make(), every ship / wave / ufo / swing piece):
the plan replayed, tools/slides.js holds / lets go from each input, a slide that lives through 3+ planned presses gets a
blocker where it runs off the route (blockSlide, moved from typebuild: a spike on a block, by tier SLIDE_OFF from the route,
never on a ship's cliff edge; where a ship has no such cell, a small saw floating in the slide's way), kept while the plan
clears and the slides skip fewer presses. Pieces: fly hard 22 -> 9 presses skippable by a slide, my-mwz1s7po hard 4 -> 0, wave
hard 4 -> 0. Layout stats: slides 11 -> 4, clears 47 / 48, skippable presses 22, blend exact 52 / 144 (all unchanged).
Left: a ship that dips 2 rows between small bumps at hard (the blocker would sit closer than the tier's wall margin).
g096 (cube-ud -> ship "no gravity reset") was a judge false alarm: the cube-ud piece's planned G .. N pair closes inside it.

### The easy end: why easy asks land hard (2026-12-05, open, the next generator work)

On the blend scale an easy ask lands on easy 6 of 24 times (normal 41%). The calibration cannot help: it already asks
these types at their lowest setting (tier 0, knowledge/tier_calib.json), and there they are harder than easy (blend middle
0.35, normal 0.78, hard 1.12, harder 2.5; v2 cost a second x 85, 72 columns, 3 seeds each):

| type | tier 0 | with the pace knob 0.75 | 0.55 |
|---|---|---|---|
| robot (my-mwzejbmf) | 2.4 / 3.6 / 0.7 | same (does not read the pace) | same |
| spider (my-mwz7nxue) | 2.8 / 1.3 / 2.1 | 1.8 / 0.8 / 1.7 | 1.4 / 0.4 / 1.3 |
| swing (my-mwz1890c) | 2.4 / 2.3 / 2.4 | 2.3 / 2.2 / 2.3 | 2.2 / 2.2 / 2.3 |
| ball | 1.3 / 1.1 / 1.6 | 1.1 / 0.7 / 1.6 | 0.5 / 1.6 / 1.2 |
| ufo (flappy) | 0.9 / 1.2 / 6.5 | 0.8 / 1.2 / 1.0 | 1.8 / 3.5 / 1.4 |
| ship (fly) | 0.7 / 1.3 / 0.6 | 1.0 / 0.3 / 1.1 | 0.4 / 2.0 / 0.4 |

Fewer presses (the style pace, `paceMul`) brings only the spider down. The cost at the bottom is timing, not density:
the robot's and swing's windows are as tight at tier 0 as higher up, and ufo / ship seeds vary 2-10x. So the work is an
easy floor per generator (wider windows and more room under tier 0: the timing knob's WINDOW_MS for easy on every type,
the robot's hold lengths, the swing's flip spacing), then a tiercalib sweep that goes below 0. layoutstats `section` now
passes `o.paceMul` through for such sweeps.

**The easy floor, round 1 (2026-12-05).** A numeric tier under 0 (to -1) is now the tier-0 piece with more room (up to 2 rows,
never past H - 4 so 4 rows of the band stay wall) and a calmer pace (down to 0.55x presses); sectiongen ctx `under`.
tiercalib's grid runs -1 .. 1.6 (`sweep --d -1,-0.5` sweeps only those; a grid point with no rows keeps the committed score),
and a point under 0 counts only while it is 15% easier than the one above it. Swept 64 sections, no deaths:

| type | tier 0 | best under 0 | easy asks now at |
|---|---|---|---|
| ufo (flappy) | 1.21 | 0.88 (-0.5) | -0.5 |
| spider (my-mwz7nxue) | 2.83 | 1.66 (-0.5) | -0.5 |
| closecube (and :ud) | 0.82 | 0.53 (-1) | -1 |
| swing, ball, robot, ship, staircase | -- | not 15% easier | 0 |

Not moved, so still open: robot (reads neither knob), swing (more room breaks its plan: a 6-row tube in its 10-row band
fails every seed and the shape-first fallback came out -- the first sweep's "Harder -> Easy" was that fallback; the tube now
stops at 5), ball (noisy, ~10% easier), ship (wider bands give longer, harder legs). Each needs its own easy timing:
wider windows (WINDOW_MS for easy on every type), the robot's hold lengths, the swing's flip spacing.
Found on the way: `roomAdd` was not in make()'s option list, so typebuild's flyRoom (TowerOfSkill's wider corridors) never
reached the generators; it does now.
Layout stats after it (ls12, 48 runs, local/layoutstats_ls12/): blend scale exact 57 of 144 (was 52), easy asks exact 10 of 24
(41%, within one 54%); 47 of 48 runs clear (same), skippable presses 21 (was 22), joins over 1.4 s 13 of 94 (was 15). Easy asks
still land Hard / Harder 10 times: the robot, swing and ball above.

### Snapshot 2026-12-08 (main 183e8c6, after PR 608; same harness, 48 runs, plus a 140 bpm run)

Evgeni: "new stats about the generators: how difficulties match, generation time, cps and matching to beats". layoutstats now
also writes each section's generation time (`genMs`), its planned presses against a half-beat grid (`beats`: onHalf / onBeat,
35 ms; chance 33% / 17%) and a blend-scale table; `--bpm B` makes the pieces with a tempo as a song-built level does.
Tables: knowledge/layoutstats/2026-12-08.md.

| | ls12 (12-05) | no tempo | 140 bpm |
|---|---|---|---|
| blend exact (sections) | 57 / 144 | 52 / 144 | 50 / 138 |
| easy asks exact (blend) | 10 / 24 | 7 / 24 | 6 / 22 |
| runs that clear | 47 / 48 | 46 / 48 | 45 / 48 |
| skippable presses | 21 | 23 | 24 |
| joins over 1.4 s no click | 13 / 94 | 13 / 92 | 12 / 85 |
| slides (needs.js) | 4 | 4 | 7 |
| floating spikes (needs.js) | - | 76 | 167 |
| sections whose plan dies / no plan | 0 | 0 | 6 (all swing, g134) |

The blend label here is computed in layoutstats (nearest blend target in log); ls12's was by hand, so a few sections may sit
differently. Generation time a piece (sectiongen.make, 72 columns): median 2.6 s, p90 10 s, max 20 s; slowest robot / ufo
(median 6.8 s), cube-ud 5.2 s, spider 0.9 s. Inputs a second (median) 1.9 easy .. 2.45 extreme (p90 3.4 .. 6.8): the tier
barely moves the median, the mode does (wave 4.6, ufo 4.0, swing 4.9, robot 1.15). With 140 bpm 66-82% of presses land on a
half beat per tier (ship 86%, ball 91%, wave 97%, swing 97%, robot 73%, cube 53%, spider 25% = chance: g135). Prejumps
(tools/genprejump.js, 22 types x normal / hard, 6 seeds): 9 presses in 132 pieces (my-mwz8kaem hard 3, ball hard 2, stair
path hard 1 each gravity, my-mwz2haf0 1 per tier).

## Each fix: seeds thrown and time, before / after

One row per typebuild build from the reject log (`node tools/genstats.js --write`), with the generator commits that landed
between builds in italics: a fix's effect is the rows before vs after it. Thrown = every seed scored but the kept one;
fail = seeds whose plan died. Minutes per section from the log's timestamps (other jobs on the PC count in it).

<!-- STATS -->
| build | start (UTC) | sections | seeds / section | thrown | fail (no plan) | min / section | top reasons (share of seeds) |
|---|---|---|---|---|---|---|---|
| GDLM 80t patch test | 12-01 00:52 | 6 | 284.5 | 100% | 0% | 16.4 | empty ends 96%, low cps 79%, too easy 45% |
| *fix landed: 18f13a36 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: 88f95576 Generator issue log: play-test issues + every seed thrown, re* | | | | | | | |
| *fix landed: c9ec106e TowerOfSkill v21: hard dead-time limits, shorter doors with a* | | | | | | | |
| *fix landed: b5cadba7 Timing knob moves only spikes and saws; offgrid check (#374)* | | | | | | | |
| *fix landed: a247bb94 TowerOfSkill v20: harder, longer, denser (3 floors, 12 bars, * | | | | | | | |
| *fix landed: 358fa0df typebuild: count patched blocks per build, reroll a patched s* | | | | | | | |
| GDLM 44 hellgate short | 12-01 02:21 | 6 | 257 | 100% | 0% | 69.6 | empty ends 98%, low cps 71%, sparse 33% |
| tower floor 1 | 12-01 02:21 | 3 | 92 | 99% | 0% | 24.7 | low cps 100%, sparse 99%, empty ends 91% |
| tower floor 2 | 12-01 02:27 | 3 | 140 | 99% | 0% | 19.8 | empty ends 90%, too easy 69%, low cps 66% |
| tower floor 3 | 12-01 02:47 | 4 | 66 | 98% | 0% | 5.4 | too easy 100%, low cps 86%, empty ends 65% |
| *fix landed: 8f87a358 Merge main; genissues: unique ids (renumber the colliding g01* | | | | | | | |
| *fix landed: a176f325 Ship corridors: no spike on a cliff edge or by a slope (floor* | | | | | | | |
| *fix landed: 2d221e1c TowerOfSkill v22: wider ship / wave corridors, safe door resp* | | | | | | | |
| *fix landed: 4aeedaef Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: eece381d Ship / wave corridors by tier: +2 rows up to harder, +1 insan* | | | | | | | |
| *fix landed: 0b2b4eab ThroughHell v5.16: one mode per section, 2% ending with the s* | | | | | | | |
| tower floor 1 | 12-01 03:07 | 3 | 198 | 99% | 0% | 17.9 | low cps 100%, sparse 100%, empty ends 90% |
| *fix landed: c24ec2c8 Empty section ends: the cube / robot tail jump fires (window * | | | | | | | |
| tower floor 2 | 12-01 03:11 | 4 | 121.5 | 99% | 0% | 14.6 | too easy 99%, empty ends 78%, low cps 72% |
| *fix landed: 6e56ad6f Empty ends, flying modes: blockers may force inputs up to 2 c* | | | | | | | |
| *fix landed: f0933294 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: 4cba4055 Ship corridors: the grounds ship type takes the corridor rule* | | | | | | | |
| *fix landed: 590f08bc typebuild --section: rebuild only the named sections (#381)* | | | | | | | |
| tower floor 3 | 12-01 03:30 | 4 | 72 | 99% | 0% | 5.1 | low cps 90%, too easy 85%, empty ends 74% |
| *fix landed: e70773b0 Merge remote-tracking branch 'origin/main' into claude/projec* | | | | | | | |
| *fix landed: b306b3a4 ThroughHell v5.18: ship regenerated, portals sealed, no plain* | | | | | | | |
| *fix landed: 9c1fb084 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: cc44fae8 Dead time planned, not left over: the passes that drop unforc* | | | | | | | |
| *fix landed: 084dd26e TowerOfSkill v23: floor 2 rebuilt, portal-skip check, Obj col* | | | | | | | |
| *fix landed: 9b82c1d2 Ship corridors +1 row below extreme (was +2 up to harder): Ev* | | | | | | | |
| *fix landed: 5783b93c Wave corridors widen less than the ship: +1 row up to harder,* | | | | | | | |
| tower floor 1 | 12-01 03:46 | 3 | 54 | 98% | 1% | 4.2 | low cps 99%, sparse 99%, too easy 85% |
| tower floor 2 | 12-01 03:50 | 3 | 46 | 98% | 0% | 2.6 | too easy 100%, low cps 80%, sparse 58% |
<!-- /STATS -->

## Right the first time (2026-12-02)

Evgeni (2026-12-01): "generating something good ... without just generating tons and throwing". `node tools/genfirst.js
[type ...] [--tiers ...] [--seeds 6]` makes each type x tier x seed as typebuild makes a candidate, checks it the way typebuild
does, and scores it on the terms typebuild throws seeds for (sparse, low cps, empty end / start, too easy) plus gencheck's
unforced share. "First try" = none of them: the seed typebuild would keep as it comes. Rows stream to its --jsonl.

What moved into sectiongen (each a rule built into the piece, none a fix after it):
- **Plan to the exit** (empty ends): ball (`rollers`) and spider plan one more move when the last kept press leaves more than
  0.45 s; every other non-cube type gets a TAIL FILL in make(): one more input 2.4-4.6 columns from the end, kept only when a
  hazard (forceInput) makes it needed -- a player who skips it dies.
- **Every planned click is forced** (`forceAll`, ship / wave / ufo / spider / robot): an input whose plan still clears without
  it gets a spike (floor / roof) or a small saw (in the air) on the path the skipping player takes, 1.4+ rows off the real path,
  kept only when the real plan clears and the lazy one dies.
- **Bar ship `my-mwz1s7po` busy enough** (`shipBusy`): dips (a switch and a switch back) go into its longest waits until it
  reaches SHIP_PPS for the tier, each dip forced by forceInput. ~5 s more a ship piece.
- **No landing skips inside the section** (`closeLandings`, stair path, staircase, opencube, my-mwz2haf0, entrance): landings
  tools/landskip.js finds from early / late presses get a spike on that block when the plan still clears. Left: SKIPs at the
  check level's exit join (x >= the piece's end), not in the section.
- **Robot seam in**: an asked-for way in (`o.entry`, typebuild's matched seams) now reaches H-5 (was H-7, so a robot after a
  high exit came in 3+ rows off: 272 of the 280 "seam in" rows in rejects.jsonl). Random ways in as before.

normal / hard / insane x 6 seeds, 64 columns, first-try share (and the term that moved):

| type | before | after | what moved |
|---|---|---|---|
| wave | 0% | 28% | empty end 83% -> 17% |
| my-mwz1637w (stair path) | 0% | 28% | empty end 83% -> 17%; landings closed |
| my-mwz1890c (swing) | 22% | 44% | empty end 39% -> 0 |
| my-mwz7nxue (spider) | 17% | 39% | empty end 56% -> 17% |
| my-mwz8kaem (ball) | 17% | 28% | empty end 67% -> 11% |
| ball | 11% | 22% | empty end 72% -> 17% |
| flappy (ufo) | 11% | 17% | empty end 33% -> 0 |
| fly (ship) | 17% | 17% | unforced (fake cps) 39% -> 0; low cps left |
| my-mwz1s7po (bar ship) | 0% | 0% | 0.81 -> 1.3 presses/s, sparse 67% -> 11%; low cps left |
| my-mwz2haf0 | 0% | 0% | empty end 33% -> 11%; empty start left |
| my-mwzejbmf (robot) | 44% | 44% | seam in (asked way in honoured) |
| entrance / opencube / closecube / staircase | 0 / 33 / 11 / 11% | same | not touched |
| **all 270 pieces** | **13%** | **21%** | **empty end 39% -> 13%** |

Left, not generator bugs, to settle with Evgeni:
- **too easy** (2+ tiers under the one asked) hits 30-70% of most types. Part of it is TYPE_EASE in sectiongen, which builds some
  types a tier easier on purpose (fast flying modes, extreme ships) while typebuild throws seeds for exactly that. One of the
  two should give.
- **low cps** for ships: CPS_FLOOR (hard 1.5, insane 1.9) is above what the ship types reach (1.3) and above the official ships'
  pace he called "ok"; a ship floor of its own is likely right.
- Cube types (entrance, opencube, closecube, staircase, my-mwz2haf0) are unchanged here: their "empty start" is the entry
  platform's run-up and their empty ends need flat room for the last jump (edgeFill).

### As hard as it was asked, in every mode (2026-12-24)

7 types (click by click cube, ball, spider, robot; smooth ship, smooth swing, motif wave), easy / hard / insane, 4 seeds each, 64 columns, the same measure
on the code before and after: **too easy or too hard 37 of 84 -> 17; right on the first try 19 -> 29.**

| first try of 12 | before | now | what is left |
|---|---|---|---|
| stepball | 3 | 7 | too hard 3, empty end 3 |
| smoothswing | 7 | 12 | |
| smoothship | 1 | 3 | too few inputs a second 8 |
| stepcube, steprobot, stepspider | 5, 2, 1 | 4, 2, 1 | cube and robot start empty (3 each), the robot too few clicks (7), the spider ends empty (11) |
| motifwave | 0 | 0 | the way out is over 0.5 s in all 12; none too easy any more (was 4) |

What was wrong, each fixed where it is made:
- **The builder scored a 6 second part like a whole level.** v2 adds up over time, so a short part always read too easy, and typebuild threw good seeds and
  kept hard ones. Now the score a second is held against the tier's (`layoutstats.js tierOff`), too easy and too hard alike; at easy nothing is too easy.
- **The candidate check read ground parts 2-5 times too hard**: its quick windows keep the later inputs fixed. `layoutcheck.js` measures them as a
  player has them for cube / ball / robot / spider (55-190 ms a check).
- **Every tier flew the same corridor.** Ship, swing and wave walls opened step by step until a hand could fly them, which was the first step at
  every tier. Now each width is priced and the nearest to the tier's cost wins (`flyphrases.js priced`, `targetCost`).
- **Blocks hung over an orb's throw.** The top of a slow throw was read as a ride along the band's roof and got two blocks, so the tap went from
  279 to 100 ms: easy balls three times too hard (`sectiongen.js ridesOf`). Blockers and gap hazards no longer cut a click under its tier's window.
- **An easy ball or spider ended with 2-3 s of nothing**: the next click fell past the last place for one. It comes late instead (`stepgen.js lastX`).
- `tools/genfirst.js` itself made step pieces at 1x speed whatever the tier; it uses the tier's speed now.

One whole level with it (GDLM 130's brief from nothing, 7.1 min): it clears, and `tools/secbalance.js` finds 0 of 4 parts out of balance (1 before); its swing,
asked at normal, costs .006 a second, before .014. An easy wave's candidates still read 2.4-3.2 x their target in the quick check, on that level's own
measure they are level with the other parts.

Open: the wave's and the spider's empty ends (closed the same day, next section), the robot's click rate, easy ball / spider still ~2.5 x a very low target. Test: `node tests/tierfit.js`.

### Waves and spiders busy to their end (2026-12-24, g274)

Seconds from the last input to the end of a piece, 64 columns:

| | before | now |
|---|---|---|
| motifwave (3 tiers x 6 seeds) | 0.66-0.79 in all 18 | 0.26-0.31 in all 18 |
| stepspider (4 tiers x 6 seeds) | 0.42-1.59, median ~0.9 | 0.25-0.53 in 21 of 24, else 1.0-1.1 |

- **Wave**: the flight always dived to the band's lowest row and slid out along it. It now taps once more and lands on whatever row is nearest
  (`wavemotif.js TAP`). That long dive had been hiding something: most flights kept to 4 of their 10 rows, and only the dive used the rest. A climb the
  roof cuts now keeps its half beats, and a try that uses under 5 rows is marked down: 4.1-4.2 rows in 5 of 8 seeds, now 5-7.4 in 7 of 8.
- **A piece checked alone** (`layoutcheck.js`, `planreplay.js`) runs out over the same D tiles as in the level (`scenejoin.js flat, armed`): a wave
  leaving on a raised floor died there in the check and nowhere else.
- **Spider**: it has to leave upright, so its last click is a flip back, and the pace seldom put one there. Its last clicks are now counted from the end
  (`stepgen.js endPace`; the last two are always a sweep there and back). The ball came out worse with the same rule and keeps its own pace.

Open: three hard / insane spiders where no sweep fits near the end; balls still end on 0.5-1.2 s in about 8 of 24.

### The ship's jump at its end, more holds by tier, clicks per mode (2026-12-24, g275-g277)

- **1 ship part in 12 came out five times too hard (g275).** A smooth ship that is zoomed out went back to zoom 1 in its last column
  with a camera offset of 0 beside it. GD takes a flying band again at such an offset (knowledge/camera_gd.md), at 10 rows, while he is
  still flying in a taller one: he was thrown 60-100 units in one tick. The smooth swing had it too (35 units, seed 3). Now only the
  zoom trigger goes back. tests/smoothship.js: no tick moves the player 15 units.
- **The ship was flown the same from Easy to Insane (g276).** Its climbs and dives get shorter with the tier now. On the beat, 8 parts a
  tier (tools/flybench.js): Hard 1.04 -> 1.43 presses a second, Insane 1.17 -> 1.56, Normal 1.17 -> 1.18; the ships of newer popular
  levels take 1.56. The flight still covers 4.9 rows at Hard (6.8 before, real ships 4.5); a steeper setting halved the climbs.
- **How many clicks a part needs: one table by mode, tools/partpace.js,** read by typebuild and genfirst (three copies before).
  Every ship at Hard and Insane was called too calm whatever it did, because a ship's press is a hold and a release.
- **tools/genfirst.js asks as a build asks** (orbs, blockers, quick flips, the measured tier, the speed: `layoutstats.genOpts`), so its
  tables are not comparable with the ones above. Asked bare, cubes and robots had looked four times too easy; on the build's own path
  (tools/stepasked.js, 5 seeds, got / asked): robot Normal 1.00, Hard 1.20, Insane .70; spider 1.33, 1.22, .93; ball 1.31, 1.22, 1.15;
  cube Hard .93, Insane .69.
- **Balls busy to their end, and no freak orb (same day, g277).** Easy and Normal balls ended with .6-2.2 s of nothing, because a ball must
  leave upright and the last flip there and back had no planned place. They now use the spider's plan (tools/stepgen.js `endPace`) with
  room for the ball's own flight. Seconds after the last click, median of 6: Easy 1.4 -> .73, Normal 1.1 -> .52, Hard .83 -> .49.
  2 of 6 Easy and Normal balls were 5-11 times too hard: one green orb in the middle of a sweep with a 71 ms window (an orb there
  keeps half the tier's window). Below Hard that orb must now keep all of it, or another move is taken; yellow and blue orbs stay as they
  were. Worst Easy ball 10.2 -> 3.8 times what was asked, worst Normal 4.9 -> 2.1. In tests/tierfit.js. Some Easy ends are still 1.2-1.4 s.
- **Easy and Normal cubes and robots as hard as asked (g277, follow-up).** Got / asked: Normal cube .49 -> 1.15 (8 seeds), Easy cube .34 -> .54,
  Easy robot .62 -> .87, Normal robot .56 -> .74 (12 seeds). One press decides such a part, so the generator now makes sure there is one of the
  tier's own size (a hazard at a jump or an orb with the tier's window, measured as a player has it, the press before free to move) and never one
  below a floor: 96 ms at Normal, 142 ms in Easy cubes, 183 ms in Easy robots. For a robot take-off that window is min(200, early + 57) + late ms.
  tests/tierfit.js holds it (average of 5 seeds). Hard robots come out the same as before.
- **Left as it is:** Easy balls about twice what is asked (more clicks, no single bad one), Easy cubes about half (too easy is the harmless side).

## Robot free clicks: what was measured (2026-12-03, handoff)

`node tools/freeclicks.js my-mwzejbmf my-mwz2haf0 --tiers normal,harder,insane` (3 seeds, 48 cols): robot platforms free
72% / 81% / 77% of clicks, orb gameplay 39% / 55% / 52%. In the robot the free side is the PRESS's early side: lib/difficulty.js
measures an early press as pressed sooner and released as planned (held longer), and that survives the full 200 ms search on
every take-off (window 233 ms = 48 early + 7 late ticks). make()'s free-click pass (`(opts.free) === "tight"`) skips the
robot (holds are arrays); letting it in with that early shift found no hazard spot that kills it (its spots sit at the
landing, and an early take-off with a longer hover lands about where the plan does). robotPlan's low roof (`robotRoof`,
spikes over the head before each take-off) is the right tool but does not take on these pieces: debug why a roof spike 1-2
columns before the take-off breaks the plan (robotPlan, "A LOW ROOF BEFORE EACH TAKE-OFF"). Next: rebuild the robot
presses-first with the take-off platform ending at the press (+ the tier's late margin) and a roof starting the tier's early
margin before it, so both sides are bounded by construction.

## Evgeni's rating per section type (snapshot, re-rate after each round)

Not a gameplay rule: where each generator stands on the date. Re-ask him after each fix round and add a row.

| date | stair path | ball | spider | ship | ufo | robot | wave | swing |
|---|---|---|---|---|---|---|---|---|
| 2026-12-01 | strong | strong | strong | ok, too hard | random: sometimes hard, sometimes easy | too easy, sometimes two ways | ok | a bit hard (maybe fixed), playable |
| 2026-12-01 03:10, after the wider corridors + no cliff-edge spikes (tower v22) | | | | "back to not extreme" | | | | |
| 2026-12-01 03:31 | | | | | | | "a bit too easy" (wave widened like the ship; now +1 row to harder, +0 from insane: harder 5 -> 4 rows, insane 4 -> 3) | |
| 2026-12-01 03:31 | | | | "a bit too easy" too: +1 row below extreme (was +2 to harder): harder 6.3 -> 5.3 rows, insane 4 / 4.3 as before; edges and wall margin kept | | | | |

Plan from it (2026-12-01, in order): (1) click plan to the exit (empty section ends); (2) robot: one forced route (second
ways blocked) and harder; (3) ufo: a tighter difficulty spread between seeds at one tier; (4) ship re-measured after the
wider corridors and the no-edge-spike rule; (5) swing checked against the tier windows; (6) re-rate. Stair path, ball and
spider are the reference: their numbers (gencps, gencheck, genscore) are what the others are moved toward.

## Notes on the data

- 2026-12-01: the first 1707 seed rows are mostly repeated builds of the short Hellgate (the patch-count test builds), so its
  types (closecube, ball, staircase, the two board stair paths) dominate. Empty ends and low cps are the same problem seen
  twice: the cube types end ~1 s before their edge, and the play-test family "empty transitions" (g006) is that too.
- 2026-12-01, why each type is thrown (short Hellgate copy, one cold build, 65-94 seeds a section across its passes):
  - Ship `my-mwz1s7po`:
    - 78 of 94 seeds SPARSE (0.7-0.87 presses/s), and every one has empty ends (1.7 s).
    - Cause: each ride waits up to 3 columns to touch its side of a corridor widened by tier, so a ride is ~7 columns and a
      60-column piece plans only 4-5 presses.
    - Waiting 1 column gives 1.04 presses/s on every seed. But gencheck's unforced share goes 33% -> 83%: the extra
      switches are not forced (fake cps). Not kept.
    - Next: a spike forcing each mid-corridor switch, then the shorter wait. Done 2026-12-02 (`shipBusy` + `forceInput`,
      "Right the first time" above): 0.81 -> 1.3 presses/s, unforced 0.13.
  - Robot `my-mwzejbmf`: every seed has empty ends (1.8 s) and seam in (comes in 3+ rows off). 46 of 66 are tight. Its
    "drops" were mostly read before tools/dropread.js stopped counting gravity turns.
  - Spider `my-mwz7nxue`: every seed has empty ends (1.3 s); 49 of 67 have dead ends.
  - Stair path `my-mwz1637w`: its "drops" (60 of 65) were gravity-portal turns misread as walk-offs, fixed in dropread.
    Left: unplanned landings (28 of 65), from an early first press off the entry platform. Closed inside the section since
    2026-12-02 (`closeLandings`).
  - Empty ends is the one term every type shares. The edge fill covers cube and robot only (sectiongen `edgeFill`); the
    flying and spider ends are next. Done 2026-12-02 (plan to the exit + tail fill; robot seam in too).

## GDLM 110 v3 leftovers (2026-12-05, g115-g119)

Found on the pure v3 build (route in /mnt/project-files/handoff/gdlm110/, `tools/slides.js <lvl> --route <r.json> --paths`).
- **Ball on air, 16-22 s (g115, his 21.68 s "platform there? cant see"):** `tools/bandfloor.js` AIR, band 30-270. typebuild
  `bandPortalY` found the next section's open run from the first EMPTY cell, so the ground spikes in row 0 started the run at
  row 1 and the ball's band floor went a block over them; the hold / let-go "edge" slide rode the spikes' tips past 9 presses.
  Fixed: hazards count as open for the band's run (`runsOf(map, c, hazOpen)`), so the portal moves down to put the floor on
  the ground under the spikes.
- **Ship / ufo slides (g116):** the pieces showed none, the level showed 4. sectiongen `closeSlides` looked only from the plan's
  own presses, and the passes after it (saws swapped, ride cover, head trim, press centring) could reopen one. Now
  `tools/slides.js` takes `every` (a hold / let-go from every 0.1 s of the plan, not only its inputs), `closeSlides` runs again
  as the piece's last step, keeps rounds that move a slide without ending it (the next blocker gets the moved one; the best
  state wins), up to 8 rounds. Pieces with a slide left, 8 seeds x 100 columns: flappy normal 6 -> 0, flappy hard 5 -> 0,
  my-mwz1s7po hard 4 -> 1; cost ~+0.2 s a ufo piece.
- **Fixed: robot timings (g117, his 84.33 s "looks impossibe"):** two causes. (1) The timing knob's player-window guard
  (tuneRounds: a press the knob made worse for a player is left untuned) only ran on pieces of taps, so it never guarded robot
  holds: the knob alone took robot normal's tightest press from 83 to 42 ms. It runs on every piece now. (2) The generator's
  own blockers (a lip spike, a hanging cap spike, a small pillar or roof block) boxed one take-off in each piece to 40-100 ms.
  New `tightPass` (sectiongen, after the knob): a press under 0.6 x the piece's median and 0.75 x the tier's target (winspread's
  rule) is pressed just past each edge, and the hazard that kills there is moved off that run, or a small free block (<= 4
  cells, never under the plan) is taken out, kept only when the plan clears, no press becomes skippable and no other press
  gets tighter. The robot's cap and roof now leave half the tier's target (`targetMsOf`) instead of fixed 110 -> 45 ms.
  my-mwzejbmf normal, 6 seeds x 100 columns: outliers 16 -> 2 of 66, tightest per piece (median) 42 -> 175 ms. Other types,
  4 seeds normal + hard: opencube 4 -> 1, spider 1 -> 0, ball / my-mwz8kaem 0 -> 0.
- **Fixed: no hazard near the route at a section's end (g118, his 64.17 s / 74.40 s):** new check `tools/hazgap.js`
  (along the planned path, seconds with no spike / saw within 2.5 blocks: HEAD / TAIL over 0.6 s, GAP inside over 1.2 s) and
  sectiongen `hazGaps`: each such stretch gets a spike on a floor / roof 2-3 rows off the path, or a small saw in the air, kept
  when the plan clears (the plan itself unchanged), before the last slide check. 8 types x 4 seeds, normal: flagged pieces
  25 -> 7 (flappy 4 -> 0, ship 3 -> 1, wave 8 -> 5: its calm entry, spider 3 -> 1); gencheck flappy / wave unchanged.
  Not done: the join's own columns after a piece (tools/joinparts.js measures them).
- **Fixed: spider free press beside harder ones (g119, his 46.32 s):** judge free press 45.1 s, 304 ms vs median 163 -- the
  spider section's FIRST tap. It sat 0.4 column past the spot where the spider lands from the join, with the ceiling it flips to
  starting before that landing, so a press held anywhere through the fall flipped on landing and lived (313-404 ms on every
  harder seed). The spider generator now puts the first tap half a window and 0.6 column past the landing, so the ceiling
  starts after it and a held press flips into the band's spikes: first-tap windows 188-329 ms on 6 harder seeds (0.4 column
  gave 92 ms on 3 of 6). tools/winspread.js now also counts free presses by the judge's rule (>= 380 ms or over 1.8 x the
  piece median): spider hard + harder 6 -> 3 of 151 presses. loosePass also closes a press loose next to its own piece
  (over 1.5 x the piece median) and tries its moves as a press held to its moment, as a player does; on these seeds it
  found nothing more to close.

## GDLM 110 v4 leftovers (2026-12-06, g120-g122)

Checked on a test build of 110's cube-ud / ball / ufo / ship sections (`briefs/t4_jointest.types.json`, not committed; any
4-section brief works) with `tools/transitions.js`, `tools/bandfloor.js`, `tools/slides.js`, `tools/inview.js` (all four take
`--route r.json` now, for a route handed over from another build).
- **Fixed: ball band floor (g120: ball slides 14.8 / 23.11 s, free ball presses, nothing drawn at 16.42 s).** Two causes in
  typebuild `bandPortalY`. (1) The wall's gate ran a row over the ball room's roof, and "keep the gate inside the band" lifted
  the floor a block: the gate is now cut to the rows that open into the room. (2) The floor was read at the next column only,
  a raised entry step, while the room ran on the ground after it: the run is now followed to the next portal and the band's
  floor is the lowest floor it comes down to. Test build: band spots 5 -> 0, ball slides 2 -> 0. `tests/bandfloor.js` has both.
- **Fixed: no grace out of ufo / ship (g121, 65.68 s).** The wall out of a flying mode had a 3-row gate, so a held ship hit the
  wall's roof within 0.5 s. Out of ship / ufo the gate is 5 rows round the exit row (portal at x1.3 to cover it). Test build:
  17 transitions, 0 deaths.
- **Faster seed pools (spider / ufo / robot pools 600-710 s each).** The pool is ranked only on where each seed's planned
  presses come in and go out, which sectiongen's finishing passes keep, so the pool is made as drafts (`make(type, {draft:
  true})`: no orb clicks, free-click tightening, slide closing, hazard gaps) and only the checked seeds are made in full.
  Per piece 2-6x faster with the same ends (flappy 4.3 -> 0.6 s, spider 6.9 -> 1.7 s, robot 4.4 -> 1.2 s); test build 15.3 ->
  4.9 min, pool generation 499 -> 63 s. `brief.draftPool: false` / `GDLM_DRAFT=0` = off.
- **Spider under the view at 52.57 s: not changed.** Its band is 120-390 and the camera's bottom ~116 there; only the floor
  block's edge is cut, within the camera model's error.
- **Walked portals (13.5, 26.8, 53.3 s, g095): left for Evgeni's call** (it conflicts with 2 flat blocks before a ground portal).
- **Open: ship slides in the level, none in the piece (g122).** The test build's ship (my-mwz1s7po normal, seed 10431) slides 3
  times (hold / release, 3-4 presses); the same piece alone, made with the logged options (`GDLM_GENCACHE_LOG=<file>` writes
  every generator call), has none: closeSlides checks from every 0.1 s of the plan's own path, and the level's route flies
  other heights. Next: closeSlides from states a row or two off the plan, or from the solved route typebuild already has.
- **Open: joins 6-13 columns** (scenejoin floor-ramp cores): lego doors in typebuild, see "Short joins".

## GDLM 110 v5 judge list (2026-12-06)

Route for a handed-over build: `node tools/seedsolve.js <lvl> <seed.json> --out r.json` (seed.json = the spec's `seedPresses`,
~6 s on 110), then the checks with `--route r.json`.
- **Fixed again: ufo -> ship grace (g121, 65.67 s).** PR 598's 5-row gate was still cut to the run at the wall's column: the
  ufo came out at row 4.75 and the run's roof there was row 5 (the ufo piece's ceiling slope ended on the wall), so the gate
  stayed rows 2-4 and a held ship hit the wall's face at 0.05 s. The gate out of ship / ufo now reaches at least a row over
  the player's row, past the run's roof (the clear zone opens those cells 2 columns either side). Rebuild of 110: the change
  passes; 72 transitions, 1 left (below).
- **Open: spider entry from the air (g123, rebuild 41.17 s).** The spider comes in from the wave at row 5 and, let go, falls
  into the face of a 4-row pillar 6 columns in before it lands (dies 0.45 s in).
- **Ship slides (g122), part fixed.** Two causes found by comparing each handed-over part (local/parts) with the level:
  (1) typebuild's joins (tools/cliffspikes.js) took spikes off cliff edges and slope ends AFTER the generator's checks (v6:
  7 wave hazards, 1 ship): the generator now strips those cells itself for ship and wave, last, and hazGaps / blockSlide
  never place there (`shipEdgeCells` also counts a step up); `node tests/shipedge.js` fails if the joins would remove one.
  (2) The piece's slide check ended on join b's flat roof, but the level leaves the ship through a 5-row exit gate, so a held
  ship lived out past it: `slidesOfPlan` now replays with that gate (lib/planreplay.js `level(z, SJ, {exitGate})`).
  Ship-only rebuild of 110 (5.1 min): would-be patches 9 -> 4. **Still open, and likely the route, not the piece:** the cold
  rebuild after PR 600 (v7, 73.6 min) still shows 2 ship and 1 ufo hold slides in the level (tools/slides.js on the saved
  route), and none on any part (`tools/partslides.js`). The level's saved route flies the ship with 20 presses where the
  section's plan has 9, so "hold skips 4 presses" counts presses the plan never needed. Next: make.js's saved route for a
  typebuild level should keep the sections' planned flying presses (seedPresses) instead of re-planning them (lib/natural.js),
  then the judge and the generator measure the same route.
  **Found and fixed (2026-12-06):** make.js already replays the seeded route; the presses came from tools/seedsolve.js. A
  repair in a flying stretch searched from the last calm point (the ship's portal) to the flight's END, so one bad seed
  (a join, a moved piece) made the sweep fly the whole ship its own way. Now a flight repair first searches from 0.3 / 0.6 /
  1 s before the death, in the air, to 3 blocks past it, and is kept when the planned presses after it fly on
  (`SHORT_ON`, 1 block); only then the old whole-flight search. GDLM 110 with one ship seed moved 0.2 s: ship presses
  21 -> 17 (plan 17); ufo 26 / 25; ship s1 16 -> 9 (plan 10). The wave still falls back to the whole-flight search (a moved
  wave press puts the zigzag off its line). `GDLM_SEED_SHORT=0` = off; `node tests/seedsolve.js`.
- **g123 spider entry from the air: new seed instead of a patch.** typebuild's join check, when the grace pass cannot clear a
  mode change (it keeps pieces with solid on both sides, like the 4-row pillar), now rebuilds the section where the let-go /
  held player dies with another seed, as for a join with no way through (`brief.graceReroll: false` = off; not on the last
  round). v7: no spider entry failure (did not occur, so the reroll path is not proven on a real build yet).
- **Open: ball in-piece gravity (v6 and v7, 20.62 s and 22.06 s):** tools/transitions.js FAIL, a ball that does not press dies
  after the planned gravity portals inside my-mwz8kaem / ball pieces; the join check's grace pass looks only at mode changes.
  Next: sectiongen's planned gravity checks no-input for 0.5 s after each portal it plans.
  **Not a generator bug (2026-12-06):** on v7 (viewer_live copy, 04:26) both were the ball's own flips: tools/transitions.js
  counted every gravity change in a jumping mode, so a ball press was a "transition" and its next flip 0.23 s later made
  "no input" die. A gravity change within 3 ticks after a press with no gravity portal there (a ball / spider flip, a blue orb)
  is the player's gameplay now; portal flips still count. v7: 63 transitions, 2 FAIL -> 17, 0 FAIL. Pieces alone
  (my-mwz8kaem / ball, hard + harder, 8 seeds each): 0 fails before and after.
- **Spider tight press (43.65 s, 129 vs 217 ms) and free ball presses:** the pieces alone at hard (tools/winspread.js, 4 seeds)
  show no outliers; the rebuild still has the spider one, the ball ones are gone. Same question as g122: the level's piece vs
  the checked piece.
- **UFO roof not seen (57.4 s):** not reproduced on v7 (judge, bandfloor, inview, bandcam, rides: nothing; the frame at 57.4 s
  shows the ufo low under hanging pillars). Re-check on the next 110 build.
- **Fixed in the generator: robot 1.2-1.3 s gaps, one obstacle kind for 11 s.** robotPlan made one held press per platform,
  so presses came ~1.2 s apart at every tier (the tier calibration maps easy to hard all to numeric tier 0). Now a standing
  platform (55-80% by tier, `o.robotHops`, false = none) runs on 4-5 columns with a spike on its top and a short tap hops it
  before the take-off: the tap is planned (the robot's own replayed arc picks the spike's column and the landing), kept only
  when the plan clears and a walker dies on the spike. Hops are kept apart from the take-offs, so the lip / cap / roof passes
  still pair `presses[i]` with `plats[i]`. my-mwzejbmf, 100 cols, 6 seeds: normal / hard median 1.14 -> 1.35 presses/s, max
  gap 1.25 -> 1.15 s, gaps over 1 s 17 -> 7; insane 1.35 -> 1.45, max gap 1.06 -> 0.92 s, 3 gaps over 1 s. 60 hops in 18
  pieces. gencheck (8 seeds): outside 63% -> 38%, cliff 38% -> 50%, sunk 75% -> 88% (one piece each).
- **Join length, part 1: the beat pad no longer hides a miss (typebuild).** A join's length is lead + core + tail (the build
  log's "join before sN: lead L, core C, tail 3"). The lead takes up to FLEX = 5 flat columns so an early portal lands on the
  beat, and the align passes read that padded join as on the beat, so a lead that once grew (v7's saved leads: 13-15 columns
  against PRE 6) never came back down. Now a join's miss is counted without its pad (`aligned[].pad`, `lateOf`), so the passes
  move the section before's end instead (it runs on to the beat with gameplay) and a padded join is never frozen. Test build
  of the 110 brief (cloud, from v7's leads): pass 1 had 3 joins padded by 3 columns; pass 2 had 1 (joins 7, 13, 9, 13, 11, 10, 9
  columns). The mean join stayed ~10 columns (~1 s at 1x), because the re-made sections came out with larger cores. **The core
  is the next term:** 3-9 columns from the height between one section's exit and the next one's way in (+5 into a flying
  mode, a roof taper, a descent). Matched seams meet "within a row" on 10 of 16 seeds, yet cores of 6-9 remain; next: measure
  which core term sets n per join (lib/scenejoin.js n0) on a build log. A pass costs ~20 min on this brief.
  The build log now names it (`join before sN: ... core C: <term>`, scenejoin `why`). On v7's sections (map cut, no plan edges)
  the floor term sets every long core: 2-3 rows between exit and way in (4-5 columns), and **+5 columns into a flying mode**
  (robot -> wave 7, ufo -> ship 8: the ramp up, then 4 flat columns so a launched cube settles before the portal). Next
  (part 2): into a flying mode, the portal at the exit's own floor and the flyer climbing to its way in after the wall
  (typebuild's `climb` columns), instead of a ramp + 4 flat; and matched seams aiming the way in at the exit row exactly.
- **Fixed in the joins: walked portals (g095), Evgeni's pick "Jump in (spike before portal)" (2026-12-06).** A cube / robot
  join into a new mode no longer walks onto its portal: typebuild's `joinJump` puts a spike 2 columns before the portal on
  the flat lead (also from a ramp's end), so the planned press jumps into the portal in the air. Its jump room is kept clear
  (the clear zone round the gate, no D tile on it), `tools/cliffspikes.js` now starts a flying section at its own mode portal
  (the join before it is still played in the old mode; it had taken the spike out as a "cliff edge"), and
  `tools/portalflat.js` takes a spike right before a ground portal as the jump-in (no STEP / flat-run note there). The
  2-flat-blocks rule holds for every portal a player still walks into. Joins with fewer than 5 columns now get a jump too
  (was 10). Upside-down cube exits (a hanging spike) are not done yet.
- **Walked portals by tier (g095), Evgeni's pick "Mix by tier" (2026-12-09), replacing the all-tier jump-in above.** One rule,
  `lib/scenejoin.js` `jumpsIn(tier)`, for typebuild's `joinJump` and the layout lab / layout stats joins (`SJ.join`): into an
  Easy / Normal section a cube / robot walks onto the portal over 2 flat blocks; into a Hard+ section a SMALL spike (i) stands 2
  columns before the portal after 6 flat columns of run-up, and the jump over it is planned: typebuild adds it to `seedPresses`,
  `lib/combo.js` buildN puts a tap `SJ.jumpLead(speed)` units before the spike (measured on a flat floor: 0.5x 46, 1x 60, 2x 80,
  3x 90) that syncEntry may shift with the entry. The level start walks in at any tier (no press before the first section).
  judge.js "walked portal" counts Hard+ sections only. Layout stats, 48 runs vs main: 47 of 48 clear (main 46); Hard+ mode
  changes walked in 17 of 58, 17 joins jump in (the layout lab joins had no jump-in on main; typebuild had it at every tier since 12-06). The 17 still walked come out of ball / spider /
  swing / flying exits, which the rule does not cover (g136: a portal met in a fall). `C.fixJoin` now keeps a fix that gets past
  its own join when none clears the whole run, so the next join (a jump-in after a robot that lands late) gets its own repair.
  Test `node tests/jumpin.js`.
- **seedsolve: short flight repairs capped (`GDLM_SEED_SHORT_MAX`, 4).** Short repairs back onto the plan (g122) could chain
  without end in a ship stretch and leave it STUCK; after 4 in a row the solver repairs the long way.
- **Join pads: only a pad of 3+ columns counts against the beat** (`lateOf`), so 1-2 column pads no longer move sections in
  the align passes (a pass on the 99 brief ran 25 min on them).
- **Hellgate v7 (g125, g126), fixed at the source.** g126, the 25 ms robot press at 81.7 s: the new robot hops put the tap
  0.7-1.3 columns after the landing, so an early press was before the landing; now the tap comes half the tier's window after
  it and a hop is kept only when its tap moved that far earlier or later still clears (winspread, robot, 6 seeds: normal
  outlier pieces 3 -> 1, tightest 33 -> 113 ms; insane none; ~1 hop fewer a piece). g125, the cube -> ball join at 12 s: the
  join's core ended on its ramp and the portal stood on the first column after it (portalflat STEP); a core that ends on a
  slope now gets one more flat tail column and its portal 2 flat blocks after the ramp. Still open there: the upside-down
  cube exit into a portal (ThumperJumper's cube-ud -> ship gate at block 285 has a step under the portal).
- **g127 (open, handoff 2026-12-06): the ufo slide is a JOIN slide, not the piece's.** The v7 spec re-made (make.js replays its
  seedPresses) gives the same note: tools/slides.js, 63.52-65.66 s, blocks 693.2-715.4, hold from 693 skips 3 presses. The flappy
  piece alone (seed 60454, 117 cols, normal; also after the timing knob) has no slide: closeSlides closed 8 and left 0, and on
  8 seeds x normal / hard only one piece kept one. The hold drops the ufo onto the floor of the piece's last ~14 columns and the
  join lane (map cols 700-712: a floor with one saw at row 7 above it), rolls it to the ship portal and flies the ship on: the
  skipped presses are the ufo's last ones and the ship's first. Next: typebuild's join check runs tools/slides.js over each
  join with the sections on both sides (the level route from the join check is there) and a blocker on the join floor where
  a slide leaves the route (blockers are the one allowed post pass), or closeSlides' exit gate made as tall as the real join's
  floor-to-gate span. Also open from v7: make.js prejumps at blocks 105.5-107.1 (s0 cube-ud) and 169.7-172.2 (s1 ball).
- Not looked at yet: the ufo -> ship join's 2.8 s.

## Hellgate v7 follow-ups: g127, prejumps, joins into flying modes (2026-12-07)

- **g127 cause found and fixed at the source (lib/scenejoin.js).** The ufo -> ship join at 1:03 was the ramp-flat the join core
  adds when the next mode flies (`modeUp`, +5 columns: a ramp from row 0 to 2, then 4 flat columns, portal at block 716). A
  ufo leaving the piece on a hold dropped onto that floor, rolled to the ship portal and flew on: 3 presses skipped (the ufo's
  last tap, the join's two). `modeUp` now applies only when the player LEAVES in a walking mode (cube / robot / ball /
  spider): a flying exit already has the height, so ufo / ship / wave / swing -> a flying mode gets no ramp-flat and the
  join is 5 columns shorter. Ground -> flying keeps it (open: "part 2", the portal at the exit floor then a climb inside the
  next piece, not done: it moves every flying entry). Check on the 110 rebuild: tools/slides.js on the join.
- **Prejumps in generated pieces: a new check, `tools/genprejump.js`** (each piece's planned presses, raw replay, through
  tools/sightread.js with the piece's own route; per flagged press where the press-less run lands and what kills the press
  moved late). Why the AI missed v7's two: sightread ran only on the built level (make.js prints it), never per generator.
  Sweep, 6 seeds x normal / hard, no closing (`--no-close`): **the stair path (my-mwz1637w) has a prejump on every piece**
  (normal 20 presses on 4 planned pieces, hard 35 on 6; lead 2.7 blocks), ball 2 / 4, my-mwz8kaem 2 / 4, staircase 1 / 0,
  my-mwz2haf0 1 / 1 (lead 4.5), opencube / closecube / robot / cube-ud 0. Upside down (`type:ud`) gives the same numbers:
  the cube generators ignore `ud`.
- **Cause in the stair path:** each way block's guard saw (a small saw over its first column at h + 3, against jumps at the
  landing) also kills a LATE jump into that block: the press's window ends 2.7 blocks before the thing that ends it.
- **sectiongen `closePrejumps` (inside make(), like closeSlides):** per flagged press it tries, on the map, removing / moving
  (1-3 columns on) the hazard that kills the late press, or a spike where the press-less run lands; a try is kept only if the
  plan still clears, there are fewer prejumps and no blocked gap opens (tools/blockers.js spam / hold). With it: all types 125
  -> 37 presses (both gravities; stair path normal 20 -> 4, hard 35 -> 11; ball 6 -> 2, my-mwz8kaem 6 -> 3, staircase 1 -> 0).
  `opts.closePrejumps: false` = off. sightread also no longer flags a flip made in the air that saves a fall with no landing
  before the death (the fall is the cue).
- **Source fix tried for the stair path, not kept (study numbers, 12 pieces normal + hard):** guard 1 column on: 55 -> 17
  presses; 2 columns on (clamped to the block's last column): 55 -> 4, blockers 100%, but hard windows 83 ms raw / 129 ms with
  the timing knob (target 200) and normal 179 (target 250); 2 on with the block a column wider: 29 (the late killer is again a
  guard); the next step spaced for a press at the block's edge: plans fail or 37-115. Open: a guard that stops the landing
  jump but not a late arrival (higher, or a roof piece), with WAYW re-measured by tools/freeclicks.js --knob.
- **Still open:** my-mwz2haf0's lead-4.5 piece (1 per tier), my-mwz8kaem hard (hanging roof spikes end the flip early), the
  upside-down cube exit into a portal (ThumperJumper block 285; the cube-ud pieces end in normal gravity, so joinJump applies:
  check on the 110 rebuild), the ufo -> ship join's 2.8 s.
- `tools/textmap.js <level> --route r.json` draws a saved route (seedsolve --out) with no solve: a cloud thread can read a level.

## Hellgate v9: the stair path's plan, edge spacing, mounted spikes (2026-12-07)

GDLM 110 v9 (PR 606, built on 605) still had 4 prejumps (tools/sightread.js on the level: blocks 9.4 and 59.6 in the cube-ud
stair path, 170.7 at the ball entry, 925.9 in the 2x ball) and a floating spike at block 852.7 (g128-g131).

- **Why closePrejumps never reached the stair path (g128):** at the level's width (132 columns) the stair path's own plan died
  on a saw in 8 of 12 seeds (`planOk` false), and every plan-based pass -- prejump closing, the timing knob -- skips a piece
  whose plan dies; the level only cleared because the solver found its own route. latticePresses' arc runs within 1-2 units of
  the real sim's, and its saws were tested at exactly 15 + r. **SAW_PAD** (3 units on circles in cubeTry, `GDLM_SAWPAD`): 12 / 12
  plans clear (100 cols: 8 -> 12 / 12). Seen once the plans clear, the stair path had 82 prejump presses in 24 pieces (132 cols,
  normal / hard, ud / not), not the handful the null replays hid.
- **Edge spacing (STAIR_EDGE, `GDLM_STAIREDGE=0` = old):** the next way column is placed for a press at the far edge of the
  block (it was placed for the earliest press GX in; a late jump on a wide block then rose into the next block's guard saw, so
  the window ended ~2.7 blocks before the next block). Prejump presses 82 -> 6, free clicks 10-16% -> 2-4% (tools/freeclicks.js);
  the price: windows after the timing knob normal median 204 -> 163 ms (target 250), hard 204 -> 138 ms (target 200). (The
  earlier "spaced for a press at the edge" try failed only because the plans died on the saws.)
- **Floating spike (g129):** sectiongen tightPass widened a window by moving the hazard that bounds it, offsets added up over
  rounds: a hanging spike went up 8 twice, 16 into its block. Hazards on / under a block (`^ v i j m n`, MOUNTED) now never move
  up / down and at most 12 sideways in all; free hazards (saws, air spikes) still may.
- **Open:** ball flips whose late side ends on a hazard across the room (g130: 2 / 10 ball, 3 / 10 my-mwz8kaem hard after
  closing; the 7.6-block one sits at the s6 -> s7 join); the stair path windows under target (a wider landing block, or a guard
  that stops the landing jump only); busy wave / spider against a sparse flappy ufo at the same tier (g131); unfair floor at the
  cube-ud -> ball join (g125).

## Hellgate v10: PR 607's follow-ups (2026-12-08)

- **g132, stair path prejumps back in the level (v9 1, v10 5 in s0).** With STAIR_EDGE a late press walks off the wide block and
  lands on a lattice block the plan never stands on, then dies ~1.7 blocks on (the sightread limit is 1.5). closePrejumps had no
  try for it. Now it also tries a mounted spike where a walk-off lands next to a guard saw, and taking out that wrong lattice block
  (a blob of up to 3 cells the plan never uses, with the hazards on its play side), up to 8 rounds; its spikes never point into a
  block 1-2 rows on. And typebuild's polish keeps "spikes pointing into a platform" when taking them out brings prejumps back
  (it took the closer's spikes out). Raw plans, stair path at tier 0: 4 prejumps in 5 seeds -> 0 in 12; normal 3 -> 0; hard 0.
  GDLM 110 s0 (seed 10404) in the level: 5 -> 2 (both 1.7 blocks on the human route, which the raw-plan sweep does not see).
- **g133, robot -> ball join dead at block ~914 (seeds 10466, 60473, 10462).** Not PR 607: 241251b and all three switches off die
  the same. The robot's gravity portal is static (STATIC_PORTAL_MODES, PR 597) and stood on the column's foot, while the upside-down
  robot crosses ~3 rows higher, misses it and falls into the roof's spikes (v9's 60473 passed by luck). typebuild now puts a static
  portal at the row its section's plan crosses that column (as lib/planreplay.js does; `GDLM_STATICFOOT=1` = the foot). Seed 10466:
  join check clears; the whole level 139 presses, seeded with 0 local searches.
- `GDLM_MOUNTED=0` switches PR 607's mounted rule off, like `GDLM_SAWPAD` / `GDLM_STAIREDGE`.
- **Open:** the 2 human-route prejumps in s0 (a check of the human route inside closePrejumps), ball g130.
- **Open (v10 build, 183e8c6, --section 0,6):** g134 robot s6 at 84.6 s / block 912 passes a solid above the view 0.21 s (likely the g133 portal row, ~3 rows higher); g135 tightest press 58 ms (v9 108 ms), not located. The 2 s0 prejumps above did not show in this build (0 in s0).

## Tower v3 and Hellgate's long waves (2026-12-12)

- **g138-1e0, tower floor 3 rides past 2 gravity portals: fixed in towergen.** Not the cube-ud piece: assemble() shifted each
  object of a long tower by the floor band its y falls in, and a follow portal's lock-to-player trigger stands 2-3 rows above
  its section's top, so it landed a whole room to the right (x 41565 for a portal at 31485): the portal never rode with the
  player. Now a generated floor's objects keep their own floor's shift. GDLM 111 re-assembled from the same floors: 0 missed.
- **g093, Hellgate waves one long corridor: mini stretches planned in the wave.** sectiongen wavePlan takes `miniSpan` (column
  boundaries, on / off alternating): a mini portal (I) at a turn, the zigzag at twice the slope inside, a normal-size portal (S)
  to leave, both on the planned path, placed and replayed like the gravity pair (gateFill, stretched portals via designthemes
  portalRun, lib/planreplay.js). GEN.wave plans them from hard-ish tiers (tier >= 0.3) on waves of 6 s+: one stretch with a
  gravity pair, two without on waves of 10 s+. Test sweep: 12 / 12 pieces (normal / hard / insane, 135 columns) clear with mini
  in and out, 17-34 s each. judge.js "long corridor" now measures the longest run with no mini or gravity change inside a fly
  stretch, so a varied 13 s wave is not one corridor.
- **g135 step 1, slide closer:** closeSlides tries up to 4 blockers on each of the 2 biggest slides a round (`blockSlides`), not only
  the first. my-mwz1s7po at insane / extreme, 4 seeds each: skippable presses 23 -> 18. What is left: slides whose path stays
  within 1-2 rows of the route (every blocker that fits clips the route) and holds that run out past the piece's end (no cell
  inside the piece is 40+ off the route); the fix there is in groundsPlan (rides that reach their side, spikes in the slide's way).
- **Floor joins with no click (g149):** not the pieces (edgetail: heads / tails 0.2-0.56 s); typebuild joinPad. Step 1: a ball /
  spider leaving hanging under its roof gets no floor ramp under it (lib/scenejoin.js `hangs`), the 165 s spider -> ship join
  14 -> ~5 columns (tests/joinparts.js); tower floor 5's brief now scores its ship seeds at 1.36-1.45 s across the join (v3:
  2.12 s). Open: a ball / spider on its floor into a higher flying floor still ramps +5 columns.
- **Open:** tower ship lazy slides (g135, my-mwz1s7po), floor-door joins 1.4-2.2 s with no click, Hellgate ship one corridor
  (shipmoves is not in typebuild's ship menu yet), loose ball presses (g119), Hellgate's 2.8 s empty end.


## Round 2: joins, the empty end, build time, slides (2026-12-13)

- **g149 step 2, a ball / spider on its floor into a higher ship / wave: no flat run-up.** lib/scenejoin.js `modeUp` (+5 flat
  columns after a ramp into a flying mode) no longer applies out of a ball or spider. Measured with **tools/ramplaunch.js** (the
  real physics off a 45-degree ramp top): ball rises 0.57 / 0.93 rows (1x / 2x), spider 0.85 / 1.37 -- inside the portal's
  3-row mouth -- and a ship is at rest on its floor 2-4 columns after the portal wherever it stands; the run-up stays for cube
  (0.89 / 1.44) and robot, whose jump-in needs it. tests/joinparts.js: ball / spider -> ship, ball -> wave core <= 7 (was 11+).
  Test build (Hellgate song 16-67 s, ball / wave / spider 2x / ship): spider -> ship join core 6 (rows 0 -> 4; the old rule 9).
  `GDLM_ROLLUP=old` = the old rule.
- **Hellgate's 2.8 s empty end: capped in typebuild.** The last section's empty end now counts as dead time over 1.0 s by
  default (`END_TAIL_S`; brief `maxTail` wins, `endTail: false` = off), so seeds that end in a long empty run are scored down
  like any dead time. Before only a brief's maxTail capped it.
- **g138-b85, Hellgate cold build past 2 h: a time budget on the beat-align passes.** v11's run spent 1.9 h, most of it in
  align passes 2-4. typebuild now stops starting a pass when the passes so far plus the longest one would go past 30 min
  (`GDLM_ALIGN_MIN`); the best pass stands. Not measured on a cold Hellgate build yet.
- **Lazy ship slides (g135): the smooth ship has none.** **tools/flyslides.js** (each piece's slides that skip 3+ planned
  presses, streamed): 4 seeds x hard / insane, 100 columns -- smoothship 0 / 0, fly 0 / 1 (3 presses), my-mwz1s7po 0 / 1
  (6 presses). typebuild's default ship is smoothship, so a new build should have none; the old types still slide at insane.
- **Hellgate one-corridor ship / wave, loose ball presses:** expected gone with the defaults (smooth ship, wave mini stretches
  g093, click-by-click ball) -- check on the next Hellgate rebuild (judge "long corridor", winspread).
- **Open:** my-mwz1s7po / fly slides at insane (groundsPlan), the align budget on a real cold build, floor-door joins in the tower.
