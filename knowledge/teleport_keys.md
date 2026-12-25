# GD 2.2 teleport objects: keys as levels use them (3022, 2902, 2064, 747)

Why: the tower climb's "always the same side" variant (knowledge/section_types.md "Tower climb") wants to put the
player back to one side of the room each floor; GD 2.2's teleport trigger (3022) and the teleport portal with a target
(2902 -> 2064) do that. The sim models only the old 747 portal (lib/physics.js, kind "teleport": same x, portal y +
key 54). This page is the key census before anything is modelled. Numbers only, no level data.

How: `node --max-old-space-size=3000 tools/teleportkeys.js` (read-only; ~2 min). Scanned 2026-11-29 on the PC:
22 main levels, 597 community levels (local/community, rated + demon list), 34 created levels and 7 online levels with a
level string in the save, 96 of our levels. Deduped by content.

## Counts

| id | what | levels | objects | where |
|---|---|---|---|---|
| 3022 | teleport trigger | 60 | 263 | community only; per level median 2-3, max 20 |
| 2902 | teleport portal with a target (entrance) | 33 | 431 | Dash (main 22, 2 portals), 31 community, 1 created level; one community level has 290 of them |
| 2064 | its exit (holds the target group; GD's 2.2 list calls it decoration) | 28 | 117 | community + 1 created level |
| 747 | the old teleport portal (exit = key 54 above) | 343 | 4679 | 3 mains, 335 community, save, 2 of ours |

## Keys (count of objects carrying it, top values)

Meaning column: **known** = the general GD object key (gddocs / our format notes), **guess** = read from the values here,
to confirm in the editor or a lab, **?** = unknown.

### 3022 teleport trigger (263 objects)

| key | n | values | meaning |
|---|---|---|---|
| 51 | 252 | 212 distinct | known: target group id (where the player goes) |
| 350 | 262 | 1 (261), -1 (1) | guess: a multiplier, default 1 (redirect "mod"?) |
| 36 | 263 | 1 | ? (on every teleport object, 747 too) |
| 13 | 221 | 1 | ? |
| 116 | 202 | 1 | known: no effects / no touch-visual flag on triggers (unchecked) |
| 57 | 148 | groups | known: the trigger's own groups (spawned by other triggers) |
| 64 / 67 | 122 / 115 | 1 | known: don't fade / don't enter |
| 62 | 90 | 1 | known: spawn triggered |
| 87 | 82 | 1 | known: multi trigger |
| 96 | 81 | 1 | known: no glow |
| 352 | 81 | 1 | guess: "gravity" box on (comes with 354) |
| 354 | 76 | 1 (69), 3 (4), 2 (3) | gravity after the teleport: 1 normal / 2 flipped / 3 toggle |
| 507 | 58 | 1 | ? |
| 345 | 55 | 1 | static force on: the player leaves at key 346 along the way the exit faces (PHYSICS.md, `GDLM_TPEXIT`); 443 = added to the speed |
| 20 / 61 | 45 / 6 | layers | known: editor layers |
| 128 / 129 | 27 / 30 | 2-4 | known: scale x / y (editor size only) |
| 24 / 25 | 25 / 21 | 5, 2 | known: z layer / z order |
| 464 | 23 | 1 | ? |
| 11 | 17 | 1 | known: touch triggered |
| 170 | 15 | 1-15 | ? |
| 510 | 12 | 1 | ? |
| 346 | 9 | 0.5-30 (2.5 twice) | guess: the value for 345 (ease time or force) |
| 353, 372 | 8, 8 | 1 | ? (353: snap ground? 372: ?) |
| 108 | 7 | linked groups | known: linked group |
| 6 | 6 | +-90, 54.56 | known: rotation (no effect known on a trigger) |
| 135, 369, 443 | 3 each | 1 | ? |
| 347, 351, 356, 511, 103, 55, 4 | 1-2 | 1 | ? |

Fired (those with a key 51): 149 by x-crossing, 87 spawned (key 62), 16 by touch (key 11); 82 are multi (87).
Target group holds: a single object almost always; most often an invisible helper (ids 3802, 3817, 3809, 3818, 3801, 3804,
3807 -- the 2.2 "area" / marker family), 24 times another 3022 (chains), 2063 (20), 2064 (6), blocks or deco (1, 5, 207,
1268 ...); 14 point at nothing on load.
Where the target is (n 249, target - trigger): dx exactly 0 in 41%, |dx| <= 60 in 55%, **backwards (dx < -60) in 22%**,
ahead in 22%; dx p10 / 50 / 90 = -135 / 0 / +660, dy -1200 / 0 / +1620 (up 49%, down 39%). So the common use is a straight vertical jump
or a jump back in x -- the "same side" move the tower wants.

### 2902 teleport portal with a target (431 objects; 290 in one level, read the rest as 141)

| key | n | values | meaning |
|---|---|---|---|
| 11, 36 | 431 | 1 | 11 on every portal (747 too): not "touch triggered" here; 36 ? |
| 350 | 430 | 1 | as 3022 |
| 51 | 390 | 82 distinct | known: target group -- the exit |
| 57 | 391 | groups | its own groups |
| 64, 67, 96, 116, 135, 99 | 330-370 | 1 | don't fade, don't enter, no glow, no effects, hide (135), 99 ? |
| 128 / 129 | ~340 | 0.48-0.65 typical (1.4 / 4 in the big level) | known: scale |
| 20 | 336 | layers | editor layer |
| 4 | 297 | 1 | known: flip x (mostly the big level) |
| 108 | 293 | linked groups | linked group |
| 353 | 291 | 1 | guess: a 2.2 teleport option (the big level) |
| 13 | 65 | 1 | ? |
| 6 | 57 | 90, 180, -90, 45 | rotation |
| 25 | 32 | 10 | z order |
| 352 / 354 | 18 / 11 | 1; 1-2 | gravity box / gravity, as 3022 |
| 121 | 25 | 1 | no touch (a decorative copy) |
| 345 / 346 | 5 / 5 | 1; 10-30 | as 3022 |
| 170, 343, 351, 372, 464, 511, 61 | 3-12 | small | ? |

Target group holds: a 2064 in 355 of 389 (288 of them the big level), else a marker (3092, 3801, 3807-3809), 1764,
1755, another 2902; 42 point at nothing. Exit rotation (2064's key 6): 0 in 330, 180 / -180 in 12, odd angles once each.
Target - entrance (n 389, the big level's 288 dominate): |dx| <= 60 in 86%, backwards 8%, ahead 6%; dy median +120, up 60%,
down 11%. Dash's pair is the clean case: dx 0, dy +-1200.

### 2064 the exit (117 objects)

Keys 11, 36, 155, 350 on all; 57 (groups, the target) 112; 64 / 96 / 135 / 67 / 116 / 121 like 2902; 6 rotation 58
(+-180 in 18, +-90 in 7); 4 flip x 53, 5 flip y 24; 128 / 129 scale (0.5 typical, -1 = mirrored, 5 times); 25 z order
10; never a key 51. So it carries no options of its own: everything is on the entrance.

### 747 the old portal (4679 objects)

54 on all (the exit offset, 1779 distinct; -170, 2, 10, -2, 4, 100 most common); 57 groups 3812; 11 / 36 on 3788;
350 on 1386; 6 rotation 1181 (+-90 most, +-45); 345 on 60 (with 346 on 14: 18, 6, 15 ...); 354 on 30 (1 or 2); 352
once. So the 2.2 options 345-356 exist on 747 too, rarely.

## Where the player was

No run on this PC crosses a 2902 or 3022:
- Dash (main 22) is the only main with 2902: a pair at its ship part, each portal 1200 units straight above / below
  its exit marker (3092), 210 units apart (up through one, down through the other). Its saved route dies at x 6952
  ("skipped a portal"), before them; no probe log of Dash.
- No probe log is of a level with 3022 / 2902 that reaches one (Rage Quit's 2902 sits under the floor at the start and is
  never touched; the jump in its log is its 747).
- One 747 note from that log, unchecked: Rage Quit's start 747 (portal y 45, key 54 = 636, in groups) moved the player
  from y 105 to 771 on tick 2, where the sim's rule (portal y + 54) gives 681. The portal is in groups a start trigger may
  move; look before changing the 747 rule.

## Open

- What 345 / 346, 347, 351, 353, 356, 369, 372, 464, 507, 510, 511 do, and whether 352 / 354 are gravity: a lab (LABS.md
  "teleport variants") with one station per option, played by the probe mod, read with tools/labvs.js.
- Whether a 3022 keeps the player's speed and direction, and the camera (instant or eased): the same lab.

## X triggers and teleports (checked in GD)

- Forward (2902 -> a 2064 ahead): GD fires the x-triggered triggers between the entry and the exit (GDLM 87 run 2,
  2026-11-29: a burst toggle at c.x - 66 and a show-player at x 75 fired on every respawn from x 63 to c.x). Design for it:
  gate such triggers with an instant count (lib/lives.js: the burst only when C == k - 1) or re-set state after the exit.
- Backward (GDLM 85, a teleport walking the cube back past an x trigger): the trigger does NOT fire again.
- Camera-locked objects (move 141 / 142) keep their screen place through a teleport.
- Not in the sim yet: lib/physics.js does not fire the skipped triggers.

## In the sim since 2026-12-08

3022 is modelled (lib/physics.js `kind "tp"`): when fired (crossed, touched or spawned) the player is moved to the first
non-2902 object of its target group (key 51), in the frame's coordinates, not grounded, with 2902's keys 354 / 345 / 346
read on the trigger. First user: Dreams (141079854, rated ladder; DIFFICULTY.md "The rated ladder"). Open: a spawn delay
(the sim jumps at once), and every key above 3022's group is unchecked in GD. `GDLM_TP3022=0` turns it off.
