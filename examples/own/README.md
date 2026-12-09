# examples/own -- Evgeni's own uploaded levels

Every level the GD account evgiz0r (player ID 207159149) has on the GD servers, downloaded 2026-12-09 with the same request as tools/fetch_level.js (downloadGJLevel22.php), for the solver ladder. His own levels, so they live in git.

Upload dates: the server only gives the age at download time ("N days ago" as of 2026-12-09).

id | name | length | stars / difficulty | uploaded | song | file
---|---|---|---|---|---|---
153471009 | Snow Games | medium | 0* Harder | 4 days ago | custom 110798 | 153471009_Snow_Games.gdlvl
153375338 | TowerOfSkill GDWB | long | 0* N/A | 6 days ago | custom 554504 | 153375338_TowerOfSkill_GDWB.gdlvl
153375120 | ThroughHell GDWB | medium | 0* N/A | 6 days ago | custom 343707 | 153375120_ThroughHell_GDWB.gdlvl
153374554 | FamilyGuard GDWB | medium | 0* Harder | 6 days ago | custom 592012 | 153374554_FamilyGuard_GDWB.gdlvl
153374442 | HouseAdventure GDWB | long | 0* Normal | 6 days ago | custom 550054 | 153374442_HouseAdventure_GDWB.gdlvl
153319802 | BoringAuto GDWB | long | 0* Easy | 1 week ago | custom 657019 | 153319802_BoringAuto_GDWB.gdlvl
130240271 | bit spammy | tiny | 0* N/A | 11 months ago | custom 10007496 | 130240271_bit_spammy.gdlvl
129580149 | RandomStep | short | 0* Harder | 11 months ago | custom 10004401 | 129580149_RandomStep.gdlvl
121860668 | cube timings | short | 0* Insane | 1 year ago | custom 233860 | 121860668_cube_timings.gdlvl
121829275 | ship chal only pros | medium | 0* Insane | 1 year ago | custom 10012359 | 121829275_ship_chal_only_pros.gdlvl
121740857 | quick skill check | short | 0* N/A | 1 year ago | custom 10010007 | 121740857_quick_skill_check.gdlvl
117345794 | puzzle room | medium | 0* N/A | 1 year ago | custom 10010182 | 117345794_puzzle_room.gdlvl
113233391 | orb adventure | short | 0* Harder | 1 year ago | official 6 | 113233391_orb_adventure.gdlvl
111012586 | yet another triple | tiny | 0* Harder | 2 years ago | official 0 | 111012586_yet_another_triple.gdlvl
105651013 | flying effects | medium | 0* Insane | 2 years ago | custom 10000912 | 105651013_flying_effects.gdlvl
102067278 | my first rated leve | short | 0* Insane | 2 years ago | custom 10003905 | 102067278_my_first_rated_leve.gdlvl
97578504 | swingus | tiny | 0* Insane | 2 years ago | custom 10003226 | 97578504_swingus.gdlvl
96475038 | Machine Time | long | 0* Insane | 3 years ago | official 7 | 96475038_Machine_Time.gdlvl

Refetch: list with getGJLevels21.php (type=5, str=207159149), then `node tools/fetch_level.js <id> --out examples/own` (it names files <id>.gdlvl).
