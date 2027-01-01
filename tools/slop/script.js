// tools/slop/script.js -- every word of GDLM 140 "Claude Slop", by beat: [from, to, who, words]. SLOP.md has the story. look.js types Claude's lines in the bar over
// the picture, one pair of letters at a time, and lets the human's come in as a blue bubble. 128 BPM: 2.1 beats a second, so a line of 25 letters stays 4 beats or more.
"use strict";
const C = "claude", H = "human";
const LINES = [
  // 1 the prompt (the human's first words are what he runs on)
  [2.3, 7, H, "MAKE ME A LEVEL."], [7.6, 10.4, C, "HI. I AM CLAUDE."], [10.7, 13.6, C, "DEFINE SLOP."], [14, 17, C, "OK. THIS IS A BLOCK."], [17.3, 21.9, C, "THIS IS A SPIKE. DO NOT DIE HERE."], [22.6, 26.7, C, "GREAT. THAT IS THE WHOLE GAME."], [26.9, 28.5, H, "..."], [28.7, 31.9, C, "FINE. I WILL EXPLAIN."],
  // 2 timing
  [32.6, 37.4, C, "FIRST I LISTEN. EVERY LINE IS A BEAT."], [37.8, 42.4, C, "NOW I PUT YOUR JUMPS ON THEM."], [42.8, 46.6, C, "GREEN IS WHEN YOU CAN PRESS."], [47, 50.2, C, "EARLY IS OK. LATE IS OK."], [50.5, 54, C, "THIS ONE IS SMALLER. SORRY."], [54.4, 59.8, C, "I CALL IT 133 MS. YOU CALL IT SKILL."], [60.2, 63.8, C, "NEXT: MAKE IT HARDER."],
  // 3 difficulty
  [64.8, 69.6, C, "THIS IS EASY."], [72.4, 77.4, C, "SAME JUMPS. NORMAL."], [79.6, 83.6, C, "SAME JUMPS. HARD."], [84.2, 86.2, C, "NOW INSANE."], [86.6, 90.6, C, "EXTREME DEMON!!!"], [91, 94.2, C, "STILL HERE? RESPECT."], [94.4, 98, H, "IT LOOKS LIKE A SPREADSHEET."],
  // 4 art
  [98.1, 99.7, C, "RIGHT. ART."], [99.8, 101, C, "SKY."], [101.1, 102.4, C, "SUN."], [102.5, 104.6, C, "MOUNTAINS."], [104.8, 107.6, C, "MORE MOUNTAINS."], [108, 111, C, "THIS IS A TREE."], [111.2, 113.4, H, "THAT IS SLOP."], [113.6, 115.4, C, "OK. AGAIN."], [115.8, 120.4, C, "NOW WE ARE GETTING SOMEWHERE."], [120.8, 124.4, C, "I AM STILL BAD AT DECO."], [124.7, 127.8, C, "BUT I AM FAST."],
  // 5 the beat, drawn
  [128.6, 132.8, C, "LET ME DRAW YOU THE SONG."], [133.2, 136.6, C, "THIS IS THE BASS."], [136.9, 140, C, "THIS IS THE KICK."], [140.4, 144.6, C, "THESE LIGHTS ARE NOT DECO."], [144.9, 148.6, C, "THEY ARE THE MUSIC."], [149.2, 152.8, C, "I CANNOT HEAR IT."], [153.2, 158.4, C, "I JUST COUNT VERY WELL."],
  // 6 testing
  [160.5, 165, C, "BEFORE YOU PLAY IT, I PLAY IT."], [165.3, 168.6, C, "EVERY RED CROSS IS ME."], [168.9, 173.4, C, "THE GOLD LINE IS YOU. NO PRESSURE."], [173.8, 178, C, "THINGS I FOUND IN GEOMETRY DASH:"], [178.3, 182, C, "A SPIKE IS THIS BIG."], [182.3, 185.4, C, "THE REST IS FEAR."], [185.8, 191.6, C, "I DIED 9999 TIMES. I FELT NOTHING."],
  // 7 the human has notes
  [192.6, 194.8, H, "TOO EMPTY."], [196.6, 198.8, H, "TOO MUCH."], [200.8, 203.2, H, "WHY IS IT PULSING."], [204.2, 206.6, H, "WORST FONT EVER."], [206.9, 209, "bad", "HOW ABOUT THIS"], [209.3, 211.8, H, "I DIED TO NOTHING."], [212, 214.8, C, "THAT WAS ME. SORRY."], [215.4, 218.2, H, "DIDNT LIKE IT AT ALL."], [218.6, 222.6, C, "VERSION 51."],
  // 8 showing off
  [224.2, 227.4, C, "NOW I SHOW OFF."], [228, 230.6, C, "ZOOM."], [231, 234.6, C, "ROTATE."], [236.2, 239.6, C, "GRAVITY."], [243, 246.4, C, "SMALL."], [248.4, 250.4, C, "FAST."], [250.7, 253.5, C, "EVERYTHING EXPLODES."], [253.7, 255.8, C, "TOO MUCH?"],
  // 9 all of it
  [256.2, 258, H, "YES."], [258.3, 260.6, C, "NOTED."], [261, 265.4, C, "REMEMBER THE FIRST BLOCK?"], [265.8, 271.6, C, "SAME JUMPS. NOW WITH EVERYTHING."], [273, 278.6, C, "YOU HAD THE IDEA."], [279.2, 286.4, C, "I DID THE TYPING."],
  // 10 your turn (what to tell your own Claude is what he runs on)
  [288.6, 302.8, C, "YOUR TURN. TELL YOUR CLAUDE THIS:"], [303.6, 307.4, C, "SO. IS IT SLOP?"], [308, 999, H, "ONE MORE THING..."]];
// words written on what he runs on: [beat its ledge begins at, words]
const LEDGES = { 0: "MAKE ME A LEVEL.", 7: "NO AI SLOP.", 10.5: "JUST START.", 284.5: "GET GDWORKBENCH", 291: "MAKE ME A LEVEL", 295: "ABOUT ANYTHING.", 299: "NO AI SLOP.", 303: "" };
const TITLES = ["THE PROMPT", "TIMING", "DIFFICULTY", "ART", "THE BEAT", "TESTING", "NOTES", "SHOWING OFF", "ALL OF IT", "YOUR TURN"];
module.exports = { LINES, LEDGES, TITLES };
