// node tests/probe_record.js
//
// Labs without installs (GEODE.md "Playback", mod v0.7.0): `probe.js play file:<lvl.gdlvl>` puts the level's plist record in
// the play.json entry and the mod plays it from that record without adding it to My Levels. Checks, all without GD:
//   1. recordEntry gives the record install.js would put in the save (name, level string), wrapped as the inbox's record;
//   2. a level not named "GDLM..." is played under "GDLM <its name>" (the mod only takes those);
//   3. the mod's source reads "record", builds the level with createWithCoder, opens it with PlayLayer::scene and never
//      touches LocalLevelManager's list on that path; mod.json is v0.7.0+;
//   4. uninstall.js --only <name> removes just that level from a COPY of the save (skipped when there is no save).
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync } = require("child_process");
const R = path.join(__dirname, "..");
const { recordEntry } = require(R + "/tools/probe.js");
const { prepare, decodeSave, splitLevels, nameOf } = require(R + "/tools/install.js");
const { unpack, pack } = require(R + "/tools/io.js");
let fails = 0;
const check = (ok, what) => { console.log((ok ? "ok: " : "FAIL: ") + what); if (!ok) fails++; };

// 1. the record
const level = path.join(R, "levels", "gdlm_44_hellgate.gdlvl");
const e = recordEntry(level, { songs: false });
check(e.name === "GDLM 44 hellgate", `name from the record (${e.name})`);
check(/^<\?xml version="1.0"\?><plist version="1.0" gjver="2.0"><dict>/.test(e.record) && e.record.endsWith("</dict></plist>"), "wrapped as a plist record");
check(e.record.includes(`<dict>${prepare(level).inner}</dict>`), "the same inner dict install.js writes");
check(/<k>k4<\/k><s>[^<]{100,}<\/s>/.test(e.record), "it holds the level string");

// 2. not a GDLM level
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gdlm-probe-record-"));
const other = path.join(tmp, "other.gdlvl");
fs.writeFileSync(other, pack(unpack(fs.readFileSync(level, "utf8")).replace("<k>k2</k><s>GDLM 44 hellgate</s>", "<k>k2</k><s>Someone else</s>")));
const ren = recordEntry(other, { songs: false });
check(ren.name === "GDLM Someone else" && ren.record.includes("<k>k2</k><s>GDLM Someone else</s>"), `a level not named GDLM is played as "GDLM <name>" (${ren.name})`);

// 3. the mod
const src = fs.readFileSync(path.join(R, "mods", "gdlm-probe", "src", "main.cpp"), "utf8").replace(/\r\n/g, "\n");
const block = (src.match(/if \(!g_play\.record\.empty\(\)\) \{[\s\S]*?\n    \}\n    auto\* llm/) || [""])[0];
check(/e\.record = v\["record"\]/.test(src), "the mod reads an entry's record");
check(/createWithCoder/.test(block) && /PlayLayer::scene\(lvl, false\)/.test(block), "built from the record and opened with PlayLayer::scene");
check(block && !/m_localLevels|LocalLevelManager|insertObject|save\(/.test(block.replace(/\/\/.*/g, "")), "never added to My Levels or saved on that path (code, not comments)");
check(/rfind\("GDLM", 0\) == 0/.test(block), "GDLM names only on that path");
const ver = JSON.parse(fs.readFileSync(path.join(R, "mods", "gdlm-probe", "mod.json"), "utf8")).version;
check(require(R + "/tools/hotinstall.js").atLeast(ver, [0, 7, 0]), `mod.json ${ver} >= v0.7.0`);

// 4. uninstall --only on a copy of the save
const save = path.join(require(R + "/tools/gdpaths.js").SAVE, "CCLocalLevels.dat");
if (!fs.existsSync(save)) console.log("skip: no save for uninstall --only");
else {
  const copy = path.join(tmp, "CCLocalLevels.dat"); fs.copyFileSync(save, copy);
  const names = x => splitLevels(decodeSave(x)).items.map(it => ({ name: nameOf(it.inner), online: /<k>k1<\/k><i>\d+<\/i>/.test(it.inner) }));
  const before = names(fs.readFileSync(copy));
  const target = before.find(l => l.name.startsWith("GDLM ") && !l.online);
  if (!target) console.log("skip: no unshared GDLM level in the save for uninstall --only");
  else {
    execFileSync(process.execPath, [path.join(R, "tools", "uninstall.js"), "--only", target.name, "--save", copy], { windowsHide: true, stdio: "pipe" });
    const after = names(fs.readFileSync(copy)).map(l => l.name);
    const rest = before.map(l => l.name).filter(n => n !== target.name);
    check(!after.includes(target.name) && after.length === rest.length && rest.every(n => after.includes(n)), `--only removed "${target.name}" and kept the other ${rest.length}`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `${fails} FAILED` : "all ok");
process.exit(fails ? 1 : 0);
