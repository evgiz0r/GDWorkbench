// tools/slop/script.js -- every word of GDLM 140 "Claude Slop", by beat: [from, to, who, words]. SLOP.md has the story. look.js types Claude's lines in the bar over
// the picture, one pair of letters at a time, and lets the human's come in as a blue bubble. 128 BPM: 2.1 beats a second, so a line stays 0.6 s + 0.27 s a word or more, with a breath after it (tests/slop.js; Evgeni 2027-01-02: "some text jumps maybe too fast").
"use strict";
const C = "claude", H = "human";
// Every chapter is an answer: the human asks at the end of one, Claude does it in the next (Evgeni 2027-01-01: "coherency and flow")
// sh(n, lines): a chapter that was written for another place in the song, n beats later (play.js SHIFT)
const sh = (n, q) => q.map(([a, b, ...k]) => [+(a + n).toFixed(2), b === 999 ? 999 : +(b + n).toFixed(2), ...k]);
const LINES = [
  // 1 the prompt (the human's first words are what he runs on)
  [2.3, 6, H, "MAKE ME A LEVEL."], [7.5, 11.2, C, "HI. I AM CLAUDE."], [13.2, 16.9, C, "THIS IS A BLOCK."], [17.3, 22.1, C, "A SPIKE. DO NOT DIE HERE."], [22.5, 24.7, C, "DONE."], [25, 27.9, H, "THAT IS SLOP."], [28.25, 31.95, C, "LET ME DO BETTER."],
  // 2 triggers (Evgeni 2027-01-02: "do we miss something about triggers? ... a chapter about you moving stuff ... literally drawing the triggers ... explaining how you do it")
  [32.3, 35.3, H, "NOTHING EVEN MOVES."], [35.7, 39.3, C, "THAT NEEDS A TRIGGER."], [39.7, 43.6, C, "PASS IT. THINGS HAPPEN."], [44, 47, C, "THIS ONE MOVES."], [47.4, 50.45, C, "THIS ONE TURNS."], [50.8, 54, C, "THIS ONE PAINTS."], [54.4, 58, C, "THIS ONE COPIES YOU."], [58.3, 61.3, C, "THIS MOVES CLOUDS."], [61.7, 64.2, C, "WRONG GROUP."],
  [64.55, 68.15, C, "THIS STARTS TEN MORE."], [68.5, 72.1, C, "16000. ALL BY HAND."], [72.5, 76.1, C, "I HAVE NO HANDS."], [76.45, 80, H, "IT HAS NO BEAT."],
  // 3 timing
  ...sh(48, [[32.6, 37.4, C, "NOW I LISTEN TO THE SONG."], [37.8, 42.3, C, "EVERY LINE IS A BEAT."], [43, 48, C, "GREEN IS WHEN YOU CAN PRESS."], [50.5, 54, C, "SMALLER. SORRY."], [54.6, 59.6, C, "133 MS. YOU CALL IT SKILL."], [61, 64.2, H, "TOO EASY."]]),
  // 4 difficulty
  [112.8, 117.6, C, "THIS IS EASY."], [120.4, 125.4, C, "SAME JUMPS. NORMAL."], [127.6, 131, C, "SAME JUMPS. HARD."], [131.6, 136.4, C, "THIS IS WHERE FRIENDS QUIT."], [137, 140, C, "NOW INSANE."], [141.4, 145, C, "THREE SPIKES. ONE JUMP."], [146.4, 150, C, "BREATHING IS OPTIONAL."], [154.2, 156.7, C, "EXTREME DEMON!!!"], [157.05, 159.5, C, "JUST KIDDING."], [159.85, 163.5, H, "IT IS A SPREADSHEET."],
  // 5 art
  ...sh(64, [[99.85, 102.3, C, "FINE. SKY."], [102.65, 105, C, "MOUNTAINS."], [105.35, 107.8, C, "MORE MOUNTAINS."], [108.15, 111.7, C, "THIS IS A TREE."], [112.05, 114.2, H, "BROCCOLI?"], [114.55, 117, C, "OK. AGAIN."], [117.35, 121.4, C, "NOW WE ARE GETTING SOMEWHERE."], [121.75, 125.2, C, "STILL BAD AT DECO."], [125.55, 128.4, H, "AND THE MUSIC?"]]),
  // 6 the beat, drawn
  ...sh(64, [[128.75, 132.8, C, "I DRAW YOU THE SONG."], [133.15, 136.7, C, "THIS IS THE BASS."], [137.05, 140.5, C, "THIS IS THE KICK."], [140.85, 145, C, "THESE LIGHTS ARE NOT DECO."], [145.35, 149.1, C, "THEY ARE THE MUSIC."], [149.7, 153.3, C, "I CANNOT HEAR IT."], [153.65, 156.6, C, "I JUST COUNT."], [156.95, 160.4, H, "CAN YOU BEAT IT?"]]),
  // 7 testing
  ...sh(64, [[160.75, 164.9, C, "I PLAY IT BEFORE YOU."], [165.3, 169.4, C, "EVERY RED CROSS IS ME."], [169.8, 173.95, C, "THE GOLD LINE IS YOU."], [174.25, 178.2, C, "THINGS I FOUND IN GD:"], [178.5, 182.45, C, "A SPIKE IS THIS BIG."], [182.75, 186.15, C, "THE REST IS FEAR."], [186.45, 189.3, C, "I FELT NOTHING."], [189.6, 192.5, H, "I HAVE NOTES."]]),
  // 8 the human has notes
  ...sh(64, [[193, 195.5, H, "TOO EMPTY."], [196.6, 199.1, H, "TOO MUCH."], [200.8, 203.5, H, "STOP PULSING."], [203.9, 206.8, H, "WORST FONT EVER."], [207.1, 209.4, "bad", "AND THIS?"], [209.7, 212.55, H, "DIED TO NOTHING."], [212.85, 215.2, C, "MY BAD."], [215.5, 218.4, H, "DIDNT LIKE IT."], [218.6, 221, C, "VERSION 51."], [221.1, 224, H, "FINE. SURPRISE ME."]]),
  // 9 showing off
  ...sh(64, [[224.3, 227.8, C, "NOW I SHOW OFF."], [228, 230.6, C, "ZOOM."], [231, 234.6, C, "ROTATE."], [236.2, 239.6, C, "GRAVITY."], [243, 246.4, C, "SMALL."], [248.4, 250.4, C, "FAST."], [251.6, 254.6, C, "EVEN FASTER? NO."], [255.5, 258.4, C, "TEN OF ME."], [258.7, 261.6, C, "WE ALL AGREE."], [262, 263.8, C, "GLITCH."], [264, 266.6, C, "ON PURPOSE."], [267, 269.5, C, "EVERYTHING EXPLODES."], [269.85, 272.2, C, "TOO MUCH?"]]),
  // 10 all of it
  ...sh(80, [[256.5, 258.6, H, "YES."], [258.95, 261, C, "NOTED."], [261.35, 264.7, C, "REMEMBER CHAPTER THREE?"], [265.1, 270.6, C, "SAME JUMPS. NOW WITH EVERYTHING."], [272, 275.6, C, "YOU HAD THE IDEA."], [276, 279.8, C, "I DID THE TYPING."]]),
  // 11 the question he asked at the start comes back; then only the workbench's sign
  ...sh(72, [[288.6, 292.7, C, "SO. WHAT DO YOU THINK?"], [293, 999, C, "IS THIS SLOP?"]])];
// words written on what he runs on: [beat its ledge begins at, words]
const LEDGES = { 0: "MAKE ME A LEVEL.", 5: "NO AI SLOP.", 8.5: "PLEASE.", 11.25: "THANKS." };
const TITLES = ["THE PROMPT", "TRIGGERS", "TIMING", "DIFFICULTY", "ART", "THE BEAT", "TESTING", "NOTES", "SHOWING OFF", "ALL OF IT", "YOUR VERDICT"];
module.exports = { LINES, LEDGES, TITLES };
