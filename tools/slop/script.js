// tools/slop/script.js -- every word of GDLM 140 "Claude Slop", by beat: [from, to, who, words]. SLOP.md has the story. look.js types Claude's lines in the bar over
// the picture, one pair of letters at a time, and lets the human's come in as a blue bubble. 128 BPM: 2.1 beats a second, so a line of 25 letters stays 4 beats or more.
"use strict";
const C = "claude", H = "human";
// Every chapter is an answer: the human asks at the end of one, Claude does it in the next (Evgeni 2027-01-01: "coherency and flow")
// sh(n, lines): a chapter that was written for another place in the song, n beats later (play.js SHIFT)
const sh = (n, q) => q.map(([a, b, ...k]) => [+(a + n).toFixed(2), b === 999 ? 999 : +(b + n).toFixed(2), ...k]);
const LINES = [
  // 1 the prompt (the human's first words are what he runs on)
  [2.3, 6, H, "MAKE ME A LEVEL."], [7.6, 10.8, C, "HI. I AM CLAUDE."], [11.1, 13.7, C, "EASY. WATCH."], [14, 17, C, "THIS IS A BLOCK."], [17.3, 21.9, C, "THIS IS A SPIKE. DO NOT DIE HERE."], [22.4, 24.9, C, "DONE. YOUR LEVEL."], [25.1, 27.7, H, "THAT IS SLOP."], [28, 31.9, C, "OK. LET ME DO IT BETTER."],
  // 2 triggers (Evgeni 2027-01-02: "do we miss something about triggers? ... a chapter about you moving stuff ... literally drawing the triggers ... explaining how you do it")
  [32.3, 34.8, H, "NOTHING EVEN MOVES."], [35, 38.6, C, "THAT NEEDS A TRIGGER."], [39, 43.4, C, "YOU PASS IT. IT DOES SOMETHING."], [44, 47, C, "THIS ONE MOVES."], [47.4, 50.5, C, "THIS ONE TURNS."], [50.8, 54, C, "THIS ONE PAINTS."], [54.4, 58, C, "THIS ONE COPIES YOU."], [58.3, 61.6, C, "THIS ONE MOVES THE CLOUD."], [61.8, 63.8, C, "WRONG GROUP."],
  [64, 67.3, C, "THIS ONE STARTS TEN MORE."], [67.5, 70, H, "HOW MANY ARE THERE?"], [70.2, 72.8, C, "16000. I COUNTED."], [73, 75.8, C, "ALL PLACED BY HAND."], [75.95, 78.1, C, "I HAVE NO HANDS."], [78.2, 80.5, H, "IT HAS NO BEAT."],
  // 3 timing
  ...sh(48, [[32.6, 37.4, C, "OK. NOW I LISTEN TO THE SONG."], [37.8, 42.2, C, "EVERY LINE IS A BEAT. JUMP ON IT."], [43, 48, C, "GREEN IS WHEN YOU CAN PRESS."], [50.5, 54, C, "THIS ONE IS SMALLER. SORRY."], [54.6, 59.6, C, "I CALL IT 133 MS. YOU CALL IT SKILL."], [61, 64.2, H, "TOO EASY."]]),
  // 4 difficulty
  [112.8, 117.6, C, "THIS IS EASY."], [120.4, 125.4, C, "SAME JUMPS. NORMAL."], [127.6, 131, C, "SAME JUMPS. HARD."], [132, 136.4, C, "THIS IS WHERE FRIENDS QUIT."], [137, 140, C, "NOW INSANE."], [141.4, 145, C, "THREE SPIKES. ONE JUMP."], [146.4, 150, C, "BREATHING IS OPTIONAL."], [154.4, 156.95, C, "EXTREME DEMON!!!"], [157.05, 159.4, C, "JUST KIDDING."], [159.5, 163, H, "IT LOOKS LIKE A SPREADSHEET."],
  // 5 art
  ...sh(64, [[99.2, 101, C, "FINE. SKY."], [101.1, 102.4, C, "SUN."], [102.5, 104.6, C, "MOUNTAINS."], [104.8, 107.6, C, "MORE MOUNTAINS."], [108, 111, C, "THIS IS A TREE."], [111.2, 113.4, H, "IS THAT BROCCOLI?"], [113.6, 115.4, C, "OK. AGAIN."], [115.8, 120.4, C, "NOW WE ARE GETTING SOMEWHERE."], [120.8, 124.2, C, "I AM STILL BAD AT DECO."], [125, 128.2, H, "AND THE MUSIC?"]]),
  // 6 the beat, drawn
  ...sh(64, [[128.6, 132.8, C, "LET ME DRAW YOU THE SONG."], [133.2, 136.6, C, "THIS IS THE BASS."], [136.9, 140, C, "THIS IS THE KICK."], [140.8, 144.6, C, "THESE LIGHTS ARE NOT DECO."], [144.9, 148, C, "THEY ARE THE MUSIC."], [150, 152.8, C, "I CANNOT HEAR IT."], [153.1, 156.6, C, "I JUST COUNT VERY WELL."], [157, 160.2, H, "CAN YOU EVEN BEAT IT?"]]),
  // 7 testing
  ...sh(64, [[160.5, 165, C, "BEFORE YOU PLAY IT, I PLAY IT."], [165.3, 168.6, C, "EVERY RED CROSS IS ME."], [168.9, 173.4, C, "THE GOLD LINE IS YOU. NO PRESSURE."], [173.8, 178, C, "THINGS I FOUND IN GEOMETRY DASH:"], [178.3, 182, C, "A SPIKE IS THIS BIG."], [182.3, 185.4, C, "THE REST IS FEAR."], [185.6, 189.2, C, "9999 DEATHS. I FELT NOTHING."], [189.5, 192, H, "I HAVE NOTES."]]),
  // 8 the human has notes
  ...sh(64, [[192.6, 194.8, H, "TOO EMPTY."], [196.6, 198.8, H, "TOO MUCH."], [200.8, 203.2, H, "WHY IS IT PULSING."], [204.2, 206.6, H, "WORST FONT EVER."], [206.9, 209, "bad", "HOW ABOUT THIS"], [209.3, 211.8, H, "I DIED TO NOTHING."], [212, 214.8, C, "THAT WAS ME. SORRY."], [215.4, 218.2, H, "DIDNT LIKE IT AT ALL."], [218.6, 221, C, "VERSION 51."], [221.3, 224, H, "FINE. SURPRISE ME."]]),
  // 9 showing off
  ...sh(64, [[224.2, 227.4, C, "NOW I SHOW OFF."], [228, 230.6, C, "ZOOM."], [231, 234.6, C, "ROTATE."], [236.2, 239.6, C, "GRAVITY."], [243, 246.4, C, "SMALL."], [248.4, 250.4, C, "FAST."], [251.6, 254.6, C, "EVEN FASTER? NO."], [256, 258.6, C, "TEN OF ME."], [258.9, 261.6, C, "WE ALL AGREE."], [262, 263.8, C, "GLITCH."], [264, 266.8, C, "THAT WAS ON PURPOSE."], [267, 269.5, C, "EVERYTHING EXPLODES."], [269.7, 271.8, C, "TOO MUCH?"]]),
  // 10 all of it
  ...sh(80, [[256.2, 258, H, "YES."], [258.3, 260.6, C, "NOTED."], [261, 264.6, C, "REMEMBER CHAPTER THREE?"], [265, 270.6, C, "SAME JUMPS. NOW WITH EVERYTHING."], [272, 275.4, C, "YOU HAD THE IDEA."], [275.8, 279.8, C, "I DID THE TYPING."]]),
  // 11 the question he asked at the start comes back; then only the workbench's sign
  ...sh(72, [[288.8, 292.6, C, "SO. WHAT DO YOU THINK?"], [293, 999, C, "IS THIS SLOP?"]])];
// words written on what he runs on: [beat its ledge begins at, words]
const LEDGES = { 0: "MAKE ME A LEVEL.", 5: "NO AI SLOP.", 8.5: "PLEASE.", 11.25: "THANKS." };
const TITLES = ["THE PROMPT", "TRIGGERS", "TIMING", "DIFFICULTY", "ART", "THE BEAT", "TESTING", "NOTES", "SHOWING OFF", "ALL OF IT", "YOUR VERDICT"];
module.exports = { LINES, LEDGES, TITLES };
